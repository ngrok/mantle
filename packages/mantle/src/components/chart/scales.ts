// The 1/2/5 "nice step" tick solver, ported from d3-array 3.2.4 (`ticks` /
// `tickIncrement`) so the chart engine doesn't pull the whole d3-array package
// in for two pure functions. Behavior is identical: `scales.test.ts` locks the
// parity cases (sub-integer, negative, reversed, and flat domains).
const e10 = Math.sqrt(50);
const e5 = Math.sqrt(10);
const e2 = Math.sqrt(2);

/** The 1/2/5/10 multiplier that rounds a step's mantissa (`error`, in [1, 10)) to a nice step. */
const niceFactor = (error: number): number => {
	if (error >= e10) {
		return 10;
	}
	if (error >= e5) {
		return 5;
	}
	if (error >= e2) {
		return 2;
	}
	return 1;
};

/**
 * Options for tick generation.
 */
type TickOptions = {
	/**
	 * Clamp the tick step to whole numbers so every tick is an integer: the
	 * shape for axes whose backing data is entirely integer-valued (counts),
	 * where a "1.5" gridline label is meaningless. May yield fewer ticks than
	 * `count`; a domain containing no integer yields no ticks.
	 */
	integer?: boolean;
};

/**
 * Solve for the tick range as scaled integers: returns `[i1, i2, inc]` where the
 * ticks are `i1..i2` multiplied by `inc`. A negative `inc` encodes a sub-integer
 * step: divide by `-inc` instead of multiplying, which keeps sub-integer ticks
 * free of floating-point drift.
 */
const tickSpec = (
	start: number,
	stop: number,
	count: number,
	options?: TickOptions,
): [number, number, number] => {
	const rawStep = (stop - start) / Math.max(0, count);
	// Integer mode: a step below 1 would place fractional ticks; clamping to 1
	// keeps the 1/2/5 progression (whose steps at or above 1 are all whole).
	const step = options?.integer ? Math.max(1, rawStep) : rawStep;
	const power = Math.floor(Math.log10(step));
	const error = step / Math.pow(10, power);
	const factor = niceFactor(error);
	let i1;
	let i2;
	let inc;
	if (power < 0) {
		inc = Math.pow(10, -power) / factor;
		i1 = Math.round(start * inc);
		i2 = Math.round(stop * inc);
		if (i1 / inc < start) {
			i1 += 1;
		}
		if (i2 / inc > stop) {
			i2 -= 1;
		}
		inc = -inc;
	} else {
		inc = Math.pow(10, power) * factor;
		i1 = Math.round(start / inc);
		i2 = Math.round(stop / inc);
		if (i1 * inc < start) {
			i1 += 1;
		}
		if (i2 * inc > stop) {
			i2 -= 1;
		}
	}
	if (i2 < i1 && 0.5 <= count && count < 2) {
		return tickSpec(start, stop, count * 2, options);
	}
	return [i1, i2, inc];
};

/**
 * Human-friendly tick values (1/2/5 stepping) spanning `[start, stop]` for the
 * requested approximate `count`. Returns `[start]` for a flat domain (unless
 * integer mode excludes a fractional one) and `[]` for a non-positive count.
 *
 * @example
 * ```ts
 * ticks(0, 1000, 5); // [0, 200, 400, 600, 800, 1000]
 * ticks(0, 3, 5, { integer: true }); // [0, 1, 2, 3]
 * ```
 */
const ticks = (start: number, stop: number, count: number, options?: TickOptions): number[] => {
	if (!(count > 0)) {
		return [];
	}
	if (start === stop) {
		// A flat fractional domain (an explicitly flat fractional override) has
		// no integer to tick; the no-fractional-ticks contract is absolute.
		if (options?.integer && !Number.isInteger(start)) {
			return [];
		}
		return [start];
	}
	const reverse = stop < start;
	const [i1, i2, inc] = reverse
		? tickSpec(stop, start, count, options)
		: tickSpec(start, stop, count, options);
	if (!(i2 >= i1)) {
		return [];
	}
	const length = i2 - i1 + 1;
	const result: number[] = [];
	for (let i = 0; i < length; i += 1) {
		// Reversed domains count down from i2; a negative `inc` divides to keep
		// sub-integer ticks exact rather than multiplying by a fraction.
		const scaledIndex = reverse ? i2 - i : i1 + i;
		result.push(inc < 0 ? scaledIndex / -inc : scaledIndex * inc);
	}
	return result;
};

