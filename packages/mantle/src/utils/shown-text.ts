/**
 * The text that `node` shows, on one line. It skips `hidden` and `aria-hidden`
 * parts, and the text inside an `<svg>`, such as an icon's `<title>`, which
 * the page does not show as text.
 */
export const shownText = (node: Node): string => {
	const read = (each: Node): string => {
		if (each.nodeType === Node.TEXT_NODE) {
			return each.textContent ?? "";
		}
		if (
			!(each instanceof Element) ||
			each instanceof SVGElement ||
			each.hasAttribute("hidden") ||
			each.getAttribute("aria-hidden") === "true"
		) {
			return "";
		}
		return Array.from(each.childNodes, read).join("");
	};
	return read(node).replace(/\s+/g, " ").trim();
};
