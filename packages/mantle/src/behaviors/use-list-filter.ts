"use client";

import { useCallback, useInsertionEffect, useLayoutEffect, useRef } from "react";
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
 * shows, and an option the caller hides stays hidden. Options keep their order.
 *
 * Returns a ref callback for an element that holds the listbox. Its identity
 * changes only with `open`, so it can share a composed ref with the popup. A
 * change of `query`, `filter`, or `shouldFilter` runs a pass in the commit that
 * renders it, and options that mount later run another. Pass a stable
 * `filter`: a new function on each render runs a pass on each render.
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
	// Why a ref: the listbox is new on each render, and the pass only reads its store.
	const latestListbox = useRef(listbox);
	useInsertionEffect(() => {
		latestListbox.current = listbox;
	});
	// Why `shouldFilter={false}` runs a pass with no query: it shows each option an earlier pass hid.
	const pass = useCallback(
		(host: HTMLElement) => {
			const text = shouldFilter ? query : "";
			const listboxNow = latestListbox.current;
			// Why the listbox, not the host: a footer can hold a picker of its own.
			const list = listboxNow.ref.current ?? host;
			const { count } = filterList({
				list,
				query: text,
				groups,
				score: (option) => {
					if (option.dataset.value == null) {
						return null;
					}
					return text === ""
						? 1
						: filter(
								option.dataset.textValue ?? shownText(option, { hidden: true, ariaHidden: true }),
								text,
								option.dataset.keywords?.split("\n"),
							);
				},
			});
			for (const element of host.querySelectorAll<HTMLElement>(empty)) {
				if (element.closest("[data-mantle-popup]") === host && element.hidden !== count > 0) {
					element.hidden = count > 0;
				}
			}
			const { activeId } = listboxNow.getStore().get();
			const active = activeId == null ? null : host.ownerDocument.getElementById(activeId);
			if (active?.hidden === true || active?.getAttribute("aria-disabled") === "true") {
				listboxNow.move("first");
			}
		},
		[query, filter, shouldFilter, groups, empty],
	);
	const latestPass = useRef(pass);
	const hostRef = useRef<HTMLElement | null>(null);
	const observerRef = useRef<MutationObserver | null>(null);
	// Why a layout effect, not a new ref callback: the ref sits on the popup box, and a new
	// callback on each keystroke would hide and show the popover again.
	useLayoutEffect(() => {
		latestPass.current = pass;
		if (open && hostRef.current != null) {
			pass(hostRef.current);
			// Why: the pass's own writes need no second pass.
			observerRef.current?.takeRecords();
		}
	}, [pass, open]);
	return useCallback<RefCallback<HTMLElement>>(
		(host) => {
			if (host == null || !open) {
				return;
			}
			hostRef.current = host;
			// Why an observer: options can mount after the pass, such as async results, or
			// change in place, as a row whose text, keywords, or state a new result changes.
			const observer = new MutationObserver(() => {
				latestPass.current(host);
				observer.takeRecords();
			});
			observer.observe(host, {
				childList: true,
				subtree: true,
				characterData: true,
				attributeFilter: [
					"hidden",
					"aria-disabled",
					"data-value",
					"data-text-value",
					"data-keywords",
				],
			});
			observerRef.current = observer;
			return () => {
				hostRef.current = null;
				observerRef.current = null;
				observer.disconnect();
				// Why: the next open picks its highlight before its first pass, so it must not see options the old query hid.
				filterList({ list: host, query: "", groups, score: () => null });
			};
		},
		[open, groups],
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
