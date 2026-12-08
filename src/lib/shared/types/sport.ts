/** A single chartable stat a sport exposes (e.g. points, assists). */
export interface SportOption {
	key: string;
	label: string;
}

/** One point on a chart: game label on the x axis, stat value on the y axis. */
export interface StatPoint {
	x: string;
	y: number;
}

/** Metadata describing a sport the app supports or plans to support. */
export interface SportFeature {
	id: string;
	name: string;
	/** False until the sport's data layer is implemented. */
	available: boolean;
	statOptions: readonly SportOption[];
}
