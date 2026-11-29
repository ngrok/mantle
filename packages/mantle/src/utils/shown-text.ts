/**
 * The text inside `node`, without a part's `Icon`, which renders with
 * `data-slot="icon"`: an icon shows no text, but an svg `<title>`, `<text>`,
 * or `<style>` inside it is in its `textContent`. `hidden` and `ariaHidden`
 * also skip those parts. It reads `node`'s children even when `node` itself is
 * hidden, and it works on nodes from another window, such as a frame.
 */
export const shownText = (
	node: Node,
	{ hidden = false, ariaHidden = false }: { hidden?: boolean; ariaHidden?: boolean } = {},
): string => {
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
			(element.getAttribute("data-slot") ?? "").split(" ").includes("icon") ||
			(hidden && element.hasAttribute("hidden")) ||
			(ariaHidden && element.getAttribute("aria-hidden") === "true")
		) {
			return "";
		}
		return Array.from(element.childNodes, read).join("");
	};
	return Array.from(node.childNodes, read).join("").replace(/\s+/g, " ").trim();
};
