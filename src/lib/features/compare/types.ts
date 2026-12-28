/** Team summary as returned by ESPN's teams endpoint. */
export interface TeamSummary {
	id: number;
	name: string;
	abbreviation: string;
	logo: string;
}

/** Venue information reported by ESPN. Unknown is not treated as home or away. */
export type HomeAway = 'home' | 'away' | 'unknown';

/** One completed team game, normalized from ESPN's schedule endpoint. */
export interface TeamGame {
	gameId: string;
	/** Unix ms of the game date, for chronological sorting. */
	timestamp: number;
	opponentId: number;
	opponent: string;
	homeAway: HomeAway;
	teamScore: number;
	opponentScore: number;
	/** Neutral-site games are not used for home/away split adjustments. */
	neutralSite: boolean;
}

/** A scheduled game shown as context, never as a completed-game input. */
export interface UpcomingGame {
	gameId: string;
	timestamp: number;
	opponentId: number;
	opponent: string;
	homeAway: HomeAway;
	venue: string;
	neutralSite: boolean;
}

export interface TeamSchedule {
	completed: TeamGame[];
	upcoming: UpcomingGame[];
}

/** Player from a team roster, normalized for display. */
export interface Player {
	id: number;
	firstName: string;
	lastName: string;
	fullName: string;
	position: string;
	/** Display height as reported by ESPN, e.g. "6-6". */
	height: string;
	/** Weight in pounds, unit stripped, e.g. "190". */
	weight: string;
	headshot: string | null;
	/** Sum of contracts for the current and future seasons (for sorting). */
	salary: number;
}

/**
 * One finished game for a player, parsed from the ESPN gamelog.
 * Stat values are keyed by ESPN's own label codes (`PTS`, `YDS`, `+/-`...).
 * Labels differ per player/position, so a line only carries the codes that
 * athlete's gamelog actually reports; a missing code renders as no bar.
 */
export interface StatLine {
	/** Short game label for chart x axes, e.g. "12/5". */
	date: string;
	/** Unix ms of the game date, for chronological sorting. */
	timestamp: number;
	gameId: string;
	opponent: string;
	homeAway: HomeAway;
	/** True when the game was played at a neutral site. */
	neutralSite?: boolean;
	values: Record<string, number>;
}

/**
 * One chartable stat: a user-facing label plus the ESPN label codes to try,
 * in priority order. The first code present in a player's gamelog wins.
 */
export interface StatDef {
	key: string;
	label: string;
	labels: readonly string[];
}

/**
 * A roster display section. `pattern` is a case-insensitive regex source
 * matched against the player's ESPN position name; the FIRST group whose
 * pattern matches claims the player.
 */
export interface PositionGroup {
	label: string;
	pattern: string;
}

/** Everything the generic compare engine needs to support one sport. */
export interface SportConfig {
	id: string;
	name: string;
	/** ESPN path segment, e.g. "basketball/nba". */
	path: string;
	/** Flip to false to gray the sport out in the league picker. */
	available: boolean;
	defaultHeadshot: string;
	stats: readonly StatDef[];
	/** Optional roster sections (e.g. splitting MLB pitchers out). */
	positionGroups?: readonly PositionGroup[];
	/** Label for players no `positionGroups` pattern claims. */
	defaultGroupLabel?: string;
}

/** One point on a chart: game label on the x axis, stat value on the y axis. */
export interface StatPoint {
	x: string;
	y: number | null;
}

/** Shared y-axis bounds for a set of charts. */
export interface AxisRange {
	min: number;
	max: number;
}
