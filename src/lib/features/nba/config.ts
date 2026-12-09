import type { SportConfig } from '$lib/features/compare/types';

export const nbaConfig: SportConfig = {
	id: 'nba',
	name: 'NBA',
	available: true,
	path: 'basketball/nba',
	defaultHeadshot: '/default-headshot.svg',
	stats: [
		{ key: 'points', label: 'Points', labels: ['PTS'] },
		{ key: 'assists', label: 'Assists', labels: ['AST'] },
		{ key: 'rebounds', label: 'Rebounds', labels: ['REB'] },
		{ key: 'fgs', label: 'Field Goals Made', labels: ['FG'] },
		{ key: 'threes', label: 'Threes Made', labels: ['3PT'] },
		{ key: 'steals', label: 'Steals', labels: ['STL'] },
		{ key: 'blocks', label: 'Blocks', labels: ['BLK'] },
		{ key: 'turnovers', label: 'Turnovers', labels: ['TO'] }
	]
};
