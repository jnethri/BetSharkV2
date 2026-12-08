<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchTeams, type NBATeamSummary } from '../api/espn';

	let { onselect }: { onselect: (team: NBATeamSummary) => void } = $props();

	let teams = $state<NBATeamSummary[]>([]);
	let loading = $state(true);
	let query = $state('');

	const filtered = $derived(
		teams.filter((team) => team.name.toLowerCase().includes(query.toLowerCase()))
	);

	onMount(async () => {
		teams = await fetchTeams();
		loading = false;
	});
</script>

<div class="mx-auto w-full max-w-2xl p-4">
	<input
		type="search"
		bind:value={query}
		placeholder="Search for NBA teams..."
		class="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-center shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
	/>
</div>

{#if loading}
	<p class="p-4 text-gray-500">Loading teams...</p>
{:else}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4 p-4">
		{#each filtered as team (team.id)}
			<button
				class="flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-gray-200 bg-white p-4 shadow-sm transition hover:scale-105 hover:shadow-md"
				onclick={() => onselect(team)}
			>
				<img src={team.logo} alt="{team.name} logo" class="h-20 w-20 object-contain" />
				<h2 class="mt-2 text-center text-lg font-semibold">{team.name}</h2>
				<p class="text-sm text-gray-500">{team.abbreviation}</p>
			</button>
		{/each}
	</div>
{/if}
