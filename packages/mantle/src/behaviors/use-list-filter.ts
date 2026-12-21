"use client";

import { useCallback, useInsertionEffect, useRef } from "react";
import type { RefCallback } from "react";
import { shownText } from "../utils/shown-text.js";
import { filterList, matchWords } from "./list-filter.js";
import type { ListFilter } from "./list-filter.js";
import type { Listbox } from "./use-listbox.js";

type UseListFilterProps = {
	listbox: Listbox;
	/** The text to filter by, such as the text of a combobox input. */
	query: string;
	/** Whether the list is open. A closed list runs no pass and holds no observer. */
	open: boolean;
	/**
	 * Scores an option for the query: 0 hides it, and a larger number matches
	 * better. The default matches each word of the query anywhere in the
	 * option's text or keywords.
	 */
	filter?: ListFilter;
	/**
	 * Whether the list filters its options. Pass `false` to render only the
	 * options that match, such as from a server search.
	 * @default true
	 */
	shouldFilter?: boolean;
	/** The selector of a group, which hides while no option in it shows. */
	groups: string;
	/** The selector of the element that shows only while no option shows. */
	empty: string;
};

/**
 * Filters the options of an open listbox in the DOM: it writes `hidden` on
 * each option that does not match `query` and on each group left empty, and
 * shows the element that matches `empty` only while no option shows. No
 * option re-renders. An option with no value, such as static text, always
 * shows. Options keep their order.
 *
 * Returns a ref callback for an element that holds the listbox. Put it on an
 * ancestor of the listbox, so that it attaches after the listbox and moves a
 * highlight off an option that it hides. A change of `query` runs a pass in
 * the commit that renders it, and options that mount later run another.
 */
const useListFilter = ({
	listbox,
	query,
	open,
	filter = matchWords,
	shouldFilter = true,
	groups,
	empty,
}: UseListFilterProps): RefCallback<HTMLElement> => {
	// Why refs: an inline `filter` and the listbox are new on each render, and a new ref callback runs a pass.
	const latest = useRef({ listbox, filter });
	useInsertionEffect(() => {
		latest.current = { listbox, filter };
	});
	return useCallback<RefCallback<HTMLElement>>(
		(host) => {
			if (host == null || !open) {
				return;
			}
			const run = () => {
				const { listbox: current, filter: score } = latest.current;
				const count = shouldFilter
					? filterList({
							list: host,
							query,
							groups,
							score: (option) =>
								option.dataset.value == null || option.dataset.value === ""
									? null
									: score(
											option.dataset.textValue ??
												shownText(option, { hidden: true, ariaHidden: true }),
											query,
											option.dataset.keywords?.split("\n"),
										),
						}).count
					: host.querySelectorAll('[role="option"]:not([hidden])').length;
				for (const element of host.querySelectorAll<HTMLElement>(empty)) {
					if (element.hidden !== count > 0) {
						element.hidden = count > 0;
					}
				}
				const { activeId } = current.getStore().get();
				const active = activeId == null ? null : host.ownerDocument.getElementById(activeId);
				if (active?.hidden === true) {
					current.move("first");
				}
			};
			run();
			// Why an observer: options can mount after the pass, such as async results.
			const observer = new MutationObserver(run);
			observer.observe(host, { childList: true, subtree: true });
			return () => observer.disconnect();
		},
		[query, open, shouldFilter, groups, empty],
	);
};

export {
	//,
	useListFilter,
};
export type {
	//,
	UseListFilterProps,
};
