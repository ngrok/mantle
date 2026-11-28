import { describe, expect, test } from "vitest";
import type { PaintContext } from "./paint-backend.js";
import type { ValueLabelPaintInput } from "./value-labels.js";
import { paintValueLabels } from "./value-labels.js";

/** A context that records the text and the y of each `fillText`, and the baseline it set. */
const recorder = (): {
	ctx: PaintContext;
	texts: string[];
	draws: Array<{ text: string; y: number; baseline: string }>;
} => {
	const texts: string[] = [];
	const draws: Array<{ text: string; y: number; baseline: string }> = [];
	const state = { textBaseline: "alphabetic" as CanvasTextBaseline };
	const ctx = Object.assign(state, {
		fillText: (text: string, _x: number, y: number) => {
			texts.push(text);
			draws.push({ text, y, baseline: state.textBaseline });
		},
	}) as unknown as PaintContext;
	return { ctx, texts, draws };
};

/** `count` labels named by row, each `width` wide, `spacing` apart. */
const line = (options: {
	count: number;
	spacing: number;
	width: number;
	values?: ReadonlyArray<number | null>;
}): ValueLabelPaintInput => {
	const { count, spacing, width, values } = options;
	const defined = (index: number) => values == null || values[index] != null;
	return {
		texts: Array.from({ length: count }, (_, index) => (defined(index) ? `row ${index}` : "")),
		widths: new Float64Array(count).fill(width),
		minWidth: width,
		rowCount: count,
		xAt: (index) => 100 + index * spacing,
		yAt: () => 50,
		definedAt: defined,
		surfaceWidth: 100 + count * spacing + 100,
		revealRight: Number.POSITIVE_INFINITY,
		plotBottom: 200,
		color: "black",
		fontFamily: "sans-serif",
	};
};

const painted = (input: ValueLabelPaintInput): string[] => {
	const { ctx, texts } = recorder();
	paintValueLabels(ctx, input);
	return texts;
};

describe("paintValueLabels", () => {
	test("paints every label when each clears its neighbor", () => {
		expect(painted(line({ count: 4, spacing: 60, width: 40 }))).toEqual([
			"row 0",
			"row 1",
			"row 2",
			"row 3",
		]);
	});

	test("keeps every other label and the last when neighbors collide", () => {
		// Why 9 rows: the blog's weekly chart shows the even weeks and the last one when narrow.
		expect(painted(line({ count: 9, spacing: 30, width: 40 }))).toEqual([
			"row 0",
			"row 2",
			"row 4",
			"row 6",
			"row 8",
		]);
	});

	test("a last label that collides with the stride step before it replaces that step", () => {
		// Row 8 and row 9 are 30px apart, under one label width and the gap.
		expect(painted(line({ count: 10, spacing: 30, width: 40 }))).toEqual([
			"row 0",
			"row 2",
			"row 4",
			"row 6",
			"row 9",
		]);
	});

	test("a last label that clears the stride step before it paints beside it", () => {
		// Why the wider last gap: on even spacing, a last row off the stride
		// always collides. A time axis can leave a wider gap before it.
		const input = line({ count: 10, spacing: 30, width: 40 });
		const xAt = (index: number) => (index < 9 ? 100 + index * 30 : 100 + 8 * 30 + 60);
		expect(painted({ ...input, xAt })).toEqual([
			"row 0",
			"row 2",
			"row 4",
			"row 6",
			"row 8",
			"row 9",
		]);
	});

	test("a row with no value paints no label and takes no room from its neighbors", () => {
		// Rows 0, 2, and 4 sit 60px apart, which clears 40px labels; 30px would not.
		const values = [1, null, 3, null, 5];
		expect(painted(line({ count: 5, spacing: 30, width: 40, values }))).toEqual([
			"row 0",
			"row 2",
			"row 4",
		]);
	});

	test("a dip labels below its point; a peak, a slope, and an end label above", () => {
		// Rows: 0 end, 1 peak, 2 dip, 3 slope, 4 end. A larger y is lower on screen.
		const ys = [100, 60, 120, 90, 70];
		const { ctx, draws } = recorder();
		paintValueLabels(ctx, {
			...line({ count: 5, spacing: 60, width: 40 }),
			yAt: (index) => ys[index] ?? 0,
		});
		expect(draws.map(({ baseline, y }) => ({ baseline, y }))).toEqual([
			{ baseline: "bottom", y: 94 },
			{ baseline: "bottom", y: 54 },
			{ baseline: "top", y: 126 },
			{ baseline: "bottom", y: 84 },
			{ baseline: "bottom", y: 64 },
		]);
	});

	test("a dip at the plot bottom labels above, where the label fits", () => {
		const ys = [100, 195, 100];
		const { ctx, draws } = recorder();
		paintValueLabels(ctx, {
			...line({ count: 3, spacing: 60, width: 40 }),
			yAt: (index) => ys[index] ?? 0,
		});
		expect(draws[1]).toEqual({ text: "row 1", y: 189, baseline: "bottom" });
	});

	test("a label past the enter reveal waits for the sweep", () => {
		const input = { ...line({ count: 4, spacing: 60, width: 40 }), revealRight: 170 };
		expect(painted(input)).toEqual(["row 0", "row 1"]);
	});
});
