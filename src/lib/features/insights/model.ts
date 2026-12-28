import { statValueFor } from '../compare/stats';
import type { StatDef, StatLine, TeamGame } from '../compare/types';

export type VenueFilter = 'any' | 'home' | 'away';
export type DataConfidence = 'low' | 'medium' | 'high';
export type PlayerSignal = 'over' | 'under' | 'pass';
export type TeamSignal = 'over' | 'under' | 'cover' | 'no-cover' | 'pass';

export interface PlayerPropOptions {
	/** Optional opponent name exactly as it appears in the game log. */
	opponent?: string;
	venue?: VenueFilter;
}

export interface PlayerPropAnalysis {
	status: 'ready' | 'insufficient';
	message: string;
	/** Number of valid games in the recent-form window. */
	games: number;
	totalGames: number;
	recentAverage: number | null;
	projection: number | null;
	line: number;
	edge: number | null;
	signal: PlayerSignal;
	/** Confidence in the historical data, not a probability of winning. */
	confidence: DataConfidence;
	/** Recent average +/- one standard deviation, not a confidence interval. */
	typicalRange: { min: number; max: number } | null;
	matchup: {
		opponent: string;
		games: number;
		average: number | null;
	} | null;
	venue: {
		venue: 'home' | 'away';
		games: number;
		average: number | null;
	} | null;
	factors: string[];
}

export interface TeamMarketOptions {
	market: 'spread' | 'total';
	line: number;
	opponentId?: number | null;
	venue?: VenueFilter;
}

export interface TeamMarketAnalysis {
	status: 'ready' | 'insufficient';
	message: string;
	games: number;
	opponentGames: number;
	projectedTeamScore: number | null;
	projectedOpponentScore: number | null;
	/** Projected margin for spreads, or projected total for totals. */
	projection: number | null;
	line: number;
	edge: number | null;
	signal: TeamSignal;
	confidence: DataConfidence;
	typicalRange: { min: number; max: number } | null;
	factors: string[];
	notes: string[];
}

const RECENT_GAMES = 5;
const MIN_SAMPLES = 3;
/** A smaller edge is treated as noise rather than a betting signal. */
const EDGE_THRESHOLD = 0.5;

function average(values: number[]): number | null {
	if (values.length === 0) return null;
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[]): number | null {
	const mean = average(values);
	if (mean === null || values.length === 0) return null;
	const variance =
		values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
	return Math.sqrt(variance);
}

function uniqueTeamGames(games: TeamGame[]): TeamGame[] {
	const byGame = new Map<string, TeamGame>();
	for (const game of games) {
		if (!byGame.has(game.gameId)) byGame.set(game.gameId, game);
	}
	return [...byGame.values()].sort((a, b) => a.timestamp - b.timestamp);
}

