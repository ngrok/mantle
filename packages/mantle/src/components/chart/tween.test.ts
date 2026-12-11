import { describe, expect, test } from "vitest";
import { ChaseTween, easeCubicOut, easeOutStrong, ValueTween } from "./tween.js";

describe("easeCubicOut", () => {
	test("starts at 0, ends at 1, front-loads motion", () => {
		expect(easeCubicOut(0)).toBe(0);
		expect(easeCubicOut(1)).toBe(1);
		expect(easeCubicOut(0.5)).toBeGreaterThan(0.5);
	});
});

describe("easeOutStrong", () => {
	test("follows the `ease-out-strong` token, cubic-bezier(0.23, 1, 0.32, 1)", () => {
		expect(easeOutStrong(0)).toBe(0);
		expect(easeOutStrong(1)).toBe(1);
		// The curve's midpoint parameter: x = 0.33125, y = 0.875.
		expect(easeOutStrong(0.33125)).toBeCloseTo(0.875, 4);
	});
});

describe("ValueTween", () => {
	test("interpolates toward the target over the duration", () => {
		const tween = new ValueTween();
		tween.retarget([0], { duration: 0, now: 0 });
		tween.retarget([100], { duration: 100, now: 0 });
		expect(tween.active).toBe(true);
		tween.tick(50);
		const mid = tween.values()[0] ?? 0;
		expect(mid).toBeGreaterThan(0);
		expect(mid).toBeLessThan(100);
		expect(tween.tick(100)).toBe(false);
		expect(tween.values()[0]).toBe(100);
		expect(tween.active).toBe(false);
	});

	test("duration 0 snaps immediately (reduced motion)", () => {
		const tween = new ValueTween();
		tween.retarget([1, 2, 3], { duration: 0, now: 0 });
		expect(tween.active).toBe(false);
		expect([...tween.values()]).toEqual([1, 2, 3]);
	});

	test("re-targeting the current values is a no-op (no idle-CPU repaint)", () => {
		// Regression: activating a tween whose target equals the current values
		// restarted a full-duration no-op animation on every identical re-ingest,
		// breaking the idle-at-zero-CPU guarantee (ChaseTween.aim already bailed).
		const tween = new ValueTween();
		tween.retarget([0, 100], { duration: 0, now: 0 });
		tween.retarget([0, 100], { duration: 280, now: 0 });
		expect(tween.active).toBe(false);
		expect(tween.tick(16)).toBe(false);
		expect([...tween.values()]).toEqual([0, 100]);
	});

	test("retargeting mid-flight restarts from the CURRENT values, not the original start", () => {
		const tween = new ValueTween();
		tween.retarget([0], { duration: 0, now: 0 });
		tween.retarget([100], { duration: 100, now: 0 });
		tween.tick(50);
		const midway = tween.values()[0] ?? 0;
		tween.retarget([0], { duration: 100, now: 50 });
		tween.tick(50);
		// Immediately after the interrupt, we're still at the midway value.
		expect(tween.values()[0]).toBeCloseTo(midway, 5);
		tween.tick(150);
		expect(tween.values()[0]).toBe(0);
	});

	test("a length change snaps (no index-misaligned interpolation)", () => {
		const tween = new ValueTween();
		tween.retarget([1, 2], { duration: 0, now: 0 });
		tween.retarget([5, 6, 7], { duration: 100, now: 0 });
		expect(tween.active).toBe(false);
		expect([...tween.values()]).toEqual([5, 6, 7]);
	});

	test("NaN endpoints snap to the target instead of interpolating through NaN", () => {
		const tween = new ValueTween();
		tween.retarget([Number.NaN, 10], { duration: 0, now: 0 });
		tween.retarget([5, 20], { duration: 100, now: 0 });
		tween.tick(50);
		// index 0 came from NaN: snaps to 5. index 1 interpolates normally.
		expect(tween.values()[0]).toBe(5);
		const interpolated = tween.values()[1] ?? 0;
		expect(interpolated).toBeGreaterThan(10);
		expect(interpolated).toBeLessThan(20);
	});

	test("re-targeting a vector containing a gap is a no-op (NaN !== NaN must not read as changed)", () => {
		// Regression: NaN is the documented gap representation in the series
		// buffers, and the engine re-targets them on every ingest. Without the
		// both-gaps equality bail-out, any series with a gap reports "changed"
		// forever and restarts a full-rate 280ms tween several times a second.
		const tween = new ValueTween();
		tween.retarget([0, Number.NaN, 100], { duration: 0, now: 0 });
		tween.retarget([0, Number.NaN, 100], { duration: 280, now: 0 });
		expect(tween.active).toBe(false);
		expect(tween.tick(16)).toBe(false);
		const values = [...tween.values()];
		expect(values[0]).toBe(0);
		expect(values[1]).toBeNaN();
		expect(values[2]).toBe(100);
	});

	test("a gap appearing or filling still counts as a change", () => {
		const gapAppeared = new ValueTween();
		gapAppeared.retarget([0, 50], { duration: 0, now: 0 });
		gapAppeared.retarget([0, Number.NaN], { duration: 280, now: 0 });
		expect(gapAppeared.active).toBe(true);

		const gapFilled = new ValueTween();
		gapFilled.retarget([0, Number.NaN], { duration: 0, now: 0 });
		gapFilled.retarget([0, 50], { duration: 280, now: 0 });
		expect(gapFilled.active).toBe(true);
	});

	test("snap() finishes at the target", () => {
		const tween = new ValueTween();
		tween.retarget([0], { duration: 0, now: 0 });
		tween.retarget([100], { duration: 1000, now: 0 });
		tween.snap();
		expect(tween.active).toBe(false);
		expect(tween.values()[0]).toBe(100);
	});

	/**
	 * A tween that ran its full duration from 0.7 to 0.1. In floating point,
	 * `0.7 + (0.1 - 0.7)` is 0.09999999999999998, so the last interpolation step
	 * misses the target.
	 */
	const finishedDecimalTween = (): ValueTween => {
		const tween = new ValueTween();
		tween.retarget([0.7], { duration: 0, now: 0 });
		tween.retarget([0.1], { duration: 100, now: 0 });
		tween.tick(100);
		return tween;
	};

	test("a finished tween of decimal values holds its exact target", () => {
		expect(finishedDecimalTween().values()[0]).toBe(0.1);
	});

	test("a retarget to equal values after a finished tween stays settled", () => {
		const tween = finishedDecimalTween();
		tween.retarget([0.1], { duration: 100, now: 100 });
		expect(tween.active).toBe(false);
		expect(tween.tick(116)).toBe(false);
	});
});

