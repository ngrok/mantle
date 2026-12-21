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
	style.setProperty("transition-property", "none", "important");
	apply();
	node.getBoundingClientRect();
	style.setProperty("transition-property", value, priority);
}

export {
	//,
	settle,
};
