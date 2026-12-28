import { fetchRoster, fetchStatLines, fetchTeamSchedule } from '../compare/espn';
import type {
	Player,
	SportConfig,
	StatDef,
	StatLine,
	TeamGame,
	TeamSchedule,
	TeamSummary,
	UpcomingGame
} from '../compare/types';
import type { VenueFilter } from './model';

export type SmartBetMode = 'player' | 'team';
export type TeamMarket = 'spread' | 'total';

const emptySchedule = (): TeamSchedule => ({ completed: [], upcoming: [] });

/**
 * Smart Bets state is keyed by sport. A team change invalidates every pending
 * request before any new data is installed, so a late response cannot put a
 * previous team's players, lines, or schedule into the current view.
 */
export class SmartBets {
	readonly sport!: SportConfig;

	team = $state<TeamSummary | null>(null);
	mode = $state<SmartBetMode>('player');

	players = $state<Player[]>([]);
	rosterLoading = $state(false);
	rosterError = $state('');
	playerId = $state<number | null>(null);
	statKey = $state<string>();
	statLines = $state<StatLine[]>([]);
	playerLoading = $state(false);
	playerError = $state('');
	playerLine = $state('');
	playerUpcomingGameId = $state('');
	playerVenue = $state<VenueFilter>('any');

	schedule = $state<TeamSchedule>(emptySchedule());
	scheduleLoading = $state(false);
	scheduleError = $state('');
	teamUpcomingGameId = $state('');
	teamVenue = $state<VenueFilter>('any');
	market = $state<TeamMarket>('spread');
	teamLine = $state('');
	opponentGames = $state<TeamGame[] | null>(null);
	opponentLoading = $state(false);
	opponentError = $state('');

	selectedPlayer: Player | null = $derived(
		this.players.find((player) => player.id === this.playerId) ?? null
	);
	selectedStat: StatDef = $derived(
		this.sport.stats.find((stat) => stat.key === this.statKey) ?? this.sport.stats[0]
	);
	playerUpcoming: UpcomingGame | null = $derived(
		this.schedule.upcoming.find((game) => game.gameId === this.playerUpcomingGameId) ?? null
	);
	teamUpcoming: UpcomingGame | null = $derived(
		this.schedule.upcoming.find((game) => game.gameId === this.teamUpcomingGameId) ?? null
	);

	private requestSequence = 0;
	private rosterRequest = 0;
	private scheduleRequest = 0;
	private playerRequest = 0;
	private opponentRequest = 0;

	constructor(sport: SportConfig) {
		this.sport = sport;
		this.statKey = sport.stats[0]?.key ?? '';
	}

	/** Reset team-specific inputs while retaining this sport's store. */
	selectTeam(team: TeamSummary): void {
		this.invalidateTeamRequests();
		this.team = team;
		this.mode = 'player';
		this.players = [];
		this.rosterLoading = false;
		this.rosterError = '';
		this.playerId = null;
		this.statKey = this.sport.stats[0]?.key ?? '';
		this.statLines = [];
		this.playerLoading = false;
		this.playerError = '';
		this.playerLine = '';
		this.playerUpcomingGameId = '';
		this.playerVenue = 'any';
		this.schedule = emptySchedule();
		this.scheduleLoading = false;
		this.scheduleError = '';
		this.teamUpcomingGameId = '';
		this.teamVenue = 'any';
		this.market = 'spread';
		this.teamLine = '';
		this.opponentGames = null;
		this.opponentLoading = false;
		this.opponentError = '';
	}

	clearTeam(): void {
		this.invalidateTeamRequests();
		this.team = null;
		this.mode = 'player';
		this.players = [];
		this.playerId = null;
		this.statKey = this.sport.stats[0]?.key ?? '';
		this.statLines = [];
		this.schedule = emptySchedule();
		this.opponentGames = null;
		this.playerLine = '';
		this.teamLine = '';
		this.playerUpcomingGameId = '';
		this.teamUpcomingGameId = '';
		this.playerVenue = 'any';
		this.teamVenue = 'any';
		this.market = 'spread';
		this.rosterLoading = false;
		this.scheduleLoading = false;
		this.playerLoading = false;
		this.opponentLoading = false;
		this.rosterError = '';
		this.scheduleError = '';
		this.playerError = '';
		this.opponentError = '';
	}

