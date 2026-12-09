"use client";

import type { ReactNode } from "react";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";

type Props = {
	/**
	 * Children must be a render function so that evaluation is deferred
	 * until after hydration has occurred.
	 */
	children: () => ReactNode;
	/**
	 * Optional fallback to render on the server (and during hydration)
	 * before the client-only children are mounted.
	 * Ideally, this should be the same dimensions as the eventual children
	 * to avoid layout shift.
	 */
	fallback?: ReactNode;
};

/**
 * A wrapper component that renders its children in the browser only,
 * after hydration completes.
 *
 * This is useful for components that rely on browser-only APIs
 * (e.g. `window`, `document`, `localStorage`, media queries) or that
 * cannot safely be rendered during server-side rendering (SSR).
 *
 * - On the server, and during the initial hydration pass,
 *   the `fallback` is rendered.
 * - On the client, after hydration, the `children` render function is called.
 *
 * @useWhen Render children in the browser only, after hydration, when they read browser state such
 * as `window` or `localStorage`.
 *
 * @do Pass the children as a function, such as `{() => <ExpensiveChart />}`, so they run only after
 * hydration.
 * @do Pass a `fallback` the size of the children, so the swap moves no layout.
 * @do Call `canUseDOM()` to guard a DOM call outside a component, such as a `localStorage` read in a
 * loader.
 * @dont Branch on `typeof window !== "undefined"` in render, as many React examples do. The server and
 * the first client render then differ, and React reports a hydration mismatch.
 * @dont Pass the children as JSX, as MUI's `NoSsr` allows. `children` is a function, so the server
 * never evaluates the browser-only code.
 * @dont Wrap a timestamp in it to show the visitor's time zone. Use `LocalTime` from
 * `@ngrok/mantle/time-zone`, which renders the zone from the time zone cookie on the server. Without
 * a current cookie, its text updates once after hydration, with no mismatch.
 *
 * @see https://mantle.ngrok.com/components/primitives/browser-only
 *
 * @example
 * ```tsx
 * <BrowserOnly fallback={<div style={{ height: 200 }} />} >
 *   {() => <ExpensiveChart />}
 * </BrowserOnly>
 * ```
 *
 * @see useIsHydrated
 */
function BrowserOnly({ children, fallback = null }: Props) {
	return useIsHydrated() ? children() : fallback;
}

export {
	//,
	BrowserOnly,
};
