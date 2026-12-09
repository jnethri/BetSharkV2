import type { SportConfig } from '$lib/features/compare/types';
import { nbaConfig } from '$lib/features/nba/config';
import { nflConfig } from '$lib/features/nfl/config';
import { mlbConfig } from '$lib/features/mlb/config';
import { nhlConfig } from '$lib/features/nhl/config';

/** Registry powering the league picker. Each sport is just a config object
 *  (ESPN path + stat definitions) for the generic features/compare engine;
 *  flip `available` to false to gray one out. */
export const SPORTS: readonly SportConfig[] = [nbaConfig, nflConfig, mlbConfig, nhlConfig];
