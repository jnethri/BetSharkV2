<script lang="ts">
	import { SPORTS } from '$lib/shared/utils/sportsConfig';
	import TeamGrid from '$lib/features/compare/components/TeamGrid.svelte';
	import RosterGrid from '$lib/features/compare/components/RosterGrid.svelte';
	import CompareModal from '$lib/features/compare/components/CompareModal.svelte';
	import { getComparison, MAX_PANELS } from '$lib/features/compare/comparison.svelte';
	import SmartBetsPanel from '$lib/features/insights/components/SmartBetsPanel.svelte';
	import { getSmartBets } from '$lib/features/insights/smartBets.svelte';
	import type { TeamSummary } from '$lib/features/compare/types';

	let sportId = $state('nba');
	let selectedTeam = $state<TeamSummary | null>(null);
	let showModal = $state(false);

	const sport = $derived(SPORTS.find((s) => s.id === sportId) ?? SPORTS[0]);
	// One comparison and Smart Bets store per sport, so leagues never mix.
	const comparison = $derived(getComparison(sport));
	const smartBets = $derived(getSmartBets(sport));

	function handleLeagueChange(event: Event) {
		const nextSportId = (event.currentTarget as HTMLSelectElement).value;
		if (nextSportId === sportId) return;
		// Clear the previous league before changing the derived store.
		getSmartBets(sport).clearTeam();
		sportId = nextSportId;
		selectedTeam = null;
		showModal = false;
	}

	function handleTeamSelect(team: TeamSummary) {
		selectedTeam = team;
		smartBets.selectTeam(team);
		void smartBets.loadRoster();
		void smartBets.loadSchedule();
	}

	function handleBack() {
		selectedTeam = null;
		smartBets.clearTeam();
	}
</script>

<svelte:head>
	<title>BetShark — Player comparison</title>
	<meta
		name="description"
		content="Compare recent player performance across NBA, NFL, MLB, and NHL teams."
	/>
</svelte:head>

<div class="min-h-screen">
	<header class="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
		<div
			class="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8"
		>
			<div class="flex items-center gap-3">
				<div
					class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-2xl shadow-lg shadow-sky-950/50"
					aria-hidden="true"
				>
					🦈
				</div>
				<div>
					<h1 class="text-2xl font-extrabold tracking-tight text-white">
						Bet<span class="text-sky-400">Shark</span>
					</h1>
					<p class="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
						Player comparison
					</p>
				</div>
			</div>

			<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
				<label for="league-select" class="text-sm font-medium text-slate-300">League</label>
				<select
					id="league-select"
					value={sportId}
					onchange={handleLeagueChange}
					class="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-100 shadow-sm transition focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
				>
					{#each SPORTS as option (option.id)}
						<option value={option.id} disabled={!option.available}>
							{option.name}{option.available ? '' : ' (soon)'}
						</option>
					{/each}
				</select>
				<button
					type="button"
					class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-950/30 transition hover:bg-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
					onclick={() => (showModal = true)}
					disabled={comparison.count === 0}
					aria-haspopup="dialog"
				>
					Compare players
					<span class="rounded-full bg-slate-950/15 px-2 py-0.5 text-xs">
						{comparison.count}/{MAX_PANELS}
					</span>
				</button>
			</div>
		</div>
	</header>

	<main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
		{#if sport.available}
			{#if selectedTeam}
				<button
					type="button"
					class="mb-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
					onclick={handleBack}
				>
					<span aria-hidden="true">←</span>
					All teams
				</button>
				<SmartBetsPanel {smartBets} team={selectedTeam} />
				<RosterGrid
					{sport}
					team={selectedTeam}
					{comparison}
					onselect={(player) => comparison.add(player)}
				/>
			{:else}
				<TeamGrid {sport} onselect={handleTeamSelect} />
			{/if}
		{:else}
			<div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
				<h2 class="text-xl font-semibold text-white">{sport.name} support is coming soon.</h2>
				<p class="mt-2 text-sm text-slate-400">Choose another league to start comparing players.</p>
			</div>
		{/if}
	</main>
</div>

<CompareModal {comparison} bind:open={showModal} />
