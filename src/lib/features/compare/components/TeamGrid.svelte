<script lang="ts">
	import { fetchTeams, type TeamSummary } from '../espn';
	import type { SportConfig } from '../types';

	let { sport, onselect }: { sport: SportConfig; onselect: (team: TeamSummary) => void } = $props();

	let teams = $state<TeamSummary[]>([]);
	let loading = $state(true);
	let error = $state('');
	let query = $state('');
	let request = 0;

	const filtered = $derived(
		teams.filter((team) => {
			const search = query.trim().toLowerCase();
			return team.name.toLowerCase().includes(search) || team.abbreviation.toLowerCase().includes(search);
		})
	);

	function hideImage(event: Event) {
		(event.currentTarget as HTMLImageElement).hidden = true;
	}

	async function loadTeams() {
		const currentRequest = ++request;
		const currentSport = sport;
		loading = true;
		error = '';
		teams = [];
		try {
			const result = await fetchTeams(currentSport);
			if (currentRequest !== request) return;
			teams = result;
		} catch {
			if (currentRequest === request) error = 'We couldn’t load the team list. Please try again.';
		} finally {
			if (currentRequest === request) loading = false;
		}
	}

	$effect(() => {
		// Reload when the league changes and ignore stale responses.
		sport.id;
		query = '';
		void loadTeams();
		return () => {
			request += 1;
		};
	});
</script>

<section aria-busy={loading}>
	<div class="mb-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">{sport.name} directory</p>
			<h2 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Choose a team</h2>
			<p class="mt-2 max-w-xl text-sm text-slate-400">
				Select a team to browse its roster and add players to your comparison.
			</p>
		</div>
		<div class="w-full sm:max-w-sm">
			<label for="team-search" class="mb-2 block text-sm font-medium text-slate-300">Search teams</label>
			<input
				id="team-search"
				type="search"
				bind:value={query}
				placeholder="Team name or abbreviation"
				class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 shadow-sm transition focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
			/>
		</div>
	</div>

	{#if loading}
		<div class="flex min-h-56 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60" role="status">
			<div class="flex items-center gap-3 text-slate-300">
				<span class="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" aria-hidden="true"></span>
				Loading teams…
			</div>
		</div>
	{:else if error}
		<div class="rounded-2xl border border-red-900/70 bg-red-950/30 p-6 text-center" role="alert">
			<p class="font-medium text-red-200">{error}</p>
			<button
				type="button"
				class="mt-4 min-h-11 rounded-xl bg-red-100 px-4 py-2 text-sm font-semibold text-red-950 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
				onclick={() => void loadTeams()}
			>
				Try again
			</button>
		</div>
	{:else}
		<div class="mb-4 flex items-center justify-between gap-3 text-sm text-slate-400">
			<p aria-live="polite">Showing {filtered.length} of {teams.length} teams</p>
			{#if query}
				<button type="button" class="font-medium text-sky-400 hover:text-sky-300" onclick={() => (query = '')}>
					Clear search
				</button>
			{/if}
		</div>

		{#if filtered.length === 0}
			<div class="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center">
				<p class="font-medium text-slate-200">No teams match “{query}”.</p>
				<p class="mt-1 text-sm text-slate-400">Try a different name or abbreviation.</p>
			</div>
		{:else}
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{#each filtered as team (team.id)}
					<button
						type="button"
						class="group flex min-h-48 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-center shadow-sm transition hover:-translate-y-1 hover:border-sky-500/60 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-2 focus:ring-offset-slate-950"
						onclick={() => onselect(team)}
					>
						<div class="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-800 text-sm font-bold text-slate-300">
							{team.abbreviation}
							{#if team.logo}
								<img
									src={team.logo}
									alt="{team.name} logo"
									class="absolute inset-0 h-full w-full object-contain"
									loading="lazy"
									onerror={hideImage}
								/>
							{/if}
						</div>
						<h3 class="mt-4 text-lg font-semibold text-white">{team.name}</h3>
						<p class="mt-1 text-sm text-slate-400">{team.abbreviation}</p>
						<span class="mt-4 text-xs font-semibold uppercase tracking-wide text-sky-400 transition group-hover:text-sky-300">
							View roster →
						</span>
					</button>
				{/each}
			</div>
		{/if}
	{/if}
</section>
