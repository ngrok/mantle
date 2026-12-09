/**
 * Re-exports for the Theme component: the provider and hooks that carry the
 * applied theme, plus the document tags that stop a wrong-theme flash.
 *
 * @useWhen Apply the light or dark theme to an app, follow the operating system by default, and
 * stop a wrong-theme flash on load.
 *
 * @siblings
 * - `ThemeSwitcher`: the user changes the theme from a control in the UI.
 *
 * @do Wrap the app in `ThemeProvider` as high in the tree as you can, and render
 * `PreventWrongThemeFlashScript` first in `<head>`.
 * @do On a server-rendered app, read the cookie with `extractThemeCookie` in the root loader, and pass
 * it as `ssrCookie` to `ThemeProvider` and to `getInitialHtmlThemeProps`.
 * @do Pass the same `forceTheme` to `ThemeProvider`, `PreventWrongThemeFlashScript`, and
 * `getInitialHtmlThemeProps` to lock a page to one theme.
 * @dont Pass a theme object, as MUI's `createTheme` and Chakra's `createSystem` (`extendTheme` in v2)
 * teach. `mantle.css` holds both themes, and the class on `<html>` picks one. Change a color by
 * overriding its CSS variable.
 * @dont Read `prefers-color-scheme` or `localStorage` in a `useEffect` to set the theme, as a
 * hand-written dark-mode hook does. The page then paints the wrong theme first. The flash script sets
 * the class before the first paint.
 * @dont Add a `dark` class to an element to show one region in the other theme. Add `invert-theme`,
 * which also flips the semantic tokens.
 * @dont Look for a high-contrast theme. Mantle ships `"light"` and `"dark"`, and the stored preference
 * is `"system"`, `"light"`, or `"dark"`.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 */

export {
	//,
	extractThemeCookie,
	getStoredTheme,
	preventWrongThemeFlashScriptContent,
} from "./theme-storage.js";

export {
	//,
	getInitialHtmlThemeProps,
} from "./initial-html-theme-props.js";

export {
	//,
	PreventWrongThemeFlashScript,
} from "./prevent-wrong-theme-flash-script.js";

export {
	//,
	readThemeFromHtmlElement,
} from "./read-theme-from-html-element.js";

export {
	//,
	ThemeProvider,
	useAppliedTheme,
	useTheme,
} from "./theme-provider.js";

export {
	//,
	$theme,
	$resolvedTheme,
	isResolvedTheme,
	isTheme,
	resolvedThemes,
	themes,
} from "./themes.js";

export {
	//,
	assetsCdnOrigin,
	fontHref,
	preloadFontLink,
	PreloadFont,
} from "./fonts.js";

export type {
	//,
	CoreFontName,
} from "./fonts.js";

export type {
	//,
	Theme,
	ResolvedTheme,
} from "./themes.js";

export type {
	//,
	SetThemeOptions,
} from "./theme-provider.js";
