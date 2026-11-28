import type { PaintContext } from "./paint-backend.js";
import { AXIS_FONT_SIZE } from "./renderer.js";

/**
 * The paint of `LineChart.ValueLabels`. Only that part imports this module, so
 * a chart that does not compose it ships none of this code.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** The distance from a point to the bottom of its label, in CSS pixels. Clears a marker. */
const VALUE_LABEL_OFFSET = 6;

/** The least horizontal space between two labels, in CSS pixels. */
const VALUE_LABEL_GAP = 6;

/** The space the plot keeps above its top so the highest label does not clip. Read by the engine's layout. */
const VALUE_LABEL_HEADROOM = AXIS_FONT_SIZE + VALUE_LABEL_OFFSET + 2;

/** The font of a label: the axis size, semibold, in the chart's font family. */
const valueLabelFont = (fontFamily: string): string => `600 ${AXIS_FONT_SIZE}px ${fontFamily}`;

/** The text of each row's label, and its width. A row with no value has an empty text. */
type ValueLabelTexts = {
	texts: readonly string[];
	widths: Float64Array;
	/** The rows with a label, in order. */
	labeled: Int32Array;
	/** Scratch for the rows that can paint this frame, so a frame allocates nothing. */
	kept: Int32Array;
};

/** The plot rect, in CSS pixels. */
type ValueLabelPlot = { left: number; top: number; width: number; height: number };

/** The geometry of one line in one paint, which places its labels. */
type ValueLabelGeometry = {
	rowCount: number;
	xAt: (index: number) => number;
	yAt: (index: number) => number;
	/** Whether the row holds a value this frame. */
	definedAt: (index: number) => boolean;
	/** Whether the line joins across rows with no value, so a dip's neighbors lie past a gap. */
	connectNulls: boolean;
	/** A point outside the plot paints no label, as its line is clipped there. */
	plot: ValueLabelPlot;
	/**
	 * The horizontal span a label may paint in, in CSS pixels: the plot on a
	 * side with y-axis ticks, else the surface edge. A label near an edge moves
	 * inward to stay inside it.
	 */
	span: { left: number; right: number };
	/** The right edge of the line's enter reveal: a label past it waits for the sweep. */
	revealRight: number;
	color: string;
	fontFamily: string;
};

/** What the engine passes for one labeled line in one paint. */
type ValueLabelLine = ValueLabelGeometry & {
	/** The line's settled column. A new ingest builds a new one, which formats the labels again. */
	values: Float64Array;
	format: (value: number) => string;
	/** Bumped when a web font loads: the font string stays the same, but the widths change. */
	fontEpoch: number;
};

/** One line's labels, measured. */
type ValueLabelPaintInput = ValueLabelGeometry & ValueLabelTexts;

/**
 * The measured labels of each column. Why a weak map on the column: an ingest
 * builds new columns, so a retired series frees its labels with its column.
 */
const measured = new WeakMap<
	Float64Array,
	{ format: unknown; font: string; fontEpoch: number; texts: ValueLabelTexts }
>();

/**
 * Format and measure the label of each row one time for each data update,
 * formatter, or font. The caller has set `ctx.font` to `font`.
 */
const measureValueLabels = (
	ctx: PaintContext,
	line: ValueLabelLine,
	font: string,
): ValueLabelTexts => {
	const { values, rowCount, format, fontEpoch } = line;
	const cached = measured.get(values);
	if (cached?.format === format && cached.font === font && cached.fontEpoch === fontEpoch) {
		return cached.texts;
	}
	const texts: string[] = [];
	const widths = new Float64Array(rowCount);
	const labeled: number[] = [];
	for (let index = 0; index < rowCount; index++) {
		const value = values[index] ?? Number.NaN;
		const text = Number.isNaN(value) ? "" : format(value);
		texts.push(text);
		if (text !== "") {
			widths[index] = ctx.measureText(text).width;
			labeled.push(index);
		}
	}
	const result = {
		texts,
		widths,
		labeled: Int32Array.from(labeled),
		kept: new Int32Array(rowCount),
	};
	measured.set(values, { format, font, fontEpoch, texts: result });
	return result;
};

/** The center a label paints at: its point, moved inward to keep the label inside its span. */
const labelX = (input: ValueLabelPaintInput, row: number): number => {
	const half = (input.widths[row] ?? 0) / 2;
	const { left, right } = input.span;
	return Math.min(Math.max(input.xAt(row), left + half), right - half);
};

/** Whether two labels clear each other where they paint. */
const apart = (input: ValueLabelPaintInput, a: number, b: number): boolean =>
	Math.abs(labelX(input, b) - labelX(input, a)) >=
	((input.widths[a] ?? 0) + (input.widths[b] ?? 0)) / 2 + VALUE_LABEL_GAP;

/**
 * Visit each of the first `count` kept rows that a stride keeps: positions
 * `0`, `stride`, `2 × stride`, …, and the last. A last label that collides
 * with the stride step before it replaces that step. Stops when `visit`
 * returns `false`. Allocates nothing.
 */