function normalizeOpponent(value: string): string {
	return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function playerValues(lines: StatLine[], stat: StatDef): { line: StatLine; value: number }[] {
	// Filter before deduplicating: a duplicate ESPN entry may have the stat
	// even when another entry for the same game does not.
	const byGame = new Map<string, { line: StatLine; value: number }>();
	for (const line of lines) {
		const value = statValueFor(line, stat);
		if (value === null || byGame.has(line.gameId)) continue;
		byGame.set(line.gameId, { line, value });
	}
	return [...byGame.values()].sort((a, b) => a.line.timestamp - b.line.timestamp);
}

function rangeFor(values: number[]): { min: number; max: number } | null {
	const mean = average(values);
	const deviation = standardDeviation(values);
	if (mean === null || deviation === null) return null;
	return { min: mean - deviation, max: mean + deviation };
}

function playerConfidence(totalGames: number, recentValues: number[]): DataConfidence {
	const deviation = standardDeviation(recentValues) ?? 0;
	const mean = average(recentValues) ?? 0;
	if (totalGames >= 10 && deviation <= Math.max(1, Math.abs(mean) * 0.5)) return 'high';
	if (totalGames >= 5) return 'medium';
	return 'low';
}

/**
 * A deliberately small, explainable player-prop model.
 *
 * The starting point is the average of the last five valid games. An opponent
 * split with at least two games gets a 35% weight, and a venue split with at
 * least three games gets a 20% weight. Small samples are reported but do not
 * get to dominate the projection. No odds, injuries, or upcoming-game context
 * are inferred from the game log.
 */
export function analyzePlayerProp(
	lines: StatLine[],
	stat: StatDef,
	line: number,
	options: PlayerPropOptions = {}
): PlayerPropAnalysis {
	const values = playerValues(lines, stat);
	const recent = values.slice(-RECENT_GAMES);
	const recentValues = recent.map((entry) => entry.value);
	const recentAverage = average(recentValues);
	const opponent = options.opponent?.trim() ?? '';
	const venue = options.venue ?? 'any';
	const matchupValues = opponent
		? values
				.filter((entry) => normalizeOpponent(entry.line.opponent) === normalizeOpponent(opponent))
				.slice(-4)
				.map((entry) => entry.value)
		: [];
	const venueValues =
		venue === 'any'
			? []
			: values
					.filter((entry) => entry.line.homeAway === venue && entry.line.neutralSite !== true)
					.slice(-RECENT_GAMES)
					.map((entry) => entry.value);
	const matchupAverage = matchupValues.length >= 2 ? average(matchupValues) : null;
	const venueAverage = venueValues.length >= MIN_SAMPLES ? average(venueValues) : null;
	const base: PlayerPropAnalysis = {
		status: 'insufficient',
		message: `At least ${MIN_SAMPLES} games with a valid ${stat.label} value are needed.`,
		games: recentValues.length,
		totalGames: values.length,
		recentAverage,
		projection: null,
		line,
		edge: null,
		signal: 'pass',
		confidence: 'low',
		typicalRange: rangeFor(recentValues),
		matchup: opponent
			? { opponent, games: matchupValues.length, average: matchupAverage }
			: null,
		venue:
			venue === 'any'
				? null
				: { venue, games: venueValues.length, average: venueAverage },
		factors: []
	};

	if (recentAverage === null || recentValues.length < MIN_SAMPLES) return base;

	// These are final contributions, not sequential multipliers. When both
	// splits qualify, recent form retains 45%, opponent 35%, and venue 20%.
	let projection = recentAverage;
	if (matchupAverage !== null && venueAverage !== null) {
		projection = recentAverage * 0.45 + matchupAverage * 0.35 + venueAverage * 0.2;
	} else if (matchupAverage !== null) {
		projection = recentAverage * 0.65 + matchupAverage * 0.35;
	} else if (venueAverage !== null) {
		projection = recentAverage * 0.8 + venueAverage * 0.2;
	}

	const factors = [
		`Recent form: ${recentAverage.toFixed(1)} ${stat.label.toLowerCase()} across the last ${recentValues.length} valid game${recentValues.length === 1 ? '' : 's'}.`
	];
	if (matchupAverage !== null) {
		factors.push(
			`Matchup adjustment: ${matchupAverage.toFixed(1)} vs ${opponent} in ${matchupValues.length} game${matchupValues.length === 1 ? '' : 's'} (35% weight).`
		);
	} else if (opponent) {
		factors.push(
			`No matchup adjustment: fewer than 2 valid games against ${opponent} are available.`
		);
	}
	if (venueAverage !== null) {
		factors.push(
			`Venue adjustment: ${venueAverage.toFixed(1)} in ${venueValues.length} ${venue} games (20% weight).`
		);
	} else if (venue !== 'any') {
		factors.push(
			`No venue adjustment: fewer than ${MIN_SAMPLES} valid ${venue} games are available.`
		);
	}

	const edge = projection - line;
	const signal: PlayerSignal = edge > EDGE_THRESHOLD ? 'over' : edge < -EDGE_THRESHOLD ? 'under' : 'pass';
	let confidence = playerConfidence(values.length, recentValues);
	// A selected split with too little history should not look more certain.
	if (
		(opponent && matchupAverage === null) ||
		(venue !== 'any' && venueAverage === null)
	) {
		confidence = 'low';
	}

	return {
		...base,
		status: 'ready',
		message: '',
		projection,
		edge,
		signal,
		confidence,
		factors
	};
}

/**
 * A form-based team score model. With opponent history, each projected score
 * is the average of the selected team's recent offense and the opponent's
 * recent scoring allowed (and vice versa). Head-to-head and venue splits are
 * small adjustments, not causal claims. Without opponent history, the model
 * explicitly falls back to the selected team's scoring and scoring allowed.
 * The player-specific 35%/20% split weights do not apply to this team model.
 */
export function analyzeTeamMarket(
	teamGames: TeamGame[],
	opponentGames: TeamGame[] | null,
	options: TeamMarketOptions
): TeamMarketAnalysis {
	const games = uniqueTeamGames(teamGames);
	const recent = games.slice(-RECENT_GAMES);
	const opponentId = options.opponentId ?? null;
	const venue = options.venue ?? 'any';
	const opponentHistory = opponentGames ? uniqueTeamGames(opponentGames) : [];
	const opponentRecent = opponentHistory.slice(-RECENT_GAMES);
	const matchupGames = opponentId === null
		? []
		: games.filter((game) => game.opponentId === opponentId).slice(-4);
	const venueGames =
		venue === 'any'
			? []
			: games
					.filter((game) => game.homeAway === venue && !game.neutralSite)
					.slice(-RECENT_GAMES);
	const base: TeamMarketAnalysis = {
		status: 'insufficient',
		message: `At least ${MIN_SAMPLES} completed team games are needed.`,
		games: recent.length,
		opponentGames: opponentRecent.length,
		projectedTeamScore: null,
		projectedOpponentScore: null,
		projection: null,
		line: options.line,
		edge: null,
		signal: 'pass',
		confidence: 'low',
		typicalRange: null,
		factors: [],
		notes: []
	};
	if (recent.length < MIN_SAMPLES) return base;

	const teamOffense = average(recent.map((game) => game.teamScore)) ?? 0;
	const teamDefense = average(recent.map((game) => game.opponentScore)) ?? 0;
	const opponentOffense = average(opponentRecent.map((game) => game.teamScore));
	const opponentDefense = average(opponentRecent.map((game) => game.opponentScore));
	const hasOpponentForm =
		opponentId !== null &&
		opponentRecent.length >= MIN_SAMPLES &&
		opponentOffense !== null &&
		opponentDefense !== null;

	let projectedTeamScore = teamOffense;
	let projectedOpponentScore = teamDefense;
	const factors = [
		`Recent team form: ${teamOffense.toFixed(1)} points for and ${teamDefense.toFixed(1)} allowed across ${recent.length} games.`
	];
	const notes: string[] = [];
	if (opponentId === null) {
		notes.push('No opponent selected: this is a form-only projection using points for and allowed.');
	} else if (!hasOpponentForm) {
		notes.push('Opponent history needs at least 3 completed games; using the form-only fallback.');
	} else {
		projectedTeamScore = (teamOffense + opponentDefense) / 2;
		projectedOpponentScore = (opponentOffense + teamDefense) / 2;
		factors.push(
			`Opponent adjustment: ${opponentOffense.toFixed(1)} for and ${opponentDefense.toFixed(1)} allowed in ${opponentRecent.length} opponent games.`
		);
	}

	if (matchupGames.length >= 2) {
		const matchupTeam = average(matchupGames.map((game) => game.teamScore));
		const matchupOpponent = average(matchupGames.map((game) => game.opponentScore));
		if (matchupTeam !== null && matchupOpponent !== null) {
			projectedTeamScore = projectedTeamScore * 0.8 + matchupTeam * 0.2;
			projectedOpponentScore = projectedOpponentScore * 0.8 + matchupOpponent * 0.2;
			factors.push(
				`Head-to-head adjustment: ${matchupTeam.toFixed(1)}–${matchupOpponent.toFixed(1)} in ${matchupGames.length} games (20% weight).`
			);
		}
	} else if (opponentId !== null) {
		notes.push('Fewer than 2 head-to-head games; no head-to-head adjustment was applied.');
	}

	if (venueGames.length >= MIN_SAMPLES) {
		const venueTeam = average(venueGames.map((game) => game.teamScore));
		const venueOpponent = average(venueGames.map((game) => game.opponentScore));
		if (venueTeam !== null && venueOpponent !== null) {
			projectedTeamScore = projectedTeamScore * 0.85 + venueTeam * 0.15;
			projectedOpponentScore = projectedOpponentScore * 0.85 + venueOpponent * 0.15;
			factors.push(
				`Venue adjustment: ${venueTeam.toFixed(1)}–${venueOpponent.toFixed(1)} in ${venueGames.length} ${venue} games (15% weight).`
			);
		}
	} else if (venue !== 'any') {
		notes.push(`Fewer than ${MIN_SAMPLES} ${venue} games; no venue adjustment was applied.`);
	}

	const projectedMargin = projectedTeamScore - projectedOpponentScore;
	const projectedTotal = projectedTeamScore + projectedOpponentScore;
	const projection = options.market === 'spread' ? projectedMargin : projectedTotal;
	// Spreads are entered from the selected team's perspective: -3.5 means
	// the team must win by more than 3.5, while +3.5 means it may lose by
	// fewer than 3.5. Thus cover edge is projected margin + signed line.
	const edge =
		options.market === 'spread' ? projection + options.line : projection - options.line;
	const signal: TeamSignal =
		options.market === 'spread'
			? edge > EDGE_THRESHOLD
				? 'cover'
				: edge < -EDGE_THRESHOLD
					? 'no-cover'
					: 'pass'
			: edge > EDGE_THRESHOLD
				? 'over'
				: edge < -EDGE_THRESHOLD
					? 'under'
					: 'pass';
	const recentValues =
		options.market === 'spread'
			? recent.map((game) => game.teamScore - game.opponentScore)
			: recent.map((game) => game.teamScore + game.opponentScore);
	let confidence: DataConfidence =
		games.length >= 10 && (!hasOpponentForm || opponentHistory.length >= 10)
			? 'high'
			: games.length >= 5 && (!hasOpponentForm || opponentHistory.length >= 5)
				? 'medium'
				: 'low';
	if (opponentId !== null && opponentRecent.length < MIN_SAMPLES) confidence = 'low';

	return {
		...base,
		status: 'ready',
		message: '',
		games: recent.length,
		opponentGames: opponentRecent.length,
		projectedTeamScore,
		projectedOpponentScore,
		projection,
		edge,
		signal,
		confidence,
		typicalRange: rangeFor(recentValues),
		factors,
		notes
	};
}
