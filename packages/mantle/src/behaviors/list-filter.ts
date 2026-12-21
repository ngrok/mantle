/**
 * Scores an option for a query, from 0 (hide the option) to 1 (the best match).
 * `text` is the text the option shows, and `keywords` are more words that
 * match it, such as an ID or an alias.
 */
type ListFilter = (text: string, query: string, keywords?: string[]) => number;

/** The text a user would type for `text`: lower case, with no accents. */
const fold = (text: string) =>
	text
		.normalize("NFD")
		.replace(/\p{Mn}/gu, "")
		.toLowerCase();

/**
 * The default {@link ListFilter} of the pickers: an option matches when each
 * word of the query appears anywhere in its text or its keywords. Case and
 * accents do not count. It scores 1 or 0, so the options keep their order.
 */
const matchWords: ListFilter = (text, query, keywords = []) => {
	const haystack = fold([text, ...keywords].join("\n"));
	return fold(query)
		.split(/\s+/)
		.every((word) => haystack.includes(word))
		? 1
		: 0;
};

/**
 * Runs one filter pass over the options in `list`, as the DOM holds them.
 * It sets `hidden` on each option that scores 0 for `query`, and on each
 * element that matches `groups` and holds no option that shows. An empty
 * query shows each option. Only the attributes that change are written,
 * so no option re-renders.
 *
 * `score` returns the score of an option for `query`, `null` for an option
 * that always shows and does not count, such as a `Command` item with
 * `forceMount`, or `undefined` for an element the pass must leave alone.
 * While `query` is empty, the pass reads no score; it only checks for
 * `null` and `undefined`, so `score` can skip the work.
 *
 * Returns the number of options that show and count, and the score of
 * each option that matched a query.
 */
const filterList = ({
	list,
	query,
	score,
	groups,
}: {
	list: HTMLElement;
	query: string;
	score: (option: HTMLElement) => number | null | undefined;
	/** The selector of a group, which shows only while it holds an option that shows. */
	groups: string;
}): { count: number; scores: Map<HTMLElement, number> } => {
	const filtering = query !== "";
	const scores = new Map<HTMLElement, number>();
	let count = 0;
	for (const option of list.querySelectorAll<HTMLElement>('[role="option"]')) {
		const value = score(option);
		if (value === undefined) {
			continue;
		}
		const visible = value == null || !filtering || value > 0;
		if (value != null && visible) {
			count++;
			if (filtering) {
				scores.set(option, value);
			}
		}
		if (option.hidden === visible) {
			option.hidden = !visible;
		}
	}
	for (const group of list.querySelectorAll<HTMLElement>(groups)) {
		const visible =
			!filtering ||
			group.hasAttribute("data-force-mount") ||
			group.querySelector('[role="option"]:not([hidden])') != null;
		if (group.hidden === visible) {
			group.hidden = !visible;
		}
	}
	return { count, scores };
};

export {
	//,
	filterList,
	matchWords,
};
export type {
	//,
	ListFilter,
};
