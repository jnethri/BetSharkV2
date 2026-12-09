import type { SportConfig } from '$lib/features/compare/types';

/**
 * ESPN's MLB gamelog labels differ between hitters
 * (AB,R,H,2B,3B,HR,RBI,BB,HBP,SO,...) and pitchers (IP,H,R,ER,HR,BB,K,...).
 * For a pitcher, H/R/HR/BB therefore mean "allowed" and K means "strikeouts
 * recorded"; 'Strikeouts' tries SO (hitters) first, then K (pitchers).
 * Stats a player's role never reports render as gaps, never as zeros.
 */
export const mlbConfig: SportConfig = {
	id: 'mlb',
	name: 'MLB',
	available: true,
	path: 'baseball/mlb',
	defaultHeadshot: '/default-headshot.svg',
	// Pitchers' stats (IP, ER, ...) are a different game from hitters', so the
	// roster renders them in their own section. Position Players is matched
	// with a negative lookahead so any non-pitcher role (DH, benchUtility, ...)
	// lands there first; the pitcher rule catches the rest.
	positionGroups: [
		{ label: 'Position Players', pattern: '^(?!.*pitcher)' },
		{ label: 'Pitchers', pattern: 'pitcher' }
	],
	stats: [
		{ key: 'hits', label: 'Hits', labels: ['H'] },
		{ key: 'homeRuns', label: 'Home Runs', labels: ['HR'] },
		{ key: 'rbi', label: 'RBI', labels: ['RBI'] },
		{ key: 'runs', label: 'Runs', labels: ['R'] },
		{ key: 'walks', label: 'Walks', labels: ['BB'] },
		{ key: 'strikeouts', label: 'Strikeouts', labels: ['SO', 'K'] },
		{ key: 'innings', label: 'Innings Pitched', labels: ['IP'] },
		{ key: 'earnedRuns', label: 'Earned Runs', labels: ['ER'] }
	]
};
