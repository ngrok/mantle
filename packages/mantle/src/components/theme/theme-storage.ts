import { findCookiePair, readCookie } from "../../utils/cookie.js";
import type { ResolvedTheme, Theme } from "./themes.js";

/**
 * The cookie name the theme persists under.
 */
const THEME_STORAGE_KEY = "mantle-ui-theme";

/**
 * The theme to apply when storage holds no value.
 */
const DEFAULT_THEME = "system" satisfies Theme;

/**
 * Maps each cookie value mantle reads to the theme it stores. The retired
 * high-contrast values map to their base theme, so a user who picked one keeps
 * a light or dark page. Read it with `Object.hasOwn`, never a bare index.
 */
const themeByCookieValue: Readonly<Record<string, Theme>> = {
	system: "system",
	light: "light",
	dark: "dark",
	"light-high-contrast": "light",
	"dark-high-contrast": "dark",
};

/**
 * The `<html>` property that holds the `forceTheme` that `applyThemeToHtml`
 * last applied, or `null`. The flash script reads it on each later sync,
 * because a client navigation can change `forceTheme` after the script ran.
 */
const FORCED_THEME_PROPERTY = "mantleForcedTheme";

/**
 * The `<html>` property that holds the time of the newest theme change the page
 * applied: its own `setTheme`, or another tab's message. A message no newer is
 * late, and the page ignores it. Why on `<html>`: the flash script and a
 * `ThemeProvider` that mounts later share it.
 */
const THEME_CHANGED_AT_PROPERTY = "mantleThemeChangedAt";

/**
 * The `<html>` property that marks the theme listeners of the flash script as
 * installed, so a second copy of the script installs none.
 */
const THEME_LISTENERS_PROPERTY = "mantleThemeListeners";

/**
 * The `<html>` property that counts the mounted `ThemeProvider`s. While one
 * is mounted, it owns the sync, and the flash script's listeners do nothing.
 * Why: the script's `BroadcastChannel` also hears this tab's own `setTheme`,
 * and a sync from a cookie that the browser dropped would undo the change.
 */
const THEME_PROVIDERS_PROPERTY = "mantleThemeProviders";

/**
 * The FOUC-prevention bootstrap. `preventWrongThemeFlashScriptContent` inlines
 * this function into a blocking `<script>` in `<head>`. It puts the resolved
 * theme class on `<html>` before first paint, so the page never flashes the
 * wrong theme.
 *
 * It reads the theme cookie, resolves `"system"` against `prefers-color-scheme`,
 * and writes the class, `data-theme`, and `data-applied-theme`. It writes no
 * cookie: `ThemeProvider` owns the cookie.
 *
 * While no `ThemeProvider` is mounted, it then syncs `<html>` again on the
 * events that `ThemeProvider` syncs on: an OS color-scheme change, `pageshow`,
 * a return to the tab, and a theme change in another tab. Why: a page can show
 * with no `ThemeProvider` running, such as a page that a server-first
 * framework never starts React on.
 *
 * Why the arguments carry the constants: the inlined source is this function's
 * own text, so an imported helper or module constant is `undefined` at runtime.
 */
