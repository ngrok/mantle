"use client";

import type { ReactElement } from "react";
import { createElement, useId, useLayoutEffect, useMemo } from "react";
import invariant from "tiny-invariant";
import type {
	BarTexture,
	CurveKind,
	GridLines,
	LineStyle,
	PointShape,
	PointSize,
	SeriesColor,
	SeriesMark,
	SeriesSpec,
	XDomain,
	XTickContext,
	XValue,
	YAxisSide,
	YDomain,
	YScale,
	YTickContext,
} from "./types.js";
import { ChartAxisContext, useChartContext } from "./context.js";
import type { MarkPainterFactory } from "./mark-painter.js";
import type { ChartStore } from "./store.js";
import { paintEmptySlots } from "./empty-slot.js";
import { formatNumber } from "./format.js";
import { VALUE_LABEL_HEADROOM, paintValueLabels } from "./value-labels.js";

/**
 * The renderless parts (series, grid, axes, reference lines, empty slots)
 * that register their configuration with the Root's store. An axis renders
 * only its children: the `AxisTitle` that names it.
 *
 * This module is internal shared implementation. The package does not export it.
 */

type SeriesPrimitiveProps = {
	dataKey: string;
	label?: string;
	color: SeriesColor;
	curve?: CurveKind;
	markers?: boolean | "last";
	connectNulls?: boolean;
	/** The point glyph (scatter marks, line markers, hover dots), worn by the marks and their legend key. Defaults to `"circle"`. */
	shape?: PointShape;
	/** The point size (2D scatter marks only). Defaults to `"md"`. */
	size?: PointSize;
	/** The fill texture (bar marks only), worn by the bars and their legend key. */
	texture?: BarTexture;
	/** The stroke (line marks only), drawn by the line and its legend key. Defaults to `"solid"`. */
	lineStyle?: LineStyle;
	/**
	 * The y axis whose scale places the series' values: `"left"` (the default)
	 * or `"right"`. A `"right"` series needs a `YAxis side="right"` in the same Root.
	 */
	yAxis?: YAxisSide;
};

/**
 * The mark a series part draws, and the painter it brings. Why the painter
 * from the part: a chart then ships only the paint code of the marks it
 * composes. A scatter point has no painter: `ScatterPlot` and `WorldMap`
 * paint through their own view.
 */
type SeriesMarkSpec =
	| { mark: "scatter" }
	| { mark: Exclude<SeriesMark, "scatter">; painter: MarkPainterFactory };

/**
 * Run a registration in render on the server, into the server store that only
 * the server data table reads. A part registers in a layout effect, and a
 * server runs none, so the table would name no series in the server HTML.
 *
 * Why a separate store, and the server alone: the client never registers in
 * render, so a Suspense boundary, an abandoned render, or the legend cannot
 * see a speculative registration. The client adopts the server table without
 * reading it (see `ChartDataTableGate`).
 */
const registerOnServer = (
	serverStore: ChartStore | null,
	register: (store: ChartStore) => unknown,
): void => {
	if (serverStore == null) {
		return;
	}
	// Why a catch: a Suspense boundary renders its fallback into the same store,
	// so a Level there can clash with one in the content it replaces. The
	// server table is best effort, and the client layout effect keeps the check.
	try {
		register(serverStore);
	} catch {
		// Why empty: the table leaves out a registration it cannot hold.
	}
};

/**
 * Register a series (renderless). The public series parts (`BarChart.Bar`,
 * `LineChart.Line`, `AreaChart.Area`) wrap this with their mark fixed. A line
 * or an area composes in a bar chart too, over the bars.
 */
const useSeriesPrimitive = (
	partName: string,
	markSpec: SeriesMarkSpec,
	props: SeriesPrimitiveProps,
): null => {
	const { mark } = markSpec;
	const painter = "painter" in markSpec ? markSpec.painter : undefined;
	const context = useChartContext(partName);
	// A Root owns the x axis, and each series draws its own mark on it. A bar
	// needs a slot for each category, and a point needs a scatter plot's axes.
	// A line or an area draws on any category or continuous x axis.
	invariant(
		mark === "bar" || mark === "scatter" ? context.kind === mark : context.kind !== "scatter",
		() =>
			`${partName} cannot be composed inside ${context.componentName}.Root.${mark === "bar" ? " A bar needs a slot for each category, which only BarChart.Root has." : ""}`,
	);
	const {
		dataKey,
		label,
		color,
		curve = "linear",
		markers = false,
		connectNulls = false,
		shape = "circle",
		size = "md",
		texture = "solid",
		lineStyle = "solid",
		yAxis = "left",
	} = props;
	const spec = useMemo<SeriesSpec>(
		() => ({
			dataKey,
			label: label ?? dataKey,
			color,
			mark,
			curve,
			markers,
			connectNulls,
			shape,
			size,
			texture,
			lineStyle,
			yAxis,
		}),
		[
			dataKey,
			label,
			color,
			mark,
			curve,
			markers,
			connectNulls,
			shape,
			size,
			texture,
			lineStyle,
			yAxis,
		],
	);
	registerOnServer(context.serverStore, (store) => store.registerSeries(spec, painter));
	useLayoutEffect(
		() => context.store.registerSeries(spec, painter),
		[context.store, painter, spec],
	);
	return null;
};

