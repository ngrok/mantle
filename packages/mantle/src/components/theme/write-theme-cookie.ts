"use client";

import { canUseDOM } from "../browser-only/can-use-dom.js";
import { themeCookieDomain } from "./theme-cookie-domain.js";
import { THEME_STORAGE_KEY } from "./theme-storage.js";

function buildThemeCookie(value: string) {
	const expires = new Date();
	expires.setFullYear(expires.getFullYear() + 1);

	const { hostname, protocol } = window.location;
	const domain = themeCookieDomain(hostname);
	const domainAttribute = domain == null ? "" : `; domain=${domain}`;
	const secureAttribute = protocol === "https:" ? "; Secure" : "";

	return `${THEME_STORAGE_KEY}=${encodeURIComponent(value)}; expires=${expires.toUTCString()}; path=/${domainAttribute}; SameSite=Lax${secureAttribute}` as const;
}

/**
 * Writes the theme cookie, and returns whether the cookie now holds the value.
 * Swallows the error when the environment blocks cookie writes.
 */
function writeThemeCookie(value: string): boolean {
	if (!canUseDOM()) {
		return false;
	}

	try {
		document.cookie = buildThemeCookie(value);
		// Why any pair: a cookie with a more specific path comes first and can hide this one.
		const pair = `${THEME_STORAGE_KEY}=${encodeURIComponent(value)}`;
		return document.cookie.split(";").some((cookie) => cookie.trim() === pair);
	} catch {
		return false;
	}
}

export {
	//,
	writeThemeCookie,
};