const visitKept = (
	input: ValueLabelPaintInput,
	count: number,
	stride: number,
	visit: (row: number) => boolean,
): void => {
	const { kept } = input;
	const last = count - 1;
	if (last < 0) {
		return;
	}
	// The kept position before the last: the last stride step, or the one
	// before it when the last position is itself a stride step.
	const lastStep = last - (last % stride);
	const before = lastStep === last ? last - stride : lastStep;
	const dropStep = before >= 0 && !apart(input, kept[before] ?? 0, kept[last] ?? 0);
	for (let position = 0; position <= last; position += stride) {
		if (!(dropStep && position === before) && !visit(kept[position] ?? 0)) {
			return;
		}
	}
	if (lastStep !== last) {
		visit(kept[last] ?? 0);
	}
};

/**
 * The smallest stride whose kept labels all clear their neighbors. Why each
 * stride from 1: labels of unequal width on unequal spacing have no closed
 * bound. A stride fails on its first collision, so most fail in one step.
 * When even the first and the last label collide, the stride passes the last
 * position, and the last label alone paints.
 */
const valueLabelStride = (input: ValueLabelPaintInput, count: number): number => {
	const last = count - 1;
	for (let stride = 1; stride <= last; stride++) {
		let previous = -1;
		let fits = true;
		visitKept(input, count, stride, (row) => {
			fits = previous < 0 || apart(input, previous, row);
			previous = row;
			return fits;
		});
		if (fits) {
			return stride;
		}
	}
	return last + 1;
};

/** The nearest row before (`step` −1) or after (`step` 1) `index` with a value, or `-1`. */
const definedNeighbor = (input: ValueLabelPaintInput, index: number, step: -1 | 1): number => {
	for (let row = index + step; row >= 0 && row < input.rowCount; row += step) {
		if (input.definedAt(row)) {
			return row;
		}
		if (!input.connectNulls) {
			return -1;
		}
	}
	return -1;
};

/**
 * Whether a label paints below its point: the point is a dip, lower than the
 * nearest defined point on each side, and the label fits above the plot
 * bottom. Why: the line climbs out of a dip on both sides, so it crosses a
 * label above it.
 */
const below = (input: ValueLabelPaintInput, index: number): boolean => {
	const { yAt, plot } = input;
	const before = definedNeighbor(input, index, -1);
	const after = definedNeighbor(input, index, 1);
	if (before < 0 || after < 0) {
		return false;
	}
	const y = yAt(index);
	return (
		y > yAt(before) &&
		y > yAt(after) &&
		y + VALUE_LABEL_OFFSET + AXIS_FONT_SIZE <= plot.top + plot.height
	);
};

/**
 * Whether a point lies in the plot. Why half a pixel: a time axis multiplies
 * an epoch, so a domain end can project a fraction of a pixel outside.
 */
const inPlot = (plot: ValueLabelPlot, x: number, y: number): boolean =>
	x >= plot.left - 0.5 &&
	x <= plot.left + plot.width + 0.5 &&
	y >= plot.top - 0.5 &&
	y <= plot.top + plot.height + 0.5;

/**
 * Paint measured labels: centered above each kept point, or below a dip. Only
 * the labels that can paint this frame take part in thinning: a row with no
 * value, a point outside the plot, and a label wider than its span paint
 * nowhere and take no room. The labels thin by {@link valueLabelStride} when
 * the plot is too narrow for all of them.
 */
const paintMeasuredLabels = (ctx: PaintContext, input: ValueLabelPaintInput): void => {
	const { xAt, yAt, definedAt, texts, widths, labeled, kept, revealRight, plot, span } = input;
	let count = 0;
	for (const row of labeled) {
		const fits = (widths[row] ?? 0) <= span.right - span.left;
		if (definedAt(row) && fits && inPlot(plot, xAt(row), yAt(row))) {
			kept[count++] = row;
		}
	}
	// Why the reveal check: at a reveal of 0, the first point sits on the clip's edge.
	if (count === 0 || revealRight <= plot.left) {
		return;
	}
	ctx.font = valueLabelFont(input.fontFamily);
	ctx.fillStyle = input.color;
	ctx.textAlign = "center";
	visitKept(input, count, valueLabelStride(input, count), (row) => {
		if (xAt(row) <= revealRight + 0.5) {
			const dip = below(input, row);
			ctx.textBaseline = dip ? "top" : "bottom";
			ctx.fillText(
				texts[row] ?? "",
				labelX(input, row),
				yAt(row) + (dip ? VALUE_LABEL_OFFSET : -VALUE_LABEL_OFFSET),
			);
		}
		return true;
	});
};

/** Measure one line's labels, from the cache when nothing changed, and paint them. */
const paintValueLabels = (ctx: PaintContext, line: ValueLabelLine): void => {
	// Why before the measure: a chart held at a reveal of 0 paints no label.
	if (line.revealRight <= line.plot.left) {
		return;
	}
	const font = valueLabelFont(line.fontFamily);
	ctx.font = font;
	paintMeasuredLabels(ctx, { ...line, ...measureValueLabels(ctx, line, font) });
};

export type {
	//,
	ValueLabelLine,
	ValueLabelPaintInput,
};
export {
	//,
	VALUE_LABEL_HEADROOM,
	paintMeasuredLabels,
	paintValueLabels,
};