type GridPrimitiveProps = {
	/** Which gridlines to draw. */
	lines?: GridLines;
};

const useGridPrimitive = (partName: string, props: GridPrimitiveProps): null => {
	const context = useChartContext(partName);
	// Pass `undefined` through when the author left the direction unset, so the
	// engine defaults it perpendicular to the bars (value gridlines). A hard
	// "horizontal" default draws category-parallel lines on horizontal bars.
	const { lines } = props;
	useLayoutEffect(() => context.store.registerGrid(lines), [context.store, lines]);
	return null;
};

type XAxisPrimitiveProps = {
	/**
	 * Format a tick label. Receives the chart's x values: the category value on
	 * band/point scales, a `Date` on time scales, and a number on linear scales.
	 * The second argument carries the `defaultLabel` the axis paints without a
	 * formatter, so a formatter can decorate it. The chart compares the function
	 * by identity, so a new function paints the chart again. The React Compiler
	 * in your build keeps an inline function stable. Without it, define the
	 * function outside the component.
	 */
	tickFormat?: (value: XValue, context: XTickContext) => string;
	/**
	 * Target tick count (continuous scales only; a density-derived default
	 * otherwise). Approximate: ticks land on human-friendly steps, and a linear
	 * axis whose x values are all integers never renders fractional ticks:
	 * the integer step wins over the requested count.
	 */
	tickCount?: number;
	/**
	 * The axis's `AxisTitle`, the only part an axis takes. Why an element and
	 * no text: bare text would sit beside the plot with no owner element, which
	 * a browser translation engine can break.
	 */
	children?: ReactElement | false | null;
};

/** The props of the `XAxis` of a family whose x axis can be continuous (line, area). */
type ContinuousXAxisPrimitiveProps = XAxisPrimitiveProps & {
	/**
	 * Fix either end of the x domain on a linear or time scale: a number, or a
	 * `Date` on a time scale. An `"auto"` end follows the data. The plot clips
	 * the marks past a fixed end, and hover and the arrow keys stop at the last
	 * row inside it. The data table ignores the domain, and holds the same rows
	 * as without one.
	 *
	 * @example
	 * ```tsx
	 * <LineChart.XAxis domain={[-0.1, 0.1]} />
	 * ```
	 */
	domain?: XDomain;
};

/** A domain end in the units the engine reads: a `Date` as its epoch milliseconds. */
const toXUnits = <T>(value: T | Date): T | number =>
	value instanceof Date ? value.getTime() : value;

const useXAxisPrimitive = (
	partName: string,
	props: ContinuousXAxisPrimitiveProps,
): ReactElement => {
	const context = useChartContext(partName);
	const { tickFormat, tickCount, domain, children } = props;
	// Why the ends and not the tuple: an inline `domain` is a new array on each
	// render, and a new spec re-aims the domain. Why milliseconds: an inline
	// `Date` is a new object on each render too.
	const min = toXUnits(domain?.[0]);
	const max = toXUnits(domain?.[1]);
	useLayoutEffect(
		() =>
			context.store.registerXAxis({
				tickFormat,
				tickCount,
				// Why no domain for two "auto" ends: it fixes nothing, so it must not window the rows.
				domain:
					min == null || max == null || (min === "auto" && max === "auto") ? undefined : [min, max],
			}),
		[context.store, tickFormat, tickCount, min, max],
	);
	return createElement(ChartAxisContext.Provider, { value: "x" }, children);
};

