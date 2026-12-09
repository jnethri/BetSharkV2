<script lang="ts">
	import { Chart, Button } from 'flowbite-svelte';
	import type { Comparison, PanelEntry } from '../comparison.svelte';
	import { panelChartOptions, PANEL_COLORS } from '../chartOptions';

	let {
		entry,
		index,
		comparison
	}: {
		entry: PanelEntry;
		index: number;
		comparison: Comparison;
	} = $props();

	const color = $derived(PANEL_COLORS[index % PANEL_COLORS.length]);
	const shownGames = $derived(Math.min(comparison.gamesShown, entry.statLines.length));
	const options = $derived(
		panelChartOptions(
			entry.player.fullName,
			comparison.panelSeries(entry),
			comparison.yAxisRange,
			color
		)
	);
</script>

<div
	class="flex w-full min-w-72 shrink-0 flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3"
>
	<div class="flex items-center justify-between gap-2">
		<div class="flex min-w-0 items-center gap-2">
			<span class="h-3 w-3 shrink-0 rounded-full" style:background-color={color}></span>
			<img
				src={entry.player.headshot ?? comparison.sport.defaultHeadshot}
				alt="{entry.player.fullName} headshot"
				class="h-8 w-8 rounded-full object-cover"
			/>
			<div class="min-w-0">
				<p class="truncate font-semibold">{entry.player.fullName}</p>
				<p class="truncate text-xs text-gray-500">
					{entry.player.position || '—'}
					{#if shownGames > 0}
						• Last {shownGames} game{shownGames === 1 ? '' : 's'}
					{/if}
				</p>
			</div>
		</div>
		<Button size="sm" color="alternative" onclick={() => comparison.remove(index)}>Remove</Button>
	</div>
	{#if entry.statLines.length === 0}
		<p class="py-8 text-center text-sm text-gray-500">Loading game logs…</p>
	{:else}
		<Chart {options} />
	{/if}
</div>
