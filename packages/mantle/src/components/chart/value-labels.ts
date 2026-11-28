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
	/** The narrowest label, which bounds the stride from below. */
	minWidth: number;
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
	let minWidth = Number.POSITIVE_INFINITY;
	for (let index = 0; index < rowCount; index++) {
		const value = values[index] ?? Number.NaN;
		const text = Number.isNaN(value) ? "" : format(value);
		texts.push(text);
		if (text !== "") {
			const width = ctx.measureText(text).width;
			widths[index] = width;
			minWidth = Math.min(minWidth, width);
		}
	}
	return { texts, widths, minWidth: Number.isFinite(minWidth) ? minWidth : 0 };
};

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
	/** The bottom of the plot. A label below its point stays above it. */
	plotBottom: number;
	color: string;
	fontFamily: string;
};

/** Whether two labels clear each other. A row with no label clears any. */
const apart = (input: ValueLabelPaintInput, a: number, b: number): boolean =>
	input.texts[a] === "" ||
	input.texts[b] === "" ||
	Math.abs(input.xAt(b) - input.xAt(a)) >=
		((input.widths[a] ?? 0) + (input.widths[b] ?? 0)) / 2 + VALUE_LABEL_GAP;

/**
 * Visit each row whose label a stride keeps: `0`, `stride`, `2 × stride`, …,
 * and the last row. A last label that collides with the stride step before it
 * replaces that step. Stops when `visit` returns `false`. Allocates nothing.
 */
const visitKept = (
	input: ValueLabelPaintInput,
	stride: number,
	visit: (index: number) => boolean,
): void => {
	const last = input.rowCount - 1;
	const lastStep = last - (last % stride);
	const dropStep = lastStep !== last && !apart(input, lastStep, last);
	for (let index = 0; index <= last; index += stride) {
		if (!(dropStep && index === lastStep) && !visit(index)) {
			return;
		}
	}
	if (lastStep !== last) {
		visit(last);
	}
};

/** The smallest stride whose kept labels all clear their neighbors. */
const valueLabelStride = (input: ValueLabelPaintInput): number => {
	const { rowCount, xAt, minWidth, texts } = input;
	const last = rowCount - 1;
	if (last <= 0) {
		return 1;
	}
	// Why a start above 1: `count` labels need `(count - 1) × (minWidth + gap)`
	// of the span, so no smaller stride can fit. On a long line, this skips
	// the strides that cannot fit instead of testing each one.
	const span = Math.abs(xAt(last) - xAt(0));
	const fit = Math.floor(span / (minWidth + VALUE_LABEL_GAP));
	for (let stride = Math.max(1, Math.floor(last / (fit + 1)) + 1); stride < last; stride++) {
		let previous = -1;
		let fits = true;
		visitKept(input, stride, (index) => {
			if (texts[index] === "") {
				return true;
			}
			fits = previous < 0 || apart(input, previous, index);
			previous = index;
			return fits;
		});
		if (fits) {
			return stride;
		}
	}
	return last;
};

/**
 * Whether a label paints below its point: the point is a dip, lower than both
 * defined neighbors, and the label fits above the plot bottom. Why: the line
 * climbs out of a dip on both sides, so it crosses a label above it.
 */
const below = (input: ValueLabelPaintInput, index: number): boolean => {
	const { rowCount, yAt, definedAt, plotBottom } = input;
	if (index === 0 || index === rowCount - 1 || !definedAt(index - 1) || !definedAt(index + 1)) {
		return false;
	}
	const y = yAt(index);
	return (
		y > yAt(index - 1) &&
		y > yAt(index + 1) &&
		y + VALUE_LABEL_OFFSET + AXIS_FONT_SIZE <= plotBottom
	);
};

/**
 * Paint a formatted label centered above each kept point of one line, or
 * below a dip. The labels thin by {@link valueLabelStride} when the plot is
 * too narrow for all of them.
 */
const paintValueLabels = (ctx: PaintContext, input: ValueLabelPaintInput): void => {
	const { rowCount, xAt, yAt, definedAt, texts, widths, surfaceWidth, revealRight } = input;
	if (rowCount === 0) {
		return;
	}
	ctx.font = valueLabelFont(input.fontFamily);
	ctx.fillStyle = input.color;
	ctx.textAlign = "center";
	visitKept(input, valueLabelStride(input), (index) => {
		const text = texts[index] ?? "";
		const x = xAt(index);
		if (text !== "" && definedAt(index) && x <= revealRight + 0.5) {
			const half = (widths[index] ?? 0) / 2;
			const dip = below(input, index);
			ctx.textBaseline = dip ? "top" : "bottom";
			ctx.fillText(
				text,
				Math.min(Math.max(x, half), surfaceWidth - half),
				yAt(index) + (dip ? VALUE_LABEL_OFFSET : -VALUE_LABEL_OFFSET),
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
	valueLabelStride,
};
