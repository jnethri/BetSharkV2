import type {
	HomeAway,
	Player,
	SportConfig,
	StatLine,
	TeamGame,
	TeamSchedule,
	TeamSummary,
	UpcomingGame
} from './types';

export type {
	HomeAway,
	Player,
	SportConfig,
	StatDef,
	StatLine,
	TeamGame,
	TeamSchedule,
	TeamSummary,
	UpcomingGame
} from './types';

// Same-origin paths: Vite proxies these in dev/preview and nginx does the
// same in the Docker image (ESPN's site API rejects cross-origin browser
// fetches). Keep in sync with vite.config.ts and nginx.conf.
const SITE_API = '/espn/site/apis/site/v2/sports';
const COMMON_API = '/espn/common/apis/common/v3/sports';

// ---- Minimal typings for ESPN's raw responses ----

interface RawTeamEntry {
	team: {
		id: string;
		displayName: string;
		abbreviation: string;
		logos?: { href: string }[];
	};
}

interface RawAthlete {
	id: string;
	firstName?: string;
	lastName?: string;
	fullName?: string;
	displayHeight?: string;
	displayWeight?: string;
	position?: { displayName?: string };
	headshot?: { href?: string };
	contracts?: { salary?: number; season?: { year?: number } }[];
}

/** NFL/MLB/NHL rosters arrive grouped by position; NBA is a flat list. */
type RawRosterGroup = RawAthlete | { position?: unknown; items?: RawAthlete[] };

interface RawGamelogEvent {
	gameDate?: string;
	opponent?: string | { displayName?: string };
	atVs?: string;
	neutralSite?: boolean;
}

interface RawGamelog {
	labels?: string[];
	events?: Record<string, RawGamelogEvent>;
	seasonTypes?: {
		displayName?: string;
		categories?: {
			type?: string;
			events?: { eventId?: string; stats?: (string | number)[] }[];
		}[];
	}[];
}

interface RawScheduleCompetitor {
	id?: string;
	team?: { id?: string; displayName?: string };
	homeAway?: string;
	score?: number | { value?: number | string; displayValue?: string };
}

interface RawScheduleCompetition {
	competitors?: RawScheduleCompetitor[];
	status?: { type?: { completed?: boolean; state?: string } };
	venue?: { fullName?: string };
	neutralSite?: boolean;
}

interface RawScheduleEvent {
	id?: string;
	date?: string;
	seasonType?: { id?: string; type?: number; name?: string };
	competitions?: RawScheduleCompetition[];
}

// ---- Caching (keyed by sport + entity id) ----

const teamsCache = new Map<string, Promise<TeamSummary[]>>();
const rosterCache = new Map<string, Promise<Player[]>>();
const statLinesCache = new Map<string, Promise<StatLine[]>>();
const scheduleCache = new Map<string, Promise<TeamSchedule>>();

function cached<T>(
	store: Map<string, Promise<T>>,
	key: string,
	loader: () => Promise<T>
): Promise<T> {
	let promise = store.get(key);
	if (!promise) {
		promise = loader();
		// Don't cache failures; let the next call retry. Check the cached
		// promise so an older failure cannot delete a newer retry.
		promise.catch(() => {
			if (store.get(key) === promise) store.delete(key);
		});
		store.set(key, promise);
	}
	return promise;
}

async function getJson<T>(url: string): Promise<T> {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Request failed (${response.status}): ${url}`);
	}
	return (await response.json()) as T;
}

// ---- Parsing helpers ----

/**
 * ESPN stat cells are mostly plain numbers, but some formats show up:
 * "8-22" (made-attempted -> made), ".875" (0.875), negative numbers, and
 * junk like "L(0-2)" or "14:11" which becomes NaN and is omitted.
 */
function parseStatValue(value: string | number | undefined): number | undefined {
	if (value === undefined) return undefined;
	if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;

	const text = value.trim();
	const decimal = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)`;
	const made = new RegExp(`^(\\d+(?:\\.\\d*)?)-(\\d+(?:\\.\\d*)?)$`).exec(text);
	if (made) return Number(made[1]);
	// Do not use parseFloat here: it would turn malformed cells such as
	// "14:11" or "12abc" into plausible but incorrect statistics.
	if (!new RegExp(`^${decimal}$`).test(text)) return undefined;
	const parsed = Number(text);
	return Number.isFinite(parsed) ? parsed : undefined;
}

/** ESPN's `opponent` is a string in some sports and an object in others. */
function opponentName(opponent: RawGamelogEvent['opponent']): string {
	if (!opponent) return '';
	return typeof opponent === 'string' ? opponent : (opponent.displayName ?? '');
}

