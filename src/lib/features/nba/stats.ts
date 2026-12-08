import type { StatPoint } from '$lib/shared/types/sport';
import type { NBAStatLine } from './types/player';

export type NBAStatKey =
	| 'points'
	| 'assists'
	| 'rebounds'
	| 'fgs'
	| 'threes'
	| 'steals'
	| 'blocks'
	| 'turnovers';

export interface NBAStatOption {
	key: NBAStatKey;
	label: string;
	value: (line: NBAStatLine) => number;
}

/** Single source of truth for chartable NBA stats: feeds both the stat
 *  dropdown and the chart data mapping (no switch statements anywhere). */
export const NBA_STAT_OPTIONS: readonly NBAStatOption[] = [
	{ key: 'points', label: 'Points', value: (l) => l.points },
	{ key: 'assists', label: 'Assists', value: (l) => l.assists },
	{ key: 'rebounds', label: 'Rebounds', value: (l) => l.rebounds },
	{ key: 'fgs', label: 'Field Goals Made', value: (l) => l.fgs },
	{ key: 'threes', label: 'Threes Made', value: (l) => l.threes },
	{ key: 'steals', label: 'Steals', value: (l) => l.steals },
	{ key: 'blocks', label: 'Blocks', value: (l) => l.blocks },
	{ key: 'turnovers', label: 'Turnovers', value: (l) => l.turnovers }
];

/** Default number of a player's most recent games to chart. */
export const RECENT_GAMES = 5;
/** Upper bound for the adjustable games-shown window (keeps charts readable). */
export const MAX_GAMES_SHOWN = 20;

/** Convert a player's stat lines into chart points for one stat. */
export function toStatPoints(
	lines: NBAStatLine[],
	stat: NBAStatOption,
	games: number = RECENT_GAMES
): StatPoint[] {
	return lines.slice(-games).map((line) => ({ x: line.date, y: stat.value(line) }));
}
