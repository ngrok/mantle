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

/** The space the plot keeps above its top so the highest label does not clip. */
const VALUE_LABEL_HEADROOM = AXIS_FONT_SIZE + VALUE_LABEL_OFFSET + 2;

/** The font of a label: the axis size, semibold, in the chart's font family. */
const valueLabelFont = (fontFamily: string): string => `600 ${AXIS_FONT_SIZE}px ${fontFamily}`;

/** The text of each row's label, and its width. A row with no value has an empty text. */
type ValueLabelTexts = {
	texts: readonly string[];
	widths: Float64Array;
	/** The rows with a label, in order. Thinning walks these, so a gap takes no place. */
	labeled: Int32Array;
};

/**
 * Format and measure the label of each row one time for each data update. The
 * caller has set `ctx.font` to {@link valueLabelFont}.
 */
const measureValueLabels = (
	ctx: PaintContext,
	values: Float64Array,
	rowCount: number,
	format: (value: number) => string,
): ValueLabelTexts => {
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
	return { texts, widths, labeled: Int32Array.from(labeled) };
};

/** The plot rect, in CSS pixels. */
type ValueLabelPlot = { left: number; top: number; width: number; height: number };

/** What the engine knows about one line paint, which places its labels. */
type ValueLabelPaintInput = ValueLabelTexts & {
	rowCount: number;
	xAt: (index: number) => number;
	yAt: (index: number) => number;
	/** Whether the row holds a value this frame. */
	definedAt: (index: number) => boolean;
	/** The width of the surface. A label near an edge moves inward to stay whole. */
	surfaceWidth: number;
	/** The right edge of the line's enter reveal: a label past it waits for the sweep. */
	revealRight: number;
	/** A point outside the plot paints no label, as its line is clipped there. */
	plot: ValueLabelPlot;
	color: string;
	fontFamily: string;
};

/** Whether a label fits the surface at all. A wider label paints nowhere. */
const fitsSurface = (input: ValueLabelPaintInput, row: number): boolean =>
	(input.widths[row] ?? 0) <= input.surfaceWidth;

/** The center a label paints at: its point, moved inward to keep the label on the surface. */
const labelX = (input: ValueLabelPaintInput, row: number): number => {
	const half = (input.widths[row] ?? 0) / 2;
	return Math.min(Math.max(input.xAt(row), half), input.surfaceWidth - half);
};

/** Whether two labels clear each other where they paint. A label that paints nowhere clears any. */
const apart = (input: ValueLabelPaintInput, a: number, b: number): boolean =>
	!fitsSurface(input, a) ||
	!fitsSurface(input, b) ||
	Math.abs(labelX(input, b) - labelX(input, a)) >=
		((input.widths[a] ?? 0) + (input.widths[b] ?? 0)) / 2 + VALUE_LABEL_GAP;

/**
 * Visit each row whose label a stride keeps: the labeled rows at `0`,
 * `stride`, `2 × stride`, …, and the last labeled row. A last label that
 * collides with the stride step before it replaces that step. Stops when
 * `visit` returns `false`. Allocates nothing.
 */
const visitKept = (
	input: ValueLabelPaintInput,
	stride: number,
	visit: (row: number) => boolean,
): void => {
	const { labeled } = input;
	const last = labeled.length - 1;
	if (last < 0) {
		return;
	}
	const lastStep = last - (last % stride);
	const dropStep = lastStep !== last && !apart(input, labeled[lastStep] ?? 0, labeled[last] ?? 0);
	for (let position = 0; position <= last; position += stride) {
		if (!(dropStep && position === lastStep) && !visit(labeled[position] ?? 0)) {
			return;
		}
	}
	if (lastStep !== last) {
		visit(labeled[last] ?? 0);
	}
};

/**
 * The smallest stride whose kept labels all clear their neighbors. Why each
 * stride from 1: labels of unequal width on unequal spacing have no closed
 * bound. A stride fails on its first collision, so most fail in one step.
 * When even the first and the last label collide, the stride passes the last
 * labeled row, and the last label alone paints.
 */
const valueLabelStride = (input: ValueLabelPaintInput): number => {
	const last = input.labeled.length - 1;
	for (let stride = 1; stride <= last; stride++) {
		let previous = -1;
		let fits = true;
		visitKept(input, stride, (row) => {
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

/**
 * Whether a label paints below its point: the point is a dip, lower than both
 * defined neighbors, and the label fits above the plot bottom. Why: the line
 * climbs out of a dip on both sides, so it crosses a label above it.
 */
const below = (input: ValueLabelPaintInput, index: number): boolean => {
	const { rowCount, yAt, definedAt, plot } = input;
	if (index === 0 || index === rowCount - 1 || !definedAt(index - 1) || !definedAt(index + 1)) {
		return false;
	}
	const y = yAt(index);
	return (
		y > yAt(index - 1) &&
		y > yAt(index + 1) &&
		y + VALUE_LABEL_OFFSET + AXIS_FONT_SIZE <= plot.top + plot.height
	);
};

/** Whether a point lies in the plot, with the reference lines' tolerance for float error. */
const inPlot = (plot: ValueLabelPlot, x: number, y: number): boolean =>
	x >= plot.left - 1e-6 &&
	x <= plot.left + plot.width + 1e-6 &&
	y >= plot.top - 1e-6 &&
	y <= plot.top + plot.height + 1e-6;

/**
 * Paint a formatted label centered above each kept point of one line, or
 * below a dip. The labels thin by {@link valueLabelStride} when the plot is
 * too narrow for all of them.
 */
const paintValueLabels = (ctx: PaintContext, input: ValueLabelPaintInput): void => {
	const { xAt, yAt, definedAt, texts, revealRight, plot } = input;
	if (input.labeled.length === 0) {
		return;
	}
	ctx.font = valueLabelFont(input.fontFamily);
	ctx.fillStyle = input.color;
	ctx.textAlign = "center";
	visitKept(input, valueLabelStride(input), (row) => {
		const x = xAt(row);
		const y = yAt(row);
		if (definedAt(row) && fitsSurface(input, row) && x <= revealRight + 0.5 && inPlot(plot, x, y)) {
			const dip = below(input, row);
			ctx.textBaseline = dip ? "top" : "bottom";
			ctx.fillText(
				texts[row] ?? "",
				labelX(input, row),
				y + (dip ? VALUE_LABEL_OFFSET : -VALUE_LABEL_OFFSET),
			);
		}
		return true;
	});
};

export type {
	//,
	ValueLabelPaintInput,
	ValueLabelTexts,
};
export {
	//,
	VALUE_LABEL_HEADROOM,
	measureValueLabels,
	paintValueLabels,
	valueLabelFont,
};
