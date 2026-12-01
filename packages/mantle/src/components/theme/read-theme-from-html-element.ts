"use client";

import { canUseDOM } from "../browser-only/can-use-dom.js";
import { isResolvedTheme, isTheme } from "./themes.js";

/**
 * Read the theme and applied theme from the `<html>` element.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme
 */
function readThemeFromHtmlElement() {
	if (!canUseDOM()) {
		return {
			appliedTheme: undefined,
			theme: undefined,
		};
	}

	const htmlElement = window.document.documentElement;
	const theme = isTheme(htmlElement.dataset.theme) ? htmlElement.dataset.theme : undefined;
	const appliedTheme = isResolvedTheme(htmlElement.dataset.appliedTheme)
		? htmlElement.dataset.appliedTheme
		: undefined;

	return {
		appliedTheme,
		theme,
	};
}

export {
	//,
	readThemeFromHtmlElement,
};
