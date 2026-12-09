import type { StatDef, StatLine, StatPoint } from './types';

/** Default number of a player's most recent games to chart. */
export const RECENT_GAMES = 5;
/** Upper bound for the adjustable games-shown window (keeps charts readable). */
export const MAX_GAMES_SHOWN = 20;

/** Value of one stat definition for a single game line (null = stat absent,
 *  e.g. a stat only the other positions report). */
export function statValueFor(line: StatLine, stat: StatDef): number | null {
	for (const label of stat.labels) {
		const value = line.values[label];
		if (value !== undefined) return value;
	}
	return null;
}

/** Convert a player's stat lines into chart points for one stat. */
export function toStatPoints(
	lines: StatLine[],
	stat: StatDef,
	games: number = RECENT_GAMES
): StatPoint[] {
	return lines.slice(-games).map((line) => ({ x: line.date, y: statValueFor(line, stat) }));
}