/** The length of the array {@link ticks} returns, without building it. */
const tickTotal = (start: number, stop: number, count: number, options?: TickOptions): number => {
	if (!(count > 0)) {
		return 0;
	}
	if (start === stop) {
		return options?.integer && !Number.isInteger(start) ? 0 : 1;
	}
	const [i1, i2] =
		stop < start ? tickSpec(stop, start, count, options) : tickSpec(start, stop, count, options);
	return i2 >= i1 ? i2 - i1 + 1 : 0;
};

/**
 * The tick increment for `[start, stop]`: a positive result is the step size; a
 * negative `-inc` encodes a sub-integer step of `1 / inc`. Callers snap outward
 * with this by scaling up, rounding, and scaling back down.
 *
 * @example
 * ```ts
 * tickIncrement(0, 100, 5); // 20
 * tickIncrement(0, 1, 5); // -5  (i.e. a step of 0.2)
 * ```
 */
const tickIncrement = (start: number, stop: number, count: number): number =>
	tickSpec(start, stop, count)[2];

/**
 * Plain multiply-add coefficients derived from a linear domain→range mapping.
 * A paint loop maps each point with `value * k + b`, so 100k+ points cost no
 * call per point.
 *
 * @example
 * ```ts
 * const { k, b } = linearCoefficients([0, 100], [0, 640]);
 * const x = 25 * k + b; // 160
 * ```
 */
type LinearCoefficients = {
	k: number;
	b: number;
};

/**
 * Derive `pos = value * k + b` coefficients for a linear domain→range mapping.
 * A degenerate (zero-width) domain maps every value to the range midpoint.
 *
 * @example
 * ```ts
 * const { k, b } = linearCoefficients([0, 10], [0, 100]);
 * expect(5 * k + b).toBe(50);
 * ```
 */
const linearCoefficients = (
	domain: readonly [number, number],
	range: readonly [number, number],
): LinearCoefficients => {
	const domainSpan = domain[1] - domain[0];
	if (domainSpan === 0) {
		return { k: 0, b: (range[0] + range[1]) / 2 };
	}
	const k = (range[1] - range[0]) / domainSpan;
	return { k, b: range[0] - domain[0] * k };
};

/**
 * Whether a projected position lies in `[start, start + size]`. Why the
 * slack: `value * k + b` rounds, and the error grows with the size of `b`, as
 * on an epoch time axis or a narrow domain around a large value.
 *
 * @example
 * ```ts
 * expect(inPlotSpan(100.0005, 0, 0, 100)).toBe(true);
 * ```
 */
const inPlotSpan = (position: number, intercept: number, start: number, size: number): boolean => {
	// Why the cap: a narrow domain around a huge value must not admit a point well outside.
	const slack = Math.min(
		0.5,
		1e-3 + 4 * Number.EPSILON * (Math.abs(position) + 2 * Math.abs(intercept)),
	);
	return position >= start - slack && position <= start + size + slack;
};

/**
 * The computed geometry of a categorical band axis: `count` bands laid across
 * `[rangeStart, rangeEnd]` with proportional inner/outer padding. Hand-rolled
 * instead of d3's `scaleBand` so inversion (pixel → band index) falls out of
 * the same step math.
 */
type BandLayout = {
	count: number;
	rangeStart: number;
	/** Distance from one band's start to the next band's start. */
	step: number;
	/** The paintable thickness of one band. */
	bandwidth: number;
	/** Offset from `rangeStart` to the first band's start. */
	offset: number;
};