function preventThemeFlash({
	storageKey,
	themeByCookieValue,
	forceTheme,
	forcedThemeProperty,
	changedAtProperty,
	listenersProperty,
	providersProperty,
}: {
	storageKey: string;
	themeByCookieValue: Readonly<Record<string, Theme>>;
	forceTheme: ResolvedTheme | undefined;
	forcedThemeProperty: string;
	changedAtProperty: string;
	listenersProperty: string;
	providersProperty: string;
}) {
	// Why on each run, and a clear too: a navigation with no React, such as ebi's,
	// runs the incoming page's script again, and that page's `forceTheme` wins. A
	// mounted `ThemeProvider` still owns the paint, and writes its own on its next sync.
	Reflect.set(document.documentElement, forcedThemeProperty, forceTheme ?? null);

	let channel: BroadcastChannel | undefined;
	// Why one object with `handleEvent` and no named inner function: a bundler that
	// keeps names, such as esbuild with `keepNames`, adds a call to a module helper
	// beside each named function. The inlined text does not hold the helper, so it throws.
	const listener = {
		handleEvent(event: Event) {
			// Why each event reads the root: a navigation can replace `<html>`.
			const html = document.documentElement;
			// Why close on `pagehide`: Chromium evicts a page in the back/forward cache
			// when its open channel gets a message. `pageshow` opens it again.
			if (event.type === "pagehide") {
				channel?.close();
				channel = undefined;
				return;
			}
			// Why the catch: Safari before 15.4 ships no `BroadcastChannel`, and the
			// constructor throws in a sandboxed iframe. The `storage` ping still arrives.
			if (event.type === "pageshow" && channel == null) {
				try {
					channel = new BroadcastChannel(storageKey);
					channel.addEventListener("message", listener);
				} catch {
					// The `storage` listener covers this tab.
				}
			}
			if (
				Number(Reflect.get(html, providersProperty)) > 0 ||
				(event.type === "visibilitychange" && document.visibilityState !== "visible") ||
				(event.type === "storage" && "key" in event && event.key !== `${storageKey}__ping`)
			) {
				return;
			}

			let sent: unknown;
			let timestamp: unknown;
			let stored: unknown;
			try {
				const message: unknown =
					event.type === "storage"
						? JSON.parse(String(Reflect.get(event, "newValue")))
						: Reflect.get(event, "data");
				if (typeof message === "object" && message != null) {
					sent = Reflect.get(message, "theme");
					timestamp = Reflect.get(message, "timestamp");
					stored = Reflect.get(message, "stored");
				}
			} catch {
				// A malformed ping falls back to the cookie.
			}
			// Why only a stored message: an older mantle may send a theme its cookie dropped.
			const isStoredChange = stored === true && typeof timestamp === "number";
			// Why the order check: two tabs' messages can arrive in reverse order.
			if (isStoredChange) {
				if (Number(timestamp) < Number(Reflect.get(html, changedAtProperty))) {
					return;
				}
				Reflect.set(html, changedAtProperty, timestamp);
			}

			// Why the server theme first: where the environment blocks cookies, the read
			// throws, and the server rendered the `ssrCookie` theme that `ThemeProvider` restores.
			let value = html.dataset.theme ?? "";
			// Why the sent theme first: Firefox and WebKit can deliver another tab's message
			// before this tab sees its cookie write.
			if (
				isStoredChange &&
				typeof sent === "string" &&
				// oxlint-disable-next-line eslint/prefer-object-has-own -- Why: see the note on `theme` below.
				Object.prototype.hasOwnProperty.call(themeByCookieValue, sent)
			) {
				value = sent;
			} else {
				try {
					const pair = document.cookie
						.split(";")
						.map((cookie) => cookie.trim())
						.find((cookie) => cookie.startsWith(`${storageKey}=`));
					value = pair?.slice(storageKey.length + 1) ?? "";
					value = decodeURIComponent(value);
				} catch {
					// A malformed cookie keeps its raw value, which falls back to "system".
				}
			}
			// Why not `Object.hasOwn`: Safari before 15.4 lacks it, and this script runs before any polyfill.
			// oxlint-disable-next-line eslint/prefer-object-has-own -- Why: see above.
			const theme: Theme = Object.prototype.hasOwnProperty.call(themeByCookieValue, value)
				? (themeByCookieValue[value] ?? "system")
				: "system";

			const forcedTheme: unknown = Reflect.get(html, forcedThemeProperty);
			let appliedTheme: ResolvedTheme = matchMedia("(prefers-color-scheme: dark)").matches
				? "dark"
				: "light";
			if (forcedTheme === "light" || forcedTheme === "dark") {
				appliedTheme = forcedTheme;
			} else if (theme !== "system") {
				appliedTheme = theme;
			}

			// Why: an unchanged theme writes nothing, so no observer of `<html>` wakes.
			if (
				html.dataset.theme === theme &&
				html.dataset.appliedTheme === appliedTheme &&
				html.classList.contains(appliedTheme) &&
				!html.classList.contains(appliedTheme === "dark" ? "light" : "dark")
			) {
				return;
			}
			html.classList.remove("light", "dark");
			html.classList.add(appliedTheme);
			html.dataset.theme = theme;
			html.dataset.appliedTheme = appliedTheme;
		},
	};

	if (Reflect.get(document.documentElement, listenersProperty) === true) {
		listener.handleEvent(new Event("load"));
		return;
	}
	Reflect.set(document.documentElement, listenersProperty, true);
	window.addEventListener("pagehide", listener);
	window.addEventListener("pageshow", listener);
	document.addEventListener("visibilitychange", listener);
	window.addEventListener("storage", listener);
	// Why the catch: a legacy `MediaQueryList` has no `addEventListener`, and its
	// throw must not cost the first paint.
	try {
		matchMedia("(prefers-color-scheme: dark)").addEventListener("change", listener);
	} catch {
		// The other events still sync `<html>`.
	}
	// Why `pageshow`: it opens the channel, as each return from the back/forward
	// cache does, and paints the theme.
	listener.handleEvent(new Event("pageshow"));
}

