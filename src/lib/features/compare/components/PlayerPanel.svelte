<script lang="ts">
	import { Chart } from 'flowbite-svelte';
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

	function useDefaultHeadshot(event: Event) {
		const image = event.currentTarget as HTMLImageElement;
		if (image.getAttribute('src') !== comparison.sport.defaultHeadshot) {
			image.src = comparison.sport.defaultHeadshot;
		}
	}
</script>

<article class="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-900/80 p-4 text-slate-100 shadow-sm">
	<div class="flex items-center justify-between gap-3">
		<div class="flex min-w-0 items-center gap-3">
			<span class="h-3 w-3 shrink-0 rounded-full" style:background-color={color} aria-hidden="true"></span>
			<img
				src={entry.player.headshot ?? comparison.sport.defaultHeadshot}
				alt="{entry.player.fullName} headshot"
				class="h-10 w-10 shrink-0 rounded-full border border-slate-700 bg-slate-800 object-cover"
				onerror={useDefaultHeadshot}
			/>
			<div class="min-w-0">
				<p class="truncate font-semibold text-white">{entry.player.fullName}</p>
				<p class="truncate text-xs text-slate-400">
					{entry.player.position || '—'}
					{#if shownGames > 0}
						• Last {shownGames} game{shownGames === 1 ? '' : 's'}
					{/if}
				</p>
			</div>
		</div>
		<button
			type="button"
			class="min-h-10 shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-red-500/60 hover:bg-red-950/30 hover:text-red-200 focus:outline-none focus:ring-2 focus:ring-red-400"
			onclick={() => comparison.remove(index)}
			aria-label="Remove {entry.player.fullName} from comparison"
		>
			Remove
		</button>
	</div>

	{#if entry.error}
		<div class="rounded-xl border border-red-900/70 bg-red-950/30 p-4" role="alert">
			<p class="text-sm text-red-200">{entry.error}</p>
			<button
				type="button"
				class="mt-3 min-h-10 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-950 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
				onclick={() => void comparison.retry(index)}
			>
				Try again
			</button>
		</div>
	{:else if entry.loading}
		<div class="flex min-h-56 items-center justify-center gap-3 text-sm text-slate-400" role="status">
			<span class="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" aria-hidden="true"></span>
			Loading game logs…
		</div>
	{:else if entry.statLines.length === 0}
		<p class="flex min-h-56 items-center justify-center text-center text-sm text-slate-400">
			No game logs are available for this player.
		</p>
	{:else}
		<div class="min-w-0 overflow-hidden">
			<Chart {options} />
		</div>
	{/if}
</article>
