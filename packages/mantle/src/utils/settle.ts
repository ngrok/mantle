/**
 * Applies a style change with the transitions of `node` off, lays out the
 * page so the box is at its end values, then restores the consumer's inline
 * transition. Use it when a change must show in the next paint, such as a find
 * in page match that the browser highlights right after its event.
 *
 * Why the `transition-property` longhand: the `transition` shorthand reads as
 * empty when only some longhands are set, so a restore of it would delete them.
 * Why `important`: Tailwind's important mode marks each utility important, and
 * an important class wins over an inline value that is not important.
 *
 * @example
 * ```ts
 * settle(node, () => {
 * 	flushSync(() => setOpen(true));
 * });
 * ```
 */
function settle(node: HTMLElement, apply: () => void): void {
	const { style } = node;
	const value = style.getPropertyValue("transition-property");
	const priority = style.getPropertyPriority("transition-property");
	// Why: a shorthand with `var()` reads its longhands as empty, so restore it whole.
	const shorthand = value === "" ? style.getPropertyValue("transition") : "";
	const shorthandPriority = style.getPropertyPriority("transition");
	style.setProperty("transition-property", "none", "important");
	try {
		apply();
		node.getBoundingClientRect();
	} finally {
		// Why the check: `apply` can render a new inline value, and React thinks it is in the DOM.
		if (
			style.getPropertyValue("transition-property") === "none" &&
			style.getPropertyPriority("transition-property") === "important"
		) {
			if (shorthand === "") {
				style.setProperty("transition-property", value, priority);
			} else {
				style.setProperty("transition", shorthand, shorthandPriority);
			}
		}
	}
}

export {
	//,
	settle,
};
