"use client";

import { useSyncExternalStore } from "react";
import { type Breakpoint, type TailwindBreakpoint, tailwindBreakpoints } from "./breakpoints.js";

/**
 * The largest Tailwind breakpoint the viewport width matches, or `"default"`
 * below `2xs`.
 *
 * Shares one app-wide subscription to the min-width media queries through
 * `useSyncExternalStore`.
 *
 * @example
 * const breakpoint = useBreakpoint();
 * if (breakpoint === "lg") {
 *   // Do something for large screens and above
 * }
 */
function useBreakpoint(): Breakpoint {
	return useSyncExternalStore(
		subscribeToBreakpointChanges,
		getCurrentBreakpointSnapshot,
		() => "default", // SSR fallback
	);
}

/**
 * `true` while the viewport is narrower than the given breakpoint.
 *
 * Reads a `window.matchMedia` max-width query through `useSyncExternalStore`, so
 * the value stays correct under React's concurrent rendering.
 *
 * @example
 * const isBelowMd = useIsBelowBreakpoint("md");
 */
function useIsBelowBreakpoint(breakpoint: TailwindBreakpoint): boolean {
	return useSyncExternalStore(
		createBelowBreakpointSubscribe(breakpoint),
		createBelowBreakpointGetSnapshot(breakpoint),
		() => false, // SSR fallback - assume desktop
	);
}

export {
	//,
	useBreakpoint,
	useIsBelowBreakpoint,
};

type MinWidthQuery = `(min-width: ${number}rem)`;

type MaxWidthQuery = `(max-width: ${number}rem)`;

/**
 * Precomputed min-width media query strings for each Tailwind breakpoint.
 *
 * Constants avoid template string work in hot paths. The `satisfies` clause
 * checks each value against the `MinWidthQuery` template literal type.
 *
 * @remarks
 * These are expressed in `rem`. If your CSS breakpoints are in `px`, consider
 * aligning units to avoid JS/CSS drift when `html{font-size}` changes.
 *
 * @private
 */
const breakpointQueries = {
	"2xl": "(min-width: 96rem)" as const,
	xl: "(min-width: 80rem)" as const,
	lg: "(min-width: 64rem)" as const,
	md: "(min-width: 48rem)" as const,
	sm: "(min-width: 40rem)" as const,
	xs: "(min-width: 30rem)" as const,
	"2xs": "(min-width: 22.5rem)" as const,
} as const satisfies Record<TailwindBreakpoint, MinWidthQuery>;

/**
 * Precomputed max-width media query strings used by `useIsBelowBreakpoint`.
 *
 * The `-0.01rem` offset avoids overlap at exact boundaries.
 *
 * @private
 */
const belowBreakpointQueries = {
	"2xl": "(max-width: 95.99rem)" as const, // 96 - 0.01
	xl: "(max-width: 79.99rem)" as const, // 80 - 0.01
	lg: "(max-width: 63.99rem)" as const, // 64 - 0.01
	md: "(max-width: 47.99rem)" as const, // 48 - 0.01
	sm: "(max-width: 39.99rem)" as const, // 40 - 0.01
	xs: "(max-width: 29.99rem)" as const, // 30 - 0.01
	"2xs": "(max-width: 22.49rem)" as const, // 22.5 - 0.01
} as const satisfies Record<TailwindBreakpoint, MaxWidthQuery>;

/**
 * Lazily-initialized cache of `MediaQueryList` objects for min-width queries.
 *
 * Initialized on first access to remain SSR-safe (no `window` at import time).
 *
 * @private
 */
let minWidthMQLs: Record<TailwindBreakpoint, MediaQueryList> | null = null;

/**
 * Lazily-initialized cache of `MediaQueryList` objects for max-width queries.
 *
 * Used by `useIsBelowBreakpoint`. Also SSR-safe by lazy access.
 *
 * @private
 */
let maxWidthMQLs: Record<TailwindBreakpoint, MediaQueryList> | null = null;

function getMinWidthMQLs(): Record<TailwindBreakpoint, MediaQueryList> {
	if (!minWidthMQLs) {
		minWidthMQLs = {
			"2xl": window.matchMedia(breakpointQueries["2xl"]),
			xl: window.matchMedia(breakpointQueries.xl),
			lg: window.matchMedia(breakpointQueries.lg),
			md: window.matchMedia(breakpointQueries.md),
			sm: window.matchMedia(breakpointQueries.sm),
			xs: window.matchMedia(breakpointQueries.xs),
			"2xs": window.matchMedia(breakpointQueries["2xs"]),
		};
	}
	return minWidthMQLs;
}

function getMaxWidthMQL(breakpoint: TailwindBreakpoint): MediaQueryList {
	if (!maxWidthMQLs) {
		maxWidthMQLs = {
			"2xl": window.matchMedia(belowBreakpointQueries["2xl"]),
			xl: window.matchMedia(belowBreakpointQueries.xl),
			lg: window.matchMedia(belowBreakpointQueries.lg),
			md: window.matchMedia(belowBreakpointQueries.md),
			sm: window.matchMedia(belowBreakpointQueries.sm),
			xs: window.matchMedia(belowBreakpointQueries.xs),
			"2xs": window.matchMedia(belowBreakpointQueries["2xs"]),
		};
	}
	return maxWidthMQLs[breakpoint];
}

/**
 * Current breakpoint value used by the singleton store backing `useBreakpoint`.
 *
 * While the shared subscription is active, the `requestAnimationFrame` handler
 * writes it on media-query change events. While it is inactive,
 * `getCurrentBreakpointSnapshot` recomputes it on every read.
 *
 * @private
 */
