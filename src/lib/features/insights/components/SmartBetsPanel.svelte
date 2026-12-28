<script lang="ts">
	import { analyzePlayerProp, analyzeTeamMarket } from '../model';
	import type { SmartBets, SmartBetMode, TeamMarket } from '../smartBets.svelte';
	import type { TeamSummary, UpcomingGame } from '../../compare/types';
	import PlayerPropResult from './PlayerPropResult.svelte';
	import TeamMarketResult from './TeamMarketResult.svelte';

	let { smartBets, team }: { smartBets: SmartBets; team: TeamSummary } = $props();

	function parseLine(value: string): number | null {
		if (!value.trim()) return null;
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}

	function formatDate(timestamp: number): string {
		return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	function gameLabel(game: UpcomingGame): string {
		const venue = game.neutralSite
			? 'neutral site'
			: game.homeAway === 'unknown'
				? 'venue unknown'
				: game.homeAway;
		return `${formatDate(game.timestamp)} · ${game.opponent} · ${venue}`;
	}

	function choosePlayer(event: Event) {
		const value = (event.currentTarget as HTMLSelectElement).value;
		const playerId = value ? Number(value) : null;
		smartBets.selectPlayer(playerId);
		if (playerId !== null) void smartBets.loadPlayerLogs();
	}

	function chooseTeamGame(event: Event) {
		const gameId = (event.currentTarget as HTMLSelectElement).value;
		smartBets.selectTeamUpcoming(gameId);
		if (gameId) void smartBets.loadOpponentSchedule();
	}

	const playerLine = $derived(parseLine(smartBets.playerLine));
	const teamLine = $derived(parseLine(smartBets.teamLine));
	const playerAnalysis = $derived.by(() => {
		if (
			!smartBets.selectedPlayer ||
			playerLine === null ||
			smartBets.playerLoading ||
			smartBets.playerError ||
			(smartBets.playerUpcomingGameId &&
				(smartBets.scheduleLoading || smartBets.scheduleError))
		) {
			return null;
		}
		return analyzePlayerProp(smartBets.statLines, smartBets.selectedStat, playerLine, {
			opponent: smartBets.playerUpcoming?.opponent,
			venue: smartBets.playerVenue
		});
	});
	const teamAnalysis = $derived.by(() => {
		if (
			!smartBets.team ||
			teamLine === null ||
			(smartBets.teamUpcomingGameId &&
				(smartBets.scheduleLoading ||
					smartBets.scheduleError ||
					smartBets.opponentLoading))
		) {
			return null;
		}
		return analyzeTeamMarket(
			smartBets.schedule.completed,
			smartBets.opponentError ? [] : smartBets.opponentGames,
			{
				market: smartBets.market,
				line: teamLine,
				opponentId: smartBets.teamUpcoming?.opponentId ?? null,
				venue: smartBets.teamVenue
			}
		);
	});

	function setMode(mode: SmartBetMode) {
		smartBets.mode = mode;
	}
</script>

<section class="mb-6 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/80 shadow-xl shadow-slate-950/20" aria-labelledby="smart-bets-title">
	<div class="border-b border-slate-800 bg-gradient-to-r from-slate-900 to-slate-950 p-5 sm:p-6">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
			<div>
				<p class="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">Real-data insights</p>
				<h2 id="smart-bets-title" class="mt-1 text-2xl font-bold tracking-tight text-white">Smart Bets</h2>
				<p class="mt-2 max-w-2xl text-sm text-slate-400">
					Explainable historical signals for {team.name}. Lines are entered manually; no odds, injuries, or future performance are inferred.
				</p>
			</div>
			<span class="inline-flex w-fit rounded-full border border-amber-700/60 bg-amber-950/30 px-3 py-1 text-xs font-semibold text-amber-200">
				Historical signal · not a pick
			</span>
		</div>

		<div class="mt-5 flex w-fit rounded-xl border border-slate-700 bg-slate-950 p-1" role="group" aria-label="Smart Bets market type">
			<button
				type="button"
				class="min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-400 {smartBets.mode === 'player' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}"
				aria-pressed={smartBets.mode === 'player'}
				onclick={() => setMode('player')}
			>
				Player props
			</button>
			<button
				type="button"
				class="min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-400 {smartBets.mode === 'team' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}"
				aria-pressed={smartBets.mode === 'team'}
				onclick={() => setMode('team')}
			>
				Team markets
			</button>
		</div>
	</div>

	<div class="p-4 sm:p-6">
		<div class="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<p class="text-sm font-semibold text-slate-200">Upcoming-game context</p>
				<p class="mt-1 text-xs text-slate-500" role="status">
					{#if smartBets.scheduleLoading}
						Loading schedule…
					{:else if smartBets.scheduleError}
						Schedule unavailable
					{:else if smartBets.schedule.upcoming.length === 0}
						No upcoming games found; recent form only
					{:else}
						{smartBets.schedule.upcoming.length} upcoming game{smartBets.schedule.upcoming.length === 1 ? '' : 's'} available
					{/if}
				</p>
			</div>
			<button
				type="button"
				class="min-h-10 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:opacity-50"
				disabled={smartBets.scheduleLoading}
				onclick={() => void smartBets.loadSchedule(true)}
			>
				Refresh schedule
			</button>
		</div>
		{#if smartBets.scheduleError}
			<div class="mt-3 rounded-xl border border-red-900/70 bg-red-950/30 p-3" role="alert">
				<p class="text-sm font-medium text-red-200">{smartBets.scheduleError}</p>
				<button type="button" class="mt-2 min-h-10 rounded-lg bg-red-100 px-3 py-1.5 text-sm font-semibold text-red-950 hover:bg-white focus:outline-none focus:ring-2 focus:ring-red-300" onclick={() => void smartBets.loadSchedule()}>
					Retry schedule
				</button>
			</div>
		{/if}

		{#if smartBets.mode === 'player'}
			<div class="mt-5 grid gap-4 lg:grid-cols-2">
				<div>
					<label for="smart-player" class="mb-2 block text-sm font-medium text-slate-300">Player</label>
					<select
						id="smart-player"
						value={smartBets.playerId ?? ''}
						onchange={choosePlayer}
						disabled={smartBets.rosterLoading || smartBets.players.length === 0}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-50"
					>
						<option value="">Select a player</option>
						{#each smartBets.players as player (player.id)}
							<option value={player.id}>{player.fullName} · {player.position || '—'}</option>
						{/each}
					</select>
					{#if smartBets.rosterLoading}
						<p class="mt-2 text-xs text-slate-500" role="status">Loading roster…</p>
					{:else if smartBets.rosterError}
						<div class="mt-2 rounded-lg border border-red-900/70 bg-red-950/30 p-3" role="alert">
							<p class="text-xs text-red-200">{smartBets.rosterError}</p>
							<button type="button" class="mt-2 min-h-9 rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-950 hover:bg-white" onclick={() => void smartBets.loadRoster()}>Retry roster</button>
						</div>
					{:else if smartBets.players.length === 0}
						<p class="mt-2 text-xs text-slate-500">No players are available for this team.</p>
					{/if}
				</div>
				<div>
					<label for="smart-stat" class="mb-2 block text-sm font-medium text-slate-300">Statistic</label>
					<select
						id="smart-stat"
						value={smartBets.statKey}
						onchange={(event) => smartBets.selectStat((event.currentTarget as HTMLSelectElement).value)}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
					>
						{#each smartBets.sport.stats as stat (stat.key)}
							<option value={stat.key}>{stat.label}</option>
						{/each}
					</select>
				</div>
				<div>
					<label for="smart-player-line" class="mb-2 block text-sm font-medium text-slate-300">Manual {smartBets.selectedStat.label} line</label>
					<input
						id="smart-player-line"
						type="number"
						step="any"
						value={smartBets.playerLine}
						oninput={(event) => (smartBets.playerLine = (event.currentTarget as HTMLInputElement).value)}
						placeholder="e.g. 24.5"
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
					/>
					<p class="mt-2 text-xs text-slate-500">Not an ESPN odds line.</p>
				</div>
				<div>
					<label for="smart-player-game" class="mb-2 block text-sm font-medium text-slate-300">Opponent and venue context</label>
					<select
						id="smart-player-game"
						value={smartBets.playerUpcomingGameId}
						onchange={(event) => smartBets.selectPlayerUpcoming((event.currentTarget as HTMLSelectElement).value)}
						disabled={smartBets.scheduleLoading || smartBets.schedule.upcoming.length === 0}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-50"
					>
						<option value="">No opponent / venue adjustment</option>
						{#each smartBets.schedule.upcoming as game (game.gameId)}
							<option value={game.gameId}>{gameLabel(game)}</option>
						{/each}
					</select>
					{#if smartBets.playerUpcoming}
						<p class="mt-2 text-xs text-slate-500">
							Upcoming context: {smartBets.playerUpcoming.venue || 'venue not reported'}{smartBets.playerUpcoming.neutralSite ? ' · neutral site' : ''}. This does not change the historical sample.
						</p>
					{/if}
				</div>
			</div>
			<PlayerPropResult
				analysis={playerAnalysis}
				playerName={smartBets.selectedPlayer?.fullName ?? ''}
				statLabel={smartBets.selectedStat.label}
				line={playerLine}
				loading={smartBets.playerLoading || smartBets.scheduleLoading}
				error={smartBets.playerError}
				onretry={() => void smartBets.loadPlayerLogs()}
			/>
		{:else}
			<div class="mt-5 grid gap-4 lg:grid-cols-2">
				<div>
					<label for="smart-market" class="mb-2 block text-sm font-medium text-slate-300">Market</label>
					<select
						id="smart-market"
						value={smartBets.market}
						onchange={(event) => smartBets.setMarket((event.currentTarget as HTMLSelectElement).value as TeamMarket)}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
					>
						<option value="spread">Spread · selected team perspective</option>
						<option value="total">Total · combined score</option>
					</select>
				</div>
				<div>
					<label for="smart-team-line" class="mb-2 block text-sm font-medium text-slate-300">Manual {smartBets.market} line</label>
					<input
						id="smart-team-line"
						type="number"
						step="any"
						value={smartBets.teamLine}
						oninput={(event) => (smartBets.teamLine = (event.currentTarget as HTMLInputElement).value)}
						placeholder={smartBets.market === 'spread' ? 'e.g. -3.5' : 'e.g. 218.5'}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
					/>
					<p class="mt-2 text-xs text-slate-500">Spreads use the selected team’s signed line.</p>
				</div>
				<div class="lg:col-span-2">
					<label for="smart-team-game" class="mb-2 block text-sm font-medium text-slate-300">Opponent and venue context</label>
					<select
						id="smart-team-game"
						value={smartBets.teamUpcomingGameId}
						onchange={chooseTeamGame}
						disabled={smartBets.scheduleLoading || smartBets.schedule.upcoming.length === 0}
						class="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-50"
					>
						<option value="">No opponent · form-only projection</option>
						{#each smartBets.schedule.upcoming as game (game.gameId)}
							<option value={game.gameId}>{gameLabel(game)}</option>
						{/each}
					</select>
					{#if smartBets.teamUpcoming}
						<p class="mt-2 text-xs text-slate-500">
							Upcoming context: {smartBets.teamUpcoming.venue || 'venue not reported'}{smartBets.teamUpcoming.neutralSite ? ' · neutral site' : ''}. Opponent history is loaded separately.
						</p>
					{/if}
				</div>
			</div>

			{#if smartBets.teamUpcoming && smartBets.opponentLoading}
				<p class="mt-4 text-sm text-slate-400" role="status">Loading opponent history…</p>
			{:else if smartBets.teamUpcoming && smartBets.opponentGames && !smartBets.opponentError}
				<p class="mt-4 text-xs text-slate-500">{smartBets.opponentGames.length} completed opponent games available for the form adjustment.</p>
			{/if}

			<TeamMarketResult
				analysis={teamAnalysis}
				teamName={team.name}
				market={smartBets.market}
				line={teamLine}
				opponentName={smartBets.teamUpcoming?.opponent ?? ''}
				loading={smartBets.opponentLoading || smartBets.scheduleLoading}
				error={smartBets.opponentError}
				onretry={() => void smartBets.loadOpponentSchedule(true)}
			/>
		{/if}
	</div>
</section>
