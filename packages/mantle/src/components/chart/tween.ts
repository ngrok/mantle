/**
 * Interruptible value tweens for chart transitions.
 *
 * Each animated channel (x domain, y domain, per-datum series buffers) owns
 * one `ValueTween`. Retargeting an active tween starts from the CURRENT
 * interpolated values, never the original start, and tweens are ticked from
 * the engine's paint loop. There is no per-tween timer and React state is
 * never touched per frame. `prefers-reduced-motion` collapses every tween to
 * a snap by passing `duration: 0`.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/**
 * Cubic ease-out: fast start, gentle settle.
 */
const easeCubicOut = (t: number): number => 1 - (1 - t) ** 3;

/** One axis of a cubic Bézier from `0` to `1` with control points `p1` and `p2`, at parameter `s`. */
const bezierAxis = (p1: number, p2: number, s: number): number =>
	3 * (1 - s) ** 2 * s * p1 + 3 * (1 - s) * s ** 2 * p2 + s ** 3;

/**
 * The `ease-out-strong` token, `cubic-bezier(0.23, 1, 0.32, 1)`, for a canvas
 * paint that has no CSS timing function. Most of the distance moves at once.
 *
 * @example
 * ```ts
 * easeOutStrong(0.5); // about 0.97
 * ```
 */
const easeOutStrong = (t: number): number => {
	if (t <= 0 || t >= 1) {
		return t <= 0 ? 0 : 1;
	}
	// Why a bisection: x grows with `s` on this curve, so it always converges.
	let low = 0;
	let high = 1;
	for (let step = 0; step < 24; step++) {
		const middle = (low + high) / 2;
		if (bezierAxis(0.23, 0.32, middle) < t) {
			low = middle;
		} else {
			high = middle;
		}
	}
	return bezierAxis(1, 1, (low + high) / 2);
};

/**
 * A reusable tween over a vector of numbers. Buffers are reused across
 * retargets, with no per-frame allocation.
 *
 * @example
 * ```ts
 * const tween = new ValueTween();
 * tween.retarget([0, 100], { duration: 280, now: performance.now() });
 * // each frame:
 * const stillAnimating = tween.tick(performance.now());
 * const [min, max] = tween.values();
 * ```
 */
class ValueTween {
	#ease: (progress: number) => number;
	#from: Float64Array = new Float64Array(0);
	#to: Float64Array = new Float64Array(0);
	#current: Float64Array = new Float64Array(0);
	#startTime = 0;
	#duration = 0;
	#active = false;

	/**
	 * Create a settled tween with no values.
	 *
	 * @param options.ease Maps linear time progress (`0..1`) to value progress. Default {@link easeCubicOut}.
	 */
	constructor(options: { ease?: (progress: number) => number } = {}) {
		this.#ease = options.ease ?? easeCubicOut;
	}

	/**
	 * Whether the tween has frames left to play.
	 */
	get active(): boolean {
		return this.#active;
	}

	/**
	 * The current interpolated values. Do not mutate or retain across ticks.
	 */
	values(): Float64Array {
		return this.#current;
	}

