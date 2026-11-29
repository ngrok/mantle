/**
 * The text of `node` without the text inside its `<svg>` elements, such as an
 * icon's `<title>`. An `<svg>` shows no text on the page, so this is the text a
 * person reads in the element.
 */
export const textWithoutSvg = (node: Node): string => {
	if (node instanceof SVGElement) {
		return "";
	}
	if (node.nodeType === Node.TEXT_NODE) {
		return node.textContent ?? "";
	}
	return Array.from(node.childNodes, textWithoutSvg).join("");
};