describe("ChaseTween", () => {
	test("jump sets the value instantly with no animation", () => {
		const chase = new ChaseTween();
		chase.jump([0, 100]);
		expect(chase.active).toBe(false);
		expect([...chase.values()]).toEqual([0, 100]);
	});

	test("aim glides toward the target and terminates at it", () => {
		const chase = new ChaseTween({ speed: 0.2 });
		chase.jump([0]);
		chase.aim([100], 0);
		expect(chase.active).toBe(true);
		chase.tick(16.67);
		const first = chase.values()[0] ?? 0;
		expect(first).toBeGreaterThan(0);
		expect(first).toBeLessThan(100);
		// Run the chase out; the snap epsilon must terminate it exactly.
		let time = 16.67;
		let guard = 0;
		while (chase.tick((time += 16.67)) && guard < 1000) {
			guard += 1;
		}
		expect(guard).toBeLessThan(1000);
		expect(chase.values()[0]).toBe(100);
		expect(chase.active).toBe(false);
	});

	test("re-aiming mid-glide continues from the current value with no restart stutter", () => {
		const chase = new ChaseTween({ speed: 0.2 });
		chase.jump([0]);
		chase.aim([100], 0);
		chase.tick(50);
		const midway = chase.values()[0] ?? 0;
		expect(midway).toBeGreaterThan(0);
		chase.aim([200], 50);
		chase.tick(66.67);
		const after = chase.values()[0] ?? 0;
		// Still moving forward from midway, toward the NEW target.
		expect(after).toBeGreaterThan(midway);
		expect(after).toBeLessThan(200);
	});

	test("regular retargets produce continuous motion (never a dead stop between appends)", () => {
		// Simulates a streaming window: the target advances every 12 frames; the
		// chase must keep moving on every single frame in between.
		const chase = new ChaseTween({ speed: 0.14 });
		chase.jump([0, 60]);
		let time = 0;
		let previous = chase.values()[1] ?? 0;
		for (let append = 1; append <= 5; append++) {
			chase.aim([append, 60 + append], time);
			for (let frame = 0; frame < 12; frame++) {
				time += 16.67;
				chase.tick(time);
				const current = chase.values()[1] ?? 0;
				expect(current).toBeGreaterThan(previous);
				previous = current;
			}
		}
		expect(previous).toBeGreaterThan(60);
	});

	test("a length change jumps instead of interpolating mismatched vectors", () => {
		const chase = new ChaseTween();
		chase.jump([1, 2]);
		chase.aim([5, 6, 7], 0);
		expect(chase.active).toBe(false);
		expect([...chase.values()]).toEqual([5, 6, 7]);
	});

	test("large dt gaps are clamped so a background tab cannot teleport the glide", () => {
		const chase = new ChaseTween({ speed: 0.14 });
		chase.jump([0]);
		chase.aim([100], 0);
		chase.tick(10_000);
		const after = chase.values()[0] ?? 0;
		expect(after).toBeGreaterThan(0);
		expect(after).toBeLessThan(50);
	});

	test("epoch-magnitude domains still glide: the snap threshold follows the journey, not the target size", () => {
		// Regression: with a snap distance relative to |target| (~1.75e12 epoch
		// ms), a streaming time window's 150ms shift snapped on the first tick
		// and live charts never animated.
		const epoch = 1_750_000_000_000;
		const chase = new ChaseTween({ speed: 0.14 });
		chase.jump([epoch, epoch + 60_000]);
		chase.aim([epoch + 150, epoch + 60_150], 0);
		expect(chase.tick(16.67)).toBe(true);
		const first = chase.values()[0] ?? 0;
		expect(first).toBeGreaterThan(epoch);
		expect(first).toBeLessThan(epoch + 150);
	});

	test("all-zero targets settle promptly instead of chasing to Number.EPSILON", () => {
		// Regression: a magnitude-relative threshold degenerated to EPSILON for
		// zero targets (the 1D/2D collapse factors), burning seconds of
		// invisible full-rate repaints after the morph visually settled.
		const chase = new ChaseTween({ speed: 0.16 });
		chase.jump([1, 1]);
		chase.aim([0, 0], 0);
		let time = 0;
		let frames = 0;
		while (chase.tick((time += 16.67)) && frames < 1000) {
			frames += 1;
		}
		// ~1e-3 of the unit journey settles in well under a second of frames.
		expect(frames).toBeLessThan(60);
		expect(chase.values()[0]).toBe(0);
	});

	test("re-aiming the unchanged target on every ingest settles like the no-re-aim control", () => {
		// Regression: live charts re-aim the identical y-domain target on every
		// data ingest (~every few frames). Each re-aim rewrote the journey with
		// the shrinking remaining distance, ratcheting the snap threshold below
		// the float rounding of `current + (target - current) * factor`. The
		// update stopped making representable progress, tick() returned true
		// forever, and the engine repainted at full rate indefinitely.
		const runScenario = (options: {
			reaimEveryNthFrame?: number;
		}): { frames: number; upperValue: number } => {
			const chase = new ChaseTween({ speed: 0.14 });
			chase.jump([0, 60]);
			chase.aim([0, 100], 0);
			let time = 0;
			for (let frame = 1; frame <= 2000; frame++) {
				time += 16.67;
				if (options.reaimEveryNthFrame != null && frame % options.reaimEveryNthFrame === 0) {
					chase.aim([0, 100], time);
				}
				if (!chase.tick(time)) {
					return { frames: frame, upperValue: chase.values()[1] ?? Number.NaN };
				}
			}
			return { frames: Number.POSITIVE_INFINITY, upperValue: chase.values()[1] ?? Number.NaN };
		};
		const control = runScenario({});
		expect(control.frames).toBeLessThan(120);
		expect(control.upperValue).toBe(100);
		// A re-aim every 9 frames mirrors the live chart's ~150ms ingest cadence.
		// An unchanged-target re-aim must be a no-op, so the glide settles in
		// exactly as many frames as the control.
		const reaimed = runScenario({ reaimEveryNthFrame: 9 });
		expect(reaimed.frames).toBe(control.frames);
		expect(reaimed.upperValue).toBe(100);
	});

	test("aiming an inactive chase at its settled value stays settled", () => {
		const chase = new ChaseTween();
		chase.jump([5, 10]);
		chase.aim([5, 10], 0);
		expect(chase.active).toBe(false);
		expect(chase.tick(16.67)).toBe(false);
		expect([...chase.values()]).toEqual([5, 10]);
	});

	test("re-aiming a target containing a gap stays settled (NaN !== NaN must not read as changed)", () => {
		// The ChaseTween mirror of ValueTween's both-gaps bail-out: a gapped
		// domain component would otherwise re-activate the chase on every ingest.
		const chase = new ChaseTween();
		chase.jump([0, Number.NaN]);
		chase.aim([0, Number.NaN], 0);
		expect(chase.active).toBe(false);
		expect(chase.tick(16.67)).toBe(false);

		// A real change beside the gap still re-aims.
		chase.aim([10, Number.NaN], 16.67);
		expect(chase.active).toBe(true);
	});

	test("a sub-resolution remaining delta snaps instead of wedging the chase", () => {
		// With the journey-relative threshold forced down to the Number.EPSILON
		// floor, the remaining delta stalls a few ulps above it: near a target of
		// 100 the per-frame step rounds to zero once the gap shrinks to ~5e-14.
		// The no-progress guard must snap that component so the chase terminates
		// even when the threshold can never be reached.
		const chase = new ChaseTween({ speed: 0.14, epsilon: 0 });
		chase.jump([0]);
		chase.aim([100], 0);
		let time = 0;
		let frames = 0;
		while (chase.tick((time += 16.67)) && frames < 1000) {
			frames += 1;
		}
		expect(frames).toBeLessThan(1000);
		expect(chase.values()[0]).toBe(100);
	});

	test("a settle distance ends the chase once every component is that close to its target", () => {
		/** The 60 Hz ticks a chase from 0 to 100 takes before it reports settled. */
		const ticksToSettle = (settleDistance?: number): { ticks: number; value: number } => {
			const chase = new ChaseTween({ speed: 0.16 });
			chase.jump([0]);
			chase.aim([100], 0);
			let time = 0;
			let ticks = 1;
			while (chase.tick((time += 16.67), settleDistance) && ticks < 1000) {
				ticks += 1;
			}
			return { ticks, value: chase.values()[0] ?? Number.NaN };
		};
		// Each tick leaves 84% of the distance. The journey's own threshold is
		// 0.1% of it: 0.84^40 is the first power under 0.001.
		expect(ticksToSettle()).toEqual({ ticks: 40, value: 100 });
		// A floor of 10 units is 10% of the journey: 0.84^14 is the first power under 0.1.
		expect(ticksToSettle(10)).toEqual({ ticks: 14, value: 100 });
	});

	test("a settle distance under the journey's own threshold changes nothing", () => {
		const chase = new ChaseTween({ speed: 0.16 });
		chase.jump([0]);
		chase.aim([100], 0);
		let time = 0;
		let ticks = 1;
		// The journey's threshold is 0.1 here, so a floor of 0.01 must not shorten or lengthen the chase.
		while (chase.tick((time += 16.67), 0.01) && ticks < 1000) {
			ticks += 1;
		}
		expect(ticks).toBe(40);
	});

	/** Chase `from` to `to` with the engine's half-pixel floor on a 100px axis; returns the high ends per frame. */
	const chaseDomain = (from: [number, number], to: [number, number]): number[] => {
		const chase = new ChaseTween({ speed: 0.16 });
		chase.jump(from);
		chase.aim(to, 0);
		const highs: number[] = [];
		let time = 0;
		while (
			chase.tick(
				(time += 16.67),
				Math.abs((chase.values()[1] ?? 0) - (chase.values()[0] ?? 0)) / 200,
			) &&
			highs.length < 1000
		) {
			highs.push(chase.values()[1] ?? 0);
		}
		return highs;
	};

	test("a domain chase to a flat target settles as fast as a chase with no floor", () => {
		expect(chaseDomain([0, 100], [0, 0]).length).toBeLessThanOrEqual(40);
	});

	test("a wide value axis ends its chase within half a device pixel", () => {
		const chase = new ChaseTween({ speed: 0.16 });
		chase.jump([0, 1000]);
		chase.aim([0, 100], 0);
		let time = 0;
		let previous = 1000;
		// Why 2400: a 1200px axis at a device pixel ratio of 2.
		while (
			chase.tick(
				(time += 16.67),
				Math.abs((chase.values()[1] ?? 0) - (chase.values()[0] ?? 0)) / 4800,
			)
		) {
			previous = chase.values()[1] ?? 0;
		}
		expect(((previous - 100) / 100) * 2400).toBeLessThan(0.6);
	});

	test("a domain that opens from flat glides to a tiny span", () => {
		const chase = new ChaseTween({ speed: 0.16 });
		chase.jump([0, 0]);
		chase.aim([0, 1e-18], 0);
		expect(chase.tick(16.67, 0)).toBe(true);
	});

	test("a domain chase into a tiny target domain crosses it, not past it in one frame", () => {
		const highs = chaseDomain([0, 1e-15], [5e-20, 1e-19]);
		// A value of 2e-19 crosses the top edge while the high end runs from 1e-18 to 2e-19.
		expect(highs.some((high) => high > 2e-19 && high < 1e-18)).toBe(true);
	});

	test("a zoom far into a narrow domain glides through it, not past it in one frame", () => {
		const chase = new ChaseTween();
		chase.jump([0, 1e6]);
		chase.aim([50, 100], 0);
		const highs: number[] = [];
		let time = 0;
		// Why this floor: half a pixel of the current span on a 100px axis, as the engine passes.
		while (
			chase.tick(
				(time += 16.67),
				Math.abs((chase.values()[1] ?? 0) - (chase.values()[0] ?? 0)) / 200,
			)
		) {
			highs.push(chase.values()[1] ?? 0);
		}
		// A value of 120 crosses the top edge while the high end runs from 1,000 to 120.
		expect(highs.some((high) => high > 120 && high < 1000)).toBe(true);
	});
});