	private invalidateTeamRequests(): void {
		const request = ++this.requestSequence;
		this.rosterRequest = request;
		this.scheduleRequest = request;
		this.playerRequest = request;
		this.opponentRequest = request;
	}

	async loadRoster(): Promise<void> {
		const team = this.team;
		if (!team) return;
		const sport = this.sport;
		const request = ++this.requestSequence;
		this.rosterRequest = request;
		this.rosterLoading = true;
		this.rosterError = '';
		try {
			const players = await fetchRoster(sport, team.id);
			if (
				this.rosterRequest !== request ||
				this.team?.id !== team.id ||
				this.sport.id !== sport.id
			) {
				return;
			}
			this.players = players;
			if (this.playerId === null && players.length > 0) {
				this.playerId = players[0].id;
				void this.loadPlayerLogs();
			}
		} catch (error) {
			if (this.rosterRequest !== request || this.team?.id !== team.id) return;
			this.rosterError = 'The roster couldn’t be loaded. Please try again.';
			console.error(`Failed to load Smart Bets roster for ${team.name}`, error);
		} finally {
			if (this.rosterRequest === request && this.team?.id === team.id) {
				this.rosterLoading = false;
			}
		}
	}

	async loadSchedule(refresh = false): Promise<void> {
		const team = this.team;
		if (!team) return;
		const sport = this.sport;
		const request = ++this.requestSequence;
		this.scheduleRequest = request;
		this.scheduleLoading = true;
		this.scheduleError = '';
		// A refreshed schedule can change the selected game or its venue. Drop
		// any opponent request/data tied to the previous schedule immediately.
		this.opponentRequest = request;
		this.opponentGames = null;
		this.opponentLoading = false;
		this.opponentError = '';
		try {
			const schedule = await fetchTeamSchedule(sport, team.id, refresh);
			if (
				this.scheduleRequest !== request ||
				this.team?.id !== team.id ||
				this.sport.id !== sport.id
			) {
				return;
			}
			this.schedule = schedule;
			const playerGame = schedule.upcoming.find(
				(game) => game.gameId === this.playerUpcomingGameId
			);
			if (this.playerUpcomingGameId) {
				if (playerGame) {
					this.playerVenue = venueForGame(playerGame);
				} else {
					this.playerUpcomingGameId = '';
					this.playerVenue = 'any';
				}
			}
			const teamGame = schedule.upcoming.find(
				(game) => game.gameId === this.teamUpcomingGameId
			);
			if (this.teamUpcomingGameId && !teamGame) {
				this.teamUpcomingGameId = '';
				this.teamVenue = 'any';
				this.opponentGames = null;
			} else if (teamGame) {
				this.teamVenue = venueForGame(teamGame);
				// Only reload history for the game that is still selected. A
				// schedule refresh must not resurrect a previous opponent request.
				void this.loadOpponentSchedule(refresh);
			}
		} catch (error) {
			if (this.scheduleRequest !== request || this.team?.id !== team.id) return;
			this.scheduleError = 'The team schedule couldn’t be loaded. Please try again.';
			// Do not apply stale upcoming-game context after a failed refresh.
			this.playerUpcomingGameId = '';
			this.playerVenue = 'any';
			this.teamUpcomingGameId = '';
			this.teamVenue = 'any';
			this.opponentGames = null;
			this.opponentLoading = false;
			this.opponentError = '';
			console.error(`Failed to load Smart Bets schedule for ${team.name}`, error);
		} finally {
			if (this.scheduleRequest === request && this.team?.id === team.id) {
				this.scheduleLoading = false;
			}
		}
	}

	selectPlayer(playerId: number | null): void {
		if (this.playerId === playerId) return;
		this.playerRequest = ++this.requestSequence;
		this.playerId = playerId;
		this.statLines = [];
		this.playerLoading = false;
		this.playerLine = '';
		this.playerError = '';
	}

