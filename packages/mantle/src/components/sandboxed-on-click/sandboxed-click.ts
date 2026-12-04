"use client";

import type { MouseEvent, MouseEventHandler } from "react";

/**
 * Stops a click from reaching the ancestors, and cancels its default action.
 *
 * Why a client module: a React Server Component cannot pass a plain function
 * to an element, but it can pass a client reference. So
 * `sandboxedOnClickProps` returns this handler as a reference when there is no
 * `onClick` to wrap, and a server component can spread its result.
 */
const stopClick = (event: MouseEvent<HTMLElement>) => {
	sandbox(event, { allowClickEventDefault: false, onClick: undefined });
};

/** Stops a click from reaching the ancestors, and keeps its default action. */
const stopClickKeepDefault = (event: MouseEvent<HTMLElement>) => {
	sandbox(event, { allowClickEventDefault: true, onClick: undefined });
};

/** Wraps an `onClick` with the same sandbox, which runs first. */
const withSandboxedClick =
	(
		onClick: MouseEventHandler<HTMLElement>,
		{ allowClickEventDefault }: { allowClickEventDefault: boolean },
	) =>
	(event: MouseEvent<HTMLElement>) => {
		sandbox(event, { allowClickEventDefault, onClick });
	};

function sandbox(
	event: MouseEvent<HTMLElement>,
	{
		allowClickEventDefault,
		onClick,
	}: { allowClickEventDefault: boolean; onClick: MouseEventHandler<HTMLElement> | undefined },
) {
	event.stopPropagation();
	if (!allowClickEventDefault) {
		event.preventDefault();
	}
	onClick?.(event);
}

export {
	//,
	stopClick,
	stopClickKeepDefault,
	withSandboxedClick,
};
