import type { Color } from "../../utils/color/index.js";
/**
 * Shared types for the internal canvas chart engine.
 *
 * This module is internal shared implementation. It is not exported from the
 * package. The public components built on it are `BarChart` (../bar-chart),
 * `LineChart` (../line-chart), `AreaChart` (../area-chart), and
 * `ScatterPlot` (../scatter-plot), mirroring how `dialog/primitive` backs
 * the dialog family.
 */

/**
 * The value of the x field in a chart datum: a category label, a number, or a
 * point in time.
 */
type XValue = string | number | Date;

/**
 * A single row of chart data: any object shape. Series read one numeric key
 * per row; the x key identifies the row's position on the x axis. Missing
 * keys and `null` values are rendered as gaps. Typed as `object` (not an
 * index signature) so interface-typed rows compose without ceremony; reads
 * happen through `datumValue` at the data boundary.
 */
type ChartDatum = object;

/**
 * How x values map onto the x axis:
 *
 * - `"band"`: categorical bands with air between them (bar charts).
 * - `"point"`: categorical positions with no band thickness (line/area over categories).
 * - `"linear"`: continuous numeric axis.
 * - `"time"`: continuous time axis with calendar-aware ticks.
 */
type XScaleKind = "band" | "point" | "linear" | "time";

/**
 * The x scale kinds a consumer may request on line/area charts. Bar charts are
 * always `"band"`.
 */
type ContinuousXScale = Exclude<XScaleKind, "band">;

/**
 * The mark a registered series paints.
 */
type SeriesMark = "bar" | "line" | "area" | "scatter";

/**
 * A series color: a mantle color name, the same `Color` that `Badge` takes, or
 * any CSS color string as an escape hatch.
 *
 * A name paints that color's chart token, `--color-chart-<name>`: the color's
 * 600 step in light mode and its 500 step in dark mode. Most names reach 3:1
 * contrast on the card surface, and the docs list the names that do not.
 * Mantle does not guarantee that any set of names stays apart for a
 * color-blind reader. Functional names (`success`, `danger`, …) alias the hue
 * their status color uses. `neutral` is the color for an "Other" series.
 *
 * A static CSS color (raw hex) cannot follow the two themes, so prefer a
 * `var(--your-token)` a consumer declares per theme. A series that carries
 * good/bad meaning (error rate, pass/fail) should wear a functional color.
 * See the [chart color tokens](https://mantle.ngrok.com/components/charts/bar-chart#chart-color-tokens).
 *
 * @example
 * ```tsx
 * import { BarChart, type SeriesColor } from "@ngrok/mantle/bar-chart";
 *
 * function RequestsBar({ color = "blue" }: { color?: SeriesColor }) {
 *   return <BarChart.Bar dataKey="requests" color={color} />;
 * }
 * ```
 */
type SeriesColor = Color | (string & {});

/**
 * Line/area interpolation between points.
 */
type CurveKind = "linear" | "monotone" | "step";

/**
 * The glyph a series' points wear: scatter marks, line canvas markers, and
 * the hover dot on line/area charts. Shape is a redundant encoding alongside
 * color, so series stay distinguishable without color vision.
 *
 * A series that sets no `shape` wears the circle.
 *
 * What each added name draws:
 *
 * - `"triangle-down"` is the triangle mirrored.
 * - `"plus"` is a filled Greek cross.
 * - `"cross"` is that plus turned 45°.
 * - `"star"` is a filled five-pointed star.
 *
 * Every painted mark carries the circle's fill area, so no glyph reads louder
 * than its siblings. Legend keys and hover dots clip those same silhouettes
 * out of a small box instead, where a spiky glyph like the star reads lighter
 * than the square.
 */
type PointShape =
	| "circle"
	| "square"
	| "triangle"
	| "diamond"
	| "triangle-down"
	| "plus"
	| "cross"
	| "star";

/**
 * The size of a 2D scatter point: `"md"` (the default) is a 4px radius with a
 * 2px surface ring, and `"sm"` is a 2px radius with no ring.
 */
type PointSize = "sm" | "md";

/**
 * The fill texture a bar series wears: solid color (the default), diagonal
 * hatch lines at 45° (`"hatch"`), the 135° mirror (`"hatch-reverse"`), both
 * (`"crosshatch"`), rungs perpendicular to the bar's length
 * (`"perpendicular"`: horizontal lines on vertical bars), rungs parallel to
 * it (`"parallel"`: vertical lines on vertical bars), the orthogonal lattice
 * of both rung directions (`"grid"`), or an offset dot field (`"dots"`).
 *
 * The two rung textures flip with `orientation`, in opposite senses. Every
 * other value is direction-free, `"grid"` included. It is the orthogonal
 * lattice against `"crosshatch"`'s diagonal one.
 *
 * A textured series paints its marks in the full series color over a light
 * tint of it. Texture is a redundant identity encoding alongside color, so
 * grouped and stacked series stay distinguishable without color vision, in
 * grayscale print, and under forced colors. Two series can share one color and
 * stay apart by texture.
 */