/**
 * Lay out `count` categorical bands across a pixel range.
 *
 * @example
 * ```ts
 * const layout = computeBandLayout({ count: 4, rangeStart: 0, rangeEnd: 400, paddingInner: 0.2, paddingOuter: 0.1 });
 * const x = bandStart(layout, 0);
 * ```
 */
const computeBandLayout = (options: {
	count: number;
	rangeStart: number;
	rangeEnd: number;
	/** Fraction of the step left as air between adjacent bands (0–1). */
	paddingInner: number;
	/** Fraction of the step left as air before the first and after the last band. */
	paddingOuter: number;
}): BandLayout => {
	const { count, rangeStart, rangeEnd, paddingInner, paddingOuter } = options;
	const span = rangeEnd - rangeStart;
	if (count <= 0 || span <= 0) {
		return { count: Math.max(0, count), rangeStart, step: 0, bandwidth: 0, offset: 0 };
	}
	const step = span / Math.max(1, count - paddingInner + paddingOuter * 2);
	const bandwidth = step * (1 - paddingInner);
	const offset = step * paddingOuter;
	return { count, rangeStart, step, bandwidth, offset };
};

/**
 * The pixel where band `index` starts.
 *
 * @example
 * ```ts
 * const x = bandStart(layout, 2);
 * ```
 */
const bandStart = (layout: BandLayout, index: number): number =>
	layout.rangeStart + layout.offset + index * layout.step;

/**
 * The pixel at the center of band `index`.
 *
 * @example
 * ```ts
 * const centerX = bandCenter(layout, 0);
 * ```
 */
const bandCenter = (layout: BandLayout, index: number): number =>
	bandStart(layout, index) + layout.bandwidth / 2;

/**
 * The pixel span that hits band `index`: the whole step, including the
 * padding air on either side of the band itself. This is exactly the span
 * {@link invertBand} maps back to `index`, so a hover highlight drawn from it
 * covers one category and no part of a neighbor.
 *
 * @example
 * ```ts
 * const region = bandHitRegion(layout, index);
 * band.style.width = `${region.size}px`;
 * ```
 */
const bandHitRegion = (layout: BandLayout, index: number): { start: number; size: number } => ({
	start: bandStart(layout, index) - (layout.step - layout.bandwidth) / 2,
	size: layout.step,
});

/**
 * Invert a pixel position to the nearest band index, clamped to the domain.
 * Returns `null` when the layout has no bands. Any pixel within a band's whole
 * step (including its padding air) hits that band, so hover targets are never
 * smaller than the step.
 *
 * @example
 * ```ts
 * const index = invertBand(layout, pointerX);
 * ```
 */
const invertBand = (layout: BandLayout, pixel: number): number | null => {
	if (layout.count === 0 || layout.step === 0) {
		return null;
	}
	const raw = Math.floor(
		(pixel - layout.rangeStart - layout.offset + layout.step / 2 - layout.bandwidth / 2) /
			layout.step,
	);
	return Math.min(layout.count - 1, Math.max(0, raw));
};

/**
 * Human-friendly ticks (1/2/5 stepping) for a linear domain. With
 * `{ integer: true }` the step is clamped to whole numbers, so an axis backed
 * by integer-only data (counts) never grows fractional ticks like `1.5`.
 *
 * @example
 * ```ts
 * linearTicks([0, 1000], 5); // [0, 200, 400, 600, 800, 1000]
 * linearTicks([0, 3], 5, { integer: true }); // [0, 1, 2, 3]
 * ```
 */
const linearTicks = (
	domain: readonly [number, number],
	count: number,
	options?: TickOptions,
): number[] => ticks(domain[0], domain[1], count, options);

/**
 * {@link linearTicks} that never returns more than `max` ticks. The 1/2/5
 * stepper can return almost twice the `count` it is asked for, so this lowers
 * the count until the result fits, which selects a larger step. `count` is the
 * first count it tries, and defaults to `max`.
 *
 * @example
 * ```ts
 * linearTicks([0, 200], 3); // [0, 50, 100, 150, 200]
 * linearTicksAtMost([0, 200], 3); // [0, 100, 200]
 * linearTicksAtMost([0, 1000], 9, { count: 5 }); // [0, 200, 400, 600, 800, 1000]
 * ```
 */
