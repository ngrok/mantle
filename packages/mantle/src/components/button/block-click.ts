"use client";

import type { MouseEvent } from "react";

/**
 * Cancels a click in the capture phase, before the target's own `onClick` or a
 * router's navigation runs. A disabled `asChild` `Button` or `IconButton` sets
 * it on its child.
 *
 * Why a client module: a React Server Component cannot pass a plain function
 * to an element, but it can pass a client reference. So a server `Button`
 * sends this handler as a reference, and the client loads this small module
 * only on a page that renders a disabled `asChild` button.
 */
const blockClick = (event: MouseEvent<HTMLElement>) => {
	event.preventDefault();
	event.stopPropagation();
};

export {
	//,
	blockClick,
};
