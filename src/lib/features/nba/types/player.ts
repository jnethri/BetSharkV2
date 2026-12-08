/** NBA team summary as returned by the ESPN teams endpoint. */
export interface NBATeamSummary {
	id: number;
	name: string;
	abbreviation: string;
	logo: string;
}

/** NBA player from a team roster, normalized for display. */
export interface NBAPlayer {
	id: number;
	firstName: string;
	lastName: string;
	fullName: string;
	position: string;
	/** Display height as reported by ESPN, e.g. "6-6". */
	height: string;
	/** Display weight in pounds, e.g. "190". */
	weight: string;
	headshot: string | null;
	/** Sum of contracts for the current and future seasons (for sorting). */
	salary: number;
}

/** One finished game for a player, parsed from the ESPN gamelog. */
export interface NBAStatLine {
	/** Short game label for chart x axes, e.g. "12/5". */
	date: string;
	/** Unix ms of the game date, for chronological sorting. */
	timestamp: number;
	gameId: string;
	opponent: string;
	homeAway: 'home' | 'away';
	points: number;
	assists: number;
	rebounds: number;
	/** Field goals made. */
	fgs: number;
	/** Three-pointers made. */
	threes: number;
	steals: number;
	blocks: number;
	turnovers: number;
}
