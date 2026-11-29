const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The text inside `node`, without its `hidden` parts and without an svg's
 * `<title>` or `<desc>`, such as an icon's, which the page does not paint as
 * text. Painted svg `<text>` stays. It reads `node`'s children even when `node`
 * itself is hidden, and it works on nodes from another window, such as a frame.
 */
export const shownText = (node: Node): string => {
	const read = (each: Node): string => {
		if (each.nodeType === Node.TEXT_NODE) {
			return each.textContent ?? "";
		}
		if (each.nodeType !== Node.ELEMENT_NODE) {
			return "";
		}
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: the node type is checked above, and `instanceof` fails across windows.
		const element = each as Element;
		if (
			element.hasAttribute("hidden") ||
			(element.namespaceURI === SVG_NS &&
				(element.localName === "title" || element.localName === "desc"))
		) {
			return "";
		}
		return Array.from(element.childNodes, read).join("");
	};
	return Array.from(node.childNodes, read).join("").replace(/\s+/g, " ").trim();
};
