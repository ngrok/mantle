// Why no "use client": the script is static markup, so a server layout renders it
// and it adds no client JavaScript.
import { preventWrongThemeFlashScriptContent } from "./theme-storage.js";
import type { ResolvedTheme } from "./themes.js";

type PreventWrongThemeFlashScriptProps = {
	/**
	 * Pin the theme this page paints in, bypassing the stored preference and the
	 * OS. Mirror the same value you pass `ThemeProvider` and
	 * `getInitialHtmlThemeProps`. This one writes the `<html>` class before first
	 * paint.
	 */
	forceTheme?: ResolvedTheme;
	/**
	 * An optional CSP nonce to allowlist this inline script. Using this can help
	 * you to avoid using the CSP `unsafe-inline` directive, which disables
	 * XSS protection and would allowlist all inline scripts or styles.
	 *
	 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/nonce
	 */
	nonce?: string;
};

/**
 * Renders an inline script that prevents Flash of Unstyled Content (FOUC) or the
 * wrong theme flashing on first paint. After load, the script keeps the
 * `<html>` class in sync with the OS color scheme and with the theme in the
 * other tabs, so a page with no `ThemeProvider` running still follows them.
 *
 * This is the preferred building block for SSR apps. Pair it with
 * {@link preloadFontLink} HTTP `Link` headers in your server entry so font fetches
 * begin before HTML is parsed. For client-only apps without header control, pair
 * it with {@link PreloadFont} elements in `<head>` instead.
 *
 * Place this as early as possible in the `<head>`.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme#preventwrongthemeflashscript
 *
 * @example
 * ```tsx
 * // entry.server.tsx: send font preloads as HTTP headers (preferred for SSR)
 * headers.set("Link", [
 *   `<${assetsCdnOrigin}>; rel=preconnect; crossorigin`,
 *   preloadFontLink("roobert"),
 *   preloadFontLink("jetbrains-mono"),
 * ].join(", "));
 *
 * // root.tsx: only the FOUC script in <head>
 * <head>
 *   <PreventWrongThemeFlashScript nonce={nonce} />
 * </head>
 * ```
 *
 * @param forceTheme - Optional theme to pin, mirroring `ThemeProvider` and `getInitialHtmlThemeProps`.
 * @param nonce - Optional CSP nonce to allowlist the inline script under a strict CSP.
 * @returns {JSX.Element} A script tag injected before first paint.
 * @see preloadFontLink
 * @see PreloadFont
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/nonce
 */
const PreventWrongThemeFlashScript = ({ forceTheme, nonce }: PreventWrongThemeFlashScriptProps) => (
	<script
		dangerouslySetInnerHTML={{
			__html: preventWrongThemeFlashScriptContent(forceTheme),
		}}
		nonce={nonce}
		suppressHydrationWarning
	/>
);

export {
	//,
	PreventWrongThemeFlashScript,
};

export type {
	//,
	PreventWrongThemeFlashScriptProps,
};