/** ESPN uses both "at" and "@" for away games; missing venue is unknown. */
function gamelogHomeAway(atVs: string | undefined): HomeAway {
	const venue = (atVs ?? '').trim().toLowerCase();
	if (venue === 'at' || venue === '@') return 'away';
	if (venue === 'vs' || venue === 'home') return 'home';
	return 'unknown';
}

/** ESPN's `displayWeight` may already carry the unit (e.g. "224 lbs"); the
 *  UI adds its own suffix, so strip it here to avoid "224 lbs lbs". */
function weightPounds(display: string | undefined): string {
	return (display ?? '').replace(/\s*lbs\.?/i, '').trim();
}

function flattenRoster(entries: RawRosterGroup[]): RawAthlete[] {
	const athletes: RawAthlete[] = [];
	for (const entry of entries) {
		if (Array.isArray((entry as { items?: unknown }).items)) {
			athletes.push(...(entry as { items: RawAthlete[] }).items);
		} else {
			athletes.push(entry as RawAthlete);
		}
	}
	return athletes;
}

function totalSalary(player: RawAthlete, fromYear: number): number {
	return (player.contracts ?? []).reduce(
		(sum, contract) =>
			(contract.season?.year ?? 0) >= fromYear ? sum + (contract.salary ?? 0) : sum,
		0
	);
}

interface NormalizedScheduleEvent {
	event: RawScheduleEvent;
	competition: RawScheduleCompetition;
	team: RawScheduleCompetitor;
	opponent: RawScheduleCompetitor;
	homeAway: HomeAway;
	timestamp: number;
}

/** Find the requested team and its opponent without guessing missing fields. */
function normalizeScheduleEvent(
	event: RawScheduleEvent,
	teamId: number
): NormalizedScheduleEvent | null {
	const competition = event.competitions?.[0];
	const competitors = competition?.competitors ?? [];
	const team = competitors.find(
		(competitor) =>
			competitor.team?.id === String(teamId) || competitor.id === String(teamId)
	);
	const opponent = competitors.find((competitor) => competitor !== team);
	const homeAway: HomeAway =
		team?.homeAway === 'home' ? 'home' : team?.homeAway === 'away' ? 'away' : 'unknown';
	const timestamp = event.date ? Date.parse(event.date) : Number.NaN;
	if (
		!event.id ||
		!competition ||
		!team ||
		!opponent ||
		!opponent.team?.id ||
		!Number.isFinite(timestamp)
	) {
		return null;
	}
	return { event, competition, team, opponent, homeAway, timestamp };
}

