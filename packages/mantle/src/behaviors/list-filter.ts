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
let lastQuery = "";
let lastWords: string[] = [""];

const matchWords: ListFilter = (text, query, keywords = []) => {
	// Why a cache: a pass scores each option for the same query, so it folds the query once.
	if (query !== lastQuery) {
		lastQuery = query;
		lastWords = fold(query).split(/\s+/);
	}
	const haystack = fold([text, ...keywords].join("\n"));
	return lastWords.every((word) => haystack.includes(word)) ? 1 : 0;
};

/** Whether the pass may write `hidden` on `element`: the caller did not hide it. */
const ownsHidden = (element: HTMLElement) =>
	!element.hidden || element.hasAttribute("data-filter-hidden");

/** Writes `hidden`, with a mark that tells the pass's own `hidden` from the caller's. */
const setHidden = (element: HTMLElement, { hidden }: { hidden: boolean }) => {
	if (element.hidden !== hidden) {
		element.hidden = hidden;
		element.toggleAttribute("data-filter-hidden", hidden);
	}
};

/**
 * Whether `option` sits in an element inside `list` that the caller hid, such
 * as a hidden group. The pass leaves such an option alone, and it neither
 * counts nor takes the highlight.
 */
const inHiddenParent = (option: HTMLElement, list: HTMLElement) => {
	const parent = option.parentElement?.closest<HTMLElement>("[hidden]:not([data-filter-hidden])");
	return parent != null && list.contains(parent);
};

/**
 * Runs one filter pass over the options in `list`, as the DOM holds them.
 * It sets `hidden` on each option that scores 0 for `query`, and on each
 * element that matches `groups` and holds no option that shows. An empty
 * query shows each option. Only the attributes that change are written,
 * so no option re-renders. An element that the caller hid stays hidden, and
 * an option it hid, or an option in an element it hid, does not count.
 *
 * `score` returns the score of an option for `query`, `null` for an option
 * that always shows and does not count, such as a `Command` item with
 * `forceMount`, or `undefined` for an element the pass must leave alone.
 * While `query` is empty, the pass reads no score; it only checks for
 * `null` and `undefined`, so `score` can skip the work.
 *
 * Returns the number of options that show and count, the score of each
 * option that matched a query, and each group that holds an option that
 * shows. Only an option that the pass read counts for its group, so a
 * stray `role="option"` in a heading does not keep the group shown.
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
}): { count: number; scores: Map<HTMLElement, number>; shown: Set<HTMLElement> } => {
	const filtering = query !== "";
	const scores = new Map<HTMLElement, number>();
	const shown = new Set<HTMLElement>();
	let count = 0;
	for (const option of list.querySelectorAll<HTMLElement>('[role="option"]')) {
		const value = ownsHidden(option) && !inHiddenParent(option, list) ? score(option) : undefined;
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
		setHidden(option, { hidden: !visible });
		// Why each enclosing group: a match in a nested group keeps the outer group shown too.
		let group = visible ? option.parentElement?.closest<HTMLElement>(groups) : null;
		while (group != null && list.contains(group)) {
			shown.add(group);
			group = group.parentElement?.closest<HTMLElement>(groups);
		}
	}
	for (const group of list.querySelectorAll<HTMLElement>(groups)) {
		if (ownsHidden(group)) {
			setHidden(group, {
				hidden: filtering && !group.hasAttribute("data-force-mount") && !shown.has(group),
			});
		}
	}
	return { count, scores, shown };
};

export {
	//,
	filterList,
	inHiddenParent,
	matchWords,
};
export type {
	//,
	ListFilter,
};