const linearTicksAtMost = (
	domain: readonly [number, number],
	max: number,
	options?: TickOptions & { count?: number },
): number[] => {
	// Why count first: a large `max` can try many counts, and each one would
	// build a full tick array only to drop it.
	let count = Math.floor(Math.min(options?.count ?? max, max));
	while (count > 1 && tickTotal(domain[0], domain[1], count, options) > max) {
		count -= 1;
	}
	// A count of 1 can still produce two ticks, which a `max` below 2 cannot hold.
	return linearTicks(domain, count, options).slice(0, Math.max(0, Math.floor(max)));
};

/**
 * Expand a `[min, max]` domain to "nice" human-friendly bounds that land on
 * tick values.
 *
 * @example
 * ```ts
 * niceDomain([3, 97], 5); // [0, 100]
 * ```
 */
const niceDomain = (domain: readonly [number, number], count: number): [number, number] => {
	if (domain[0] > domain[1]) {
		// An inverted domain (e.g. a `domain` override on the wrong side of the
		// data) would produce NaN steps; render it right-side-up instead.
		return niceDomain([domain[1], domain[0]], count);
	}
	if (domain[0] === domain[1]) {
		// A flat domain would divide by zero everywhere downstream; pad it so a
		// constant series paints mid-plot instead of crashing or filling the plot.
		const value = domain[0];
		// Why the fallback of one: half the smallest number rounds to zero.
		const pad = Math.abs(value) * 0.5 || 1;
		return niceDomain([value - pad, value + pad], count);
	}
	// d3-array's nice(): snap the bounds outward, then re-tick the widened
	// domain and repeat until the step stops changing. A single pass can leave
	// bounds that don't land on tick values, because widening the domain can
	// select a coarser step than the one the raw domain implied. Iterations are
	// bounded. d3 relies on convergence within a couple of passes; the cap only
	// guards a pathological step that never settles.
	let start = domain[0];
	let stop = domain[1];
	let previousStep = Number.NaN;
	for (let iteration = 0; iteration < 10; iteration++) {
		// The tick increment is positive for a step of that size, negative for a
		// sub-integer step of `1 / -step`.
		const step = tickIncrement(start, stop, count);
		if (step === previousStep || step === 0 || !Number.isFinite(step)) {
			break;
		}
		if (step > 0) {
			start = Math.floor(start / step) * step;
			stop = Math.ceil(stop / step) * step;
		} else {
			const inc = -step;
			start = Math.floor(start * inc) / inc;
			stop = Math.ceil(stop * inc) / inc;
		}
		previousStep = step;
	}
	return [start, stop];
};

/**
 * {@link niceDomain}, with the lower bound held at zero when the data starts
 * there. Bars encode value by length from a zero baseline, so nicing must
 * never widen the axis below it: an all-zero series has a flat domain, which
 * `niceDomain` pads to `[-1, 1]` and which would float the baseline mid-plot.
 * A domain that genuinely reaches below zero keeps its niced bound.
 *
 * @example
 * ```ts
 * niceZeroAnchoredDomain([0, 0], 5); // [0, 1]
 * niceZeroAnchoredDomain([-3, 5], 5); // [-4, 6], same as niceDomain
 * ```
 */
const niceZeroAnchoredDomain = (
	domain: readonly [number, number],
	count: number,
): [number, number] => {
	const niced = niceDomain(domain, count);
	return domain[0] === 0 ? [0, niced[1]] : niced;
};

/**
 * The mantissas of an aligned axis's step. Why more than 1/2/5: the second
 * axis spans as many steps as the first, so a 1/2/5 step can leave it half
 * empty. Each has one significant digit, so a default label is exact.
 */