function scheduleScore(score: RawScheduleCompetitor['score']): number | undefined {
	const value = typeof score === 'number' ? score : (score?.value ?? score?.displayValue);
	if (value === undefined || (typeof value === 'string' && value.trim() === '')) {
		return undefined;
	}
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function isPreseason(event: RawScheduleEvent): boolean {
	return event.seasonType?.type === 1 || /preseason/i.test(event.seasonType?.name ?? '');
}

/** Normalize only real schedule entries; incomplete or malformed games are skipped. */
function parseTeamSchedule(events: RawScheduleEvent[], teamId: number): TeamSchedule {
	const completed = new Map<string, TeamGame>();
	const upcoming = new Map<string, UpcomingGame>();
	const now = Date.now();

	for (const event of events) {
		if (isPreseason(event)) continue;
		const normalized = normalizeScheduleEvent(event, teamId);
		if (!normalized) continue;
		const { competition, opponent, homeAway, timestamp } = normalized;
		const status = competition.status?.type;
		const opponentId = Number(opponent.team?.id);
		const opponentName = opponent.team?.displayName ?? '';
		if (!Number.isFinite(opponentId) || opponentId <= 0 || !opponentName) continue;

		if (status?.completed === true) {
			const teamScore = scheduleScore(normalized.team.score);
			const opponentScore = scheduleScore(opponent.score);
			if (teamScore === undefined || opponentScore === undefined) continue;
			completed.set(normalized.event.id!, {
				gameId: normalized.event.id!,
				timestamp,
				opponentId,
				opponent: opponentName,
				homeAway,
				teamScore,
				opponentScore,
				neutralSite: competition.neutralSite === true
			});
		} else if (status?.state === 'pre' && timestamp >= now) {
			upcoming.set(normalized.event.id!, {
				gameId: normalized.event.id!,
				timestamp,
				opponentId,
				opponent: opponentName,
				homeAway,
				venue: competition.venue?.fullName ?? '',
				neutralSite: competition.neutralSite === true
			});
		}
	}

	return {
		completed: [...completed.values()].sort((a, b) => a.timestamp - b.timestamp),
		upcoming: [...upcoming.values()].sort((a, b) => a.timestamp - b.timestamp)
	};
}

// ---- Public API ----

/** All teams for a sport, sorted by name. Cached for the page session. */
export function fetchTeams(sport: SportConfig): Promise<TeamSummary[]> {
	return cached(teamsCache, sport.id, async () => {
		const data = await getJson<{
			sports?: { leagues?: { teams?: RawTeamEntry[] }[] }[];
		}>(`${SITE_API}/${sport.path}/teams`);
		const entries = data.sports?.[0]?.leagues?.[0]?.teams ?? [];
		return entries
			.map((entry) => ({
				id: Number(entry.team.id),
				name: entry.team.displayName,
				abbreviation: entry.team.abbreviation,
				logo: entry.team.logos?.[0]?.href ?? ''
			}))
			.sort((a, b) => a.name.localeCompare(b.name));
	});
}

/**
 * A team's roster, sorted by remaining contract salary (highest first).
 * ESPN only ships contract data for NBA/NFL here; MLB/NHL salaries all come
 * back 0, so those rosters effectively keep ESPN's own (alphabetical) order.
 */
export function fetchRoster(sport: SportConfig, teamId: number): Promise<Player[]> {
	return cached(rosterCache, `${sport.id}:${teamId}`, async () => {
		const data = await getJson<{ athletes?: RawRosterGroup[] }>(
			`${SITE_API}/${sport.path}/teams/${teamId}/roster`
		);
		const year = new Date().getFullYear();
		return flattenRoster(data.athletes ?? [])
			.map((athlete) => ({
				id: Number(athlete.id),
				firstName: athlete.firstName ?? '',
				lastName: athlete.lastName ?? '',
				fullName: athlete.fullName ?? `${athlete.firstName ?? ''} ${athlete.lastName ?? ''}`.trim(),
				position: athlete.position?.displayName ?? '',
				height: athlete.displayHeight ?? '',
				weight: weightPounds(athlete.displayWeight),
				headshot: athlete.headshot?.href ?? null,
				salary: totalSalary(athlete, year)
			}))
			.sort((a, b) => b.salary - a.salary);
	});
}

/** Completed and upcoming games for one team, normalized for insights. */
export function fetchTeamSchedule(
	sport: SportConfig,
	teamId: number,
	refresh = false
): Promise<TeamSchedule> {
	const key = `${sport.id}:${teamId}`;
	if (refresh) scheduleCache.delete(key);
	return cached(scheduleCache, key, async () => {
		const data = await getJson<{ events?: RawScheduleEvent[] }>(
			`${SITE_API}/${sport.path}/teams/${teamId}/schedule`
		);
		return parseTeamSchedule(data.events ?? [], teamId);
	});
}

/**
 * Every charted game for a player this season, oldest first. Only games with
 * an actual stat entry are included (no phantom zeros for missed games).
 * Values are keyed by ESPN's own `labels` (first occurrence of a duplicated
 * label wins, which matches the athlete's primary category for that stat).
 */
export function fetchStatLines(sport: SportConfig, playerId: number): Promise<StatLine[]> {
	return cached(statLinesCache, `${sport.id}:${playerId}`, async () => {
		const data = await getJson<RawGamelog>(
			`${COMMON_API}/${sport.path}/athletes/${playerId}/gamelog`
		);
		const labels = data.labels ?? [];
		const gameEvents = data.events ?? {};
		const lines: StatLine[] = [];

		for (const seasonType of data.seasonTypes ?? []) {
			if (/preseason/i.test(seasonType.displayName ?? '')) continue;
			for (const category of seasonType.categories ?? []) {
				if (category.type !== 'event') continue;
				for (const entry of category.events ?? []) {
					const eventId = entry.eventId;
					const game = eventId ? gameEvents[eventId] : undefined;
					if (!eventId || !game?.gameDate) continue;
					const stats = entry.stats ?? [];
					const values: Record<string, number> = {};
					const seenLabels = new Set<string>();
					labels.forEach((label, index) => {
						if (seenLabels.has(label)) return; // first occurrence = primary category
						seenLabels.add(label);
						const parsed = parseStatValue(stats[index]);
						if (parsed !== undefined) values[label] = parsed;
					});
					const date = new Date(game.gameDate);
					if (!Number.isFinite(date.getTime())) continue;
					lines.push({
						date: `${date.getMonth() + 1}/${date.getDate()}`,
						timestamp: date.getTime(),
						gameId: eventId,
						opponent: opponentName(game.opponent),
						homeAway: gamelogHomeAway(game.atVs),
						neutralSite: game.neutralSite === true,
						values
					});
				}
			}
		}

		lines.sort((a, b) => a.timestamp - b.timestamp);
		return lines;
	});
}
