import type { AxisRange, StatPoint } from './types';

/** One color per comparison panel. */
export const PANEL_COLORS = ['#38BDF8', '#FBBF24', '#34D399', '#FB7185'];

/** Thresholds above which per-bar value labels are hidden (tooltips take over). */
const PANEL_LABEL_LIMIT = 10;
const COMBINED_LABEL_LIMIT = 12;

/**
 * Chart options are built fresh from store state on every recompute, so the
 * ApexCharts component always receives a new object and re-renders.
 */
function baseOptions(range: AxisRange, showLabels: boolean) {
	const span = Math.max(1, range.max - range.min);
	return {
		chart: {
			type: 'bar' as const,
			toolbar: { show: false },
			fontFamily: 'inherit',
			foreColor: '#CBD5E1',
			background: 'transparent',
			animations: { enabled: false }
		},
		plotOptions: {
			bar: { columnWidth: '55%', borderRadius: 6 }
		},
		dataLabels: {
			enabled: showLabels,
			style: { fontSize: '11px', colors: ['#0F172A'] }
		},
		stroke: { show: false },
		tooltip: { enabled: !showLabels, theme: 'dark' },
		grid: {
			borderColor: '#334155',
			strokeDashArray: 4,
			padding: { left: 2, right: 2 }
		},
		fill: { opacity: 1 },
		xaxis: {
			labels: { style: { colors: '#94A3B8', fontSize: '11px' } },
			axisBorder: { color: '#334155' },
			axisTicks: { color: '#334155' }
		},
		yaxis: {
			min: range.min,
			max: range.max,
			tickAmount: Math.max(1, Math.min(10, Math.round(span / 5))),
			labels: { style: { colors: '#94A3B8', fontSize: '11px' } }
		}
	};
}

/** Options for a single player's panel chart. */
export function panelChartOptions(
	name: string,
	data: StatPoint[],
	range: AxisRange,
	color: string
) {
	const base = baseOptions(range, data.length <= PANEL_LABEL_LIMIT);
	return {
		...base,
		chart: { ...base.chart, height: 280 },
		series: [{ name, data }],
		colors: [color],
		legend: { show: false }
	};
}

/** Options for the combined chart: one grouped series per panel. */
export function combinedChartOptions(
	series: { name: string; data: (number | null)[] }[],
	categories: string[],
	range: AxisRange
) {
	const totalBars = series.length * categories.length;
	const base = baseOptions(range, totalBars <= COMBINED_LABEL_LIMIT);
	return {
		...base,
		chart: { ...base.chart, height: 380 },
		series,
		colors: PANEL_COLORS,
		legend: {
			show: true,
			position: 'top' as const,
			labels: { colors: '#CBD5E1' }
		},
		xaxis: { ...base.xaxis, categories }
	};
}
