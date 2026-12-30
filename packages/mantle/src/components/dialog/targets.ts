import { parseBooleanish } from "../../types/booleanish.js";
import { getControlledPopup, getExpandedPopupOwner } from "../../utils/popup-owner.js";

/**
 * Whether `target` is the backdrop of a dialog. A press on the backdrop, or on
 * the area around the panel, targets the `<dialog>` itself, which carries
 * `data-overlay`.
 *
 * @example
 * ```tsx
 * <Sheet.Content
 *   onPointerDownOutside={(event) => {
 *     if (!isDialogOverlayTarget(event.target)) {
 *       event.preventDefault();
 *     }
 *   }}
 * >
 *   <Sheet.Title>Settings</Sheet.Title>
 * </Sheet.Content>
 * ```
 */
function isDialogOverlayTarget(target: EventTarget | null): boolean {
	if (target instanceof HTMLElement) {
		return target.hasAttribute("data-overlay");
	}
	return false;
}

/**
 * Whether an Escape pressed at `target` belongs to a popup open inside
 * `container`, so the surface that owns `container` must stay open. The popup
 * owner is the nearest ancestor of `target`, else of the focused element, with
 * `aria-expanded="true"` and `aria-controls` that is a combobox or has
 * `aria-haspopup`; its popup must sit inside
 * `container` and be open (`data-open`). An always-visible list carries no
 * `data-open` and never claims the Escape.
 */
function escapeBelongsToNestedPopup(
	container: ParentNode & Node,
	target: EventTarget | null,
): boolean {
	const activeElement =
		container instanceof Document
			? container.activeElement
			: (container.ownerDocument?.activeElement ?? null);

	// Why: a control in a popup's footer sits outside the listbox, so no owner holds it.
	const popupBox = target instanceof HTMLElement ? target.closest("[data-mantle-popup]") : null;
	if (popupBox != null && popupBox !== container && container.contains(popupBox)) {
		return true;
	}
	const owner = getExpandedPopupOwner(target) ?? getExpandedPopupOwner(activeElement);
	const popup = owner ? getControlledPopup(owner) : null;

	return (
		owner != null &&
		parseBooleanish(owner.getAttribute("aria-expanded")) &&
		popup != null &&
		container.contains(owner) &&
		container.contains(popup) &&
		popup.hasAttribute("data-open")
	);
}

export {
	//,
	escapeBelongsToNestedPopup,
	isDialogOverlayTarget,
};
