import { fetchStatLines } from './espn';
import type { AxisRange, Player, SportConfig, StatDef, StatLine, StatPoint } from './types';
import { MAX_GAMES_SHOWN, RECENT_GAMES, toStatPoints } from './stats';

export const MAX_PANELS = 4;

export interface PanelEntry {
	player: Player;
	/** Full season stat lines, oldest first. */
	statLines: StatLine[];
	loading: boolean;
	/** A retryable message, or an empty string when the request succeeded. */
	error: string;
}

function emptyPanels(): (PanelEntry | null)[] {
	return Array.from({ length: MAX_PANELS }, () => null);
}

/**
 * State for one sport's player-comparison modal: which players occupy the
 * panels, which stat is charted, the games window and separate-vs-combined
 * view. All chart data is *derived* from this state, so panels and the
 * combined chart can never drift out of sync.
 */
export class Comparison {
	// Assigned in the constructor; $derived fields evaluate lazily, after it runs.
	readonly sport!: SportConfig;

	panels = $state<(PanelEntry | null)[]>(emptyPanels());
	statKey = $state<string>();
	combinedView = $state(false);
	/** How many of each player's most recent games are charted (1..MAX_GAMES_SHOWN). */
	gamesShown = $state(RECENT_GAMES);

	// Request IDs are deliberately not reactive. They only guard async work;
	// removing, replacing, or clearing a panel invalidates its pending request.
	private panelRequests = Array.from({ length: MAX_PANELS }, () => 0);
	private requestSequence = 0;

	constructor(sport: SportConfig) {
		this.sport = sport;
		this.statKey = sport.stats[0]?.key ?? '';
	}

	count = $derived(this.panels.filter(Boolean).length);
	isFull = $derived(this.count >= MAX_PANELS);
	canCollapseGames = $derived(this.gamesShown > 1);
	canExpandGames = $derived(this.gamesShown < MAX_GAMES_SHOWN);
	selectedStat: StatDef = $derived(
		this.sport.stats.find((s) => s.key === this.statKey) ?? this.sport.stats[0]
	);

	/** Chart points for one panel's most recent games. */
	panelSeries(entry: PanelEntry): StatPoint[] {
		return toStatPoints(entry.statLines, this.selectedStat, this.gamesShown);
	}

	isSelected(playerId: number): boolean {
		return this.panels.some((panel) => panel?.player.id === playerId);
	}

	private async loadPanel(index: number, player: Player): Promise<void> {
		const request = ++this.requestSequence;
		this.panelRequests[index] = request;

		const entry = this.panels[index];
		if (entry) {
			entry.loading = true;
			entry.error = '';
		}

		try {
			const statLines = await fetchStatLines(this.sport, player.id);
			if (this.panelRequests[index] !== request) return;
			const current = this.panels[index];
			if (current?.player.id !== player.id) return;
			current.statLines = statLines;
			current.loading = false;
			current.error = '';
		} catch (error) {
			// A late failure must not overwrite a newer request or remove the
			// player from the comparison. Keep the selected panel retryable.
			if (this.panelRequests[index] !== request) return;
			const current = this.panels[index];
			if (current?.player.id !== player.id) return;
			current.loading = false;
			current.error = 'Game logs couldn’t be loaded. Please try again.';
			console.error(`Failed to load game logs for ${player.fullName}`, error);
		}
	}

	async add(player: Player): Promise<void> {
		if (this.isSelected(player.id) || this.isFull) return;
		const index = this.panels.findIndex((panel) => panel === null);
		if (index === -1) return;

		// Reserve the panel synchronously (with empty data) so rapid clicks
		// can't claim the same slot before the fetch settles.
		this.panels[index] = { player, statLines: [], loading: true, error: '' };
		await this.loadPanel(index, player);
	}

	async retry(index: number): Promise<void> {
		const entry = this.panels[index];
		if (!entry) return;
		await this.loadPanel(index, entry.player);
	}

	remove(index: number): void {
		// Invalidate the request before clearing the slot so a late response
		// cannot populate a different player that takes this panel later.
		this.panelRequests[index] = ++this.requestSequence;
		this.panels[index] = null;
	}

	clear(): void {
		this.requestSequence += 1;
		this.panelRequests = Array.from({ length: MAX_PANELS }, () => this.requestSequence);
		this.panels = emptyPanels();
	}

	setStat(key: string): void {
		this.statKey = key;
	}

	toggleView(): void {
		this.combinedView = !this.combinedView;
	}

	collapseGames(): void {
		this.gamesShown = Math.max(1, this.gamesShown - 1);
	}

	expandGames(): void {
		this.gamesShown = Math.min(MAX_GAMES_SHOWN, this.gamesShown + 1);
	}

	/** Shared Y-axis bounds across all panels, rounded to multiples of 5
	 *  (min stays <= 0 so negative stats like NHL +/- render correctly). */
	yAxisRange = $derived.by((): AxisRange => {
		let min = 0;
		let max = 0;
		for (const panel of this.panels) {
			if (!panel) continue;
			for (const point of this.panelSeries(panel)) {
				if (point.y === null) continue;
				min = Math.min(min, point.y);
				max = Math.max(max, point.y);
			}
		}
		return {
			min: Math.floor(Math.min(0, min) / 5) * 5,
			max: Math.max(10, Math.ceil(max / 5) * 5)
		};
	});

	/** Union of the shown games across panels, oldest first. */
	combinedDates = $derived.by(() => {
		const byDate = new Map<string, number>();
		for (const panel of this.panels) {
			if (!panel) continue;
			for (const line of panel.statLines.slice(-this.gamesShown)) {
				byDate.set(line.date, line.timestamp);
			}
		}
		return [...byDate.entries()].sort((a, b) => a[1] - b[1]).map(([date]) => date);
	});

	/** One series per panel, aligned to `combinedDates` (null = no game that day). */
	combinedSeries = $derived(
		this.panels
			.filter((panel): panel is PanelEntry => panel !== null)
			.map((panel) => {
				const byDate = new Map(
					toStatPoints(panel.statLines, this.selectedStat, this.gamesShown).map((point) => [
						point.x,
						point.y
					])
				);
				return {
					name: panel.player.fullName,
					data: this.combinedDates.map((date) => byDate.get(date) ?? null)
				};
			})
	);
}

// One store per sport, created on first use, so switching leagues never
// mixes rosters or comparison panels across sports.
const stores = new Map<string, Comparison>();

export function getComparison(sport: SportConfig): Comparison {
	let store = stores.get(sport.id);
	if (!store) {
		store = new Comparison(sport);
		stores.set(sport.id, store);
	}
	return store;
}
