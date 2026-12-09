<script lang="ts">
	import { SPORTS } from '$lib/shared/utils/sportsConfig';
	import TeamGrid from '$lib/features/compare/components/TeamGrid.svelte';
	import RosterGrid from '$lib/features/compare/components/RosterGrid.svelte';
	import CompareModal from '$lib/features/compare/components/CompareModal.svelte';
	import { getComparison, MAX_PANELS } from '$lib/features/compare/comparison.svelte';
	import type { TeamSummary } from '$lib/features/compare/types';

	let sportId = $state('nba');
	let selectedTeam = $state<TeamSummary | null>(null);
	let showModal = $state(false);

	const sport = $derived(SPORTS.find((s) => s.id === sportId) ?? SPORTS[0]);
	// One comparison store per sport, so panels never mix leagues.
	const comparison = $derived(getComparison(sport));
</script>

<header class="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-4 py-3 text-white">
	<h1 class="text-2xl font-extrabold tracking-tight">
		Bet<span class="text-blue-400">Shark</span> <span aria-hidden="true">🦈</span>
	</h1>
	<div class="flex items-center gap-3">
		<label class="flex items-center gap-2 text-sm">
			League
			<select
				bind:value={sportId}
				onchange={() => (selectedTeam = null)}
				class="rounded-md bg-white px-2 py-1.5 text-black"
			>
				{#each SPORTS as option (option.id)}
					<option value={option.id} disabled={!option.available}>
						{option.name}{option.available ? '' : ' (soon)'}
					</option>
				{/each}
			</select>
		</label>
		<button
			class="rounded-md bg-blue-600 px-4 py-1.5 font-medium transition enabled:hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
			onclick={() => (showModal = true)}
			disabled={comparison.count === 0}
		>
			Compare players ({comparison.count}/{MAX_PANELS})
		</button>
	</div>
</header>

{#if sport.available}
	{#if selectedTeam}
		<div class="p-4">
			<button
				class="rounded-md bg-slate-600 px-3 py-1.5 text-white transition hover:bg-slate-500"
				onclick={() => (selectedTeam = null)}
			>
				← Back to Teams
			</button>
		</div>
		<RosterGrid
			{sport}
			team={selectedTeam}
			{comparison}
			onselect={(player) => comparison.add(player)}
		/>
	{:else}
		<TeamGrid {sport} onselect={(team) => (selectedTeam = team)} />
	{/if}
{:else}
	<p class="p-8 text-center text-gray-500">{sport.name} support is coming soon.</p>
{/if}

<CompareModal {comparison} bind:open={showModal} />
