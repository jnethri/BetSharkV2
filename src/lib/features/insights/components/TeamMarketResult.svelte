<script lang="ts">
	import type { TeamMarketAnalysis } from '../model';
	import type { TeamMarket } from '../smartBets.svelte';

	let {
		analysis,
		teamName,
		market,
		line,
		opponentName,
		loading,
		error,
		retryLabel = 'Retry opponent history',
		onretry
	}: {
		analysis: TeamMarketAnalysis | null;
		teamName: string;
		market: TeamMarket;
		line: number | null;
		opponentName: string;
		loading: boolean;
		error: string;
		retryLabel?: string;
		onretry: () => void;
	} = $props();

	const signalLabel = $derived(
		analysis?.signal === 'cover'
			? 'Cover lean'
			: analysis?.signal === 'no-cover'
				? 'No-cover lean'
				: analysis?.signal === 'over'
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
			<p class="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">Team market · historical signal</p>
			<h3 class="mt-1 text-lg font-bold text-white">{teamName || 'Select a team'}</h3>
			<p class="mt-1 text-sm text-slate-400">
				{market === 'spread' ? 'Spread' : 'Total'} · manual line {line === null ? 'not entered' : number(line)}
				· {opponentName ? `vs ${opponentName}` : 'form-only projection'}
			</p>
		</div>
		{#if analysis?.status === 'ready'}
			<span
				class="inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold {analysis.signal === 'cover' || analysis.signal === 'over'
					? 'bg-emerald-400/15 text-emerald-300'
					: analysis.signal === 'no-cover' || analysis.signal === 'under'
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
				{retryLabel}
			</button>
		</div>
	{/if}

	{#if loading}
		<div class="mt-4 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300" role="status">
			<span class="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" aria-hidden="true"></span>
			Loading historical team data…
		</div>
	{:else if line === null}
		<p class="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 text-sm text-slate-400">
			Enter a valid manual line to see the historical comparison.
		</p>
	{/if}

	{#if analysis && !loading}
		{#if analysis.status === 'insufficient'}
			<div class="mt-4 rounded-xl border border-amber-900/60 bg-amber-950/20 p-4">
				<p class="font-semibold text-amber-200">Not enough history for a signal</p>
				<p class="mt-1 text-sm text-amber-100/80">{analysis.message}</p>
				<p class="mt-3 text-xs text-slate-400">
					{analysis.games} recent team game{analysis.games === 1 ? '' : 's'} · {analysis.opponentGames} opponent game{analysis.opponentGames === 1 ? '' : 's'}
				</p>
			</div>
		{:else}
			<div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Projected team score</p>
					<p class="mt-1 text-2xl font-bold text-white">{number(analysis.projectedTeamScore)}</p>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Projected opponent score</p>
					<p class="mt-1 text-2xl font-bold text-white">{number(analysis.projectedOpponentScore)}</p>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">{market === 'spread' ? 'Projected margin' : 'Projected total'}</p>
					<p class="mt-1 text-2xl font-bold text-white">{number(analysis.projection)}</p>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
					<p class="text-xs text-slate-400">Projection edge</p>
					<p class="mt-1 text-2xl font-bold {analysis.edge !== null && analysis.edge > 0 ? 'text-emerald-300' : analysis.edge !== null && analysis.edge < 0 ? 'text-sky-300' : 'text-white'}">
						{signed(analysis.edge)}
					</p>
					<p class="mt-1 text-xs text-slate-500">{market === 'spread' ? 'Margin plus signed line' : 'Total minus line'}</p>
				</div>
			</div>

			<div class="mt-4 flex flex-wrap items-center gap-2 text-xs">
				<span class="rounded-full bg-slate-800 px-2.5 py-1 font-medium text-slate-300">Confidence: {analysis.confidence}</span>
				<span class="rounded-full bg-slate-800 px-2.5 py-1 text-slate-400">
					{analysis.games} recent team games · {analysis.opponentGames} opponent games
				</span>
				{#if analysis.typicalRange}
					<span class="rounded-full bg-slate-800 px-2.5 py-1 text-slate-400">
						Recent {market === 'spread' ? 'margin' : 'total'} ± 1 SD: {number(analysis.typicalRange.min)}–{number(analysis.typicalRange.max)}
					</span>
				{/if}
			</div>
			<p class="mt-2 text-xs text-slate-500">
				Confidence describes sample size and consistency, not a probability of winning. No implied win probability is calculated.
			</p>

			<div class="mt-4 grid gap-4 lg:grid-cols-2">
				<div>
					<h4 class="text-sm font-semibold text-slate-200">Why this signal</h4>
					<ul class="mt-2 space-y-1.5 text-sm text-slate-400">
						{#each analysis.factors as factor}
							<li class="flex gap-2"><span class="text-sky-400" aria-hidden="true">•</span><span>{factor}</span></li>
						{/each}
					</ul>
				</div>
				{#if analysis.notes.length > 0}
					<div>
						<h4 class="text-sm font-semibold text-slate-200">Context and fallbacks</h4>
						<ul class="mt-2 space-y-1.5 text-sm text-slate-400">
							{#each analysis.notes as note}
								<li class="flex gap-2"><span class="text-amber-400" aria-hidden="true">•</span><span>{note}</span></li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}
	{/if}
</section>
