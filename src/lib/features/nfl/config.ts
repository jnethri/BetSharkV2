import type { SportConfig } from '$lib/features/compare/types';

/**
 * ESPN's NFL gamelog labels depend on the player's position, and the same
 * code can repeat (a QB reports passing YDS/TD/LNG and, if they scramble,
 * rushing YDS/TD/LNG). The API client keeps the FIRST occurrence, so these
 * stats always mean the player's primary category for their position:
 * YDS = pass/rush/receiving yards, TD = primary-category touchdowns.
 * Stats a player's position never reports render as gaps, never as zeros.
 */
export const nflConfig: SportConfig = {
	id: 'nfl',
	name: 'NFL',
	available: true,
	path: 'football/nfl',
	defaultHeadshot: '/default-headshot.svg',
	stats: [
		{ key: 'yards', label: 'Yards', labels: ['YDS'] },
		{ key: 'touchdowns', label: 'Touchdowns', labels: ['TD'] },
		{ key: 'longest', label: 'Longest', labels: ['LNG'] },
		{ key: 'receptions', label: 'Receptions', labels: ['REC'] },
		{ key: 'targets', label: 'Targets', labels: ['TGTS'] },
		{ key: 'carries', label: 'Carries', labels: ['CAR'] },
		{ key: 'completions', label: 'Completions', labels: ['CMP'] },
		{ key: 'interceptions', label: 'Interceptions', labels: ['INT'] },
		{ key: 'rating', label: 'Passer Rating', labels: ['RTG'] },
		{ key: 'tackles', label: 'Tackles', labels: ['TOT'] },
		{ key: 'sacks', label: 'Sacks', labels: ['SACK'] },
		{ key: 'passDefensed', label: 'Passes Defensed', labels: ['PD'] }
	]
};
