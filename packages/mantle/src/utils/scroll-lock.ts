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
			// Why the width before the mark: the mark hides the scrollbar, and a layout read after a write
			// makes the browser lay out the page again.
			const view = document.defaultView;
			const width = `${Math.max((view?.innerWidth ?? 0) - root.clientWidth, 0)}px`;
			root.setAttribute("data-mantle-scroll-lock", "");
			// Why only a new width: the property inherits, so a new value restyles each element of the page.
			// The first lock on a phone wrote `0px` over the `@property` default of `0px`, a recalc of
			// about 85ms at 4× CPU slowdown. Why the computed value after the mark: a rule in a stylesheet
			// can set the width, also only while the lock holds. The mark restyles only `<body>`, so this
			// read is cheap. Why the whole string: `15rem` or a unitless `0` is not the measured width.
			const current = view?.getComputedStyle(root).getPropertyValue("--mantle-scrollbar-width");
			if (current?.trim() !== width) {
				root.style.setProperty("--mantle-scrollbar-width", width);
			}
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
