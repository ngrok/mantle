"use client";

import { canUseDOM } from "../browser-only/can-use-dom.js";
import {
	type ResolvedTheme,
	type Theme,
	isResolvedTheme,
	isTheme,
	prefersDarkModeMediaQuery,
	resolveTheme,
	resolvedThemes,
} from "./themes.js";

/**
 * Applies the given theme to the `<html>` element.
 *
 * `forceTheme` pins what actually lands on the element: `data-theme` still
 * records the stored preference (so a theme switcher and the cookie stay
 * meaningful), while the class and `data-applied-theme` are the forced theme.
 */
function applyThemeToHtml(theme: Theme, { forceTheme }: { forceTheme?: ResolvedTheme } = {}) {
	if (!canUseDOM()) {
		return;
	}

	const html = window.document.documentElement;

	const prefersDarkMode = window.matchMedia?.(prefersDarkModeMediaQuery).matches ?? false;
	const resolvedTheme = forceTheme ?? resolveTheme(theme, { prefersDarkMode });

	const htmlTheme = html.dataset.theme;
	const htmlAppliedTheme = html.dataset.appliedTheme;

	const currentTheme = isTheme(htmlTheme) ? htmlTheme : undefined;
	const currentResolvedTheme = isResolvedTheme(htmlAppliedTheme) ? htmlAppliedTheme : undefined;

	if (currentTheme === theme && currentResolvedTheme === resolvedTheme) {
		return;
	}

	// Remove before add: `resolvedThemes` contains `resolvedTheme`, so the reverse order strips it.
	html.classList.remove(...resolvedThemes);
	html.classList.add(resolvedTheme);
	html.dataset.theme = theme;
	html.dataset.appliedTheme = resolvedTheme;
}

export {
	//,
	applyThemeToHtml,
};