const ALIGNED_STEPS = [1, 2, 3, 4, 5, 6, 8];

/**
 * The domain of a second value axis whose ticks land on the first axis's
 * ticks, so one set of grid lines reads on both sides. The result covers
 * `extent`, keeps each `fixed` end exactly, and puts a round value (a whole
 * multiple of a step of one significant digit) on each tick of the first
 * axis. Returns `null` when no step within a few sizes of the data meets the
 * fixed ends.
 *
 * @example
 * ```ts
 * // Left axis 0–100 with ticks every 20; right data reaches 2.2 billion.
 * alignedDomain({
 *   domain: [0, 100],
 *   tick: 0,
 *   step: 20,
 *   extent: [0, 2.2e9],
 *   fixed: [0, null],
 *   integer: true,
 * }); // [0, 2.5e9]: right ticks 0, 0.5e9, 1e9, … sit on the left's 0, 20, 40, …
 * ```
 */
const alignedDomain = (options: {
	/** The first axis's domain. */
	domain: readonly [number, number];
	/** A tick of the first axis. */
	tick: number;
	/** The distance between the first axis's ticks. */
	step: number;
	/** The second axis's data extent. */
	extent: readonly [number, number];
	/** The fixed ends of the second axis; `null` for an end that follows the data. */
	fixed: readonly [number | null, number | null];
	/** Whether the second axis holds whole numbers only, which keeps its step whole. */
	integer: boolean;
}): [number, number] | null => {
	const { domain, tick, step, fixed, integer } = options;
	// The first axis's ends, in steps from `tick`.
	const below = (domain[0] - tick) / step;
	const above = (domain[1] - tick) / step;
	const min = fixed[0] ?? options.extent[0];
	const max = fixed[1] ?? options.extent[1];
	if (!(step > 0) || !(above > below) || min > max) {
		return null;
	}
	const raw = (max - min) / (above - below) || Math.abs(max) || 1;
	const power = 10 ** Math.floor(Math.log10(raw));
	// Why a bound: past ten times the step the data needs, the data fills less
	// than a tenth of the axis, and ticks of its own read better.
	const largest = 10 * (integer ? Math.max(1, raw) : raw);
	for (let attempt = 0; attempt < 3 * ALIGNED_STEPS.length; attempt++) {
		const mantissa = ALIGNED_STEPS[attempt % ALIGNED_STEPS.length] ?? 1;
		// Why the precision: `3 * 0.1` is 0.30000000000000004.
		const secondStep = Number(
			(mantissa * power * 10 ** Math.floor(attempt / ALIGNED_STEPS.length)).toPrecision(12),
		);
		if (secondStep > largest) {
			break;
		}
		// Why the tolerance: decimal left ticks such as 0.3 to 0.8 count a hair
		// under five steps, which puts `raw` a hair over an exact step.
		if (secondStep < raw * (1 - 1e-9) || (integer && secondStep < 1)) {
			continue;
		}
		// The second axis's value at `tick`, a whole multiple of its step.
		let base = Math.floor((min - below * secondStep) / secondStep + 1e-9) * secondStep;
		if (fixed[0] != null) {
			base = fixed[0] - below * secondStep;
		} else if (fixed[1] != null) {
			// Why the top: a fixed maximum is an end the step must land on.
			base = fixed[1] - above * secondStep;
		}
		const multiple = base / secondStep;
		if (Math.abs(multiple - Math.round(multiple)) > 1e-9) {
			continue;
		}
		const bottom = fixed[0] ?? base + below * secondStep;
		const top = base + above * secondStep;
		const tolerance = secondStep * 1e-9;
		if (top < max - tolerance || bottom > min + tolerance) {
			continue;
		}
		if (fixed[1] != null && Math.abs(top - fixed[1]) > tolerance) {
			continue;
		}
		return [bottom, fixed[1] ?? top];
	}
	return null;
};

export type {
	//,
	BandLayout,
	LinearCoefficients,
};
export {
	inPlotSpan,
	//,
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
	tickIncrement,
};
