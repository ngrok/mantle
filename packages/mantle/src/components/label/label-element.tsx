"use client";

import type { ComponentProps } from "react";

/**
 * The `<label>` that `Label` renders, with its double-click selection guard.
 * Why a client leaf: the guard is an event handler, which a server component
 * cannot render. `Label` stays server code and computes every other prop.
 */
const LabelElement = ({ children, onMouseDown, ...props }: ComponentProps<"label">) => (
	// oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Why: `Label` takes its control from the consumer, as a child or through `htmlFor`.
	<label
		{...props}
		onMouseDown={(event) => {
			// only prevent text selection if clicking inside the label itself
			if (
				event.target instanceof Element &&
				event.target.closest("button, input, select, textarea")
			) {
				return;
			}

			onMouseDown?.(event);

			// prevent text selection when double clicking label
			if (!event.defaultPrevented && event.detail > 1) {
				event.preventDefault();
			}
		}}
	>
		{children}
	</label>
);

export {
	//
	LabelElement,
};