type BarTexture =
	| "solid"
	| "hatch"
	| "hatch-reverse"
	| "crosshatch"
	| "perpendicular"
	| "parallel"
	| "grid"
	| "dots";

/**
 * The stroke a line series draws: one solid line (the default), dashes
 * (`"dashed"`), or round dots (`"dotted"`). The legend key draws the same
 * stroke. Line style is a redundant identity encoding beside color and
 * `shape`, so lines stay apart without color vision, in grayscale print, and
 * where markers hide on a dense line.
 */
type LineStyle = "solid" | "dashed" | "dotted";

/**
 * The direction a bar chart's bars run: vertical columns rising from a bottom
 * baseline (the default), or horizontal bars growing rightward from a left
 * baseline: the layout for long category labels, which move into the left
 * gutter at full width instead of colliding under the plot.
 */
type BarOrientation = "vertical" | "horizontal";

/**
 * The y axis a series, a reference line, or a `YAxis` part binds to. Each side
 * has its own scale: `"left"` (the default) and `"right"`.
 */
type YAxisSide = "left" | "right";

/**
 * One level of a bar series, from a `BarChart.Level`: each value from `from`
 * up to the next level's `from` paints `color`. The base level has the
 * `from` `-Infinity`.
 */
type SeriesLevel = {
	from: number;
	label: string;
	color: SeriesColor;
};

/**
 * A registered series' configuration, captured from a series part
 * (`BarChart.Bar`, `LineChart.Line`, `AreaChart.Area`, `ScatterPlot.Point`).
 */
type SeriesSpec = {
	/** The row key this series reads its numeric values from. */
	dataKey: string;
	/** Display name for the legend, tooltip, and data table. Defaults to `dataKey`. */
	label: string;
	/** The color the series paints. */
	color: SeriesColor;
	/** The mark this series paints. */
	mark: SeriesMark;
	/** Interpolation for line/area marks. */
	curve: CurveKind;
	/**
	 * The point markers of a line or area mark: `true` marks every point
	 * (hidden past marker density), and `"last"` marks only the last point
	 * that has a value, at any density.
	 */
	markers: boolean | "last";
	/** Join across `null`/missing values instead of leaving gaps. */
	connectNulls: boolean;
	/** The point glyph (scatter marks, line markers, hover dots). */
	shape: PointShape;
	/** The point size (2D scatter marks only). */
	size: PointSize;
	/** The fill texture (bar marks only). */
	texture: BarTexture;
	/** The stroke a line mark draws (line marks only). */
	lineStyle: LineStyle;
	/** The y axis whose scale places the series' values. */
	yAxis: YAxisSide;
	/**
	 * The levels that color each bar by its value, base first and `from`
	 * ascending. The store sets it from the `BarChart.Level` parts; none means
	 * one color for the series.
	 */
	levels?: readonly SeriesLevel[];
};

/**
 * A series with its resolved presentation, exposed to the legend, tooltip, and
 * data table.
 */
type SeriesMeta = {
	dataKey: string;
	label: string;
	mark: SeriesMark;
	/** The CSS color string the series paints with (a color name resolves to its chart token). */
	color: string;
	/** The color as authored (a color name or a CSS string) before resolution. */
	colorInput: SeriesColor;
	/**
	 * The point glyph the series wears (scatter marks, legend keys, hover
	 * dots). A bar paints no glyph; its legend key wears `texture` instead.
	 */
	shape: PointShape;
	/** The fill texture the series wears (bar marks and their legend keys). */
	texture: BarTexture;
	/** The stroke the series draws (line marks and their legend keys). */
	lineStyle: LineStyle;
	/** The y axis the series binds to. The legend gathers right-axis keys at its end. */
	yAxis: YAxisSide;
	/** The series' levels, base first, each with the CSS color it paints. Empty without levels. */
	levels: ReadonlyArray<{ from: number; label: string; color: string }>;
};

/**
 * Grid line orientation.
 */
type GridLines = "horizontal" | "vertical" | "both";

/**
 * What an x-axis `tickFormat` receives beside the value.
 */
type XTickContext = {
	/** The label the axis paints when `tickFormat` is not set. */
	defaultLabel: string;
};

/**
 * What a y-axis `tickFormat` receives beside the value.
 */
