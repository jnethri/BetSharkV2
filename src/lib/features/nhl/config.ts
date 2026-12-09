import type { SportConfig } from '$lib/features/compare/types';

/**
 * Skaters report G/A/PTS/+/-/PIM/S...; goaltenders report GS/WINS/GA/SA/SV/SO...
 * so skater-only and goalie-only stats show as gaps for the other role.
 */
export const nhlConfig: SportConfig = {
	id: 'nhl',
	name: 'NHL',
	available: true,
	path: 'hockey/nhl',
	defaultHeadshot: '/default-headshot.svg',
	stats: [
		{ key: 'goals', label: 'Goals', labels: ['G'] },
		{ key: 'assists', label: 'Assists', labels: ['A'] },
		{ key: 'points', label: 'Points', labels: ['PTS'] },
		{ key: 'plusMinus', label: 'Plus/Minus', labels: ['+/-'] },
		{ key: 'pim', label: 'Penalty Minutes', labels: ['PIM'] },
		{ key: 'shots', label: 'Shots on Goal', labels: ['S'] },
		{ key: 'saves', label: 'Saves', labels: ['SV'] },
		{ key: 'goalsAgainst', label: 'Goals Against', labels: ['GA'] }
	]
};
