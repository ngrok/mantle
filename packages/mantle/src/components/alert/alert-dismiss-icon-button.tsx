"use client";

import { XIcon } from "@ngrok/mantle-icons/X";
import type { ReactNode, RefObject } from "react";
import { useEffect, useRef } from "react";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { SelfClosingWithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import {
	IconButton,
	type IconButtonAppearance,
	type IconButtonProps,
} from "../button/icon-button.js";
import { findTabbableNeighbors, isTabbable } from "./tabbable-neighbors.js";

const defaultDismissIcon = <XIcon />;

type AlertDismissIconButtonProps = Partial<
	Omit<IconButtonProps, "appearance" | "asChild" | "children" | "icon" | "intent">
> & {
	/**
	 * The visual style of the dismiss button. Optional here:
	 * `Alert.DismissIconButton` defaults to `"ghost"` so the dismiss affordance
	 * stays visually quiet inside the Alert.
	 *
	 * @default "ghost"
	 */
	appearance?: IconButtonAppearance;
	/**
	 * An optional icon to render inside the dismiss button. Defaults to an X icon.
	 */
	icon?: ReactNode;
} & SelfClosingWithAsChild &
	WithDataSlot;

/**
 * Moves keyboard focus to the alert's nearest tabbable neighbor when the
 * dismiss button unmounts while it holds focus. Removing the focused element
 * fires no blur and silently resets `document.activeElement` to `<body>`, so
 * the next Tab restarts at the top of the page. A screen reader user also gets
 * no confirmation that the alert left.
 *
 * Two cleanups split the work. The layout cleanup runs while the alert is
 * still in the document, so it can read which element has focus and collect
 * the neighbors. The passive cleanup runs after the whole commit, so a
 * consumer layout effect that placed focus in the meantime wins. A consumer
 * `useEffect` runs later still and overrides the move. The passive cleanup
 * moves focus only when focus did fall to `<body>`, and only to a neighbor
 * that the same commit left connected and tabbable. It tries the neighbors
 * in order until one holds focus.
 *
 * @example
 * ```tsx
 * const buttonRef = useRef<HTMLButtonElement | null>(null);
 * useDismissFocusRedirect(buttonRef);
 * return <IconButton ref={buttonRef} … />;
 * ```
 */
function useDismissFocusRedirect(buttonRef: RefObject<HTMLButtonElement | null>): void {
	const neighborsRef = useRef<HTMLElement[]>([]);

	useIsomorphicLayoutEffect(() => {
		return () => {
			const button = buttonRef.current;
			if (button == null || document.activeElement !== button) {
				return;
			}
			// `~=` matches the token inside an `asChild` slot chain. Why the item label:
			// when the nearest owner is an `AlertCenter.Item`, the bar's focus redirect
			// owns focus after the dismissal and lands it on the next alert's control.
			// The label wraps the item's children in its server copy and in its portal,
			// so hydration, which swaps one for the other, moves no focus either.
			// A standalone alert nested in an item finds its own root first.
			const owner = button.closest('[data-slot~="alert"], [data-slot~="alert-center-item-label"]');
			if (owner?.matches('[data-slot~="alert-center-item-label"]')) {
				return;
			}
			const anchor = owner ?? button;
			neighborsRef.current = findTabbableNeighbors(anchor);
		};
	}, [buttonRef]);

	useEffect(() => {
		return () => {
			const neighbors = neighborsRef.current;
			neighborsRef.current = [];
			if (neighbors.length === 0) {
				return;
			}
			const { activeElement } = document;
			if (activeElement != null && activeElement !== document.body) {
				return;
			}
			// The same commit can disable, hide, or detach a recorded neighbor, and
			// an engine without `checkVisibility` can pass one that `focus()` then
			// refuses, so each candidate has to confirm the move.
			for (const element of neighbors) {
				if (!element.isConnected || !isTabbable(element)) {
					continue;
				}
				element.focus();
				if (document.activeElement === element) {
					return;
				}
			}
		};
	}, []);
}

/**
 * A compact, trailing control for dismissing an alert.
 *
 * It removes nothing itself: stop rendering the alert in its `onClick`
 * handler. When that unmount happens while the button holds focus, focus
 * moves to the nearest tabbable element outside the alert (the next one in
 * document order, else the previous one) instead of falling to `<body>`. If
 * your handler or a layout effect places focus first, that choice stands.
 *
 * It inherits `--alert-control-color`, `--alert-control-hover-color`, and
 * `--alert-control-hover-bg` from `Alert.Root`, shared with
 * `Alert.ExpandButton` when both controls are composed together.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-alert-dismiss` | `"true"` | Always present. `Alert.Root` reserves room for the button with `has-data-alert-dismiss:`. |
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertdismissiconbutton
 *
 * @example
 * ```tsx
 * <Alert.Root intent="warning">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Usage limit approaching</Alert.Title>
 *     <Alert.ExpandButton count={2} expanded={isExpanded} onClick={toggle} />
 *     <Alert.DismissIconButton onClick={dismiss} />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const DismissIconButton = ({
	"data-slot": dataSlot,
	size = "sm",
	type = "button",
	label = "Dismiss Alert",
	appearance = "ghost",
	className,
	icon = defaultDismissIcon,
	ref,
	...props
}: AlertDismissIconButtonProps) => {
	const buttonRef = useRef<HTMLButtonElement | null>(null);
	const composedRef = useComposedRefs(buttonRef, ref);
	useDismissFocusRedirect(buttonRef);

	return (
		<IconButton
			ref={composedRef}
			appearance={appearance}
			icon={icon}
			// not a public prop: the dismiss button's visible tone is dictated by
			// the parent Alert's intent via the CSS custom properties below, so a
			// consumer-passed intent would only half-apply (focus ring, outlined
			// border) and read as a bug
			intent="neutral"
			label={label}
			size={size}
			data-slot={joinDataSlot(dataSlot, "alert-dismiss-icon-button")}
			data-alert-dismiss
			className={cx(
				"right-1.5 top-1.5 absolute",
				"text-(--alert-control-color,currentColor)",
				"not-disabled:hover:bg-(--alert-control-hover-bg,transparent) not-disabled:hover:text-(--alert-control-hover-color,currentColor)",
				className,
			)}
			type={type}
			{...props}
		/>
	);
};

export {
	//,
	DismissIconButton,
};
