<script lang="ts">
	import { Modal, Chart } from 'flowbite-svelte';
	import { ChevronLeftOutline, ChevronRightOutline } from 'flowbite-svelte-icons';
	import type { Comparison } from '../comparison.svelte';
	import { combinedChartOptions } from '../chartOptions';
	import PlayerPanel from './PlayerPanel.svelte';

	let { comparison, open = $bindable(false) }: { comparison: Comparison; open?: boolean } =
		$props();

	const sport = $derived(comparison.sport);
	const currentStat = $derived(comparison.selectedStat);
	const combinedOptions = $derived(
		combinedChartOptions(comparison.combinedSeries, comparison.combinedDates, comparison.yAxisRange)
	);
	const panelStatuses = $derived(
		comparison.panels.flatMap((entry, index) =>
			entry && (entry.loading || entry.error) ? [{ entry, index }] : []
		)
	);
</script>

<Modal
	bind:open
	title="Player comparison"
	size="xl"
	outsideclose
	color="none"
	class="rounded-2xl border border-slate-700 bg-slate-950 text-slate-100 shadow-2xl"
	classHeader="border-b border-slate-800 bg-slate-950 px-4 py-4 text-slate-100 sm:px-6"
	classBody="space-y-0 bg-slate-950 p-4 text-slate-100 sm:p-6"
	classBackdrop="bg-slate-950/80 backdrop-blur-sm"
>
	<div class="mb-5 flex flex-col gap-4">
		<div class="flex flex-wrap items-end gap-3">
			<div class="flex flex-col gap-1.5">
				<span class="text-xs font-semibold uppercase tracking-wide text-slate-400">Layout</span>
				<button
					type="button"
					class="min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-400"
					class:border-sky-500={comparison.combinedView}
					class:bg-sky-500={comparison.combinedView}
					class:text-slate-950={comparison.combinedView}
					class:border-slate-700={!comparison.combinedView}
					class:bg-slate-900={!comparison.combinedView}
					class:text-slate-200={!comparison.combinedView}
					aria-pressed={comparison.combinedView}
					title={comparison.combinedView ? 'Switch to separate charts' : 'Switch to combined chart'}
					onclick={() => comparison.toggleView()}
				>
					{comparison.combinedView ? 'Combined' : 'Separate'}
				</button>
			</div>

			<div class="flex flex-col gap-1.5">
				<label for="stat-select" class="text-xs font-semibold uppercase tracking-wide text-slate-400">Statistic</label>
				<select
					id="stat-select"
					value={comparison.statKey}
					onchange={(event) => comparison.setStat(event.currentTarget.value)}
					class="min-h-11 min-w-44 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
				>
					{#each sport.stats as stat (stat.key)}
						<option value={stat.key}>{stat.label}</option>
					{/each}
				</select>
			</div>

			<div class="flex flex-col gap-1.5">
				<span class="text-xs font-semibold uppercase tracking-wide text-slate-400">Games shown</span>
				<div class="inline-flex min-h-11 items-center overflow-hidden rounded-xl border border-slate-700 bg-slate-900">
					<button
						type="button"
						class="flex h-11 w-11 items-center justify-center text-slate-200 transition enabled:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
						disabled={!comparison.canCollapseGames}
						onclick={() => comparison.collapseGames()}
						aria-label="Chart fewer games"
					>
						<ChevronLeftOutline class="h-4 w-4" />
					</button>
					<span class="whitespace-nowrap border-x border-slate-700 px-3 py-2 text-sm font-medium text-slate-200">
						Last {comparison.gamesShown} game{comparison.gamesShown === 1 ? '' : 's'}
					</span>
					<button
						type="button"
						class="flex h-11 w-11 items-center justify-center text-slate-200 transition enabled:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
						disabled={!comparison.canExpandGames}
						onclick={() => comparison.expandGames()}
						aria-label="Chart more games"
					>
						<ChevronRightOutline class="h-4 w-4" />
					</button>
				</div>
			</div>

			{#if comparison.count > 0}
				<button
					type="button"
					class="min-h-11 rounded-xl border border-red-900/70 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-950/40 focus:outline-none focus:ring-2 focus:ring-red-400 sm:ml-auto"
					onclick={() => comparison.clear()}
				>
					Clear all
				</button>
			{/if}
		</div>
		<p class="text-sm text-slate-400">
			{sport.name} · {currentStat?.label ?? 'Select a statistic'} · {comparison.count} of 4 players
		</p>
	</div>

	{#if comparison.combinedView}
		{#if comparison.count > 0}
			{#if panelStatuses.length > 0}
				<div class="mb-4 flex flex-col gap-2" aria-live="polite">
					{#each panelStatuses as status (status.index)}
						<div
							class="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
							class:border-red-900={status.entry.error}
							class:bg-red-950={status.entry.error}
							class:border-slate-700={!status.entry.error}
							class:bg-slate-900={!status.entry.error}
							role={status.entry.error ? 'alert' : 'status'}
						>
							<p class={status.entry.error ? 'text-red-200' : 'text-slate-300'}>
								<span class="font-semibold text-white">{status.entry.player.fullName}</span>
								— {status.entry.loading ? 'Loading game logs…' : status.entry.error}
							</p>
							{#if status.entry.error}
								<button
									type="button"
									class="min-h-9 rounded-lg border border-red-700 px-3 py-1 text-xs font-semibold text-red-200 transition hover:bg-red-900/40 focus:outline-none focus:ring-2 focus:ring-red-400"
									onclick={() => void comparison.retry(status.index)}
								>
									Try again
								</button>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
			<div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-2 sm:p-4">
				<Chart options={combinedOptions} />
			</div>
		{:else}
			<div class="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400" role="status">
				Add players from a team roster to compare their recent games.
			</div>
		{/if}
	{:else if comparison.count === 0}
		<div class="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400" role="status">
			Add players from a team roster to compare their recent games.
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
			{#each comparison.panels as entry, i (i)}
				{#if entry}
					<PlayerPanel {entry} index={i} {comparison} />
				{/if}
			{/each}
		</div>
	{/if}
</Modal>
