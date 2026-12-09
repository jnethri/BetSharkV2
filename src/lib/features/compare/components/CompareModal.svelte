<script lang="ts">
	import { Modal, Button, Dropdown, DropdownItem, Chart } from 'flowbite-svelte';
	import {
		ChevronDownOutline,
		ChevronLeftOutline,
		ChevronRightOutline
	} from 'flowbite-svelte-icons';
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
</script>

<Modal bind:open title="Player Comparison" size="xl" outsideclose>
	<div class="mb-4 flex flex-wrap items-center gap-2">
		<Button
			color={comparison.combinedView ? 'blue' : 'alternative'}
			onclick={() => comparison.toggleView()}
		>
			{comparison.combinedView ? 'Switch to Separate Charts' : 'Switch to Combined Chart'}
		</Button>

		<div
			class="inline-flex items-center overflow-hidden rounded-lg border border-gray-300 bg-white"
		>
			<button
				class="px-2.5 py-2 text-gray-700 transition enabled:hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
				disabled={!comparison.canCollapseGames}
				onclick={() => comparison.collapseGames()}
				aria-label="Chart fewer games"
			>
				<ChevronLeftOutline class="h-4 w-4" />
			</button>
			<span class="whitespace-nowrap border-x border-gray-300 px-3 py-2 text-sm font-medium">
				Last {comparison.gamesShown} game{comparison.gamesShown === 1 ? '' : 's'}
			</span>
			<button
				class="px-2.5 py-2 text-gray-700 transition enabled:hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
				disabled={!comparison.canExpandGames}
				onclick={() => comparison.expandGames()}
				aria-label="Chart more games"
			>
				<ChevronRightOutline class="h-4 w-4" />
			</button>
		</div>

		<Button color="blue">
			{currentStat?.label ?? 'Stat'}
			<ChevronDownOutline class="ms-2 h-4 w-4" />
		</Button>
		<Dropdown>
			{#each sport.stats as stat (stat.key)}
				<DropdownItem onclick={() => comparison.setStat(stat.key)}>{stat.label}</DropdownItem>
			{/each}
		</Dropdown>

		<Button color="red" onclick={() => comparison.clear()}>Clear All</Button>
	</div>

	{#if comparison.combinedView}
		{#if comparison.count > 0}
			<Chart options={combinedOptions} />
		{:else}
			<p class="p-4 text-gray-500">Add players from a team roster to compare their last games.</p>
		{/if}
	{:else if comparison.count === 0}
		<p class="p-4 text-gray-500">Add players from a team roster to compare their last games.</p>
	{:else}
		<div class="flex flex-wrap gap-3">
			{#each comparison.panels as entry, i (i)}
				{#if entry}
					<PlayerPanel {entry} index={i} {comparison} />
				{/if}
			{/each}
		</div>
	{/if}
</Modal>