	/**
	 * Aim the tween at `target`. An in-flight tween is interrupted and restarts
	 * from its current values; a length change or `duration <= 0` snaps
	 * directly to the target.
	 */
	retarget(target: ArrayLike<number>, options: { duration: number; now: number }): void {
		const { duration, now } = options;
		const length = target.length;
		const lengthChanged = this.#current.length !== length;
		if (lengthChanged) {
			this.#from = new Float64Array(length);
			this.#to = new Float64Array(length);
			this.#current = new Float64Array(length);
		}
		if (lengthChanged || duration <= 0) {
			for (let index = 0; index < length; index++) {
				const value = target[index] ?? Number.NaN;
				this.#from[index] = value;
				this.#to[index] = value;
				this.#current[index] = value;
			}
			this.#active = false;
			return;
		}
		// A re-target to the values we already hold (a re-ingest of unchanged
		// data) must not restart a no-op tween: that would repaint for the full
		// duration and break the idle-at-zero-CPU guarantee. Exact equality is
		// correct: unchanged values are recomputed deterministically from the same
		// data. Mirrors ChaseTween.aim's unchanged-target bail-out.
		let changed = false;
		for (let index = 0; index < length; index++) {
			const value = target[index] ?? Number.NaN;
			const current = this.#current[index] ?? Number.NaN;
			const bothGaps = Number.isNaN(current) && Number.isNaN(value);
			if (current !== value && !bothGaps) {
				changed = true;
				break;
			}
		}
		if (!changed) {
			// Keep #to aligned with the target so a later snap() can't jump back to
			// a stale end value, then stay settled.
			for (let index = 0; index < length; index++) {
				this.#to[index] = target[index] ?? Number.NaN;
			}
			this.#active = false;
			return;
		}
		for (let index = 0; index < length; index++) {
			this.#from[index] = this.#current[index] ?? Number.NaN;
			this.#to[index] = target[index] ?? Number.NaN;
		}
		this.#startTime = now;
		this.#duration = duration;
		this.#active = true;
	}

	/**
	 * Immediately finish at the target values.
	 */
	snap(): void {
		this.#current.set(this.#to);
		this.#active = false;
	}

