/** The open surfaces that hold the scroll lock of each document. */
const scrollLockers = new WeakMap<Document, Set<Element>>();

/**
 * Adds `owner` to the page scroll lock of its document, or takes it out. The
 * first owner writes the width of the page scrollbar to
 * `--mantle-scrollbar-width` when the width changes, and marks the root with
 * `data-mantle-scroll-lock`; the last one to leave removes the mark.
 * `mantle.css` then hides the scrollbar and pads the page by that width, so
 * the page does not shift. A modal dialog and the mobile list of a
 * `DisclosureNav` share the lock, so one that closes does not free the page
 * while the other is open. Why one count for each document: a dialog in a
 * frame locks the frame, not the page around it.
 *
 * @example
 * ```ts
 * lockPageScroll({ owner: dialog, lock: true });
 * lockPageScroll({ owner: dialog, lock: false });
 * ```
 */
function lockPageScroll({ owner, lock }: { owner: Element; lock: boolean }): void {
	const document = owner.ownerDocument;
	const root = document.documentElement;
	let owners = scrollLockers.get(document);
	if (lock) {
		if (owners == null) {
			owners = new Set();
			scrollLockers.set(document, owners);
		}
		if (owners.size === 0) {
			const width = `${Math.max((document.defaultView?.innerWidth ?? 0) - root.clientWidth, 0)}px`;
			// Why only a new width: the property inherits, so a write restyles each element of the page,
			// about 85 ms at 4× CPU slowdown on a phone. An unset property is `0px` through its `@property` rule.
			if (width !== (root.style.getPropertyValue("--mantle-scrollbar-width") || "0px")) {
				root.style.setProperty("--mantle-scrollbar-width", width);
			}
			root.setAttribute("data-mantle-scroll-lock", "");
		}
		owners.add(owner);
		return;
	}
	if (owners?.delete(owner) === true && owners.size === 0) {
		root.removeAttribute("data-mantle-scroll-lock");
	}
}

export {
	//,
	lockPageScroll,
};
