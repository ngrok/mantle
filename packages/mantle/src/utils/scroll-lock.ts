/** The open surfaces that hold the page scroll lock. */
const scrollLockers = new Set<Element>();

/**
 * Adds `owner` to the page scroll lock, or takes it out. The first owner
 * writes the width of the page scrollbar to `--mantle-scrollbar-width` and
 * marks the root with `data-mantle-scroll-lock`; the last one to leave removes
 * the mark. `mantle.css` then hides the scrollbar and pads the page by that
 * width, so the page does not shift. A modal dialog and the mobile list of a
 * `DisclosureNav` share the lock, so one that closes does not free the page
 * while the other is open.
 *
 * @example
 * ```ts
 * lockPageScroll({ owner: dialog, lock: true });
 * lockPageScroll({ owner: dialog, lock: false });
 * ```
 */
function lockPageScroll({ owner, lock }: { owner: Element; lock: boolean }): void {
	const root = owner.ownerDocument.documentElement;
	if (lock) {
		if (scrollLockers.size === 0) {
			const width = (owner.ownerDocument.defaultView?.innerWidth ?? 0) - root.clientWidth;
			root.style.setProperty("--mantle-scrollbar-width", `${Math.max(width, 0)}px`);
			root.setAttribute("data-mantle-scroll-lock", "");
		}
		scrollLockers.add(owner);
		return;
	}
	if (scrollLockers.delete(owner) && scrollLockers.size === 0) {
		root.removeAttribute("data-mantle-scroll-lock");
	}
}

export {
	//,
	lockPageScroll,
};
