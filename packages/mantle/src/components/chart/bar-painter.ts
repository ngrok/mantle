import {
	barReveal,
	barThickness,
	MIN_VISIBLE_EXTENT,
	revealStack,
	stackedSegmentEdges,
} from "./bar-geometry.js";
import type { MarkHost, MarkPainter, YCoefficients } from "./mark-painter.js";
import type { PaintContext } from "./paint-backend.js";
import type { BarRect, HorizontalBarRect } from "./renderer.js";
import { BAR_GAP, drawBars, drawHorizontalBars } from "./renderer.js";
import { levelIndex } from "./levels.js";
import { bandStart } from "./scales.js";
import type { SeriesSpec, YAxisSide } from "./types.js";

/**
 * The paint of `BarChart.Bar`. Only that part imports this module, so a line
 * or an area chart ships none of this code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** The gap between the segments of a stack, in CSS pixels. */
const STACK_GAP = 1;

const EMPTY_SEGMENTS = { lower: null, upper: new Float64Array(0), progress: 1 } as const;

/** The pixel gap between bars in one band: `BAR_GAP` when roomy, 1 when tight, 0 when cramped. */
const barGap = ({ bandwidth, groupCount }: { bandwidth: number; groupCount: number }): number => {
	if (bandwidth >= 8 * groupCount) {
		return BAR_GAP;
	}
	if (bandwidth >= 3 * groupCount) {
		return 1;
	}
	return 0;
};

/**
 * The baseline-side boundary of one bar segment: the stacked lower boundary,
 * or the zero baseline when the chart does not stack. `computeStackBoundaries`
 * pairs its `NaN`s, so a defined upper implies a defined lower. The fallback
 * only keeps a torn column anchored at zero instead of at `NaN`.
 */
const segmentLower = (lower: Float64Array | null, index: number): number => {
	if (lower == null) {
		return 0;
	}
	const value = lower[index] ?? 0;
	return Number.isNaN(value) ? 0 : value;
};

const emptyBarRect = (): BarRect => ({
	x: 0,
	width: 0,
	baselineY: 0,
	valueY: 0,
	rounded: false,
});

const emptyHorizontalBarRect = (): HorizontalBarRect => ({
	y: 0,
	height: 0,
	baselineX: 0,
	valueX: 0,
	rounded: false,
});

/**
 * The pool a row's bar joins: its level on a series with levels, else the
 * one pool. Why the ingested column: a tween paints values between two
 * rows' states, and a bar that changed color partway would flicker.
 */
const poolOf = (spec: SeriesSpec, column: Float64Array | undefined, index: number): number =>
	spec.levels == null || column == null ? 0 : levelIndex(spec.levels, column[index] ?? 0);

