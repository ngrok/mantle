import type {
	ScaledAxes,
	ScaledAxesHost,
	SeriesSpec,
	YAxisSide,
	YDomain,
	YScalePlot,
} from "./types.js";

/**
 * The engine code of a y axis with a `YScale`, such as `logScale`: it plots
 * the columns at ingest, keys a scale change, and glides each mark from the
 * old scale to the new one. A `YScale` brings it as its `engine`, so a chart
 * that never sets a scale ships none of this code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

const AUTO_DOMAIN: YDomain = ["auto", "auto"];

const SIDES = ["left", "right"] as const;

/** The state one ingest reads from before it plots the new columns. */
type Previous = {
	keys: string[];
	plots: Record<YAxisSide, YScalePlot | null>;
	sides: ReadonlyMap<string, YAxisSide>;
	before: Record<YAxisSide, { k: number; b: number }> | null;
};

const NO_PREVIOUS: Previous = {
	keys: ["", ""],
	plots: { left: null, right: null },
	sides: new Map(),
	before: null,
};

/** Make the scaled-axes state of one engine. */
const createScaledAxes = (host: ScaledAxesHost): ScaledAxes => {
	const plots: Record<YAxisSide, YScalePlot | null> = { left: null, right: null };
	/** The scale inputs the last ingest read, so a change plots the columns again. */
	let scaleKey = "|";
	/** The state an ingest reads before it plots the new columns. */
	let previous: Previous = NO_PREVIOUS;

	/** The scale and the domain of each scaled axis: the inputs of `plotColumns`. */
	const scaleInputs = (): string => {
		// Why the domain only with a scale: a linear axis re-aims its domain with no ingest.
		const { left, right } = host.yAxes();
		return [left, right]
			.map((axis) => (axis?.scale == null ? "" : `${axis.scale.name} ${axis.domain?.join()}`))
			.join("|");
	};

	return {
		plots,
		changed: () => scaleInputs() !== scaleKey,
		beforeIngest: (previousSpecs) => {
			const key = scaleInputs();
			const previousKey = scaleKey;
			scaleKey = key;
			const previousPlots = { ...plots };
			// Why the old maps: a new scale, or a log floor that new data moves, moves
			// each mark, so it glides from where it painted before.
			previous = {
				keys: previousKey.split("|"),
				plots: previousPlots,
				sides: new Map(previousSpecs.map((spec) => [spec.dataKey, spec.yAxis])),
				before:
					host.animates() &&
					(key !== previousKey || previousPlots.left != null || previousPlots.right != null)
						? { left: host.valueScale("left"), right: host.valueScale("right") }
						: null,
			};
		},
		plotColumns: (specs) => {
			const yAxes = host.yAxes();
			const columns = host.columns();
			// Why no copy: a chart back on linear axes paints the raw columns.
			let painted = columns;
			for (const side of SIDES) {
				// Why every column: the plot keeps the indexes; it reads only the side's columns.
				const plot = (plots[side] =
					yAxes[side]?.scale?.plot(
						columns.filter((_, index) => specs[index]?.yAxis === side),
						yAxes[side]?.domain ?? AUTO_DOMAIN,
					) ?? null);
				if (plot != null) {
					let at = 0;
					painted = painted.map((column, index) =>
						specs[index]?.yAxis === side ? (plot.columns[at++] ?? column) : column,
					);
				}
			}
			return painted;
		},
		afterIngest: (specs) => {
			const keys = scaleKey.split("|");
			const { sides } = previous;
			// Why `toPlot(1)`: it is the plot's origin, which an automatic log floor moves with the data.
			const [left = false, right = false] = SIDES.map(
				(side, index) =>
					keys[index] !== previous.keys[index] ||
					previous.plots[side]?.toPlot(1) !== plots[side]?.toPlot(1) ||
					specs.some(
						(spec: SeriesSpec) =>
							(spec.yAxis === side || sides.get(spec.dataKey) === side) &&
							sides.has(spec.dataKey) &&
							sides.get(spec.dataKey) !== spec.yAxis &&
							(previous.plots[side] != null || plots[side] != null),
					),
			);
			const { before } = previous;
			if (before != null && (left || right)) {
				// Start each value tween of a new scale at the pixel its mark painted at
				// under the old one, and jump the domains to the new scale. The marks
				// then glide to their new places, and the axis labels never read a
				// domain that is part linear and part log.
				host.jumpDomains();
				for (const spec of specs) {
					const tween = host.valueTween(`${spec.dataKey}:value`);
					// Why the old side: a series that moves paints in its old side's units.
					const from = before[sides.get(spec.dataKey) ?? spec.yAxis];
					const to = host.valueScale(spec.yAxis);
					if (tween != null && to.k !== 0) {
						const start = tween.values().map((value) => (value * from.k + from.b - to.b) / to.k);
						tween.retarget(start, { duration: 0, now: 0 });
					}
				}
			}
			// Why: the old plots hold full columns, and an idle chart must not keep them.
			previous = NO_PREVIOUS;
			return [left, right];
		},
	};
};

export {
	//,
	createScaledAxes,
};