/**
 * preventWrongThemeFlashScriptContent generates a script that prevents the wrong theme from flashing on initial page load.
 * It checks cookies for a stored theme, and if none is found, it sets the default theme.
 * It also applies the correct theme to the `<html>` element based on the user's media query preferences.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 *
 * @param forceTheme - Pin the applied theme, bypassing the stored preference and
 * the OS. Mirror the value passed to `ThemeProvider` and `getInitialHtmlThemeProps`.
 *
 * @example
 * ```ts
 * // a page locked to light, rendered outside React (e.g. a Go template)
 * const scriptContent = preventWrongThemeFlashScriptContent("light");
 * ```
 */
function preventWrongThemeFlashScriptContent(forceTheme?: ResolvedTheme) {
	const args = {
		storageKey: THEME_STORAGE_KEY,
		themeByCookieValue,
		forceTheme,
		forcedThemeProperty: FORCED_THEME_PROPERTY,
		changedAtProperty: THEME_CHANGED_AT_PROPERTY,
		listenersProperty: THEME_LISTENERS_PROPERTY,
		providersProperty: THEME_PROVIDERS_PROPERTY,
	} satisfies Parameters<typeof preventThemeFlash>[0];

	return `(${preventThemeFlash.toString()})(${JSON.stringify(args)})`;
}

type GetStoredThemeOptions = {
	/**
	 * raw Cookie header (SSR) or document.cookie (client)
	 */
	cookie: string | null | undefined;
};

/**
 * Returns the persisted UI theme from a Cookie header string.
 *
 * Looks for a cookie named by {@link THEME_STORAGE_KEY}. A retired
 * high-contrast value returns its base theme (`"light"` or `"dark"`). Any other
 * value that is not a `Theme` returns {@link DEFAULT_THEME}. This function never
 * throws.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 *
 * @example
 * getStoredTheme({ cookie: `${THEME_STORAGE_KEY}=dark; session=abc` }) // "dark"
 */
function getStoredTheme({ cookie }: GetStoredThemeOptions): Theme {
	if (!cookie) {
		return DEFAULT_THEME;
	}

	const storedValue = readCookie(cookie, THEME_STORAGE_KEY);
	if (storedValue == null || !Object.hasOwn(themeByCookieValue, storedValue)) {
		return DEFAULT_THEME;
	}

	return themeByCookieValue[storedValue] ?? DEFAULT_THEME;
}

/**
 * Extract only the mantle theme cookie from a raw `Cookie` header string.
 *
 * Use this in SSR loaders to pass the theme cookie to {@link ThemeProvider}
 * and {@link getInitialHtmlThemeProps} without exposing
 * the full `Cookie` header (which may contain HttpOnly/session cookies) in
 * serialized loader data.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme#extractthemecookie
 *
 * @example
 * ```ts
 * // app/root.tsx loader
 * export const loader = async ({ request }: Route.LoaderArgs) => {
 *   const themeCookie = extractThemeCookie(request.headers.get("Cookie"));
 *   return { themeCookie };
 * };
 * ```
 *
 * @param cookieHeader - The raw `Cookie` header string from the request, or null/undefined.
 * @returns The `mantle-ui-theme=<value>` cookie string, or undefined if not found.
 */
function extractThemeCookie(cookieHeader: string | null | undefined): string | undefined {
	return findCookiePair(cookieHeader, THEME_STORAGE_KEY);
}

/**
 * Reads `document.cookie`, or `undefined` on the server and where the
 * environment blocks cookies. A sandboxed iframe with no `allow-same-origin`
 * throws a `SecurityError` on the read.
 */
function readDocumentCookie(): string | undefined {
	try {
		return document.cookie;
	} catch {
		return undefined;
	}
}

export {
	//,
	DEFAULT_THEME,
	FORCED_THEME_PROPERTY,
	THEME_CHANGED_AT_PROPERTY,
	THEME_PROVIDERS_PROPERTY,
	THEME_STORAGE_KEY,
	extractThemeCookie,
	getStoredTheme,
	preventWrongThemeFlashScriptContent,
	readDocumentCookie,
	themeByCookieValue,
};
