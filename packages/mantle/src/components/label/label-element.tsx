"use client";

import type { ComponentProps, MouseEvent, MouseEventHandler } from "react";

function guardMouseDown(
	event: MouseEvent<HTMLLabelElement>,
	onMouseDown?: MouseEventHandler<HTMLLabelElement>,
) {
	if (event.target instanceof Element && event.target.closest("button, input, select, textarea")) {
		return;
	}

	onMouseDown?.(event);

	if (!event.defaultPrevented && event.detail > 1) {
		event.preventDefault();
	}
}

/** The native label and its double-click guard. A change to `onMouseDown` must not remount the control. */
const LabelElement = ({ onMouseDown, ...props }: ComponentProps<"label">) => (
	// oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Why: `Label` takes its control from the consumer, as a child or through `htmlFor`.
	<label
		{...props}
		onMouseDown={
			onMouseDown == null ? guardMouseDown : (event) => guardMouseDown(event, onMouseDown)
		}
	/>
);

export { LabelElement };
