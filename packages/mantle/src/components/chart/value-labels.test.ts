import { describe, expect, test } from "vitest";
import type { PaintContext } from "./paint-backend.js";
import type { ValueLabelPaintInput } from "./value-labels.js";
import { paintMeasuredLabels } from "./value-labels.js";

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
	const rows = Array.from({ length: count }, (_, index) => index);
	return {
		texts: rows.map((index) => (defined(index) ? `row ${index}` : "")),
		widths: new Float64Array(count).fill(width),
		labeled: Int32Array.from(rows.filter(defined)),
		kept: new Int32Array(count),
		rowCount: count,
		xAt: (index) => 100 + index * spacing,
		yAt: () => 50,
		definedAt: defined,
		connectNulls: true,
		revealRight: Number.POSITIVE_INFINITY,
		plot: { left: 0, top: 0, width: 100 + count * spacing + 100, height: 200 },
		span: { left: 0, right: 100 + count * spacing + 100 },
		color: "black",
		fontFamily: "sans-serif",
	};
};

const painted = (input: ValueLabelPaintInput): string[] => {
	const { ctx, texts } = recorder();
	paintMeasuredLabels(ctx, input);
	return texts;
};

describe("paintMeasuredLabels", () => {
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
		paintMeasuredLabels(ctx, {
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
		paintMeasuredLabels(ctx, {
			...line({ count: 3, spacing: 60, width: 40 }),
			yAt: (index) => ys[index] ?? 0,
		});
		expect(draws[1]).toEqual({ text: "row 1", y: 189, baseline: "bottom" });
	});

	test("a lone label between two gaps paints", () => {
		const values = [null, 5, null];
		expect(painted(line({ count: 3, spacing: 10, width: 40, values }))).toEqual(["row 1"]);
	});

	test("thinning skips the gaps, so sparse labels that clear each other all paint", () => {
		// Labels only at rows 0, 4, and 9: 40px and 50px apart clear 20px labels.
		const values = [0, null, null, null, 4, null, null, null, null, 9];
		expect(painted(line({ count: 10, spacing: 10, width: 20, values }))).toEqual([
			"row 0",
			"row 4",
			"row 9",
		]);
	});

	test("labels moved inward from the edges check their collisions where they paint", () => {
		// Points at 8, 160, and 312 on a 320px surface paint 140px labels at 70,
		// 160, and 250, which collide; stride 2 keeps rows 0 and 2.
		const input = line({ count: 3, spacing: 0, width: 140 });
		const xs = [8, 160, 312];
		expect(
			painted({
				...input,
				xAt: (index) => xs[index] ?? 0,
				plot: { left: 0, top: 0, width: 320, height: 200 },
				span: { left: 0, right: 320 },
			}),
		).toEqual(["row 0", "row 2"]);
	});

	test("when even the first and the last label collide, the last alone paints", () => {
		const input = line({ count: 2, spacing: 0, width: 200 });
		const xs = [40, 280];
		expect(
			painted({
				...input,
				xAt: (index) => xs[index] ?? 0,
				plot: { left: 0, top: 0, width: 320, height: 200 },
				span: { left: 0, right: 320 },
			}),
		).toEqual(["row 1"]);
	});

	test("a label near a y-axis gutter moves inward to clear its tick labels", () => {
		const xs: number[] = [];
		const ctx = {
			fillText: (_text: string, x: number) => {
				xs.push(x);
			},
		} as unknown as PaintContext;
		const input = line({ count: 1, spacing: 0, width: 40 });
		paintMeasuredLabels(ctx, { ...input, xAt: () => 45, span: { left: 40, right: 300 } });
		expect(xs).toEqual([60]);
	});

	test("a last label on a stride step that collides with the step before it replaces it", () => {
		// Rows 2 and 3 sit 30px apart, under 40px labels; every other pair clears.
		const xs = [0, 60, 120, 150];
		const input = line({ count: 4, spacing: 0, width: 40 });
		expect(
			painted({
				...input,
				xAt: (index) => 100 + (xs[index] ?? 0),
				plot: { left: 0, top: 0, width: 400, height: 200 },
				span: { left: 0, right: 400 },
			}),
		).toEqual(["row 0", "row 1", "row 3"]);
	});

	test("a label wider than its span paints nowhere and takes no room", () => {
		const input = line({ count: 3, spacing: 60, width: 40 });
		const widths = Float64Array.from([40, 500, 40]);
		expect(painted({ ...input, widths })).toEqual(["row 0", "row 2"]);
	});

	test("a point outside the plot paints no label", () => {
		// Row 1 sits under a fixed y domain, below the plot bottom.
		const ys = [50, 260, 50];
		const input = line({ count: 3, spacing: 60, width: 40 });
		expect(painted({ ...input, yAt: (index) => ys[index] ?? 0 })).toEqual(["row 0", "row 2"]);
	});

	test("a row that cannot paint does not hide a collision between its neighbors", () => {
		// Rows 0 and 2 are 20px apart, under a 40px label; row 1 is wider than the plot.
		const input = {
			...line({ count: 3, spacing: 10, width: 40 }),
			plot: { left: 0, top: 0, width: 100, height: 100 },
			span: { left: 0, right: 100 },
			xAt: (index: number) => 30 + index * 10,
			widths: Float64Array.from([40, 120, 40]),
		};
		expect(painted(input)).toEqual(["row 2"]);
	});

	test("the only point inside the plot keeps its label when the ends are outside", () => {
		const ys = [125, 50, 125];
		const input = {
			...line({ count: 3, spacing: 10, width: 40 }),
			plot: { left: 0, top: 0, width: 100, height: 100 },
			span: { left: 0, right: 100 },
			xAt: (index: number) => 30 + index * 10,
			yAt: (index: number) => ys[index] ?? 0,
		};
		expect(painted(input)).toEqual(["row 1"]);
	});

	test("a dip across a gap labels below, as the line joins across the gap", () => {
		const ys = [20, 0, 100, 0, 20];
		const values = [9, null, 5, null, 9];
		const { ctx, draws } = recorder();
		paintMeasuredLabels(ctx, {
			...line({ count: 5, spacing: 60, width: 40, values }),
			yAt: (index) => ys[index] ?? 0,
		});
		expect(draws.map(({ text, baseline }) => `${text} ${baseline}`)).toEqual([
			"row 0 bottom",
			"row 2 top",
			"row 4 bottom",
		]);
	});

	test("a line at a reveal of 0 paints no label, not even at its first point", () => {
		const input = { ...line({ count: 3, spacing: 60, width: 40 }), xAt: (i: number) => i * 60 };
		expect(painted({ ...input, revealRight: 0 })).toEqual([]);
	});

	test("without connectNulls, a point between gaps is no dip", () => {
		const ys = [20, 0, 100, 0, 20];
		const values = [9, null, 5, null, 9];
		const { ctx, draws } = recorder();
		paintMeasuredLabels(ctx, {
			...line({ count: 5, spacing: 60, width: 40, values }),
			yAt: (index) => ys[index] ?? 0,
			connectNulls: false,
		});
		expect(draws.map(({ baseline }) => baseline)).toEqual(["bottom", "bottom", "bottom"]);
	});

	test("a point a fraction of a pixel past the plot edge keeps its label", () => {
		const input = line({ count: 2, spacing: 100, width: 20 });
		expect(
			painted({ ...input, plot: { left: 0, top: 0, width: 200.2 - 0.3, height: 200 } }),
		).toEqual(["row 0", "row 1"]);
	});

	test("a label past the enter reveal waits for the sweep", () => {
		const input = { ...line({ count: 4, spacing: 60, width: 40 }), revealRight: 170 };
		expect(painted(input)).toEqual(["row 0", "row 1"]);
	});
});
