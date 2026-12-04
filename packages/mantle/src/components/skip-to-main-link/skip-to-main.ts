"use client";

import type { MouseEvent, MouseEventHandler } from "react";

/**
 * Moves focus to the element that a `SkipToMainLink`'s `href` names, and
 * updates the hash with no new history entry. It reads the target from the
 * link, so one handler serves every `targetId`.
 *
 * Why a client module: a React Server Component cannot pass a plain function
 * to an element, but it can pass a client reference. So a server
 * `SkipToMainLink` sends this handler as a reference and stays server code.
 */
const skipToMain = (event: MouseEvent<HTMLAnchorElement>) => {
	skip(event, undefined);
};

/** Wraps a consumer's `onClick` with the same skip, which runs first. */
const withSkipToMain =
	(onClick: MouseEventHandler<HTMLAnchorElement>) => (event: MouseEvent<HTMLAnchorElement>) => {
		skip(event, onClick);
	};

function skip(
	event: MouseEvent<HTMLAnchorElement>,
	onClick: MouseEventHandler<HTMLAnchorElement> | undefined,
) {
	event.preventDefault();
	const targetId = (event.currentTarget.getAttribute("href") ?? "").slice(1);
	window.history.replaceState(null, "", `#${targetId}`);
	document.getElementById(targetId)?.focus();
	onClick?.(event);
}

export {
	//,
	skipToMain,
	withSkipToMain,
};
