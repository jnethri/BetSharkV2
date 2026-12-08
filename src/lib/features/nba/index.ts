import type { SportOption } from '$lib/shared/types/sport';
import { NBA_STAT_OPTIONS } from './stats';

export { fetchTeams, fetchRoster, fetchStatLines } from './api/espn';
export type { NBATeamSummary, NBAPlayer, NBAStatLine } from './types/player';
export { NBA_STAT_OPTIONS, RECENT_GAMES } from './stats';
export type { NBAStatKey, NBAStatOption } from './stats';

export const nbaStatOptions: readonly SportOption[] = NBA_STAT_OPTIONS.map(({ key, label }) => ({
	key,
	label
}));
