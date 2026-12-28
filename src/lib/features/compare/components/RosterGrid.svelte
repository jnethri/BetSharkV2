<script lang="ts">
	import { fetchRoster } from '../espn';
	import { MAX_PANELS, type Comparison } from '../comparison.svelte';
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
	let error = $state('');
	let query = $state('');
	let request = 0;

	const filteredPlayers = $derived(
		players.filter((player) => {
			const search = query.trim().toLowerCase();
			return player.fullName.toLowerCase().includes(search) || player.position.toLowerCase().includes(search);
		})
	);

	interface RosterSection {
		label: string;
		players: Player[];
	}

	function hideImage(event: Event) {
		(event.currentTarget as HTMLImageElement).hidden = true;
	}

	function useDefaultHeadshot(event: Event) {
		const image = event.currentTarget as HTMLImageElement;
		if (image.getAttribute('src') !== sport.defaultHeadshot) image.src = sport.defaultHeadshot;
	}

	async function loadRoster() {
		const currentRequest = ++request;
		const currentSport = sport;
		const currentTeam = team;
		loading = true;
		error = '';
		players = [];
		try {
			const roster = await fetchRoster(currentSport, currentTeam.id);
			if (currentRequest !== request) return;
			players = roster;
		} catch {
			if (currentRequest === request) error = 'We couldn’t load this roster. Please try again.';
		} finally {
			if (currentRequest === request) loading = false;
		}
	}

	$effect(() => {
		// Reading the IDs also tracks league and team changes.
		sport.id;
		team.id;
		query = '';
		void loadRoster();
		return () => {
			request += 1;
		};
	});

	/**
	 * Sections per the sport's `positionGroups` (empty label = one ungrouped
	 * grid). The salary sort from fetchRoster survives, so each section is
	 * ordered top-to-bottom by contract value too.
	 */
	const sections = $derived.by((): RosterSection[] => {
		const groups = sport.positionGroups;
		if (!groups || groups.length === 0) return [{ label: '', players: filteredPlayers }];

		const claimed = new Set<number>();
		const result: RosterSection[] = [];
		for (const group of groups) {
			const pattern = new RegExp(group.pattern, 'i');
			const members = filteredPlayers.filter(
				(player) => !claimed.has(player.id) && pattern.test(player.position)
			);
			for (const member of members) claimed.add(member.id);
			if (members.length > 0) result.push({ label: group.label, players: members });
		}
		const rest = filteredPlayers.filter((player) => !claimed.has(player.id));
		if (rest.length > 0) {
			result.push({ label: sport.defaultGroupLabel ?? 'Other', players: rest });
		}
		return result;
	});
</script>

<section aria-busy={loading}>
	<div class="mb-5 flex flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:flex-row sm:items-center">
		<div class="flex min-w-0 items-center gap-4">
			<div class="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-sm font-bold text-slate-300">
				{team.abbreviation}
				{#if team.logo}
					<img
						src={team.logo}
						alt=""
						class="absolute inset-0 h-full w-full object-contain"
						onerror={hideImage}
					/>
				{/if}
			</div>
			<div class="min-w-0">
				<p class="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">{sport.name} roster</p>
				<h2 class="truncate text-2xl font-bold tracking-tight text-white">{team.name}</h2>
				<p class="mt-1 text-sm text-slate-400">
					{loading ? 'Loading players…' : `${players.length} players`}
				</p>
			</div>
		</div>
		<div class="w-full sm:ml-auto sm:max-w-sm">
			<label for="player-search" class="mb-2 block text-sm font-medium text-slate-300">Search players</label>
			<input
				id="player-search"
				type="search"
				bind:value={query}
				placeholder="Name or position"
				class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 shadow-sm transition focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
			/>
		</div>
	</div>

	{#if loading}
		<div class="flex min-h-56 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60" role="status">
			<div class="flex items-center gap-3 text-slate-300">
				<span class="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" aria-hidden="true"></span>
				Loading {team.name} roster…
			</div>
		</div>
	{:else if error}
		<div class="rounded-2xl border border-red-900/70 bg-red-950/30 p-6 text-center" role="alert">
			<p class="font-medium text-red-200">{error}</p>
			<button
				type="button"
				class="mt-4 min-h-11 rounded-xl bg-red-100 px-4 py-2 text-sm font-semibold text-red-950 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
				onclick={() => void loadRoster()}
			>
				Try again
			</button>
		</div>
	{:else if players.length === 0}
		<div class="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center text-slate-300">
			No players found for this team.
		</div>
	{:else}
		<div class="mb-5 flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
			<p class="text-slate-400">
				{comparison.isFull ? 'Comparison full — remove a player to add another.' : `Select up to ${MAX_PANELS} players to compare.`}
			</p>
			<p class="font-semibold text-sky-300" aria-live="polite">{comparison.count}/{MAX_PANELS} selected</p>
		</div>

		{#if filteredPlayers.length === 0}
			<div class="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
				<p class="font-medium text-slate-200">No players match “{query}”.</p>
				<button type="button" class="mt-3 text-sm font-medium text-sky-400 hover:text-sky-300" onclick={() => (query = '')}>
					Clear search
				</button>
			</div>
		{:else}
			<div class="flex flex-col gap-8">
				{#each sections as section (section.label)}
					<section class="flex flex-col gap-3">
						{#if section.label}
							<h2 class="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-300">
								{section.label}
								<span class="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-normal normal-case text-slate-400">
									{section.players.length}
								</span>
							</h2>
						{/if}
						<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
							{#each section.players as player (player.id)}
								{@const added = comparison.isSelected(player.id)}
								<button
									type="button"
									class="relative flex min-h-60 flex-col items-center justify-center rounded-2xl border p-4 text-center shadow-sm transition enabled:hover:-translate-y-1 enabled:hover:border-sky-500/60 enabled:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-default"
									class:border-sky-500={added}
									class:bg-sky-950={added}
									class:border-slate-800={!added}
									class:bg-slate-900={!added}
									class:opacity-60={comparison.isFull && !added}
									disabled={added || comparison.isFull}
									aria-pressed={added}
									onclick={() => onselect(player)}
								>
									{#if added}
										<span class="absolute right-3 top-3 rounded-full bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950">
											✓ Added
										</span>
									{/if}
									<img
										src={player.headshot ?? sport.defaultHeadshot}
										alt="{player.fullName} headshot"
										class="h-20 w-20 rounded-full border border-slate-700 bg-slate-800 object-cover"
										loading="lazy"
										onerror={useDefaultHeadshot}
									/>
									<h3 class="mt-3 text-lg font-semibold text-white">{player.fullName}</h3>
									<p class="mt-1 text-sm text-slate-400">{player.position || '—'}</p>
									<p class="mt-1 text-sm text-slate-500">
										{player.height || '?'} • {player.weight ? `${player.weight} lbs` : '?'}
									</p>
									{#if player.salary > 0}
										<p class="mt-3 text-sm font-semibold text-emerald-400">{formatSalary(player.salary)}</p>
									{/if}
									<span class="mt-auto pt-4 text-xs font-medium {added ? 'text-sky-300' : 'text-slate-500'}">
										{added ? 'In comparison' : comparison.isFull ? 'Comparison full' : 'Tap to add'}
									</span>
								</button>
							{/each}
						</div>
					</section>
				{/each}
			</div>
		{/if}
	{/if}
</section>