/** Make the bar painter of one engine. */
const createBarPainter = (host: MarkHost): MarkPainter => {
	/**
	 * Bar rects reused across series and frames. A tween repaints every bar on
	 * every frame, and a fresh object per bar is garbage at frame rate.
	 */
	const barRects: BarRect[][] = [];
	const horizontalBarRects: HorizontalBarRect[][] = [];
	/** How many rects of each pool the series in hand fills. */
	const counts: number[] = [];

	/**
	 * The fill of each pool: the level's color, or the series fill. A
	 * decorative chart paints every level in the series' neutral fill.
	 */
	const poolFill = (spec: SeriesSpec, pool: number): string => {
		const colors = host.colors();
		const level = spec.levels?.[pool];
		if (level != null && colors != null && !host.decorative()) {
			return colors.resolve(level.color);
		}
		return colors?.barFills.get(spec.dataKey) ?? colors?.series.get(spec.dataKey) ?? "currentColor";
	};

	/** Reset the pool counts for a series of `poolCount` pools. */
	const resetCounts = (poolCount: number): void => {
		counts.length = poolCount;
		counts.fill(0);
	};

	/**
	 * Each bar series' boundaries and the enter progress still to apply. A
	 * stacked chart that is still entering re-stacks its revealed shares, so
	 * each column grows as one bar; its segments then carry no progress of
	 * their own. `paintBars` skips a series of another mark.
	 */
	const barSegments = (
		specs: readonly SeriesSpec[],
	): Array<{ lower: Float64Array | null; upper: Float64Array; progress: number }> => {
		const progresses = specs.map((spec) => host.enterProgress(spec.dataKey));
		if (host.stack() == null) {
			return specs.map((spec, seriesIndex) => ({
				lower: null,
				upper: host.paintedValues(spec, "value", seriesIndex),
				progress: progresses[seriesIndex] ?? 1,
			}));
		}
		const lower = specs.map((spec, seriesIndex) => host.paintedValues(spec, "lower", seriesIndex));
		const upper = specs.map((spec, seriesIndex) => host.paintedValues(spec, "upper", seriesIndex));
		// Why bars alone: a line that enters leaves the piles where they are.
		if (
			progresses.every(
				(progress, seriesIndex) => progress >= 1 || specs[seriesIndex]?.mark !== "bar",
			)
		) {
			return specs.map((_, seriesIndex) => ({
				lower: lower[seriesIndex] ?? null,
				upper: upper[seriesIndex] ?? new Float64Array(0),
				progress: 1,
			}));
		}
		const count = host.rowCount();
		const revealed = revealStack({
			lower,
			upper,
			reveal: (seriesIndex, index) =>
				barReveal({ progress: progresses[seriesIndex] ?? 1, index, count }),
			count,
		});
		return specs.map((_, seriesIndex) => ({
			lower: revealed.lower[seriesIndex] ?? null,
			upper: revealed.upper[seriesIndex] ?? new Float64Array(0),
			progress: 1,
		}));
	};

	/**
	 * The series that wears each column's rounded cap, for each pile of a
	 * stack: the outermost segment that paints at least `MIN_VISIBLE_EXTENT`,
	 * or `-1`. Why this frame's boundaries: a tween that takes the top segment
	 * to zero moves the cap only once that segment stops painting, and a
	 * sliver too thin to see never takes it. The buffers live across frames.
	 */
	let positiveCaps = new Int32Array(0);
	let negativeCaps = new Int32Array(0);
	const findCaps = (
		specs: readonly SeriesSpec[],
		segments: ReadonlyArray<{ lower: Float64Array | null; upper: Float64Array }>,
		rowCount: number,
		toPixelOf: (spec: SeriesSpec) => (value: number) => number,
	): void => {
		if (positiveCaps.length < rowCount) {
			positiveCaps = new Int32Array(rowCount);
			negativeCaps = new Int32Array(rowCount);
		}
		positiveCaps.fill(-1, 0, rowCount);
		negativeCaps.fill(-1, 0, rowCount);
		specs.forEach((spec, seriesIndex) => {
			if (spec.mark !== "bar") {
				return;
			}
			const { lower, upper } = segments[seriesIndex] ?? EMPTY_SEGMENTS;
			const toPixel = toPixelOf(spec);
			for (let index = 0; index < rowCount; index++) {
				const upperValue = upper[index] ?? Number.NaN;
				const lowerValue = segmentLower(lower, index);
				// Series ascend, so the last visible writer is the outermost segment.
				if (Math.abs(toPixel(upperValue) - toPixel(lowerValue)) >= MIN_VISIBLE_EXTENT) {
					(lowerValue < 0 ? negativeCaps : positiveCaps)[index] = seriesIndex;
				}
			}
		});
	};

	/** Whether a painted segment wears its column's rounded cap. */
	const wearsCap = (
		stacked: boolean,
		seriesIndex: number,
		index: number,
		lowerValue: number,
	): boolean => !stacked || (lowerValue < 0 ? negativeCaps : positiveCaps)[index] === seriesIndex;

	/**
	 * Paint the slots of a composed `BarChart.EmptySlot` through the paint it
	 * registered, so a chart without the part ships none of that code.
	 */
	const paintEmptySlots = (
		ctx: PaintContext,
		specs: readonly SeriesSpec[],
		segments: ReadonlyArray<{ upper: Float64Array }>,
		slots: { across: number; baseline: number; horizontal: boolean },
	): void => {
		const layout = host.bandLayout();
		const colors = host.colors();
		const emptySlot = host.emptySlot();
		if (emptySlot == null || layout == null || colors == null) {
			return;
		}
		emptySlot.paint(ctx, {
			...slots,
			// A row where a line or an area has a value is a reading, not an empty slot.
			// Why the raw column on a scaled axis: its plot holds `NaN` for a `0`,
			// which is a reading.
			segments: specs.map((spec, seriesIndex) =>
				spec.mark === "bar" && !host.scaled(spec.yAxis)
					? (segments[seriesIndex] ?? EMPTY_SEGMENTS)
					: { upper: host.columnOf(spec.dataKey) ?? EMPTY_SEGMENTS.upper },
			),
			layout,
			plot: host.plot(),
			rowCount: host.rowCount(),
			// Why the reference color: the outline is the one mark that tells no
			// reading from 0, so it needs 3:1 on the card, as a reference line
			// does. A decorative chart is no reading, so it paints its one fill.
			color: host.decorative()
				? (colors.series.get(specs[0]?.dataKey ?? "") ?? colors.chrome.reference)
				: colors.chrome.reference,
		});
	};

	const paintBars = (
		ctx: PaintContext,
		specs: readonly SeriesSpec[],
		yCos: YCoefficients,
	): void => {
		const layout = host.bandLayout();
		const colors = host.colors();
		const rowCount = host.rowCount();
		if (layout == null || colors == null || rowCount === 0 || specs.length === 0) {
			return;
		}
		const stacked = host.stack() != null;
		// A line or an area takes no group slot. A chart whose bars all left
		// keeps one, so a composed empty slot still has a width.
		const groupCount = stacked
			? 1
			: Math.max(1, specs.filter((spec) => spec.mark === "bar").length);
		const gap = barGap({ bandwidth: layout.bandwidth, groupCount });
		const slotWidth = (layout.bandwidth - gap * (groupCount - 1)) / groupCount;
		const barWidth = barThickness({ step: layout.step, slot: slotWidth });
		const toPixels = {
			left: (value: number): number => value * yCos.left.k + yCos.left.b,
			right: (value: number): number => value * yCos.right.k + yCos.right.b,
		};
		const stackGap = stacked ? STACK_GAP : 0;
		// The y axis the bars grow on: the first bar's, else the left one.
		const barSide: YAxisSide = specs.find((spec) => spec.mark === "bar")?.yAxis ?? "left";

		const segments = barSegments(specs);
		if (stacked) {
			findCaps(specs, segments, rowCount, (spec) => toPixels[spec.yAxis]);
		}
		paintEmptySlots(ctx, specs, segments, {
			across: (groupCount - 1) * (slotWidth + gap) + barWidth,
			baseline: toPixels[barSide](0),
			horizontal: false,
		});
		// The group slot of each bar series: a line or an area takes none.
		let slot = -1;
		specs.forEach((spec, seriesIndex) => {
			if (spec.mark !== "bar") {
				return;
			}
			slot += 1;
			const { lower, upper, progress } = segments[seriesIndex] ?? EMPTY_SEGMENTS;
			const toPixel = toPixels[spec.yAxis];
			const column = spec.levels == null ? undefined : host.columnOf(spec.dataKey);
			const poolCount = spec.levels?.length ?? 1;
			resetCounts(poolCount);
			for (let index = 0; index < rowCount; index++) {
				const upperValue = upper[index] ?? Number.NaN;
				if (Number.isNaN(upperValue)) {
					continue;
				}
				const lowerValue = segmentLower(lower, index);
				const slotStart = stacked
					? bandStart(layout, index) + (layout.bandwidth - barWidth) / 2
					: bandStart(layout, index) +
						(layout.bandwidth - (slotWidth * groupCount + gap * (groupCount - 1))) / 2 +
						slot * (slotWidth + gap) +
						(slotWidth - barWidth) / 2;
				const edges = stackedSegmentEdges({
					lower: lowerValue,
					upper: upperValue,
					toPixel,
					reveal: barReveal({ progress, index, count: rowCount }),
					gap: stackGap,
				});
				const pool = poolOf(spec, column, index);
				const rects = (barRects[pool] ??= []);
				const count = counts[pool] ?? 0;
				const rect = rects[count] ?? emptyBarRect();
				rects[count] = rect;
				counts[pool] = count + 1;
				rect.x = slotStart;
				rect.width = barWidth;
				rect.baselineY = edges.baseline;
				rect.valueY = edges.value;
				rect.rounded = wearsCap(stacked, seriesIndex, index, lowerValue);
			}
			// Textured series paint with their cached pattern; a missing pattern
			// (solid texture, or tile rasterization unavailable) falls back to the
			// solid series color so bars never vanish. Why a draw for each pool:
			// one fill for each level keeps the draw calls to the level count.
			for (let pool = 0; pool < poolCount; pool++) {
				drawBars(ctx, {
					fill: poolFill(spec, pool),
					rects: barRects[pool] ?? [],
					count: counts[pool] ?? 0,
				});
			}
		});
	};

	/**
	 * The `paintBars` mirror for `orientation="horizontal"`: categories band
	 * down the y axis and values run along x from a left baseline. The slot
	 * math is identical with x and y swapped: group slots stack down the band,
	 * bar thickness is a y extent, and the reveal grows rightward from the value
	 * baseline.
	 */
	const paintHorizontalBars = (ctx: PaintContext, specs: readonly SeriesSpec[]): void => {
		const layout = host.bandLayout();
		const colors = host.colors();
		const rowCount = host.rowCount();
		if (layout == null || colors == null || rowCount === 0 || specs.length === 0) {
			return;
		}
		const valueCo = host.valueCoefficients();
		const stacked = host.stack() != null;
		const groupCount = stacked ? 1 : specs.length;
		const gap = barGap({ bandwidth: layout.bandwidth, groupCount });
		const slotHeight = (layout.bandwidth - gap * (groupCount - 1)) / groupCount;
		const barHeight = barThickness({ step: layout.step, slot: slotHeight });
		const toPixel = (value: number): number => value * valueCo.k + valueCo.b;
		const stackGap = stacked ? STACK_GAP : 0;

		const segments = barSegments(specs);
		if (stacked) {
			findCaps(specs, segments, rowCount, () => toPixel);
		}
		paintEmptySlots(ctx, specs, segments, {
			across: (groupCount - 1) * (slotHeight + gap) + barHeight,
			baseline: toPixel(0),
			horizontal: true,
		});
		specs.forEach((spec, seriesIndex) => {
			const { lower, upper, progress } = segments[seriesIndex] ?? EMPTY_SEGMENTS;
			const column = spec.levels == null ? undefined : host.columnOf(spec.dataKey);
			const poolCount = spec.levels?.length ?? 1;
			resetCounts(poolCount);
			for (let index = 0; index < rowCount; index++) {
				const upperValue = upper[index] ?? Number.NaN;
				if (Number.isNaN(upperValue)) {
					continue;
				}
				const lowerValue = segmentLower(lower, index);
				const slotStart = stacked
					? bandStart(layout, index) + (layout.bandwidth - barHeight) / 2
					: bandStart(layout, index) +
						(layout.bandwidth - (slotHeight * groupCount + gap * (groupCount - 1))) / 2 +
						seriesIndex * (slotHeight + gap) +
						(slotHeight - barHeight) / 2;
				const edges = stackedSegmentEdges({
					lower: lowerValue,
					upper: upperValue,
					toPixel,
					reveal: barReveal({ progress, index, count: rowCount }),
					gap: stackGap,
				});
				const pool = poolOf(spec, column, index);
				const rects = (horizontalBarRects[pool] ??= []);
				const count = counts[pool] ?? 0;
				const rect = rects[count] ?? emptyHorizontalBarRect();
				rects[count] = rect;
				counts[pool] = count + 1;
				rect.y = slotStart;
				rect.height = barHeight;
				rect.baselineX = edges.baseline;
				rect.valueX = edges.value;
				rect.rounded = wearsCap(stacked, seriesIndex, index, lowerValue);
			}
			for (let pool = 0; pool < poolCount; pool++) {
				drawHorizontalBars(ctx, {
					fill: poolFill(spec, pool),
					rects: horizontalBarRects[pool] ?? [],
					count: counts[pool] ?? 0,
				});
			}
		});
	};

	return {
		paint: (ctx, _mark, yCos) => {
			const specs = host.specs();
			if (host.horizontal()) {
				paintHorizontalBars(ctx, specs);
			} else {
				paintBars(ctx, specs, yCos);
			}
		},
	};
};

export {
	//,
	createBarPainter,
};
