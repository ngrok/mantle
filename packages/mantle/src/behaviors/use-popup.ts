"use client";

import { useCallback, useRef } from "react";
import type { RefCallback, RefObject } from "react";
import { useCallbackRef } from "../hooks/use-callback-ref.js";
import { useIsHydrated } from "../hooks/use-is-hydrated.js";
import {
	useIsCoveredByOverlay,
	useLayerContainer,
} from "../utils/layer-container/layer-container.js";
import { swallowOutsideClick } from "./swallow-outside-click.js";
import { trackFloat } from "../utils/float/position.js";
import { hasPopoverApi } from "../utils/float/use-float.js";

/** The gap between the anchor and the popup, in pixels. */
const OFFSET = 8;

/**
 * Owns a popup: a `popover="manual"` element in the top layer that follows
 * its anchor while it is open. Render the popup at all times, in place, with
 * `popupRef`, and with `hidden` while `shown` is false. The hook sets
 * `popover="manual"` when the popup opens. The server HTML then holds the popup's
 * content, and a closed popup holds no listener.
 *
 * `trackFloat` places the popup from script below its anchor, or above it
 * when it does not fit below and the space above is larger. The popup gets `data-side` (`bottom` or `top`)
 * and the CSS variables `--anchor-width`, `--anchor-height`, and
 * `--available-height`. Its `transform-origin` sits on the edge that faces the
 * anchor, so an enter scale grows from the anchor. With no popover API, the
 * popup is a fixed box.
 *
 * While an overlay that does not hold it is open, `shown` is false.
 */
const usePopup = ({
	open,
	anchorRef,
	ownerRef,
	onOutsidePress,
}: {
	open: boolean;
	anchorRef: RefObject<Element | null>;
	/**
	 * The control that keeps DOM focus while the popup is open, such as a
	 * select trigger. A popup that opens while focus is outside the anchor,
	 * such as from `defaultOpen`, focuses it, because its Escape and blur
	 * close the popup.
	 */
	ownerRef?: RefObject<HTMLElement | null>;
	/**
	 * Closes the popup on a primary press outside the anchor and the popup.
	 * The click of that press does not reach the page, as with a native select.
	 * It gets the `pointerdown`, so a call to `preventDefault` keeps focus where it is.
	 */
	onOutsidePress?: (event: PointerEvent) => void;
}): { shown: boolean; popupRef: RefCallback<HTMLElement> } => {
	const layerContainer = useLayerContainer();
	const outsidePress = useCallbackRef(onOutsidePress);
	const closesOnOutsidePress = onOutsidePress != null;
	// Why: the top layer paints above every overlay, so a popup that an overlay
	// covers, such as a controlled picker left open under a dialog, waits until
	// that overlay closes, as `useFloat` does.
	const floatElement = useRef<HTMLElement | null>(null);
	const covered = useIsCoveredByOverlay(layerContainer, floatElement, { enabled: open });
	// Why hydrated: the server can neither place nor filter an open list, so it sends it hidden.
	const hydrated = useIsHydrated();
	const shown = open && !covered && hydrated;
	// Why `useCallback` with `shown`: a new callback on each render would place the popup
	// again on each keystroke, and a change of `shown` runs it again to open or close.
	const popupRef = useCallback<RefCallback<HTMLElement>>(
		(floating) => {
			floatElement.current = floating;
			if (floating == null || !shown) {
				return;
			}
			if (hasPopoverApi) {
				// Why here, not in the markup: the server has no popover API, and hydration keeps the
				// server attributes, so a `popover` prop would be missing in the DOM.
				floating.popover = "manual";
				floating.showPopover();
			}
			let stop: (() => void) | undefined;
			let stopped = false;
			const start = () => {
				const anchor = anchorRef.current;
				if (stopped || !(anchor instanceof HTMLElement)) {
					return;
				}
				const stopTracking = trackFloat({
					anchor,
					floating,
					side: "bottom",
					align: "start",
					sideOffset: OFFSET,
				});
				const document = floating.ownerDocument;
				const onPointerDown = (event: PointerEvent) => {
					const { target } = event;
					if (
						event.button !== 0 ||
						(target instanceof Node && (floating.contains(target) || anchor.contains(target)))
					) {
						return;
					}
					swallowOutsideClick();
					// Why close here, not only on blur: a press that keeps focus, such as on a
					// toolbar button that cancels `mousedown`, would leave the popup open.
					outsidePress(event);
				};
				if (closesOnOutsidePress) {
					document.addEventListener("pointerdown", onPointerDown, { capture: true });
				}
				stop = () => {
					document.removeEventListener("pointerdown", onPointerDown, { capture: true });
					stopTracking();
				};
				// Why the anchor: focus on another part of the control, such as a tag,
				// already keeps the popup's Escape and blur.
				const owner = ownerRef?.current;
				if (owner != null && !anchor.contains(document.activeElement)) {
					owner.focus({ preventScroll: true });
				}
			};
			// Why a microtask: an anchor that renders after the popup attaches its ref
			// later in the same commit, and the microtask runs before the paint.
			if (anchorRef.current == null) {
				queueMicrotask(start);
			} else {
				start();
			}
			return () => {
				stopped = true;
				stop?.();
				// Why: focus on a control in the popup, such as a footer button, would
				// fall to the body when the popup hides.
				if (floating.contains(floating.ownerDocument.activeElement)) {
					ownerRef?.current?.focus({ preventScroll: true });
				}
				if (hasPopoverApi && floating.matches(":popover-open")) {
					floating.hidePopover();
				}
			};
		},
		[shown, anchorRef, ownerRef, closesOnOutsidePress, outsidePress],
	);
	return { shown, popupRef };
};

export {
	//,
	usePopup,
};
