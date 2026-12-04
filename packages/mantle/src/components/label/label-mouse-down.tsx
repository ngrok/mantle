"use client";

import type { ComponentProps, MouseEvent, MouseEventHandler } from "react";

/**
 * Stops a double click on a `Label` from selecting its text. A press on a
 * control inside the label is left alone.
 *
 * Why a client module: a React Server Component cannot pass a plain function
 * to an element, but it can pass a client reference. So a server `Label` sends
 * this handler as a reference and stays server code, as `Button` does with
 * `blockClick`.
 */
const guardLabelMouseDown = (event: MouseEvent<HTMLLabelElement>) => {
	labelMouseDown(event, undefined);
};

/**
 * The `<label>` for a `Label` with a consumer `onMouseDown`. It runs the
 * consumer's handler first, and the guard stands down when that handler calls
 * `preventDefault`.
 *
 * Why a component: the consumer's handler can be a client reference from a
 * server page, and only client code can call it or compose it with the guard.
 */
const LabelWithMouseDown = ({
	children,
	onMouseDown,
	...props
}: ComponentProps<"label"> & { onMouseDown: MouseEventHandler<HTMLLabelElement> }) => (
	// oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Why: `Label` takes its control from the consumer, as a child or through `htmlFor`.
	<label {...props} onMouseDown={(event) => labelMouseDown(event, onMouseDown)}>
		{children}
	</label>
);

function labelMouseDown(
	event: MouseEvent<HTMLLabelElement>,
	onMouseDown: MouseEventHandler<HTMLLabelElement> | undefined,
) {
	// only prevent text selection if clicking inside the label itself
	if (event.target instanceof Element && event.target.closest("button, input, select, textarea")) {
		return;
	}

	onMouseDown?.(event);

	// prevent text selection when double clicking label
	if (!event.defaultPrevented && event.detail > 1) {
		event.preventDefault();
	}
}

export {
	//,
	guardLabelMouseDown,
	LabelWithMouseDown,
};
