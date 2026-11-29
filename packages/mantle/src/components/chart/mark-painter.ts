import type { EmptySlotPaintInput } from "./empty-slot.js";
import type { PaintContext, ResolvedPaint } from "./paint-backend.js";
import type { PlotRect } from "./renderer.js";
import type { BandLayout, LinearCoefficients } from "./scales.js";
import type { StackBoundaries } from "./stack.js";
import type { SeriesMark, SeriesSpec, YAxisSide } from "./types.js";

/**
 * The seam between the engine and the code that paints one kind of mark. A
 * series part passes its painter when it registers, so a chart ships only the
 * paint code of the marks it composes: a bar chart ships no line, area, or
 * decimation code, and a line chart ships no bar code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** The value-to-pixel coefficients of each y axis. */
type YCoefficients = Record<YAxisSide, LinearCoefficients>;

/** What the engine gives a mark painter to read. Each read is the engine's current state. */
type MarkHost = {
	specs: () => readonly SeriesSpec[];
	colors: () => ResolvedPaint | null;
	/** The band layout of a band or point x scale, else `null`. */
	bandLayout: () => BandLayout | null;
	plot: () => PlotRect;
	cssHeight: () => number;
	dpr: () => number;
	rowCount: () => number;
	/** The x position of each row, ascending. */
	xs: () => Float64Array;
	/** The painted x domain, which keys the decimation cache. */
	xDomain: () => ArrayLike<number>;
	stack: () => StackBoundaries | null;
	horizontal: () => boolean;
	/** Whether the marks paint one column per device pixel. */
	decimated: () => boolean;
	/** The values one series paints this frame, by its index in `specs()`. */
	paintedValues: (
		spec: SeriesSpec,
		boundary: "value" | "lower" | "upper",
		seriesIndex: number,
	) => Float64Array;
	/** The ingested column of one series, read by its key. */
	columnOf: (dataKey: string) => Float64Array | undefined;
	/** Linear time progress of a series' enter reveal, `0` to `1`. */
	enterProgress: (dataKey: string) => number;
	xCoefficients: () => LinearCoefficients;
	/** The map from a value to a pixel on the axis that bar values run along. */
	valueCoefficients: () => LinearCoefficients;
	/** Whether a series joins the stack. */
	stacks: (spec: SeriesSpec) => boolean;
	/** Whether a `YScale` such as `logScale` plots this side's values. */
	scaled: (side: YAxisSide) => boolean;
	/** The rows inside a fixed x domain that clips rows, else `null`. */
	xWindow: () => [number, number] | null;
	/** How many rows the painted x domain shows. */
	visibleRowCount: () => number;
	/** The indexes below the row count where `values` holds a number. */
	definedIndexes: (values: Float64Array) => number[];
	/** The paint of a composed `BarChart.EmptySlot`, else `null`. */
	emptySlot: () => { paint: (ctx: PaintContext, input: EmptySlotPaintInput) => void } | null;
	decorative: () => boolean;
};

/** The paint code of one family of marks, made once for each engine that paints it. */
type MarkPainter = {
	/** Paint every series of `mark`, and skip the rest. */
	paint: (ctx: PaintContext, mark: SeriesMark, yCos: YCoefficients) => void;
	/** Drop what the painter cached from the rows of the last ingest. */
	reset?: () => void;
};

type MarkPainterFactory = (host: MarkHost) => MarkPainter;

export type {
	//,
	MarkHost,
	MarkPainter,
	MarkPainterFactory,
	YCoefficients,
};
