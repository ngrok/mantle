import type { PaintContext } from "./paint-backend.js";
import { LINE_WIDTH } from "./renderer.js";

/**
 * The fit and paint of `ScatterPlot.TrendLine`. Only that part imports this
 * module, so a scatter plot that does not compose it ships none of this code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** The fit a trend line draws: `"linear"` is an ordinary least-squares line. */
type TrendFit = "linear";

/** The two ends of a fitted line, in plotted units. */
type TrendSegment = { x0: number; y0: number; x1: number; y1: number };

/** What the scatter view passes for one trend line in one paint. */
type TrendLineInput = {
	/** The x position of each row, ascending, in plotted units. */
	xs: Float64Array;
	/** The series' painted values, in plotted units. `NaN` is a gap. */
	values: Float64Array;
	/** The rows of the series that hold a value, ascending. */
	indexes: readonly number[];
	/** Map a plotted x to a CSS pixel. */
	xAt: (x: number) => number;
	/** Map a plotted y to a CSS pixel. */
	yAt: (y: number) => number;
	color: string;
};

/**
 * The least-squares line through the points of one series, from its lowest x
 * to its highest x. Returns `null` for fewer than two points or for points
 * that all share one x, which have no slope.
 *
 * Why offsets from the first point and two passes: x can hold epoch
 * milliseconds, and a sum of raw epochs passes 2^53 and drops whole
 * milliseconds from the mean.
 */
const fitLinear = ({
	xs,
	values,
	indexes,
}: Pick<TrendLineInput, "xs" | "values" | "indexes">): TrendSegment | null => {
	let origin = Number.NaN;
	for (const index of indexes) {
		origin = xs[index] ?? Number.NaN;
		if (!Number.isNaN(origin)) {
			break;
		}
	}
	let count = 0;
	let sumX = 0;
	let sumY = 0;
	let minX = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	for (const index of indexes) {
		const x = xs[index] ?? Number.NaN;
		const y = values[index] ?? Number.NaN;
		// Why the check: a row with no observation holds `NaN`.
		if (Number.isNaN(x) || Number.isNaN(y)) {
			continue;
		}
		count += 1;
		sumX += x - origin;
		sumY += y;
		minX = Math.min(minX, x);
		maxX = Math.max(maxX, x);
	}
	if (count < 2 || minX === maxX) {
		return null;
	}
	const meanX = origin + sumX / count;
	const meanY = sumY / count;
	let sumXX = 0;
	let sumXY = 0;
	for (const index of indexes) {
		const x = xs[index] ?? Number.NaN;
		const y = values[index] ?? Number.NaN;
		if (Number.isNaN(x) || Number.isNaN(y)) {
			continue;
		}
		sumXX += (x - meanX) * (x - meanX);
		sumXY += (x - meanX) * (y - meanY);
	}
	const slope = sumXY / sumXX;
	return {
		x0: minX,
		y0: meanY + slope * (minX - meanX),
		x1: maxX,
		y1: meanY + slope * (maxX - meanX),
	};
};

/** Stroke the least-squares line of one series in its color, at the width of a line series. */
const paintLinearTrend = (ctx: PaintContext, input: TrendLineInput): void => {
	const segment = fitLinear(input);
	if (segment == null) {
		return;
	}
	ctx.strokeStyle = input.color;
	ctx.lineWidth = LINE_WIDTH;
	ctx.lineCap = "round";
	ctx.beginPath();
	ctx.moveTo(input.xAt(segment.x0), input.yAt(segment.y0));
	ctx.lineTo(input.xAt(segment.x1), input.yAt(segment.y1));
	ctx.stroke();
};

/** The paint of each fit. */
const TREND_PAINTS = {
	linear: paintLinearTrend,
} as const satisfies Record<TrendFit, (ctx: PaintContext, input: TrendLineInput) => void>;

export type {
	//,
	TrendFit,
	TrendLineInput,
};
export {
	//,
	fitLinear,
	TREND_PAINTS,
};
