import type { DecimatedColumns } from "./decimate.js";
import { decimateColumns } from "./decimate.js";
import type { MarkHost, MarkPainter, YCoefficients } from "./mark-painter.js";
import type { PaintContext } from "./paint-backend.js";
import {
	drawAreaPath,
	drawDecimatedArea,
	drawDecimatedLine,
	drawLinePath,
	drawMarkers,
	LINE_WIDTH,
	MARKER_RADIUS,
	MARKER_RING,
	POINT_SHAPE_EXTENTS,
} from "./renderer.js";
import { bandCenter, linearCoefficients } from "./scales.js";
import { farEnd } from "./stack.js";
import type { SeriesMark } from "./types.js";
import { easeOutStrong } from "./tween.js";

/**
 * The paint of `LineChart.Line` and `AreaChart.Area`, with the decimation of
 * a dense series. Only those parts import this module, so a bar chart ships
 * none of this code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** A zero-baseline stand-in for the lower boundary of an unstacked area. */
const zeroColumns = (columnCount: number): DecimatedColumns => {
	const zeros = new Float64Array(columnCount);
	return {
		columnCount,
		hasData: new Uint8Array(columnCount).fill(1),
		minValue: zeros,
		maxValue: zeros,
		inValue: zeros,
		outValue: zeros,
	};
};

// Why the tolerance: a projection of a fixed end, such as a large or a log
// value, lands a hair outside the plot. A value past that end gets no dot.
const inPlotHeight = (y: number, plot: { top: number; height: number }): boolean =>
	y >= plot.top - 1e-3 && y <= plot.top + plot.height + 1e-3;