describe("ChaseTween glide", () => {
	test("moves the same distance in each equal step of time", () => {
		const chase = new ChaseTween();
		chase.jump([0, 100]);
		chase.glide([200, 300], { now: 0, duration: 200 });
		const steps = [50, 100, 150].map((now) => {
			chase.tick(now);
			return chase.values()[0];
		});
		expect(steps).toStrictEqual([50, 100, 150]);
		expect(chase.tick(200)).toBe(false);
		expect([...chase.values()]).toStrictEqual([200, 300]);
	});

	test("a new target mid-glide starts from the current position", () => {
		const chase = new ChaseTween();
		chase.jump([0]);
		chase.glide([100], { now: 0, duration: 100 });
		chase.tick(40);
		chase.glide([200], { now: 50, duration: 100 });
		// The second line starts at 50 (the first line's value at 50 ms) and ends at 200.
		chase.tick(100);
		expect(chase.values()[0]).toBe(125);
	});

	test("aim at a new target after a glide chases from the current position", () => {
		const chase = new ChaseTween();
		chase.jump([0]);
		chase.glide([100], { now: 0, duration: 100 });
		chase.aim([200], 50);
		expect(chase.values()[0]).toBe(50);
		expect(chase.tick(66.67)).toBe(true);
		const value = chase.values()[0] ?? 0;
		expect(value).toBeGreaterThan(50);
		expect(value).toBeLessThan(200);
	});

	test("aim at the glide's own target keeps the constant speed", () => {
		const chase = new ChaseTween();
		chase.jump([0]);
		chase.glide([100], { now: 0, duration: 100 });
		chase.aim([100], 50);
		chase.tick(75);
		expect(chase.values()[0]).toBe(75);
	});

	test("a glide to the settled target stays settled", () => {
		const chase = new ChaseTween();
		chase.jump([1, 2]);
		chase.glide([1, 2], { now: 0, duration: 100 });
		expect(chase.active).toBe(false);
		expect(chase.tick(16)).toBe(false);
	});

	test("a glide to its own target keeps its line", () => {
		const chase = new ChaseTween();
		chase.jump([0]);
		chase.glide([100], { now: 0, duration: 100 });
		chase.glide([100], { now: 50, duration: 100 });
		chase.tick(75);
		expect(chase.values()[0]).toBe(75);
	});

	test("a zero duration lands on the target at once", () => {
		const chase = new ChaseTween();
		chase.jump([0]);
		chase.glide([10], { now: 0, duration: 0 });
		expect(chase.active).toBe(false);
		expect(chase.values()[0]).toBe(10);
	});
});
