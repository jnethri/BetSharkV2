import type { SportFeature } from '../types/sport';
import { nbaStatOptions } from '$lib/features/nba';
import { nflStatOptions } from '$lib/features/nfl';
import { mlbStatOptions } from '$lib/features/mlb';

/** Registry of sports shown in the league picker. Flip `available` once a
 *  sport's data layer (like features/nba/api/espn.ts) is implemented. */
export const SPORTS: readonly SportFeature[] = [
	{ id: 'nba', name: 'NBA', available: true, statOptions: nbaStatOptions },
	{ id: 'nfl', name: 'NFL', available: false, statOptions: nflStatOptions },
	{ id: 'mlb', name: 'MLB', available: false, statOptions: mlbStatOptions }
];
