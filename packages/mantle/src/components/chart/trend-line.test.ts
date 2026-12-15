import { describe, expect, test } from "vitest";
import { fitLinear } from "./trend-line.js";

const all = (xs: Float64Array): number[] => [...xs.keys()];

describe("fitLinear", () => {
	test("returns the least-squares line from the lowest x to the highest x", () => {
		// Hand fit: mean x 1.75, mean y 3.25, Sxx 8.75, Sxy 12.25, so the slope
		// is 1.4 and the intercept 0.8.
		const xs = Float64Array.from([0, 1, 2, 4]);
		const values = Float64Array.from([1, 3, 2, 7]);
		const segment = fitLinear({ xs, values, indexes: all(xs) });
		expect(segment?.x0).toBe(0);
		expect(segment?.x1).toBe(4);
		expect(segment?.y0).toBeCloseTo(0.8, 10);
		expect(segment?.y1).toBeCloseTo(6.4, 10);
	});

	test("skips a gap, and fits only the rows it is given", () => {
		const xs = Float64Array.from([0, 1, 2, 3, 9]);
		const values = Float64Array.from([1, Number.NaN, 3, 4, 100]);
		// Why row 4 is left out: it belongs to another series' indexes.
		const segment = fitLinear({ xs, values, indexes: [0, 1, 2, 3] });
		// Points (0, 1), (2, 3), (3, 4) lie on y = x + 1.
		expect(segment?.x1).toBe(3);
		expect(segment?.y0).toBeCloseTo(1, 10);
		expect(segment?.y1).toBeCloseTo(4, 10);
	});

	test("keeps its precision on epoch milliseconds", () => {
		const start = Date.UTC(2026, 0, 1);
		const xs = Float64Array.from([start, start + 1_000, start + 2_000, start + 3_000]);
		const values = Float64Array.from([10, 12, 14, 16]);
		const segment = fitLinear({ xs, values, indexes: all(xs) });
		expect(segment?.y0).toBeCloseTo(10, 6);
		expect(segment?.y1).toBeCloseTo(16, 6);
	});

	test("keeps its precision on a dense cloud at two adjacent milliseconds", () => {
		// Why 10,000 points: a sum of raw epochs passes 2^53 and drops the millisecond.
		const start = Date.UTC(2026, 0, 1);
		const xs = Float64Array.from({ length: 10_000 }, (_, index) => start + (index < 5_000 ? 0 : 1));
		const values = Float64Array.from({ length: 10_000 }, (_, index) => (index < 5_000 ? 0 : 1));
		const segment = fitLinear({ xs, values, indexes: all(xs) });
		expect(segment?.y0).toBeCloseTo(0, 6);
		expect(segment?.y1).toBeCloseTo(1, 6);
	});

	test.each([
		{ case: "one point", xs: [1], values: [2] },
		{ case: "points that all share one x", xs: [5, 5, 5], values: [1, 2, 3] },
	])("returns null for $case", ({ xs, values }) => {
		const columnX = Float64Array.from(xs);
		expect(
			fitLinear({ xs: columnX, values: Float64Array.from(values), indexes: all(columnX) }),
		).toBeNull();
	});
});
