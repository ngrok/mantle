"use client";

import type { ContextType, PropsWithChildren } from "react";
import {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import invariant from "tiny-invariant";
import { useMatchesMediaQuery } from "../../hooks/use-matches-media-query.js";
import { readCookie } from "../../utils/cookie.js";
import { canUseDOM } from "../browser-only/can-use-dom.js";
import { applyThemeToHtml } from "./apply-theme-to-html.js";
import { closeBroadcastChannel, notifyOtherTabs } from "./notify-other-tabs.js";
import { swapTheme } from "./swap-theme.js";
import {
	DEFAULT_THEME,
	THEME_CHANGED_AT_PROPERTY,
	THEME_PROVIDERS_PROPERTY,
	THEME_STORAGE_KEY,
	getStoredTheme,
	readDocumentCookie,
	themeByCookieValue,
} from "./theme-storage.js";
import {
	type ResolvedTheme,
	type Theme,
	isTheme,
	prefersDarkModeMediaQuery,
	resolveTheme,
} from "./themes.js";
import { writeThemeCookie } from "./write-theme-cookie.js";

/**
 * The options for the `setTheme` function that `useTheme` returns.
 */
type SetThemeOptions = {
	/**
	 * The element the new theme grows from in the reveal, such as the control
	 * the user pressed. When omitted, the reveal grows from the focused
	 * element, else from the center of the viewport.
	 */
	origin?: Element | null;
};

type ThemeProviderState = [
	theme: Theme,
	setTheme: (theme: Theme | ((theme: Theme) => Theme), options?: SetThemeOptions) => void,
];

/**
 * Holds the stored theme of one {@link ThemeProvider}.
 *
 * Why a store and not context state: a context change also schedules work on
 * each Suspense boundary that is not hydrated. A sync update then drops the
 * server HTML of that boundary, and a transition waits until it loads, so the
 * hydrated controls show a stale theme. `useSyncExternalStore` re-renders only
 * the hydrated components that read the theme.
 */
type ThemeStore = {
	getTheme: () => Theme;
	setTheme: (theme: Theme) => void;
	subscribe: (listener: () => void) => () => void;
};

function createThemeStore(initialTheme: Theme): ThemeStore {
	let theme = initialTheme;
	const listeners = new Set<() => void>();
	return {
		getTheme: () => theme,
		setTheme: (next) => {
			if (next === theme) {
				return;
			}
			theme = next;
			for (const listener of listeners) {
				listener();
			}
		},
		subscribe: (listener) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}

/**
 * Counts a `ThemeProvider` subscription on `<html>`, so the flash script
 * leaves the sync to it.
 */
function countMountedProvider(change: 1 | -1) {
	const html = document.documentElement;
	const count = Number(Reflect.get(html, THEME_PROVIDERS_PROPERTY)) || 0;
	Reflect.set(html, THEME_PROVIDERS_PROPERTY, count + change);
}

/**
 * The snapshot of the provider's own subscription to the theme sources. It
 * never changes, so the provider never renders again for a theme change.
 */
function getNoSnapshot(): undefined {
	return undefined;
}

/**
 * The theme store, the theme the server rendered, and the setter of the
 * nearest {@link ThemeProvider}. Read the theme with {@link useTheme}. `null`
 * outside a provider, so `useTheme` can fail fast.
 */
const ThemeProviderContext = createContext<{
	serverTheme: Theme;
	setTheme: ThemeProviderState[1];
	store: ThemeStore;
} | null>(null);

/**
 * The store for a tree with no {@link ThemeProvider}: it always holds `"system"`.
 */
const noProviderStore = createThemeStore(DEFAULT_THEME);

/**
 * The `forceTheme` of the nearest {@link ThemeProvider}, or `undefined` when
 * the page is not pinned. A separate context keeps the public `useTheme` tuple
 * unchanged.
 */
const ForcedThemeContext = createContext<ResolvedTheme | undefined>(undefined);

type ThemeProviderProps = PropsWithChildren<{
	/**
	 * Pin the theme that renders, ignoring the stored preference and the OS. Pass
	 * the same value you pass `PreventWrongThemeFlashScript` and
	 * `getInitialHtmlThemeProps`: each one writes the `<html>` class. Leaving them
	 * out of sync makes a page paint in a theme nobody asked for, because `mantle.css`
	 * holds both themes and a stale `.dark` on the root takes over a
	 * `forceTheme="light"` page. Setting it on `ThemeProvider` alone does not
	 * lock the page.
	 *
	 * The stored preference is still read and still written by `setTheme`, so
	 * unforced pages honor the user's choice. `useAppliedTheme` returns the forced
	 * theme, and `ThemeSwitcher` is disabled, because a click cannot change what
	 * this page shows.
	 */
	forceTheme?: ResolvedTheme;
	/**
	 * The theme cookie pair from the incoming request, read on the server only.
	 * Pass the value `extractThemeCookie` returns. Pass the same value to
	 * `getInitialHtmlThemeProps`. The server then seeds
	 * the context with the stored theme, so the hydrated client agrees with the
	 * server HTML. When omitted, the server and the hydration render use
	 * `"system"`, and the render after hydration shows the stored theme. The client
	 * reads `document.cookie`, and reads `ssrCookie` only when the environment blocks cookies.
	 */
	ssrCookie?: string;
}>;

/**
 * Tracks the theme preference and applies the resolved class to `<html>`. Stays
 * in sync with the OS media queries and with the other open tabs.
 *
 * On the server, pass `ssrCookie` so the context starts at the stored theme.
 * The hydrated client then agrees with the server HTML.
 *
 * The preference lives in the `mantle-ui-theme` cookie. The provider reads the
 * cookie again and applies its theme to `<html>` on these events:
 *
 * - mount
 * - `visibilitychange` to visible, and `pageshow`
 * - an OS color-scheme change
 *
 * A theme change in another tab (`BroadcastChannel` or `storage`) carries its
 * theme, and the provider applies that theme, because the browser can deliver
 * the message before this tab sees the new cookie. It ignores a message older
 * than its newest change. A message from an older mantle reads the cookie.
 *
 * The provider does not read the `<html>` class. The next theme change replaces
 * a direct edit to it. In browser automation, set the cookie
 * (`mantle-ui-theme=dark`) and reload.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-theme` | `"system"` \| `"light"` \| `"dark"` | On `<html>`. The stored theme, before `"system"` resolves. |
 * | `data-applied-theme` | `"light"` \| `"dark"` | On `<html>`. The theme that paints. |
 * | `data-theme-transition` | present during a swap | Presence-only. On `<html>`, on each mounted `Dialog` or `DropdownMenu` content and positioner, and on each `AppLayout.SidePanel`, `AppLayout.SidePanelTrigger`, `Sidebar.Nav`, and sidebar sheet, while the theme swap animates. |
 * | `data-theme-transition-many` | present during a swap | Presence-only. On `<html>` when the page holds many transitions, so a style rule stops them instead of a script. |
 *
 * @see https://mantle.ngrok.com/components/primitives/theme#themeprovider
 *
 * @example
 * ```tsx
 * <ThemeProvider>
 *   <App />
 * </ThemeProvider>
 * ```
 *
 * @example
 * ```tsx
 * // a page locked to light: mirror the same value everywhere it is forced
 * <ThemeProvider forceTheme="light">
 *   <App />
 * </ThemeProvider>
 * ```
 */
function ThemeProvider({ children, forceTheme, ssrCookie }: ThemeProviderProps) {
	// Why apply during init: the resolved class must be on `<html>` before first paint.
	// Why the client reads `document.cookie` first: the FOUC script can seed or migrate
	// the cookie before hydration. `ssrCookie` is the fallback where cookies are blocked.
	const [store] = useState(() => {
		const storedTheme = getStoredTheme({
			cookie: canUseDOM() ? (readDocumentCookie() ?? ssrCookie) : ssrCookie,
		});
		applyThemeToHtml(storedTheme, { forceTheme });
		return createThemeStore(storedTheme);
	});

	// Why the server theme during hydration: a prerendered page has no request
	// cookie, so the server renders `"system"`. The client theme shows after hydration.
	const serverTheme = getStoredTheme({ cookie: ssrCookie });

	const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

	// Why a subscription and not an effect: an effect makes a server-first framework,
	// such as ebi, start React on each page. React subscribes after the commit, as it
	// runs an effect, and subscribes again when `forceTheme` or `ssrCookie` changes.
	const subscribeToThemeSources = useCallback(() => {
		function syncTheme(message?: unknown) {
			const {
				theme: sent,
				timestamp,
				stored,
			}: { theme?: unknown; timestamp?: unknown; stored?: unknown } = Object(message);
			// Why only a stored message: an older mantle sends no `stored` and may send a
			// theme its cookie dropped, so the cookie stays the truth for it.
			const isStoredChange = stored === true && typeof timestamp === "number";
			if (isStoredChange) {
				// Why the order check: a message can arrive after a newer change in this tab or
				// in a third tab, and it must not undo that change. Why `<` and not `<=`: a
				// sibling provider in this document hears the same change, and must apply it.
				const html = document.documentElement;
				if (timestamp < Number(Reflect.get(html, THEME_CHANGED_AT_PROPERTY))) {
					return;
				}
				Reflect.set(html, THEME_CHANGED_AT_PROPERTY, timestamp);
			}
			// Why the sent theme first: Firefox and WebKit can deliver another tab's message
			// before this tab sees its cookie write. A retired value maps to its base theme.
			// Why not `Object.hasOwn`: a tab with no theme cookie can run this with no polyfill.
			let newTheme: Theme;
			if (
				isStoredChange &&
				typeof sent === "string" &&
				// oxlint-disable-next-line eslint/prefer-object-has-own -- Why: see the note above.
				Object.prototype.hasOwnProperty.call(themeByCookieValue, sent)
			) {
				newTheme = themeByCookieValue[sent] ?? DEFAULT_THEME;
			} else {
				newTheme = getStoredTheme({ cookie: readDocumentCookie() ?? ssrCookie });
			}
			store.setTheme(newTheme);
			applyThemeToHtml(newTheme, { forceTheme });
		}

		// Re-sync on mount: the cookie can change between the first render and this subscription.
		syncTheme();

		// Why rewrite: a retired high-contrast cookie reads as its base theme, and the
		// rewrite stores that theme so every app on the cookie domain agrees.
		const storedValue = readCookie(readDocumentCookie(), THEME_STORAGE_KEY);
		if (
			storedValue != null &&
			!isTheme(storedValue) &&
			Object.hasOwn(themeByCookieValue, storedValue)
		) {
			writeThemeCookie(getStoredTheme({ cookie: readDocumentCookie() }));
		}

		// Why the feature test and the catch: Safari before 15.4 ships no
		// `BroadcastChannel`, and the constructor throws in a sandboxed iframe.
		try {
			if ("BroadcastChannel" in window) {
				broadcastChannelRef.current = new BroadcastChannel(THEME_STORAGE_KEY);
				broadcastChannelRef.current.addEventListener("message", (event: MessageEvent<unknown>) =>
					syncTheme(event.data),
				);
			}
		} catch {
			// silently swallow errors
		}

		// The receive side of the `localStorage` ping. It stays registered even when
		// `BroadcastChannel` is available, because a tab with no `BroadcastChannel`
		// sends only the ping.
		function onStorage(event: StorageEvent) {
			if (event.key === `${THEME_STORAGE_KEY}__ping`) {
				let message: unknown;
				try {
					message = JSON.parse(event.newValue ?? "");
				} catch {
					// A malformed ping falls back to the cookie.
				}
				syncTheme(message);
			}
		}
		window.addEventListener("storage", onStorage);

		// Why optional: jsdom has no `matchMedia`, and a consumer test must still render.
		const prefersDarkMql = window.matchMedia?.(prefersDarkModeMediaQuery);

		function onChange() {
			syncTheme();
		}

		function onVisibilityChange() {
			if (document.visibilityState === "visible") {
				syncTheme();
			}
		}

		prefersDarkMql?.addEventListener("change", onChange);

		// pageshow fires on bfcache restore (event.persisted === true) and some restore-from-freeze cases.
		window.addEventListener("pageshow", onChange);

		document.addEventListener("visibilitychange", onVisibilityChange);

		// Why last: a setup that throws must not keep the flash script silent.
		countMountedProvider(1);

		return () => {
			window.removeEventListener("storage", onStorage);
			prefersDarkMql?.removeEventListener("change", onChange);
			window.removeEventListener("pageshow", onChange);
			document.removeEventListener("visibilitychange", onVisibilityChange);

			closeBroadcastChannel(broadcastChannelRef.current);
			broadcastChannelRef.current = null;
			countMountedProvider(-1);
		};
	}, [forceTheme, ssrCookie, store]);
	useSyncExternalStore(subscribeToThemeSources, getNoSnapshot, getNoSnapshot);

	const value = useMemo(
		() => ({
			serverTheme,
			setTheme: (next: Theme | ((theme: Theme) => Theme), { origin }: SetThemeOptions = {}) => {
				// Why read `<html>` for an updater: the swap runs `update` in a later
				// frame, so a second call can come first. `update` writes `<html>` at once.
				const resolveNext = () => {
					if (typeof next !== "function") {
						return next;
					}
					const stored = document.documentElement.dataset.theme;
					return next(isTheme(stored) ? stored : store.getTheme());
				};
				const update = () => {
					const resolved = resolveNext();
					const html = document.documentElement;
					// Why past the last change: two changes in one clock tick, or a clock that
					// steps back, must still order after the change before them.
					const timestamp = Math.max(
						Date.now(),
						(Number(Reflect.get(html, THEME_CHANGED_AT_PROPERTY)) || 0) + 1,
					);
					Reflect.set(html, THEME_CHANGED_AT_PROPERTY, timestamp);
					const isStored = writeThemeCookie(resolved);
					store.setTheme(resolved);
					applyThemeToHtml(resolved, { forceTheme });
					// Why only when stored: another tab must not adopt a theme that a reload drops.
					if (isStored) {
						notifyOtherTabs(resolved, {
							broadcastChannel: broadcastChannelRef.current,
							pingKey: `${THEME_STORAGE_KEY}__ping`,
							timestamp,
						});
					}
				};
				const prefersDarkMode = window.matchMedia?.(prefersDarkModeMediaQuery).matches ?? false;
				const nextAppliedTheme = forceTheme ?? resolveTheme(resolveNext(), { prefersDarkMode });
				// Why compare: a change the page does not show needs no reveal.
				if (nextAppliedTheme === document.documentElement.dataset.appliedTheme) {
					update();
				} else {
					swapTheme(update, { origin });
				}
			},
			store,
		}),
		[forceTheme, serverTheme, store],
	);

	return (
		<ForcedThemeContext.Provider value={forceTheme}>
			<ThemeProviderContext.Provider value={value}>{children}</ThemeProviderContext.Provider>
		</ForcedThemeContext.Provider>
	);
}
/**
 * Returns the stored theme and a function to set it. A `setTheme` call that
 * changes the applied theme grows the new theme in a circle from
 * `options.origin` in a view transition. It swaps at once under reduced
 * motion, or when the browser has no view transitions. Pass an updater, such
 * as `(theme) => next`, when the next theme depends on the current one: it
 * reads the latest theme, even when a second call comes before the first
 * swap runs.
 *
 * @example
 * ```tsx
 * const [theme, setTheme] = useTheme();
 * <Button
 *   type="button"
 *   appearance="outlined"
 *   intent="neutral"
 *   onClick={(event) => setTheme("dark", { origin: event.currentTarget })}
 * >
 *   Dark
 * </Button>;
 * ```
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 *
 * @note This function will throw an error if used outside of a ThemeProvider context tree.
 */
function useTheme(): ThemeProviderState {
	const context = useContext(ThemeProviderContext);

	invariant(context, "useTheme must be used within a ThemeProvider");

	return [useStoredTheme(context), context.setTheme];
}

/**
 * Returns the `setTheme` of the nearest {@link ThemeProvider} without a
 * subscription to the theme. Internal: a control that shows the theme with CSS,
 * such as `ThemeSwitcher`, then never renders again when the theme changes.
 */
function useSetTheme(): ThemeProviderState[1] {
	const context = useContext(ThemeProviderContext);

	invariant(context, "useSetTheme must be used within a ThemeProvider");

	return context.setTheme;
}

/**
 * Reads the theme of the nearest {@link ThemeProvider}, or `"system"` outside
 * one. During hydration it returns the theme the server rendered.
 */
function useStoredTheme(context: ContextType<typeof ThemeProviderContext>): Theme {
	const store = context?.store ?? noProviderStore;
	const serverTheme = context?.serverTheme ?? DEFAULT_THEME;
	return useSyncExternalStore(store.subscribe, store.getTheme, () => serverTheme);
}

/**
 * Returns the theme the page paints in: the provider's `forceTheme` when it
 * has one, else the stored theme with `"system"` resolved against the OS
 * dark-mode preference. The result mirrors what lands on the `<html>` element.
 * During hydration, it returns the theme the server rendered, so the markup
 * matches. The next render returns the client theme.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 */
function useAppliedTheme() {
	const theme = useStoredTheme(useContext(ThemeProviderContext));
	const forcedTheme = useForcedTheme();

	const prefersDarkMode = useMatchesMediaQuery(prefersDarkModeMediaQuery);

	return forcedTheme ?? resolveTheme(theme, { prefersDarkMode });
}

/**
 * Returns the `forceTheme` of the nearest {@link ThemeProvider}, or
 * `undefined` when the page is not pinned. Internal: `ThemeSwitcher` reads it
 * to disable itself on a pinned page.
 */
function useForcedTheme() {
	return useContext(ForcedThemeContext);
}

export {
	//,
	ThemeProvider,
	useAppliedTheme,
	useForcedTheme,
	useSetTheme,
	useTheme,
};

export type {
	//,
	SetThemeOptions,
};
