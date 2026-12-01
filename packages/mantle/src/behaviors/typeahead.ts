import { shownText } from "../utils/shown-text.js";

/** A typeahead search: the characters typed so far, lowercased, and when the last one came. */
type TypeaheadSearch = { text: string; time: number };

/** The search before the first key, and after a list closes. */
const idleSearch: TypeaheadSearch = { text: "", time: 0 };

/** Whether `search` still takes keys at `now`, so a space adds to it. */
const isSearching = (search: TypeaheadSearch, now: number, resetMs: number): boolean =>
	search.text !== "" && now - search.time <= resetMs;

/**
 * Runs one typeahead key over `items`, as the WAI-ARIA listbox and menu
 * patterns describe. Returns the next search and the items that match it, in
 * the order to try them, or `null` for a key that is not part of a search: a
 * key that is not one character, or a space that does not continue a search.
 *
 * A repeated character, such as "aaa", steps through the items that start
 * with it. An item matches on its `data-text-value`, else on its shown text.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/listbox/#keyboardinteraction
 *
 * @example
 * ```ts
 * const result = typeahead({ key: "b", search, now: Date.now(), resetMs: 500, items, current: 0 });
 * ```
 */
function typeahead<T extends HTMLElement>({
	key,
	search,
	now,
	resetMs,
	items,
	current,
}: {
	key: string;
	search: TypeaheadSearch;
	now: number;
	/** How long a search keeps the characters typed before, in milliseconds. */
	resetMs: number;
	items: readonly T[];
	/** The index in `items` of the current item, or -1 for none. */
	current: number;
}): { search: TypeaheadSearch; matches: T[] } | null {
	if (key.length !== 1) {
		return null;
	}
	const searching = isSearching(search, now, resetMs);
	if (key === " " && !searching) {
		return null;
	}
	const text = (searching ? search.text : "") + key.toLowerCase();
	const repeated = text === text.charAt(0).repeat(text.length);
	const query = repeated ? text.charAt(0) : text;
	const start = repeated ? current + 1 : Math.max(current, 0);
	const ordered = [...items.slice(start), ...items.slice(0, start)];
	return {
		search: { text, time: now },
		// Why `shownText`: an icon, such as an svg `<title>` or an `Avatar` with initials, adds no text to match.
		matches: ordered.filter((item) =>
			(item.dataset.textValue ?? shownText(item)).trim().toLowerCase().startsWith(query),
		),
	};
}

export {
	//,
	idleSearch,
	isSearching,
	typeahead,
};

export type {
	//,
	TypeaheadSearch,
};