type YAxisBaseProps = {
	/**
	 * The edge the axis paints on: `"left"` (the default) or `"right"`. A series
	 * or a reference line with `yAxis="right"` reads the right axis's scale.
	 * The right axis puts its ticks on the left axis's grid lines when it can.
	 */
	side?: YAxisSide;
	/**
	 * Draw nothing: no tick labels and no gutter. The axis keeps its `domain`
	 * and `scale`, so a sparkline can fix its range, such as `0` to a limit,
	 * with no room for labels. A hidden axis ignores `tickFormat`,
	 * `tickCount`, and an `AxisTitle`. A hidden axis that overrides an
	 * earlier `YAxis` with an `AxisTitle` on the same side throws: set
	 * `hidden` on the titled axis.
	 *
	 * @example
	 * ```tsx
	 * <LineChart.YAxis domain={[0, 200]} hidden />
	 * ```
	 */
	hidden?: boolean;
	/**
	 * Format a tick label. Defaults to thousands-separated numbers. The second
	 * argument carries the tick `step` and the `defaultLabel`, whose precision
	 * follows the step. A formatter that adds a unit can decorate
	 * `defaultLabel` and needs no precision of its own. The chart compares the
	 * function by identity, so a new function paints the chart again. The React
	 * Compiler in your build keeps an inline function stable. Without it, define
	 * the function outside the component. Under `logScale` a power-of-ten tick
	 * gets a `step` of `0` and a compact `defaultLabel`, such as `1K` or `1M`.
	 */
	tickFormat?: (value: number, context: YTickContext) => string;
	/**
	 * Maximum tick count. When omitted, the axis aims for about 5 ticks. Ticks
	 * land on human-friendly steps, so the axis can render fewer. The plot
	 * height also limits the count: a vertical axis keeps about 28px for each
	 * tick, and it drops a label that would overlap its neighbor. When every
	 * series value is an integer (counts), the axis never renders fractional
	 * ticks.
	 */
	tickCount?: number;
	/**
	 * The axis's `AxisTitle`, the only part an axis takes. Why an element and
	 * no text: bare text would sit beside the plot with no owner element, which
	 * a browser translation engine can break.
	 */
	children?: ReactElement | false | null;
};

/**
 * The props of a family's `YAxis`. `TDomain` is the domain the linear scale
 * takes. A `YScale` such as `logScale` takes any domain, because its lowest
 * value is the bottom of the plot, not zero. A family without `TLog` takes no
 * `YScale`.
 */
type YAxisPrimitiveProps<
	TDomain extends YDomain = YDomain,
	TLog extends boolean = true,
> = YAxisBaseProps &
	(
		| {
				/**
				 * How values map to height. `"linear"` (the default) spaces values
				 * evenly. `logScale`, imported from the chart's module, spaces each
				 * power of ten evenly. Only a chart that imports it ships its code.
				 */
				scale?: "linear";
				/**
				 * Fix either end of the axis's domain; an `"auto"` end follows the data.
				 * Ticks still land on round steps inside a fixed domain.
				 *
				 * @example
				 * ```tsx
				 * <LineChart.YAxis domain={[0, "auto"]} />
				 * ```
				 */
				domain?: TDomain;
		  }
		| (TLog extends true
				? {
						/**
						 * How values map to height: `logScale`, imported from the chart's
						 * module, spaces each power of ten evenly. A value at or below zero
						 * has no mark, and a `domain` end at or below zero follows the data.
						 */
						scale: YScale;
						/**
						 * Fix either end of the scaled axis. A positive end is kept. An
						 * `"auto"` end, or one at or below zero, follows the data: the
						 * minimum is a power of ten at least one decade below the smallest
						 * positive value.
						 *
						 * @example
						 * ```tsx
						 * <BarChart.YAxis scale={logScale} domain={[0, maxCount]} />
						 * ```
						 */
						domain?: YDomain;
					}
				: never)
	);

const useYAxisPrimitive = (partName: string, props: YAxisPrimitiveProps): ReactElement => {
	const context = useChartContext(partName);
	const {
		side = "left",
		hidden = false,
		tickFormat,
		tickCount,
		domain,
		scale = "linear",
		children,
	} = props;
	// Why the ends and not the tuple: an inline `domain` is a new array on each
	// render, and a new spec re-aims the domain.
	const min = domain?.[0];
	const max = domain?.[1];
	const id = useId();
	useLayoutEffect(
		() =>
			context.store.registerYAxis(
				side,
				{
					hidden,
					// Why none when hidden: a hidden axis draws no ticks, so its options must not move the grid.
					tickFormat: hidden ? undefined : tickFormat,
					tickCount: hidden ? undefined : tickCount,
					domain: min == null || max == null ? undefined : [min, max],
					// Why `undefined`: the engine scales only an axis that has a `YScale`.
					scale: scale === "linear" ? undefined : scale,
				},
				id,
			),
		[context.store, side, hidden, tickFormat, tickCount, min, max, scale, id],
	);
	// Why no children when hidden: a title would name an axis the reader cannot see.
	return createElement(ChartAxisContext.Provider, { value: side }, hidden ? null : children);
};

