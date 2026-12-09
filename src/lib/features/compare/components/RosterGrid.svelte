<script lang="ts">
	import { fetchRoster } from '../espn';
	import type { Comparison } from '../comparison.svelte';
	import { formatSalary } from '../stats';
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

	interface RosterSection {
		label: string;
		players: Player[];
	}

	/**
	 * Sections per the sport's `positionGroups` (empty label = one ungrouped
	 * grid). The salary sort from fetchRoster survives, so each section is
	 * ordered top-to-bottom by contract value too.
	 */
	const sections = $derived.by((): RosterSection[] => {
		const groups = sport.positionGroups;
		if (!groups || groups.length === 0) return [{ label: '', players }];

		const claimed = new Set<number>();
		const result: RosterSection[] = [];
		for (const group of groups) {
			const pattern = new RegExp(group.pattern, 'i');
			const members = players.filter(
				(player) => !claimed.has(player.id) && pattern.test(player.position)
			);
			for (const member of members) claimed.add(member.id);
			if (members.length > 0) result.push({ label: group.label, players: members });
		}
		const rest = players.filter((player) => !claimed.has(player.id));
		if (rest.length > 0) {
			result.push({ label: sport.defaultGroupLabel ?? 'Other', players: rest });
		}
		return result;
	});
</script>

{#if loading}
	<p class="p-4 text-gray-500">Loading {team.name} roster...</p>
{:else if players.length === 0}
	<p class="p-4 text-gray-500">No players found for this team.</p>
{:else}
	<div class="flex flex-col gap-8 p-4">
		{#each sections as section (section.label)}
			<section class="flex flex-col gap-3">
				{#if section.label}
					<h2 class="text-sm font-semibold uppercase tracking-wide text-gray-600">
						{section.label}
						<span class="font-normal normal-case text-gray-400">
							({section.players.length})
						</span>
					</h2>
				{/if}
				<div class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
					{#each section.players as player (player.id)}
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
							<h3 class="mt-2 text-lg font-semibold">{player.fullName}</h3>
							<p class="text-sm text-gray-500">{player.position || '—'}</p>
							<p class="text-sm text-gray-500">
								{player.height || '?'} • {player.weight ? `${player.weight} lbs` : '?'}
							</p>
							{#if player.salary > 0}
								<p class="text-sm font-medium text-emerald-700">
									{formatSalary(player.salary)}
								</p>
							{/if}
						</button>
					{/each}
				</div>
			</section>
		{/each}
	</div>
{/if}
