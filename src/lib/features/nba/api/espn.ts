import type { NBATeamSummary, NBAPlayer, NBAStatLine } from '../types/player';

export type { NBATeamSummary, NBAPlayer, NBAStatLine } from '../types/player';

// Same-origin paths: Vite proxies these in dev/preview and nginx does the
// same in the Docker image (ESPN's site API rejects cross-origin browser
// fetches). Keep in sync with vite.config.ts and nginx.conf.
const SITE_API = '/espn/site/apis/site/v2/sports/basketball/nba';
const COMMON_API = '/espn/common/apis/common/v3/sports/basketball/nba';

/** Fallback when the gamelog response omits `labels`. Matches ESPN's current
 *  stat array order: MIN, FG, FG%, 3PT, 3P%, FT, FT%, REB, AST, BLK, STL, PF, TO, PTS. */
const DEFAULT_STAT_LABELS = [
	'MIN',
	'FG',
	'FG%',
	'3PT',
	'3P%',
	'FT',
	'FT%',
	'REB',
	'AST',
	'BLK',
	'STL',
	'PF',
	'TO',
	'PTS'
];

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

interface RawGamelogEvent {
	gameDate?: string;
	opponent?: string;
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

// ---- Caching ----

const teamsCache = new Map<string, Promise<NBATeamSummary[]>>();
const rosterCache = new Map<string, Promise<NBAPlayer[]>>();
const statLinesCache = new Map<string, Promise<NBAStatLine[]>>();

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

/** "8-22" -> 8 (made attempts); plain numbers pass through. */
function made(value: string | number | undefined): number {
	if (value === undefined) return 0;
	return parseInt(String(value).split('-')[0], 10) || 0;
}

function toNumber(value: string | number | undefined): number {
	if (value === undefined) return 0;
	return parseFloat(String(value)) || 0;
}

function currentYear(): number {
	return new Date().getFullYear();
}

/** ESPN's `displayWeight` may already carry the unit (e.g. "224 lbs"); the
 *  UI adds its own suffix, so strip it here to avoid "224 lbs lbs". */
function weightPounds(display: string | undefined): string {
	return (display ?? '').replace(/\s*lbs\.?/i, '').trim();
}

function totalSalary(player: RawAthlete, fromYear: number): number {
	return (player.contracts ?? []).reduce((sum, contract) => {
		return (contract.season?.year ?? 0) >= fromYear ? sum + (contract.salary ?? 0) : sum;
	}, 0);
}

// ---- Public API ----

/** All NBA teams, sorted by name. Cached for the page session. */
export function fetchTeams(): Promise<NBATeamSummary[]> {
	return cached(teamsCache, 'teams', async () => {
		const data = await getJson<{
			sports?: { leagues?: { teams?: RawTeamEntry[] }[] }[];
		}>(`${SITE_API}/teams`);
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

/** A team's roster, sorted by remaining contract salary (highest first). */
export function fetchRoster(teamId: number): Promise<NBAPlayer[]> {
	return cached(rosterCache, String(teamId), async () => {
		const data = await getJson<{ athletes?: RawAthlete[] }>(`${SITE_API}/teams/${teamId}/roster`);
		const year = currentYear();
		return (data.athletes ?? [])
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
 * Stat values are resolved via ESPN's `labels` array instead of magic indices.
 */
export function fetchStatLines(playerId: number): Promise<NBAStatLine[]> {
	return cached(statLinesCache, String(playerId), async () => {
		const data = await getJson<RawGamelog>(`${COMMON_API}/athletes/${playerId}/gamelog`);
		const labels = data.labels?.length ? data.labels : DEFAULT_STAT_LABELS;
		const statIndex = (label: string) => labels.indexOf(label);
		const gameEvents = data.events ?? {};
		const lines: NBAStatLine[] = [];

		for (const seasonType of data.seasonTypes ?? []) {
			if (/preseason/i.test(seasonType.displayName ?? '')) continue;
			for (const category of seasonType.categories ?? []) {
				if (category.type !== 'event') continue;
				for (const entry of category.events ?? []) {
					const eventId = entry.eventId;
					const game = eventId ? gameEvents[eventId] : undefined;
					if (!eventId || !game?.gameDate) continue;
					const stats = entry.stats ?? [];
					const date = new Date(game.gameDate);
					lines.push({
						date: `${date.getMonth() + 1}/${date.getDate()}`,
						timestamp: date.getTime(),
						gameId: eventId,
						opponent: game.opponent ?? '',
						homeAway: (game.atVs ?? '').toLowerCase() === 'at' ? 'away' : 'home',
						points: toNumber(stats[statIndex('PTS')]),
						assists: toNumber(stats[statIndex('AST')]),
						rebounds: toNumber(stats[statIndex('REB')]),
						fgs: made(stats[statIndex('FG')]),
						threes: made(stats[statIndex('3PT')]),
						steals: toNumber(stats[statIndex('STL')]),
						blocks: toNumber(stats[statIndex('BLK')]),
						turnovers: toNumber(stats[statIndex('TO')])
					});
				}
			}
		}

		lines.sort((a, b) => a.timestamp - b.timestamp);
		return lines;
	});
}