type YTickContext = {
	/**
	 * The label the axis paints when `tickFormat` is not set. Its precision
	 * follows `step`, or the domain span when the axis has one tick.
	 */
	defaultLabel: string;
	/**
	 * The distance between adjacent ticks, or `0` when the axis has one tick.
	 * A power of ten on a log axis has no even step, so its `step` is `0`.
	 */
	step: number;
};

/**
 * Registered x-axis configuration. The formatter receives the chart's x
 * values: the category value on band/point scales, a `Date` on time scales,
 * and a number on linear scales.
 */
type XAxisSpec = {
	tickFormat: ((value: XValue, context: XTickContext) => string) | undefined;
	tickCount: number | undefined;
	/** The fixed ends of the x domain, a `Date` as its epoch milliseconds; an `"auto"` end follows the data. */
	domain?: [number | "auto", number | "auto"];
};

/**
 * Registered y-axis configuration.
 */
type YAxisSpec = {
	/** Whether the axis draws nothing: its domain and scale still place the values. */
	hidden?: boolean;
	tickFormat: ((value: number, context: YTickContext) => string) | undefined;
	tickCount: number | undefined;
	/** The fixed ends of the side's domain; an `"auto"` end follows the data. */
	domain: YDomain | undefined;
	/** The scale that maps values before the linear paint; none for a linear axis. */
	scale?: YScale;
};

/**
 * A y scale other than linear, such as `logScale`. It maps each value to a
 * painted unit, which the chart then paints on a linear axis. The chart
 * imports no scale, so one that a chart never uses ships no code.
 */
type YScale = {
	/** The value of the Root's `data-y-scale`, and the word the description reads. */
	name: string;
	/** Map one axis's columns and its fixed ends to painted units. */
	plot: (columns: readonly Float64Array[], fixed: YDomain) => YScalePlot;
	/**
	 * The engine code that only a scaled axis runs. Why on the scale: a chart
	 * that never sets a `YScale` then ships none of it. Each `YScale` sets
	 * `createScaledAxes`: the engine makes one for both axes from the first
	 * scale it reads, and keeps it for the chart's life.
	 */
	engine: ScaledAxesFactory;
};

/** What the engine gives the code of its scaled axes to read. */
type ScaledAxesHost = {
	/** Each side's `YAxis` registration. */
	yAxes: () => Record<YAxisSide, YAxisSpec | null>;
	/** The ingested columns, in `specs` order. */
	columns: () => readonly Float64Array[];
	/** Whether this ingest may glide: the chart ingested before and plays motion. */
	animates: () => boolean;
	/** The map from a painted value to a pixel on the axis the side's values run along. */
	valueScale: (side: YAxisSide) => { k: number; b: number };
	/** Jump each value tween's domain to its target. */
	jumpDomains: () => void;
	/** The value tween of one key, such as `p50:value`. */
	valueTween: (key: string) =>
		| {
				values: () => Float64Array;
				retarget: (target: ArrayLike<number>, options: { duration: number; now: number }) => void;
		  }
		| undefined;
};

/** The state and the ingest steps of a chart's scaled axes, made once for each engine. */
type ScaledAxes = {
	/** Each axis's values under its `YScale`; `null` on a linear axis. */
	plots: Record<YAxisSide, YScalePlot | null>;
	/** Whether the scale inputs changed since the last ingest. */
	changed: () => boolean;
	/** Read the state before an ingest: `previous` holds the specs of the last ingest. */
	beforeIngest: (previous: readonly SeriesSpec[]) => void;
	/** Plot the new columns, and return the columns marks paint, in `specs` order. */
	plotColumns: (specs: readonly SeriesSpec[]) => readonly Float64Array[];
	/**
	 * Glide each moved mark from where it painted, and return which side moved,
	 * left then right, so the engine drops that side's fading labels.
	 */
	afterIngest: (specs: readonly SeriesSpec[]) => [boolean, boolean];
};

type ScaledAxesFactory = (host: ScaledAxesHost) => ScaledAxes;

/** One axis's values in the painted units of a {@link YScale}. */
type YScalePlot = {
	/** Each column in painted units; `NaN` where a value has no place. */
	columns: Float64Array[];
	/** The target domain in painted units. */
	domain: [number, number];
	/** One value in painted units; `NaN` when it has no place. */
	toPlot: (value: number) => number;
	/**
	 * At most `max` ticks over a painted domain: each tick's place in painted
	 * units and its label, from `format` when the axis has one.
	 */
	ticks: (
		domain: readonly [number, number],
		max: number,
		format: ((value: number, context: YTickContext) => string) | undefined,
	) => Array<{ value: number; text: string }>;
};

