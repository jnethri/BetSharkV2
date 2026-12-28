<script lang="ts">
	import type { PlayerPropAnalysis } from '../model';

	let {
		analysis,
		playerName,
		statLabel,
		line,
		loading,
		error,
		onretry
	}: {
		analysis: PlayerPropAnalysis | null;
		playerName: string;
		statLabel: string;
		line: number | null;
		loading: boolean;
		error: string;
		onretry: () => void;
	} = $props();

	const signalLabel = $derived(
		analysis?.signal === 'over'
			? 'Over lean'
			: analysis?.signal === 'under'
				? 'Under lean'
				: 'Pass / no clear edge'
	);

	function number(value: number | null): string {
		return value === null ? '—' : value.toFixed(1);
	}

	function signed(value: number | null): string {
		if (value === null) return '—';
		return `${value >= 0 ? '+' : ''}${value.toFixed(1)}`;
	}
</script>

<section class="mt-5 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5" aria-live="polite">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<p class="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">Player prop · historical signal</p>
			<h3 class="mt-1 text-lg font-bold text-white">{playerName || 'Select a player'}</h3>
			<p class="mt-1 text-sm text-slate-400">{statLabel} · manual line {line === null ? 'not entered' : number(line)}</p>
		</div>
		{#if analysis?.status === 'ready'}
			<span
				class="inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold {analysis.signal === 'over'
					? 'bg-emerald-400/15 text-emerald-300'
					: analysis.signal === 'under'
						? 'bg-sky-400/15 text-sky-300'
						: 'bg-slate-800 text-slate-300'}"
			>
				{signalLabel}
			</span>
		{/if}
	</div>

	{#if error}
		<div class="mt-4 rounded-xl border border-red-900/70 bg-red-950/30 p-3" role="alert">
			<p class="text-sm font-medium text-red-200">{error}</p>
			<button
				type="button"
				class="mt-2 min-h-10 rounded-lg bg-red-100 px-3 py-1.5 text-sm font-semibold text-red-950 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-red-300"
				onclick={onretry}
			>
				Retry game logs
			</button>
		</div>
	{/if}

	{#if loading}
		<div class="mt-4 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300" role="status">
			<span class="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" aria-hidden="true"></span>
			Loading this player’s recent game logs…
		</div>
	{:else if !error && (!playerName || line === null)}
		<p class="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">
			{playerName ? 'Enter a valid manual line to see the historical comparison.' : 'Choose a player and enter a manual line to see the historical comparison.'}
		</p>
	{/if}

	{#if analysis && !loading}
		{#if analysis.status === 'insufficient'}
			<div class="mt-4 rounded-xl border border-amber-900/60 bg-amber-950/20 p-4">
				<p class="font-semibold text-amber-200">Not enough history for a signal</p>
				<p class="mt-1 text-sm text-amber-100/80">{analysis.message}</p>
				<p class="mt-3 text-xs text-slate-400">
					{analysis.games} recent valid game{analysis.games === 1 ? '' : 's'} · {analysis.totalGames} total valid game{analysis.totalGames === 1 ? '' : 's'}
				</p>
			</div>
		{:else}
			<div class="mt-4 grid gap-3 sm:grid-cols-3">
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Historical projection</p>
					<p class="mt-1 text-2xl font-bold text-white">{number(analysis.projection)}</p>
					<p class="mt-1 text-xs text-slate-500">{statLabel.toLowerCase()}</p>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Your manual line</p>
					<p class="mt-1 text-2xl font-bold text-white">{number(analysis.line)}</p>
					<p class="mt-1 text-xs text-slate-500">Not an ESPN odds line</p>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Projection edge</p>
					<p class="mt-1 text-2xl font-bold {analysis.edge !== null && analysis.edge > 0 ? 'text-emerald-300' : analysis.edge !== null && analysis.edge < 0 ? 'text-sky-300' : 'text-white'}">
						{signed(analysis.edge)}
					</p>
					<p class="mt-1 text-xs text-slate-500">Projection minus line</p>
				</div>
			</div>

			<div class="mt-4 flex flex-wrap items-center gap-2 text-xs">
				<span class="rounded-full bg-slate-800 px-2.5 py-1 font-medium text-slate-300">
					Confidence: {analysis.confidence}
				</span>
				<span class="rounded-full bg-slate-800 px-2.5 py-1 text-slate-400">
					{analysis.games} recent valid game{analysis.games === 1 ? '' : 's'} · {analysis.totalGames} total
				</span>
				{#if analysis.typicalRange}
					<span class="rounded-full bg-slate-800 px-2.5 py-1 text-slate-400">
						Recent average ± 1 SD: {number(analysis.typicalRange.min)}–{number(analysis.typicalRange.max)}
					</span>
				{/if}
			</div>
			<p class="mt-2 text-xs text-slate-500">
				Confidence describes sample size and consistency, not a probability of winning. The range is descriptive, not a confidence interval.
			</p>

			<div class="mt-4 grid gap-3 sm:grid-cols-2">
				{#if analysis.matchup}
					<div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
						<p class="text-xs font-semibold uppercase tracking-wide text-slate-400">Opponent split</p>
						<p class="mt-1 text-sm font-medium text-slate-200">vs {analysis.matchup.opponent}</p>
						<p class="mt-1 text-xs text-slate-500">
							{analysis.matchup.games} game{analysis.matchup.games === 1 ? '' : 's'} ·
							{analysis.matchup.average === null ? 'no adjustment (needs 2)' : `${number(analysis.matchup.average)} average`}
						</p>
					</div>
				{/if}
				{#if analysis.venue}
					<div class="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
						<p class="text-xs font-semibold uppercase tracking-wide text-slate-400">Venue split</p>
						<p class="mt-1 text-sm font-medium capitalize text-slate-200">{analysis.venue.venue}</p>
						<p class="mt-1 text-xs text-slate-500">
							{analysis.venue.games} game{analysis.venue.games === 1 ? '' : 's'} ·
							{analysis.venue.average === null ? 'no adjustment (needs 3)' : `${number(analysis.venue.average)} average`}
						</p>
					</div>
				{/if}
			</div>

			{#if analysis.factors.length > 0}
				<div class="mt-4">
					<h4 class="text-sm font-semibold text-slate-200">Why this signal</h4>
					<ul class="mt-2 space-y-1.5 text-sm text-slate-400">
						{#each analysis.factors as factor}
							<li class="flex gap-2"><span class="text-sky-400" aria-hidden="true">•</span><span>{factor}</span></li>
						{/each}
					</ul>
				</div>
			{/if}
		{/if}
	{/if}
</section>
