"use client";

import type { MouseEvent } from "react";

/**
 * Stops a click from reaching the ancestors, and cancels its default action.
 *
 * Why a client module: a React Server Component cannot pass a plain function
 * to an element, but it can pass a client reference. So
 * `sandboxedOnClickProps` returns this handler as a reference when there is no
 * `onClick` to wrap, and a server component can spread its result.
 */
const stopClick = (event: MouseEvent<HTMLElement>) => {
	event.stopPropagation();
	event.preventDefault();
};

/** Stops a click from reaching the ancestors, and keeps its default action. */
const stopClickKeepDefault = (event: MouseEvent<HTMLElement>) => {
	event.stopPropagation();
};

export {
	//,
	stopClick,
	stopClickKeepDefault,
};