type ReferenceLinePrimitiveProps = {
	/** The y value the line marks (an SLO threshold, a budget, a limit). */
	y: number;
	/**
	 * A short label. A horizontal line paints it above its right end, or below
	 * it when there is no room above, such as at the top of the axis. A
	 * vertical line paints it beside its top end.
	 */
	label?: string;
	/** Line color; defaults to the neutral reference color. */
	color?: SeriesColor;
	/** The y axis whose scale places `y`: `"left"` (the default) or `"right"`. */
	yAxis?: YAxisSide;
	x?: never;
};

/**
 * The props of the `ReferenceLine` of a family whose x axis can be continuous
 * (line, area): a horizontal line at `y`, or a vertical line at `x`.
 */
type ContinuousReferenceLinePrimitiveProps =
	| ReferenceLinePrimitiveProps
	| (Omit<ReferenceLinePrimitiveProps, "x" | "y" | "yAxis"> & {
			/**
			 * The x value a vertical line marks (zero, a deploy, an incident), on a
			 * linear or time scale: a number, or a `Date` on a time scale.
			 */
			x: number | Date;
			y?: never;
			yAxis?: never;
	  });

const useReferenceLinePrimitive = (
	partName: string,
	props: ContinuousReferenceLinePrimitiveProps,
): null => {
	const context = useChartContext(partName);
	const id = useId();
	const { label, color } = props;
	// Why milliseconds: an inline `Date` is a new object on each render.
	const x = props.x == null ? null : toXUnits(props.x);
	const y = props.x == null ? props.y : null;
	const yAxis = props.yAxis ?? "left";
	useLayoutEffect(
		() =>
			context.store.registerReferenceLine(
				id,
				y == null ? { x: x ?? 0, label, color } : { y, yAxis, label, color },
			),
		[context.store, id, x, y, yAxis, label, color],
	);
	return null;
};

type EmptySlotPrimitiveProps = {
	/** Why a row has no reading, such as `"No traffic since it started 15h ago"`. */
	label: string;
};

/**
 * Register the empty-slot label (renderless). Bar charts only: the engine
 * outlines a bar row with no reading, and the readouts say the label there.
 */
const useEmptySlotPrimitive = (
	partName: string,
	props: EmptySlotPrimitiveProps,
	painter: MarkPainterFactory,
): null => {
	const context = useChartContext(partName);
	invariant(
		context.kind === "bar",
		() => `${partName} cannot be composed inside ${context.componentName}.Root.`,
	);
	const { label } = props;
	registerOnServer(context.serverStore, (store) =>
		store.registerEmptySlot({ label, paint: paintEmptySlots, painter }),
	);
	useLayoutEffect(
		() => context.store.registerEmptySlot({ label, paint: paintEmptySlots, painter }),
		[context.store, label, painter],
	);
	return null;
};

type ValueLabelsPrimitiveProps = {
	/** The `dataKey` of the line to label. A key that matches no line paints nothing. */
	dataKey: string;
	/**
	 * Format each label. Defaults to the thousands-separated number format of
	 * the y axis. The chart compares the function by identity, so a new
	 * function formats the labels again. The React Compiler in your build
	 * keeps an inline function stable. Without it, define the function outside
	 * the component.
	 */
	format?: (value: number) => string;
};

/**
 * Register value labels for one line (renderless). Line charts only: the
 * engine paints a label above each point it keeps, or below a dip.
 */
const useValueLabelsPrimitive = (partName: string, props: ValueLabelsPrimitiveProps): null => {
	const context = useChartContext(partName);
	invariant(
		context.kind === "line",
		() => `${partName} cannot be composed inside ${context.componentName}.Root.`,
	);
	const id = useId();
	const { dataKey, format = formatNumber } = props;
	useLayoutEffect(
		() =>
			context.store.registerValueLabels(id, {
				dataKey,
				format,
				paint: paintValueLabels,
				headroom: VALUE_LABEL_HEADROOM,
			}),
		[context.store, id, dataKey, format],
	);
	return null;
};

export type {
	//,
	ContinuousReferenceLinePrimitiveProps,
	ContinuousXAxisPrimitiveProps,
	EmptySlotPrimitiveProps,
	GridPrimitiveProps,
	ReferenceLinePrimitiveProps,
	SeriesPrimitiveProps,
	ValueLabelsPrimitiveProps,
	XAxisPrimitiveProps,
	YAxisPrimitiveProps,
};

export {
	//,
	useEmptySlotPrimitive,
	useGridPrimitive,
	useReferenceLinePrimitive,
	useSeriesPrimitive,
	registerOnServer,
	useValueLabelsPrimitive,
	useXAxisPrimitive,
	useYAxisPrimitive,
};