let currentBreakpointValue: Breakpoint = "default";

const breakpointListeners = new Set<() => void>();

/**
 * Flag indicating whether global media-query listeners are currently attached.
 *
 * Prevents duplicate registrations and allows full teardown when unused.
 *
 * @private
 */
let breakpointSubscriptionActive = false;

function getCurrentBreakpoint(): Breakpoint {
	const mqls = getMinWidthMQLs();
	for (const breakpoint of tailwindBreakpoints) {
		if (mqls[breakpoint].matches) {
			return breakpoint;
		}
	}
	return "default";
}

/**
 * Update the current breakpoint value and notify all listeners.
 *
 * Uses `requestAnimationFrame` to coalesce rapid resize events and minimize
 * re-renders during active window resizing.
 *
 * @private
 */
let breakpointUpdatePending = false;
function updateCurrentBreakpoint() {
	if (!breakpointUpdatePending) {
		breakpointUpdatePending = true;
		requestAnimationFrame(() => {
			breakpointUpdatePending = false;
			const newBreakpoint = getCurrentBreakpoint();
			if (newBreakpoint !== currentBreakpointValue) {
				currentBreakpointValue = newBreakpoint;
				for (const listener of breakpointListeners) {
					listener();
				}
			}
		});
	}
}

/**
 * Subscribe a component to breakpoint changes (singleton pattern).
 *
 * Only one set of `MediaQueryList` listeners exists app-wide. The callback also
 * runs once on subscribe, so a viewport change between the mount render and
 * this passive effect still reaches React.
 *
 * @private
 */
function subscribeToBreakpointChanges(callback: () => void) {
	breakpointListeners.add(callback);

	if (!breakpointSubscriptionActive) {
		breakpointSubscriptionActive = true;
		const mqls = getMinWidthMQLs();

		// Why recompute here: the render-time read predates this effect, and a
		// change in between fires no listener.
		currentBreakpointValue = getCurrentBreakpoint();

		for (const mql of Object.values(mqls)) {
			mql.addEventListener("change", updateCurrentBreakpoint);
		}
	}

	callback();

	return () => {
		breakpointListeners.delete(callback);

		// Tear down global listeners when no one is listening
		if (breakpointListeners.size === 0 && breakpointSubscriptionActive) {
			breakpointSubscriptionActive = false;
			const mqls = getMinWidthMQLs();
			for (const mql of Object.values(mqls)) {
				mql.removeEventListener("change", updateCurrentBreakpoint);
			}
		}
	};
}

/**
 * Return the current breakpoint value from the singleton store.
 *
 * Used as the `getSnapshot` for `useSyncExternalStore`. While no component is
 * subscribed, nothing writes the cached value, so this recomputes it from the
 * cached `MediaQueryList`s. The mount render sees the real breakpoint
 * instead of `"default"`, so the subscribe callback finds nothing changed.
 * React can call `getSnapshot` more than once per render, so the read must
 * be idempotent: seven `matches` booleans, which is cheap.
 *
 * @returns {Breakpoint} The latest computed breakpoint.
 * @private
 */
function getCurrentBreakpointSnapshot(): Breakpoint {
	if (!breakpointSubscriptionActive) {
		currentBreakpointValue = getCurrentBreakpoint();
	}
	return currentBreakpointValue;
}

/**
 * Cached `subscribe` functions keyed by breakpoint.
 *
 * Without caching, `useSyncExternalStore` receives a new function reference on
 * every render, causing it to tear down and re-attach the `MediaQueryList`
 * listener each time. That churn is the primary source of resize sluggishness.
 *
 * @private
 */
const belowBreakpointSubscribeCache = new Map<
	TailwindBreakpoint,
	(callback: () => void) => () => void
>();

/**
 * Get (or create and cache) a `subscribe` function for a specific "below" breakpoint.
 *
 * Uses a cached `MediaQueryList` and rAF-throttled change handler to avoid
 * bursty updates during resize.
 *
 * @private
 */
function createBelowBreakpointSubscribe(breakpoint: TailwindBreakpoint) {
	let cached = belowBreakpointSubscribeCache.get(breakpoint);
	if (cached) {
		return cached;
	}

	cached = (callback: () => void) => {
		const mediaQuery = getMaxWidthMQL(breakpoint);

		let pending = false;
		const onChange = () => {
			if (!pending) {
				pending = true;
				requestAnimationFrame(() => {
					pending = false;
					callback();
				});
			}
		};

		mediaQuery.addEventListener("change", onChange);
		return () => {
			mediaQuery.removeEventListener("change", onChange);
		};
	};

	belowBreakpointSubscribeCache.set(breakpoint, cached);
	return cached;
}

/**
 * Cached `getSnapshot` functions keyed by breakpoint.
 *
 * Gives `useSyncExternalStore` a referentially stable function, which avoids
 * needless subscription churn.
 *
 * @private
 */
const belowBreakpointSnapshotCache = new Map<TailwindBreakpoint, () => boolean>();

/**
 * Get (or create and cache) a stable `getSnapshot` function for a specific "below" breakpoint.
 *
 * @private
 */
function createBelowBreakpointGetSnapshot(breakpoint: TailwindBreakpoint) {
	let cached = belowBreakpointSnapshotCache.get(breakpoint);
	if (cached) {
		return cached;
	}

	cached = () => {
		const mediaQuery = getMaxWidthMQL(breakpoint);
		return mediaQuery.matches;
	};

	belowBreakpointSnapshotCache.set(breakpoint, cached);
	return cached;
}
