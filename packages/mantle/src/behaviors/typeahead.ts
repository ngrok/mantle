import { shownText } from "../utils/shown-text.js";

/**
 * Runs one typeahead key over `items`, as the WAI-ARIA listbox and menu
 * patterns describe. `text` is the search so far, as typed, or `""` when no
 * search runs. The caller owns how long a search lasts. Returns the next search
 * text and the items that match it, in the order to try them, or `null` for a
 * key that is not part of a search: a key that is not one character, or a
 * space that does not continue a search.
 *
 * A repeated character, such as "aaa", steps through the items that start
 * with it. An item matches on its `data-text-value`, else on its shown text.
 * `matches` reads each item's text only as the caller asks for the next one.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/listbox/#keyboardinteraction
 *
 * @example
 * ```ts
 * const result = typeahead({ key: "b", text: "", items, current: 0 });
 * ```
 */
function typeahead<T extends HTMLElement>({
	key,
	text: previous,
	items,
	current,
}: {
	key: string;
	text: string;
	items: readonly T[];
	/** The index in `items` of the current item, or -1 for none. */
	current: number;
}): { text: string; matches: Iterable<T> } | null {
	if (key.length !== 1 || (key === " " && previous === "")) {
		return null;
	}
	const text = previous + key;
	// Why upper case to compare: both Greek sigmas, "σ" and "ς", are "Σ" in upper case.
	const upper = text.toUpperCase();
	const repeated = upper === upper.charAt(0).repeat(upper.length);
	// Why the whole search at once: a final sigma lowercases to "ς" only at the end of a word.
	const query = (repeated ? key : text).toLowerCase();
	const start = repeated ? current + 1 : Math.max(current, 0);
	const ordered = [...items.slice(start), ...items.slice(0, start)];
	return {
		text,
		matches: (function* () {
			for (const item of ordered) {
				// Why `shownText`: an icon, such as an svg `<title>` or an `Avatar` with initials, adds no text to match.
				if ((item.dataset.textValue ?? shownText(item)).trim().toLowerCase().startsWith(query)) {
					yield item;
				}
			}
		})(),
	};
}

export {
	//,
	typeahead,
};
