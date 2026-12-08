import type { StatPoint } from '$lib/shared/types/sport';

/** One color per comparison panel. */
export const PANEL_COLORS = ['#1A56DB', '#E9A23B', '#10B981', '#EF4444'];

/**
 * Chart options are built fresh from store state on every recompute, so the
 * ApexCharts component always receives a new object and re-renders.
 */

function baseOptions(max: number) {
	return {
		chart: {
			type: 'bar' as const,
			toolbar: { show: false },
			fontFamily: 'inherit',
			animations: { enabled: false }
		},
		plotOptions: {
			bar: { columnWidth: '55%', borderRadius: 6 }
		},
		dataLabels: { enabled: true },
		stroke: { show: false },
		tooltip: { enabled: false },
		grid: { strokeDashArray: 4, padding: { left: 2, right: 2 } },
		fill: { opacity: 1 },
		xaxis: { labels: { style: { fontSize: '11px' } } },
		yaxis: { min: 0, max, tickAmount: Math.max(1, max / 5) }
	};
}

/** Options for a single player's panel chart. */
export function panelChartOptions(name: string, data: StatPoint[], max: number, color: string) {
	return {
		...baseOptions(max),
		chart: { ...baseOptions(max).chart, height: 280 },
		series: [{ name, data }],
		colors: [color],
		legend: { show: false }
	};
}

/** Options for the combined chart: one grouped series per panel. */
export function combinedChartOptions(
	series: { name: string; data: (number | null)[] }[],
	categories: string[],
	max: number
) {
	return {
		...baseOptions(max),
		chart: { ...baseOptions(max).chart, height: 380 },
		series,
		colors: PANEL_COLORS,
		legend: { show: true, position: 'top' as const },
		xaxis: { ...baseOptions(max).xaxis, categories }
	};
}