	selectStat(statKey: string): void {
		if (this.statKey === statKey) return;
		this.statKey = statKey;
		// A line for points is not a meaningful line for yards or another stat.
		this.playerLine = '';
	}

	async loadPlayerLogs(): Promise<void> {
		const playerId = this.playerId;
		if (playerId === null) {
			this.playerRequest = ++this.requestSequence;
			this.statLines = [];
			this.playerLoading = false;
			return;
		}
		const sport = this.sport;
		const request = ++this.requestSequence;
		this.playerRequest = request;
		this.playerLoading = true;
		this.playerError = '';
		try {
			const statLines = await fetchStatLines(sport, playerId);
			if (
				this.playerRequest !== request ||
				this.playerId !== playerId ||
				this.sport.id !== sport.id
			) {
				return;
			}
			this.statLines = statLines;
		} catch (error) {
			if (this.playerRequest !== request || this.playerId !== playerId) return;
			// Keep the selected player and any existing lines visible on retry.
			this.playerError = 'Game logs couldn’t be loaded. Please try again.';
			console.error(`Failed to load Smart Bets game logs for player ${playerId}`, error);
		} finally {
			if (this.playerRequest === request && this.playerId === playerId) {
				this.playerLoading = false;
			}
		}
	}

	selectPlayerUpcoming(gameId: string): void {
		this.playerUpcomingGameId = gameId;
		const game = this.schedule.upcoming.find((entry) => entry.gameId === gameId);
		this.playerVenue = venueForGame(game);
	}

	selectTeamUpcoming(gameId: string): void {
		this.opponentRequest = ++this.requestSequence;
		this.teamUpcomingGameId = gameId;
		const game = this.schedule.upcoming.find((entry) => entry.gameId === gameId);
		this.teamVenue = venueForGame(game);
		this.opponentGames = null;
		this.opponentLoading = false;
		this.opponentError = '';
	}

	async loadOpponentSchedule(refresh = false): Promise<void> {
		const team = this.team;
		const game = this.teamUpcoming;
		if (!team || !game) {
			this.opponentRequest = ++this.requestSequence;
			this.opponentGames = null;
			this.opponentLoading = false;
			this.opponentError = '';
			return;
		}
		const sport = this.sport;
		const opponentId = game.opponentId;
		const gameId = game.gameId;
		const request = ++this.requestSequence;
		this.opponentRequest = request;
		this.opponentLoading = true;
		this.opponentError = '';
		this.opponentGames = null;
		try {
			const schedule = await fetchTeamSchedule(sport, opponentId, refresh);
			if (
				this.opponentRequest !== request ||
				this.team?.id !== team.id ||
				this.teamUpcomingGameId !== gameId ||
				this.teamUpcoming?.opponentId !== opponentId ||
				this.sport.id !== sport.id
			) {
				return;
			}
			this.opponentGames = schedule.completed;
		} catch (error) {
			if (
				this.opponentRequest !== request ||
				this.team?.id !== team.id ||
				this.teamUpcomingGameId !== gameId
			) {
				return;
			}
			// The model can still provide an explicitly labelled form-only fallback.
			this.opponentGames = [];
			this.opponentError = 'Opponent history couldn’t be loaded; the form-only fallback will be used.';
			console.error(`Failed to load opponent schedule for ${game.opponent}`, error);
		} finally {
			if (
				this.opponentRequest === request &&
				this.team?.id === team.id &&
				this.teamUpcomingGameId === gameId
			) {
				this.opponentLoading = false;
			}
		}
	}

	setMarket(market: TeamMarket): void {
		if (this.market === market) return;
		this.market = market;
		// Spread and total lines have different meanings.
		this.teamLine = '';
	}
}

function venueForGame(game: UpcomingGame | undefined): VenueFilter {
	if (!game || game.neutralSite || game.homeAway === 'unknown') return 'any';
	return game.homeAway;
}

const stores = new Map<string, SmartBets>();

export function getSmartBets(sport: SportConfig): SmartBets {
	let store = stores.get(sport.id);
	if (!store) {
		store = new SmartBets(sport);
		stores.set(sport.id, store);
	}
	return store;
}