	/**
	 * Advance to `now`. Returns `true` while more frames are needed. Gap
	 * endpoints (`NaN` on either side) snap to the target instead of
	 * interpolating through `NaN`. A finished tween holds its exact target.
	 */
	tick(now: number): boolean {
		if (!this.#active) {
			return false;
		}
		const progress = Math.min(1, (now - this.#startTime) / this.#duration);
		const eased = this.#ease(progress);
		for (let index = 0; index < this.#current.length; index++) {
			const from = this.#from[index] ?? Number.NaN;
			const to = this.#to[index] ?? Number.NaN;
			if (Number.isNaN(from) || Number.isNaN(to)) {
				this.#current[index] = to;
				continue;
			}
			this.#current[index] = from + (to - from) * eased;
		}
		if (progress >= 1) {
			// Why a snap: `from + (to - from)` can miss `to` by one rounding step, and
			// the next retarget to equal values would then read as a change.
			this.snap();
		}
		return this.#active;
	}
}

/**
 * A frame-rate-independent exponential chase: the value continuously glides
 * toward its target with `speed` as the fraction covered per 60fps frame
 * (liveline's lerp backbone). Unlike a fixed-duration tween, retargeting
 * mid-flight never stutters: regular retargets (streaming appends) read as
 * constant smooth motion instead of ease-stop-jump ticks. A snap epsilon
 * terminates the chase so an idle chart stops burning frames.
 *
 * `glide` moves to a target in a straight line over a set duration. A stream
 * uses it to scroll at a constant speed between appends; `aim` and `jump`
 * return to the chase.
 *
 * @example
 * ```ts
 * const chase = new ChaseTween();
 * chase.jump([0, 60]);
 * chase.aim([10, 70]);
 * // each frame:
 * const stillAnimating = chase.tick(performance.now());
 * const [min, max] = chase.values();
 * ```
 */
class ChaseTween {
	#target: Float64Array = new Float64Array(0);
	#current: Float64Array = new Float64Array(0);
	#lastTime = 0;
	#active = false;
	#speed: number;
	#epsilon: number;
	/** The largest per-component distance when the chase was (re)aimed. */
	#journey = 0;
	/** The straight-line glide in flight, or `null` while the value chases. */
	#glide: { from: Float64Array; start: number; duration: number } | null = null;

	constructor(options: { speed?: number; epsilon?: number } = {}) {
		this.#speed = options.speed ?? 0.14;
		this.#epsilon = options.epsilon ?? 1e-3;
	}

	get active(): boolean {
		return this.#active;
	}

	values(): Float64Array {
		return this.#current;
	}

	/** Set the value instantly (first data, reduced motion, animate=false). */
	jump(target: ArrayLike<number>): void {
		this.#glide = null;
		if (this.#current.length !== target.length) {
			this.#target = new Float64Array(target.length);
			this.#current = new Float64Array(target.length);
		}
		for (let index = 0; index < target.length; index++) {
			const value = target[index] ?? Number.NaN;
			this.#target[index] = value;
			this.#current[index] = value;
		}
		this.#active = false;
	}

	/**
	 * Aim the chase at a new target; the glide continues from wherever it is.
	 * Re-aiming the current target is a no-op: an in-flight glide keeps its
	 * original journey bookkeeping and a settled chase stays settled.
	 */
	aim(target: ArrayLike<number>, now: number): void {
		if (this.#current.length !== target.length) {
			this.jump(target);
			return;
		}
		// Live charts re-aim an unchanged domain on every data ingest. Restarting
		// the journey bookkeeping for an identical target would ratchet the snap
		// threshold down to the shrinking remaining distance until it fell below
		// float rounding and the chase could never settle, so bail out before
		// touching any state. An in-flight glide to the same target also keeps its
		// constant speed.
		if (this.#isTarget(target)) {
			return;
		}
		if (this.#glide != null) {
			// Continue from where the glide is now, at the chase's own pace.
			this.#advanceGlide(now);
			this.#glide = null;
			this.#active = false;
		}
		let journey = 0;
		for (let index = 0; index < target.length; index++) {
			const value = target[index] ?? Number.NaN;
			this.#target[index] = value;
			const distance = Math.abs(value - (this.#current[index] ?? Number.NaN));
			if (Number.isFinite(distance) && distance > journey) {
				journey = distance;
			}
		}
		// The snap threshold is relative to THIS glide's length, never to the
		// targets' absolute magnitude, which would make epoch-millisecond time
		// domains snap instantly and all-zero targets never settle.
		this.#journey = journey;
		if (!this.#active) {
			this.#active = true;
			this.#lastTime = now;
		}
	}

	/**
	 * Move to `target` in a straight line that ends `duration` ms after `now`.
	 * The line starts at the value the motion holds at `now`, so a new target
	 * mid-glide never jumps.
	 */
	glide(target: ArrayLike<number>, options: { now: number; duration: number }): void {
		const { now, duration } = options;
		if (this.#current.length !== target.length || duration <= 0) {
			this.jump(target);
			return;
		}
		// Why: a settled stream whose niced domain did not move must not repaint
		// each frame, and a glide in flight keeps its speed.
		if (this.#isTarget(target)) {
			return;
		}
		if (this.#glide != null) {
			this.#advanceGlide(now);
		}
		for (let index = 0; index < target.length; index++) {
			this.#target[index] = target[index] ?? Number.NaN;
		}
		this.#glide = { from: Float64Array.from(this.#current), start: now, duration };
		this.#active = true;
		this.#lastTime = now;
	}

	/**
	 * Whether `target` equals the current target. Exact equality is correct:
	 * an unchanged target is recomputed by the same deterministic code from the
	 * same data.
	 */
	#isTarget(target: ArrayLike<number>): boolean {
		for (let index = 0; index < target.length; index++) {
			const value = target[index] ?? Number.NaN;
			const previous = this.#target[index] ?? Number.NaN;
			const bothGaps = Number.isNaN(previous) && Number.isNaN(value);
			if (previous !== value && !bothGaps) {
				return false;
			}
		}
		return true;
	}

	/** The distance between the lowest and the highest target component. */
	#targetSpan(): number {
		let low = Number.POSITIVE_INFINITY;
		let high = Number.NEGATIVE_INFINITY;
		for (const value of this.#target) {
			if (Number.isFinite(value)) {
				low = Math.min(low, value);
				high = Math.max(high, value);
			}
		}
		return high > low ? high - low : 0;
	}

	/** Set `#current` to the glide's position at `now`; end the glide once it arrives. */
	#advanceGlide(now: number): void {
		const glide = this.#glide;
		if (glide == null) {
			return;
		}
		const progress = Math.min(1, Math.max(0, (now - glide.start) / glide.duration));
		for (let index = 0; index < this.#current.length; index++) {
			const from = glide.from[index] ?? Number.NaN;
			const to = this.#target[index] ?? Number.NaN;
			this.#current[index] =
				Number.isNaN(from) || Number.isNaN(to) ? to : from + (to - from) * progress;
		}
		if (progress >= 1) {
			this.#glide = null;
			this.#active = false;
		}
	}

	/**
	 * Advance toward the target. Returns `true` while more frames are needed.
	 * The snap threshold is relative to the current glide's length so domains
	 * of any magnitude terminate, and actually glide. A component whose
	 * remaining delta is too small for the step to make representable float
	 * progress snaps to the target, so rounding can never wedge the chase into
	 * ticking forever.
	 *
	 * @param settleDistance How far half a device pixel is, in the units of the
	 * values. A caller that knows it passes it, so the chase stops when no
	 * pixel is left to move. Omit it to snap at a share of the journey.
	 */
	tick(now: number, settleDistance?: number): boolean {
		if (!this.#active) {
			return false;
		}
		if (this.#glide != null) {
			this.#lastTime = now;
			this.#advanceGlide(now);
			return this.#active;
		}
		// Clamp dt so a background-tab hiccup can't teleport the chase.
		const dt = Math.min(50, Math.max(0, now - this.#lastTime));
		this.#lastTime = now;
		const factor = 1 - Math.pow(1 - this.#speed, dt / 16.67);
		// Why the pixel distance alone for a domain with span: a share of a long
		// journey can pass a whole narrow target in one frame, or snap a wide
		// axis by more than half a device pixel. A flat target keeps the share,
		// since the pixel distance shrinks with the span. Why no fixed floor
		// with a pixel distance: the stall check ends the chase, and a fixed
		// floor can pass a tiny target domain in one step.
		const journeyShare = this.#journey * this.#epsilon;
		let snapDistance: number;
		if (settleDistance == null) {
			snapDistance = Math.max(journeyShare, Number.EPSILON);
		} else if (this.#targetSpan() > 0) {
			snapDistance = settleDistance;
		} else {
			snapDistance = Math.max(journeyShare, settleDistance);
		}
		let settled = true;
		for (let index = 0; index < this.#current.length; index++) {
			const target = this.#target[index] ?? Number.NaN;
			const current = this.#current[index] ?? Number.NaN;
			if (Number.isNaN(target) || Number.isNaN(current)) {
				this.#current[index] = target;
				continue;
			}
			const next = current + (target - current) * factor;
			// `next === current` with a positive factor means the remaining delta
			// is below the value's float resolution: no future frame can advance
			// it, so treat it as arrived. Skip factor 0 (two ticks sharing a
			// timestamp): that's "no time passed", not a stall, and snapping there
			// would teleport a live glide. This only ever makes the snap more
			// forgiving: it fires solely where the glide is already pixel-frozen.
			const stalled = factor > 0 && next === current;
			if (stalled || Math.abs(target - next) <= snapDistance) {
				this.#current[index] = target;
			} else {
				this.#current[index] = next;
				settled = false;
			}
		}
		this.#active = !settled;
		return this.#active;
	}
}

/**
 * Standard chart transition duration in milliseconds.
 */
const CHART_TWEEN_DURATION_MS = 280;

/**
 * Duration of a series' enter reveal in milliseconds. Bars grow one after
 * another and a line sweeps across the plot, so the reveal runs longer than
 * an update tween.
 */
const CHART_ENTER_DURATION_MS = 600;

/**
 * Per-datum tweens are only meaningful below this point count; above it the
 * engine animates the scale domain instead (O(width) per frame via the
 * decimation cache) so 100k-point charts never tween 100k values.
 */
const PER_DATUM_TWEEN_LIMIT = 2500;

export {
	//,
	CHART_ENTER_DURATION_MS,
	CHART_TWEEN_DURATION_MS,
	ChaseTween,
	easeCubicOut,
	easeOutStrong,
	PER_DATUM_TWEEN_LIMIT,
	ValueTween,
};
