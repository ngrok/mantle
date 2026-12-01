import { describe, expect, test } from "vitest";
import {
	alignedDomain,
	bandCenter,
	bandHitRegion,
	bandStart,
	computeBandLayout,
	invertBand,
	linearCoefficients,
	linearTicks,
	linearTicksAtMost,
	niceDomain,
	niceZeroAnchoredDomain,
} from "./scales.js";

describe("linearCoefficients", () => {
	test("maps the domain onto the range", () => {
		const { k, b } = linearCoefficients([0, 10], [0, 100]);
		expect(0 * k + b).toBe(0);
		expect(5 * k + b).toBe(50);
		expect(10 * k + b).toBe(100);
	});

	test("supports inverted ranges (y axes grow downward)", () => {
		const { k, b } = linearCoefficients([0, 100], [200, 0]);
		expect(0 * k + b).toBe(200);
		expect(100 * k + b).toBe(0);
	});

	test("a degenerate domain maps everything to the range midpoint", () => {
		const { k, b } = linearCoefficients([5, 5], [0, 100]);
		expect(5 * k + b).toBe(50);
		expect(999 * k + b).toBe(50);
	});
});

describe("computeBandLayout", () => {
	test("lays out bands with inner and outer padding", () => {
		const layout = computeBandLayout({
			count: 4,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		// step = 400 / (4 - 0.2 + 0.2) = 100
		expect(layout.step).toBe(100);
		expect(layout.bandwidth).toBe(80);
		expect(layout.offset).toBe(10);
		expect(bandStart(layout, 0)).toBe(10);
		expect(bandStart(layout, 3)).toBe(310);
		expect(bandCenter(layout, 0)).toBe(50);
	});

	test("zero categories yields an empty layout", () => {
		const layout = computeBandLayout({
			count: 0,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		expect(layout.step).toBe(0);
		expect(layout.bandwidth).toBe(0);
	});

	test("a point layout (paddingInner 1) spreads centers with half-step insets", () => {
		const layout = computeBandLayout({
			count: 4,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 1,
			paddingOuter: 0.5,
		});
		expect(layout.bandwidth).toBe(0);
		expect(layout.step).toBe(100);
		expect(bandCenter(layout, 0)).toBe(50);
		expect(bandCenter(layout, 3)).toBe(350);
	});
});

describe("invertBand", () => {
	const layout = computeBandLayout({
		count: 4,
		rangeStart: 0,
		rangeEnd: 400,
		paddingInner: 0.2,
		paddingOuter: 0.1,
	});

	test("a pixel inside a band hits that band", () => {
		expect(invertBand(layout, 50)).toBe(0);
		expect(invertBand(layout, 150)).toBe(1);
		expect(invertBand(layout, 350)).toBe(3);
	});

	test("the padding air between bands belongs to the nearest band (whole-step hit targets)", () => {
		// The gap between band 0 (ends at 90) and band 1 (starts at 110):
		expect(invertBand(layout, 95)).toBe(0);
		expect(invertBand(layout, 105)).toBe(1);
	});

	test("pixels outside the range clamp to the first and last bands", () => {
		expect(invertBand(layout, -50)).toBe(0);
		expect(invertBand(layout, 450)).toBe(3);
	});

	test("an empty layout returns null", () => {
		const empty = computeBandLayout({
			count: 0,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		expect(invertBand(empty, 100)).toBe(null);
	});
});

describe("bandHitRegion", () => {
	// The hover band is drawn from this region, so a region wider or narrower
	// than what invertBand selects paints the highlight over the wrong category.
	test.each([3, 90])("the region is exactly what invertBand maps back, at %i bands", (count) => {
		const layout = computeBandLayout({
			count,
			rangeStart: 0,
			rangeEnd: 1024,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		for (let index = 0; index < count; index++) {
			const region = bandHitRegion(layout, index);
			expect(region.size).toBeCloseTo(layout.step, 10);
			expect(invertBand(layout, region.start + 0.01)).toBe(index);
			expect(invertBand(layout, region.start + region.size / 2)).toBe(index);
			expect(invertBand(layout, region.start + region.size - 0.01)).toBe(index);
		}
		// One pixel past a region belongs to the next category, never to this one.
		for (let index = 0; index < count - 1; index++) {
			const region = bandHitRegion(layout, index);
			expect(invertBand(layout, region.start + region.size + 0.01)).toBe(index + 1);
		}
	});

	test("the regions tile the range end to end, leaving no pixel unclaimed", () => {
		const layout = computeBandLayout({
			count: 5,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		const first = bandHitRegion(layout, 0);
		const last = bandHitRegion(layout, 4);
		expect(first.start).toBeCloseTo(0, 10);
		expect(last.start + last.size).toBeCloseTo(400, 10);
		for (let index = 0; index < 4; index++) {
			const region = bandHitRegion(layout, index);
			expect(region.start + region.size).toBeCloseTo(bandHitRegion(layout, index + 1).start, 10);
		}
	});

	test("the band it covers sits centered in the region", () => {
		const layout = computeBandLayout({
			count: 4,
			rangeStart: 0,
			rangeEnd: 400,
			paddingInner: 0.2,
			paddingOuter: 0.1,
		});
		const region = bandHitRegion(layout, 2);
		expect(bandCenter(layout, 2)).toBeCloseTo(region.start + region.size / 2, 10);
	});
});

describe("linearTicks", () => {
	// Parity fixtures captured from d3-array 3.2.4 before it was inlined; these
	// lock the ported 1/2/5 solver against regressions.
	test("lands on clean 1/2/5-stepped numbers", () => {
		expect(linearTicks([0, 1000], 5)).toEqual([0, 200, 400, 600, 800, 1000]);
	});

	test("steps a spanning-zero domain symmetrically", () => {
		expect(linearTicks([-30, 80], 4)).toEqual([-20, 0, 20, 40, 60, 80]);
	});

	test("produces sub-integer ticks without floating-point drift", () => {
		expect(linearTicks([0, 1], 10)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
		expect(linearTicks([0.001, 0.019], 5)).toEqual([0.005, 0.01, 0.015]);
	});

	test("a flat domain yields the single value", () => {
		expect(linearTicks([5, 5], 5)).toEqual([5]);
	});

	test("a non-positive count yields no ticks", () => {
		expect(linearTicks([0, 100], 0)).toEqual([]);
	});
});

describe("linearTicks with the integer option", () => {
	// Regression: MNTL-56. A small integer-count domain used to grow fractional
	// ticks ("0.5 requests") because the 1/2/5 solver steps below 1.
	test("a small integer domain steps by whole numbers instead of fractions", () => {
		expect(linearTicks([0, 3], 5, { integer: true })).toEqual([0, 1, 2, 3]);
		expect(linearTicks([0, 1], 5, { integer: true })).toEqual([0, 1]);
	});

	test("the integer step wins over a larger requested count", () => {
		expect(linearTicks([0, 3], 10, { integer: true })).toEqual([0, 1, 2, 3]);
	});

	test("domains wide enough for whole steps are unchanged", () => {
		expect(linearTicks([0, 10], 5, { integer: true })).toEqual([0, 2, 4, 6, 8, 10]);
		expect(linearTicks([0, 1000], 5, { integer: true })).toEqual([0, 200, 400, 600, 800, 1000]);
	});

	test("fractional bounds keep only the integers inside them", () => {
		// The padded domain a constant integer series produces (flat 3 → [1.5, 4.5]).
		expect(linearTicks([1.5, 4.5], 5, { integer: true })).toEqual([2, 3, 4]);
		expect(linearTicks([0, 0.5], 5, { integer: true })).toEqual([0]);
	});

	test("a fractional domain containing no integer yields no ticks", () => {
		expect(linearTicks([0.2, 0.8], 5, { integer: true })).toEqual([]);
		expect(linearTicks([2.5, 2.5], 5, { integer: true })).toEqual([]);
	});

	test("a reversed domain counts down by whole steps", () => {
		expect(linearTicks([3, 0], 5, { integer: true })).toEqual([3, 2, 1, 0]);
	});

	test("a flat integer domain yields the single value", () => {
		expect(linearTicks([5, 5], 5, { integer: true })).toEqual([5]);
	});

	test("omitting the option preserves sub-integer stepping", () => {
		expect(linearTicks([0, 3], 5)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3]);
	});
});

describe("linearTicksAtMost", () => {
	// Regression: MNTL-97. A count of 3 over [0, 200] stepped by 50 and put five
	// labels in a 64px plot.
	test("selects a larger step when the stepper overshoots the count", () => {
		expect(linearTicks([0, 200], 3)).toHaveLength(5);
		expect(linearTicksAtMost([0, 200], 3)).toEqual([0, 100, 200]);
		expect(linearTicksAtMost([0, 200], 2)).toEqual([0, 200]);
	});

	test("keeps the stepper's ticks when they already fit", () => {
		expect(linearTicksAtMost([0, 1000], 6)).toEqual([0, 200, 400, 600, 800, 1000]);
		expect(linearTicksAtMost([0, 1750], 4)).toEqual([0, 500, 1000, 1500]);
	});

	test("starts from count and stays below max", () => {
		expect(linearTicksAtMost([0, 1000], 9, { count: 5 })).toEqual([0, 200, 400, 600, 800, 1000]);
		expect(linearTicksAtMost([0, 1000], 4, { count: 5 })).toEqual([0, 500, 1000]);
	});

	test("keeps whole steps in integer mode", () => {
		expect(linearTicksAtMost([0, 3], 2, { integer: true })).toEqual([0, 2]);
	});

	test("never returns more ticks than the count", () => {
		for (const max of [1, 2, 3, 4, 5, 6, 7]) {
			for (const top of [1, 7, 13, 170, 200, 350, 999, 1750]) {
				expect(linearTicksAtMost([0, top], max).length).toBeLessThanOrEqual(max);
				expect(linearTicksAtMost([-top, top], max).length).toBeLessThanOrEqual(max);
			}
		}
	});

	test("returns what a count-by-count search over linearTicks returns", () => {
		const search = (domain: [number, number], max: number, integer: boolean): number[] => {
			let result: number[] = [];
			for (let count = max; count >= 1; count -= 1) {
				result = linearTicks(domain, count, { integer });
				if (result.length <= max) {
					return result;
				}
			}
			return result.slice(0, max);
		};
		const domains: Array<[number, number]> = [
			[0, 200],
			[200, 0],
			[-0.003, 0.0071],
			[1.0001, 1.0003],
			[2.5, 2.5],
			[0, 3],
		];
		for (const domain of domains) {
			for (const max of [1, 2, 3, 5, 8, 40, 400]) {
				for (const integer of [false, true]) {
					expect(linearTicksAtMost(domain, max, { integer })).toEqual(search(domain, max, integer));
				}
			}
		}
	});
});

describe("niceDomain", () => {
	test("expands to tick-aligned bounds", () => {
		expect(niceDomain([3, 97], 5)).toEqual([0, 100]);
	});

	test("keeps already-nice bounds", () => {
		expect(niceDomain([0, 100], 5)).toEqual([0, 100]);
	});

	test("pads a flat domain instead of collapsing", () => {
		const [min, max] = niceDomain([50, 50], 5);
		expect(min).toBeLessThan(50);
		expect(max).toBeGreaterThan(50);
	});

	test("pads a flat zero domain", () => {
		const [min, max] = niceDomain([0, 0], 5);
		expect(min).toBeLessThanOrEqual(0);
		expect(max).toBeGreaterThan(0);
	});

	test("handles sub-integer domains", () => {
		const [min, max] = niceDomain([0.001, 0.019], 5);
		expect(min).toBeLessThanOrEqual(0.001);
		expect(max).toBeGreaterThanOrEqual(0.019);
	});

	test("an inverted domain renders right-side-up instead of producing NaN", () => {
		// Regression: a yDomain override on the wrong side of the data must not
		// blank the chart with NaN coefficients.
		const [min, max] = niceDomain([100, 3], 5);
		expect(min).toBe(0);
		expect(max).toBe(100);
		expect(Number.isNaN(min)).toBe(false);
	});
});

describe("niceZeroAnchoredDomain", () => {
	test("an all-zero domain keeps the baseline at the axis minimum", () => {
		// Regression: niceDomain pads a flat domain to [-1, 1], which floats a bar
		// chart's zero baseline into the middle of the plot.
		expect(niceZeroAnchoredDomain([0, 0], 5)).toEqual([0, 1]);
	});

	test("the anchor leaves the upper bound to niceDomain", () => {
		// The flat case above is the only domain the anchor changes, so these pin
		// that it holds the minimum without also pinning the maximum.
		expect(niceZeroAnchoredDomain([0, 0.4], 5)).toEqual(niceDomain([0, 0.4], 5));
		expect(niceZeroAnchoredDomain([0, 97], 5)).toEqual([0, 100]);
	});

	test("a domain that genuinely reaches below zero keeps its niced bound", () => {
		expect(niceZeroAnchoredDomain([-3, 5], 5)).toEqual(niceDomain([-3, 5], 5));
		expect(niceZeroAnchoredDomain([-5, 0], 5)).toEqual(niceDomain([-5, 0], 5));
	});
});

describe("alignedDomain", () => {
	const left = { domain: [0, 100], tick: 0, step: 20 } as const;

	test("picks the smallest one-digit step that covers the data on the left's ticks", () => {
		// 5 intervals; 2.2e9 / 5 = 4.4e8, so 5e8 is the first step that covers it.
		expect(alignedDomain({ ...left, extent: [0, 2.2e9], fixed: [0, null], integer: true })).toEqual(
			[0, 2.5e9],
		);
	});

	test("fits the data more tightly than a 1/2/5 step", () => {
		// The left axis 0–120M ticks every 20M: 6 intervals. 2,196,467,968 / 6 is
		// 3.66e8, so 4e8 tops it at 2.4B. A 1/2/5 step of 5e8 would top it at 3B.
		expect(
			alignedDomain({
				domain: [0, 1.2e8],
				tick: 0,
				step: 2e7,
				extent: [78_082_526, 2_196_467_968],
				fixed: [null, null],
				integer: true,
			}),
		).toEqual([0, 2.4e9]);
	});

	test("keeps a step such as 0.3 free of float error", () => {
		// 3 * 0.1 is 0.30000000000000004 in floating point.
		expect(alignedDomain({ ...left, extent: [0, 1.3], fixed: [0, null], integer: false })).toEqual([
			0, 1.5,
		]);
	});

	test("returns null rather than a step that flattens the data", () => {
		// 16 over 4 steps needs 4 a step; only 800 lands 2,000 on a half step.
		expect(
			alignedDomain({
				domain: [5, 45],
				tick: 10,
				step: 10,
				extent: [2000, 2016],
				fixed: [2000, null],
				integer: true,
			}),
		).toBeNull();
	});

	test("keeps an exact step across decimal left ticks", () => {
		// 0.4 - 0.3 is 0.10000000000000003, so 0.3 to 0.8 counts a hair under 5 steps.
		expect(
			alignedDomain({
				domain: [0.3, 0.8],
				tick: 0.3,
				step: 0.4 - 0.3,
				extent: [0, 150],
				fixed: [0, 150],
				integer: true,
			}),
		).toEqual([0, 150]);
	});

	test("floats a free minimum down to a whole multiple of its step", () => {
		// 4 intervals over [10, 50]; 15 / 4 = 3.75, so a step of 5 from 0.
		expect(
			alignedDomain({
				domain: [10, 50],
				tick: 10,
				step: 10,
				extent: [3, 18],
				fixed: [null, null],
				integer: false,
			}),
		).toEqual([0, 20]);
	});

	test("keeps half-step ends when the left domain stops between ticks", () => {
		// The left ends sit half a step outside its ticks, and so do the right's.
		expect(
			alignedDomain({
				domain: [5, 45],
				tick: 10,
				step: 10,
				extent: [0, 100],
				fixed: [null, null],
				integer: false,
			}),
		).toEqual([-15, 105]);
	});

	test("keeps both fixed ends when they land on the grid", () => {
		expect(alignedDomain({ ...left, extent: [0, 700], fixed: [0, 1000], integer: false })).toEqual([
			0, 1000,
		]);
	});

	test("returns null when a fixed end cannot land on the grid", () => {
		// 73 over 5 intervals is no step of one significant digit.
		expect(alignedDomain({ ...left, extent: [0, 70], fixed: [0, 73], integer: false })).toBeNull();
	});

	test("lands a fixed maximum on the top tick", () => {
		// Why: a base from the data minimum (71) puts the top at 110 or 121; the
		// ceiling at 100 with a step of 10 covers 71–80 from 50.
		expect(alignedDomain({ ...left, extent: [71, 80], fixed: [null, 100], integer: true })).toEqual(
			[50, 100],
		);
	});

	test("keeps zero on top for negative-only bars", () => {
		expect(
			alignedDomain({
				domain: [-100, 0],
				tick: -100,
				step: 20,
				extent: [-15, -2],
				fixed: [null, 0],
				integer: true,
			}),
		).toEqual([-15, 0]);
	});

	test("keeps a whole step for whole-number data", () => {
		// 2 / 5 = 0.4, so fractional data would step by 0.5.
		expect(
			alignedDomain({
				domain: [0, 10],
				tick: 0,
				step: 2,
				extent: [0, 2],
				fixed: [0, null],
				integer: true,
			}),
		).toEqual([0, 5]);
	});
});
