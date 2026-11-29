/**
 * The text inside `node`, without the `Icon` that a part renders for its
 * `icon` prop: an `Icon` (`data-slot="icon"`) right before the part's label
 * or content span. An icon shows no text, but an svg `<title>`, `<text>`, or
 * `<style>` inside it is in its `textContent`. An `Icon` that you pass as a
 * child still counts, as it does in `textContent`. It trims the ends and keeps
 * the spaces inside. `hidden` and `ariaHidden`
 * also skip those parts. It reads `node`'s children even when `node` itself is
 * hidden, and it works on nodes from another window, such as a frame.
 */
const slotsOf = (element: Element | null): string[] =>
	(element?.getAttribute("data-slot") ?? "").split(" ");

/** The spans that a part renders right after the `Icon` for its `icon` prop. */
const iconLabelSlots = new Set([
	"command-item-label",
	"combobox-item-label",
	"dropdown-menu-item-label",
	"dropdown-menu-checkbox-item-label",
	"dropdown-menu-radio-item-label",
	"dropdown-menu-sub-trigger-label",
	"sidebar-disclosure-trigger-content",
	"sidebar-item-button-content",
	"tabs-trigger-label",
]);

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
			(slotsOf(element).includes("icon") &&
				slotsOf(element.nextElementSibling).some((slot) => iconLabelSlots.has(slot))) ||
			(hidden && element.hasAttribute("hidden")) ||
			(ariaHidden && element.getAttribute("aria-hidden") === "true")
		) {
			return "";
		}
		return Array.from(element.childNodes, read).join("");
	};
	return Array.from(node.childNodes, read).join("").trim();
};