/** Make the line and area painter of one engine. */
const createLinePainter = (host: MarkHost): MarkPainter => {
	const decimationCache = new Map<string, { key: string; columns: DecimatedColumns }>();
	/** `0..rowCount-1`, the index list of a line or area that does not connect nulls. */
	let allIndexes: number[] = [];
	/** The zero lower envelope of an unstacked decimated area, per column count. */
	let zero: DecimatedColumns | null = null;

	/** The last defined row of each series, by `dataKey`, for the column and the x window it was found in. */
	const lastDefined = new Map<
		string,
		{ values: Float64Array; first: number; last: number; index: number | null }
	>();

	/**
	 * The last row in the x window that has a value. Why the cache: a long run
	 * of empty rows at the end would cost a scan on each frame of a glide. Why
	 * a tween's buffer can key it: each ingest clears it, and a value tween
	 * snaps each gap on its first tick, so no row gains or loses a value later.
	 */
	const lastDefinedIndex = (dataKey: string, values: Float64Array): number | null => {
		const [first, last] = host.xWindow() ?? [0, host.rowCount() - 1];
		const cached = lastDefined.get(dataKey);
		if (
			cached != null &&
			cached.values === values &&
			cached.first === first &&
			cached.last === last
		) {
			return cached.index;
		}
		let index: number | null = null;
		for (let row = last; row >= first; row--) {
			if (!Number.isNaN(values[row] ?? Number.NaN)) {
				index = row;
				break;
			}
		}
		lastDefined.set(dataKey, { values, first, last, index });
		return index;
	};

	/** `0..count-1`, built once per row count and shared by every series and frame. */
	const allIndexesUpTo = (count: number): readonly number[] => {
		if (allIndexes.length !== count) {
			allIndexes = Array.from({ length: count }, (_unused, index) => index);
		}
		return allIndexes;
	};

	/**
	 * The rows from `first` to `last` that `keep` keeps (all rows when `keep` is
	 * `null`), and two kept rows past each end that are not duplicates, at the
	 * same x and value as the row before. Why the neighbors: a curve reads them
	 * for its slope at the window edge. Why no duplicates: a curve skips a
	 * duplicate point, and a duplicate would take the place of a neighbor.
	 */
	const windowIndexes = (
		[first, last]: readonly [number, number],
		values: Float64Array,
		keep: ((index: number) => boolean) | null,
	): number[] => {
		const xs = host.xs();
		const rowCount = host.rowCount();
		const neighbors = (from: number, step: -1 | 1): number[] => {
			const found: number[] = [];
			for (let index = from; index >= 0 && index < rowCount && found.length < 2; index += step) {
				const previous = found.at(-1);
				const duplicate =
					previous != null && xs[index] === xs[previous] && values[index] === values[previous];
				if ((keep == null || keep(index)) && !duplicate) {
					found.push(index);
				}
			}
			return found;
		};
		const indexes = neighbors(first - 1, -1).toReversed();
		for (let index = first; index <= last; index++) {
			if (keep == null || keep(index)) {
				indexes.push(index);
			}
		}
		return [...indexes, ...neighbors(last + 1, 1)];
	};

	const decimatedFor = (
		cacheKey: string,
		values: Float64Array,
		columnCount: number,
	): DecimatedColumns => {
		// Cache in data space keyed by (x domain, device-pixel width): y-domain
		// tweens remap through fresh coefficients without re-running the O(n)
		// accumulator.
		const domain = host.xDomain();
		const key = `${domain[0] ?? 0}:${domain[1] ?? 1}:${columnCount}`;
		const cached = decimationCache.get(cacheKey);
		if (cached != null && cached.key === key) {
			return cached.columns;
		}
		const range: [number, number] = [domain[0] ?? 0, domain[1] ?? 1];
		const co = linearCoefficients(range, [0, columnCount]);
		// Why the window: a row just past a fixed end floors into the last column and paints a spike there.
		const [startIndex, endIndex] = host.xWindow() ?? [0, host.rowCount() - 1];
		const columns = decimateColumns({
			xs: host.xs(),
			values,
			startIndex,
			endIndex,
			positionK: co.k,
			positionB: co.b,
			columnCount,
		});
		decimationCache.set(cacheKey, { key, columns });
		return columns;
	};

	/** Paint the series of one mark, `"line"` or `"area"`, and skip the rest. */
	const paint = (ctx: PaintContext, mark: SeriesMark, yCos: YCoefficients): void => {
		const colors = host.colors();
		const rowCount = host.rowCount();
		if (colors == null || rowCount === 0) {
			return;
		}
		const xCo = host.xCoefficients();
		const layout = host.bandLayout();
		const xs = host.xs();
		const plot = host.plot();
		const xAt = (index: number): number =>
			layout != null ? bandCenter(layout, index) : (xs[index] ?? 0) * xCo.k + xCo.b;

		host.specs().forEach((spec, seriesIndex) => {
			if (spec.mark !== mark) {
				return;
			}
			const color = colors.series.get(spec.dataKey) ?? "currentColor";
			const reveal = easeOutStrong(host.enterProgress(spec.dataKey));
			const yCo = yCos[spec.yAxis];
			// Why a clip of the plot and half the stroke: a chart with no ticks pads
			// its plot only for the end dot, so a value past a fixed end stays out of it.
			const half = LINE_WIDTH / 2;
			ctx.save();
			ctx.beginPath();
			ctx.rect(
				plot.left - half,
				plot.top - half,
				// Why no half stroke at a zero reveal: a reveal held at zero shows nothing.
				reveal < 1 ? plot.width * reveal + (reveal > 0 ? half : 0) : plot.width + half * 2,
				plot.height + 1 + half * 2,
			);
			ctx.clip();
			/**
			 * Paint markers outside the stroke's clip, so a marker at the plot edge
			 * stays whole in the inset. Why the reach: a marker shows whole once the
			 * reveal reaches its center.
			 */
			const paintMarkers = (
				points: Pick<Parameters<typeof drawMarkers>[1], "indexes" | "xAt" | "yAt" | "definedAt">,
			): void => {
				if (reveal <= 0) {
					return;
				}
				ctx.save();
				if (reveal < 1) {
					const reach = POINT_SHAPE_EXTENTS[spec.shape] * MARKER_RADIUS + MARKER_RING / 2;
					ctx.beginPath();
					ctx.rect(0, 0, plot.left + plot.width * reveal + reach, host.cssHeight());
					ctx.clip();
				}
				drawMarkers(ctx, { color, surface: colors.chrome.surface, shape: spec.shape, ...points });
				ctx.restore();
			};
			/**
			 * Mark the last row in the x window that has a value, for
			 * `markers="last"`. A negative band of a stack ends at its lower
			 * boundary. A decimated stroke places each row through the x domain,
			 * so its dot does too.
			 */
			const markLast = (options: {
				upper: Float64Array;
				lower: Float64Array | null;
				decimated: boolean;
			}): void => {
				if (spec.markers !== "last") {
					return;
				}
				const { upper, lower, decimated } = options;
				const index = lastDefinedIndex(spec.dataKey, upper);
				if (index == null) {
					return;
				}
				const value = lower == null ? (upper[index] ?? 0) : farEnd(upper, lower, index);
				const y = value * yCo.k + yCo.b;
				// Why: a value past a fixed end has no line to end, so it gets no dot.
				// Why no x test: the row is in the x window, and its dot can glide in from the edge.
				if (!inPlotHeight(y, plot)) {
					return;
				}
				paintMarkers({
					indexes: [index],
					xAt: decimated ? () => (xs[index] ?? 0) * xCo.k + xCo.b : xAt,
					yAt: () => y,
					definedAt: () => true,
				});
			};
			if (host.decimated()) {
				const dpr = host.dpr();
				const columnCount = Math.max(1, Math.round(plot.width * dpr));
				const columnToX = (column: number): number => plot.left + (column + 0.5) / dpr;
				// Why only an area: a line never joins a stack.
				const stacks = mark === "area" && host.stacks(spec);
				const upperValues = host.paintedValues(spec, stacks ? "upper" : "value", seriesIndex);
				const upper = decimatedFor(
					`${spec.dataKey}:${mark === "area" ? "upper" : "value"}`,
					upperValues,
					columnCount,
				);
				if (mark === "line") {
					drawDecimatedLine(ctx, {
						color,
						columns: upper,
						columnToX,
						valueK: yCo.k,
						valueB: yCo.b,
						lineStyle: spec.lineStyle,
					});
				} else {
					let lower = stacks
						? decimatedFor(
								`${spec.dataKey}:lower`,
								host.paintedValues(spec, "lower", seriesIndex),
								columnCount,
							)
						: null;
					if (lower == null) {
						if (zero?.columnCount !== columnCount) {
							zero = zeroColumns(columnCount);
						}
						lower = zero;
					}
					drawDecimatedArea(ctx, {
						color,
						lowerColumns: lower,
						upperColumns: upper,
						columnToX,
						valueK: yCo.k,
						valueB: yCo.b,
					});
				}
				ctx.restore();
				markLast({
					upper: upperValues,
					lower: stacks ? host.paintedValues(spec, "lower", seriesIndex) : null,
					decimated: true,
				});
				return;
			}
			const stacks = host.stacks(spec);
			const upper = host.paintedValues(spec, stacks ? "upper" : "value", seriesIndex);
			const lower = stacks ? host.paintedValues(spec, "lower", seriesIndex) : null;
			const definedAt = (index: number): boolean => !Number.isNaN(upper[index] ?? Number.NaN);
			// connectNulls joins across gaps by drawing only the finite indexes;
			// without it, NaN indexes stay in the list and defined() breaks the path.
			const window = host.xWindow();
			let indexes: readonly number[];
			if (window != null) {
				indexes = windowIndexes(window, upper, spec.connectNulls ? definedAt : null);
			} else {
				indexes = spec.connectNulls ? host.definedIndexes(upper) : allIndexesUpTo(rowCount);
			}
			const yAt = (index: number): number => (upper[index] ?? 0) * yCo.k + yCo.b;
			if (mark === "area") {
				const y0At =
					lower == null
						? (): number => 0 * yCo.k + yCo.b
						: (index: number): number => (lower[index] ?? 0) * yCo.k + yCo.b;
				drawAreaPath(ctx, {
					color,
					curve: spec.curve,
					indexes,
					xAt,
					y0At,
					y1At: yAt,
					definedAt,
				});
			} else {
				drawLinePath(ctx, {
					color,
					curve: spec.curve,
					indexes,
					xAt,
					yAt,
					definedAt,
					lineStyle: spec.lineStyle,
				});
			}
			ctx.restore();
			if (mark === "line" && spec.markers === true && plot.width / host.visibleRowCount() >= 12) {
				// Why the window and the plot test: the clip lets a marker into the
				// padding, so a row the stroke keeps past the x window, or a value past
				// a fixed y end, gets no dot. An epoch projection rounds, so x uses rows.
				paintMarkers({
					indexes,
					xAt,
					yAt,
					definedAt: (index) =>
						definedAt(index) &&
						(window == null || (index >= window[0] && index <= window[1])) &&
						inPlotHeight(yAt(index), plot),
				});
			}
			markLast({
				upper,
				lower,
				decimated: false,
			});
		});
	};

	return {
		paint,
		// Why at ingest only: the cache key holds the x domain and the column
		// count, so a resize or a ratio change misses it without a clear.
		reset: () => {
			decimationCache.clear();
			lastDefined.clear();
		},
	};
};

export {
	//,
	createLinePainter,
};
