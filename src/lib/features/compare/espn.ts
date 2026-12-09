import type { Player, SportConfig, StatLine, TeamSummary } from './types';

export type { Player, SportConfig, StatDef, StatLine, TeamSummary } from './types';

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

// ---- Caching (keyed by sport + entity id) ----

const teamsCache = new Map<string, Promise<TeamSummary[]>>();
const rosterCache = new Map<string, Promise<Player[]>>();
const statLinesCache = new Map<string, Promise<StatLine[]>>();

function cached<T>(
	store: Map<string, Promise<T[]>>,
	key: string,
	loader: () => Promise<T[]>
): Promise<T[]> {
	let promise = store.get(key);
	if (!promise) {
		promise = loader();
		// Don't cache failures; let the next call retry.
		promise.catch(() => store.delete(key));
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
	const text = String(value).trim();
	const made = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(text);
	if (made) return parseFloat(made[1]);
	const num = parseFloat(text);
	return Number.isNaN(num) ? undefined : num;
}

/** ESPN's `opponent` is a string in some sports and an object in others. */
function opponentName(opponent: RawGamelogEvent['opponent']): string {
	if (!opponent) return '';
	return typeof opponent === 'string' ? opponent : (opponent.displayName ?? '');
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
					labels.forEach((label, index) => {
						if (label in values) return; // first occurrence = primary category
						const parsed = parseStatValue(stats[index]);
						if (parsed !== undefined) values[label] = parsed;
					});
					const date = new Date(game.gameDate);
					lines.push({
						date: `${date.getMonth() + 1}/${date.getDate()}`,
						timestamp: date.getTime(),
						gameId: eventId,
						opponent: opponentName(game.opponent),
						homeAway: (game.atVs ?? '').toLowerCase() === 'at' ? 'away' : 'home',
						values
					});
				}
			}
		}

		lines.sort((a, b) => a.timestamp - b.timestamp);
		return lines;
	});
}
