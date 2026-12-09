<script lang="ts">
	import { fetchRoster } from '../espn';
	import type { Comparison } from '../comparison.svelte';
	import type { Player, SportConfig, TeamSummary } from '../types';

	let {
		sport,
		team,
		comparison,
		onselect
	}: {
		sport: SportConfig;
		team: TeamSummary;
		comparison: Comparison;
		onselect: (player: Player) => void;
	} = $props();

	let players = $state<Player[]>([]);
	let loading = $state(true);

	$effect(() => {
		const teamId = team.id;
		// Reading `sport` inside the fetch call below also tracks league changes.
		loading = true;
		players = [];
		fetchRoster(sport, teamId).then((roster) => {
			players = roster;
			loading = false;
		});
	});
</script>

{#if loading}
	<p class="p-4 text-gray-500">Loading {team.name} roster...</p>
{:else if players.length === 0}
	<p class="p-4 text-gray-500">No players found for this team.</p>
{:else}
	<div class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 p-4">
		{#each players as player (player.id)}
			{@const added = comparison.isSelected(player.id)}
			<button
				class="relative flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-gray-200 bg-white p-4 text-center shadow-sm transition enabled:hover:scale-105 enabled:hover:shadow-md disabled:cursor-default disabled:opacity-60"
				disabled={added}
				onclick={() => onselect(player)}
			>
				{#if added}
					<span
						class="absolute right-2 top-2 rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white"
					>
						In comparison
					</span>
				{/if}
				<img
					src={player.headshot ?? sport.defaultHeadshot}
					alt="{player.fullName} headshot"
					class="h-16 w-16 rounded-full object-cover"
				/>
				<h2 class="mt-2 text-lg font-semibold">{player.fullName}</h2>
				<p class="text-sm text-gray-500">{player.position || '—'}</p>
				<p class="text-sm text-gray-500">
					{player.height || '?'} • {player.weight ? `${player.weight} lbs` : '?'}
				</p>
			</button>
		{/each}
	</div>
{/if}
