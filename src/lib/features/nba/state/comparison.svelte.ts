import type { StatPoint } from '$lib/shared/types/sport';
import { fetchStatLines } from '../api/espn';
import {
	MAX_GAMES_SHOWN,
	NBA_STAT_OPTIONS,
	RECENT_GAMES,
	toStatPoints,
	type NBAStatKey,
	type NBAStatOption
} from '../stats';
import type { NBAPlayer, NBAStatLine } from '../types/player';

export const MAX_PANELS = 4;

export interface PanelEntry {
	player: NBAPlayer;
	/** Full season stat lines, oldest first. */
	statLines: NBAStatLine[];
}

function emptyPanels(): (PanelEntry | null)[] {
	return Array.from({ length: MAX_PANELS }, () => null);
}

/**
 * Singleton state for the player-comparison modal: which players occupy the
 * panels, which stat is charted, and separate-vs-combined view. All chart
 * data is *derived* from this state, so panels and the combined chart can
 * never drift out of sync.
 */
class Comparison {
	panels = $state<(PanelEntry | null)[]>(emptyPanels());
	statKey = $state<NBAStatKey>('points');
	combinedView = $state(false);
	/** How many of each player's most recent games are charted (1..MAX_GAMES_SHOWN). */
	gamesShown = $state(RECENT_GAMES);

	count = $derived(this.panels.filter(Boolean).length);
	isFull = $derived(this.count >= MAX_PANELS);
	canCollapseGames = $derived(this.gamesShown > 1);
	canExpandGames = $derived(this.gamesShown < MAX_GAMES_SHOWN);
	selectedStat: NBAStatOption = $derived(
		NBA_STAT_OPTIONS.find((s) => s.key === this.statKey) ?? NBA_STAT_OPTIONS[0]
	);

	/** Chart points for one panel's most recent games. */
	panelSeries(entry: PanelEntry): StatPoint[] {
		return toStatPoints(entry.statLines, this.selectedStat, this.gamesShown);
	}

	isSelected(playerId: number): boolean {
		return this.panels.some((panel) => panel?.player.id === playerId);
	}

	async add(player: NBAPlayer): Promise<void> {
		if (this.isSelected(player.id) || this.isFull) return;
		const index = this.panels.findIndex((panel) => panel === null);
		if (index === -1) return;

		// Reserve the panel synchronously (with empty data) so rapid clicks
		// can't claim the same slot before the fetch settles.
		this.panels[index] = { player, statLines: [] };
		try {
			const statLines = await fetchStatLines(player.id);
			const reserved = this.panels[index];
			if (reserved?.player.id === player.id) reserved.statLines = statLines;
		} catch (error) {
			console.error(`Failed to load game logs for ${player.fullName}`, error);
			this.remove(index);
		}
	}

	remove(index: number): void {
		this.panels[index] = null;
	}

	clear(): void {
		this.panels = emptyPanels();
	}

	setStat(key: NBAStatKey): void {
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

	/** Shared Y-axis maximum across all panels, rounded up to a multiple of 5. */
	yAxisMax = $derived.by(() => {
		let max = 0;
		for (const panel of this.panels) {
			if (!panel) continue;
			for (const point of this.panelSeries(panel)) {
				max = Math.max(max, point.y);
			}
		}
		return Math.max(10, Math.ceil(max / 5) * 5);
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

export const comparison = new Comparison();