/**
 * Registered reference line configuration.
 */
type ReferenceLineSpec = {
	label: string | undefined;
	color: SeriesColor | undefined;
} & (
	| { y: number; yAxis: YAxisSide; x?: undefined }
	/** A vertical line at an x value, a `Date` as its epoch milliseconds. */
	| { x: number; y?: undefined; yAxis?: undefined }
);

/**
 * The hover/keyboard snapshot published by the engine. One snapshot describes
 * the active x position and every series' value at it. The tooltip, the
 * aria-live announcement, and `onDatumActivate` all read from it.
 */
type HoverSnapshot = {
	/** The active row's index in the consumer's `data` array. */
	index: number;
	/** The x value at the active index. */
	xValue: XValue;
	/** The original consumer datum at the active index. */
	datum: ChartDatum;
	/**
	 * Every registered series' value at the active index. Stacked, the order runs
	 * from the far end of the stack back to the baseline, so the rows match the
	 * stack a reader sees. Unstacked, the order is the paint order the series
	 * registered in.
	 */
	points: Array<{
		dataKey: string;
		label: string;
		/** `null` renders as a gap (an em dash in the tooltip). */
		value: number | null;
		/** The color of the mark: the level's color on a bar with levels. */
		color: string;
		/** The label of the level the value falls in, on a bar with `BarChart.Level` parts. */
		level?: string;
	}>;
	/**
	 * The sum of every series' value at the active index. Set only on a stacked
	 * chart with two or more series, where the tooltip leads with it.
	 */
	total?: number;
	/**
	 * Why the active row is empty: the `label` of a composed
	 * `BarChart.EmptySlot`. Set only when no series has a value at the active
	 * index. Such a snapshot has no `total`.
	 */
	emptySlotLabel?: string;
	/** The depth value at the active index (3D scatter plots only). */
	zValue?: number | null;
	/** Whether the snapshot came from keyboard stepping (vs pointer hover). */
	viaKeyboard: boolean;
};

/**
 * Payload for datum activation (click / Enter / Space).
 */
type ChartDatumEvent<TDatum extends ChartDatum = ChartDatum> = {
	/** The activated row's index in the consumer's `data` array. */
	index: number;
	/** The x value of the activated row. */
	xValue: XValue;
	/** The activated row itself. */
	datum: TDatum;
	/**
	 * The series the pointer selects when activated by mouse; `null` for
	 * keyboard/whole-band activation. A stacked bar resolves to the segment the
	 * pointer sits in, because the mark is the filled span. Every other mark
	 * resolves to the series nearest the pointer.
	 */
	dataKey: string | null;
};

/**
 * The domain of a y axis. Bar and area charts anchor the baseline at zero, so
 * their domain includes `0`: an area's minimum is fixed at `0`, and a bar's
 * may sit below it. Line charts and scatter plots may set both ends freely.
 */
type YDomain = [number | "auto", number | "auto"];

/**
 * The domain of a continuous x axis: a number on a linear scale, a `Date` on
 * a time scale, or `"auto"` to follow the data at that end.
 */
type XDomain = readonly [number | Date | "auto", number | Date | "auto"];

/**
 * Everything the engine needs that comes from Root props (as opposed to
 * registered parts).
 */
type ChartOptions = {
	xKey: string;
	xScale: XScaleKind;
	/** Bar charts only: the direction the bars run. */
	orientation: BarOrientation;
	/** Scatter plots only: the row key of the depth value; enables the 3D projection. */
	zKey: string | null;
	/** `WorldMap` only: the row key of each point's size value. */
	sizeKey: string | null;
	/**
	 * 3D scatter only: how many axes the cloud currently occupies. Changing it
	 * morphs points onto the x axis line (1), the xy plane (2), or the full
	 * cube (3). The collapse glides via the same chase as the domains.
	 */
	dimensions: 1 | 2 | 3;
	stacked: boolean;
	animate: boolean;
};

export type {
	//,
	BarOrientation,
	BarTexture,
	ChartDatum,
	ChartDatumEvent,
	ChartOptions,
	ContinuousXScale,
	CurveKind,
	GridLines,
	HoverSnapshot,
	LineStyle,
	PointShape,
	PointSize,
	ReferenceLineSpec,
	SeriesColor,
	SeriesLevel,
	SeriesMark,
	SeriesMeta,
	SeriesSpec,
	XAxisSpec,
	XDomain,
	XScaleKind,
	XTickContext,
	XValue,
	YAxisSide,
	YAxisSpec,
	ScaledAxes,
	ScaledAxesFactory,
	ScaledAxesHost,
	YScale,
	YScalePlot,
	YDomain,
	YTickContext,
};
