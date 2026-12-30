/**
 * Selects an expanded popup owner: an element with `aria-expanded="true"` and
 * `aria-controls` that is a combobox or has `aria-haspopup`. Why only those: a
 * disclosure, such as an expanded accordion trigger, also sets
 * `aria-controls`, but it does not take Escape.
 */
const EXPANDED_POPUP_OWNER =
	"[aria-expanded='true'][aria-controls]:is([role='combobox'], [aria-haspopup]:not([aria-haspopup='false']))";

/**
 * Finds the nearest expanded popup owner for a node using ARIA relationships.
 *
 * A matching owner must expose `aria-expanded="true"` and `aria-controls`, which
 * lets nested controls like comboboxes and input-attached popovers signal that an
 * inner surface is currently open.
 */
function getExpandedPopupOwner(node: EventTarget | null): HTMLElement | null {
	if (!(node instanceof HTMLElement)) {
		return null;
	}

	return node.closest<HTMLElement>(EXPANDED_POPUP_OWNER);
}

/**
 * Resolves the popup element controlled by an expanded owner via `aria-controls`.
 */
function getControlledPopup(owner: HTMLElement): HTMLElement | null {
	const popupId = owner.getAttribute("aria-controls");
	if (!popupId) {
		return null;
	}

	const popup = owner.ownerDocument.getElementById(popupId);
	return popup instanceof HTMLElement ? popup : null;
}

export {
	//,
	EXPANDED_POPUP_OWNER,
	getControlledPopup,
	getExpandedPopupOwner,
};
