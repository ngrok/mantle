"use client";

import { useCallback, useInsertionEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefCallback } from "react";
import { shownText } from "../utils/shown-text.js";
import { filterList, inHiddenParent, matchWords } from "./list-filter.js";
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
/** The text an option shows: an `<input type="button">` host shows its value. */
const optionText = (option: HTMLElement) =>
	option instanceof HTMLInputElement
		? option.value
		: shownText(option, { hidden: true, ariaHidden: true });

/** Whether `option` can take the highlight: it shows and is enabled. */
const usable = (option: HTMLElement, list: HTMLElement) =>
	!option.hidden &&
	option.getAttribute("aria-disabled") !== "true" &&
	!inHiddenParent(option, list);

/**
 * Gives the caller each `hidden` that it wrote over the pass's own in `list`, such
 * as on an option that the query already hid, so the next pass leaves it alone.
 * Call it with records that hold none of the pass's writes. A picker in the
 * footer owns the marks in its own list.
 */
const release = (records: MutationRecord[], list: HTMLElement) => {
	for (const { attributeName, target } of records) {
		if (attributeName === "hidden" && target instanceof HTMLElement && list.contains(target)) {
			target.removeAttribute("data-filter-hidden");
		}
	}
};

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
	// Why: a row can change its text with the highlight, so the highlighted row keeps the score it had
	// for the query. Else the pass would hide it, move the highlight, show it again, and go on with no end.
	const [lastScores] = useState(() => new WeakMap<HTMLElement, { query: string; score: number }>());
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
					if (text === "") {
						return 1;
					}
					const { textValue } = option.dataset;
					const last = lastScores.get(option);
					// Why only with `textValue`: a function child, which sets it, is the row that renders with the highlight.
					if (
						textValue != null &&
						last?.query === text &&
						option.hasAttribute("data-highlighted")
					) {
						return last.score;
					}
					const keywords = option.dataset.keywords?.split("\n") ?? [];
					// Why the shown text too when `textValue` is the value: that is a function child's ID, not a label.
					const score =
						textValue == null
							? filter(optionText(option), text, keywords)
							: filter(
									textValue,
									text,
									textValue === option.dataset.value ? [optionText(option), ...keywords] : keywords,
								);
					lastScores.set(option, { query: text, score });
					return score;
				},
			});
			for (const element of host.querySelectorAll<HTMLElement>(empty)) {
				if (element.closest("[data-mantle-popup]") === host && element.hidden !== count > 0) {
					element.hidden = count > 0;
				}
			}
			const { activeId } = listboxNow.getStore().get();
			const active = activeId == null ? null : host.ownerDocument.getElementById(activeId);
			if (active != null && !usable(active, list)) {
				// Why the nearest option, not the first: a list opened on its last option keeps the last match.
				const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
				const index = options.indexOf(active);
				const isUsable = (option: HTMLElement) => usable(option, list);
				const nearest =
					options.slice(index + 1).find(isUsable) ??
					options.slice(0, Math.max(index, 0)).findLast(isUsable);
				// Why `move` with no match: it waits for the next option that shows, such as an async result.
				if (nearest == null) {
					listboxNow.move("first");
				} else {
					listboxNow.activate(nearest);
				}
			}
		},
		[query, filter, shouldFilter, groups, empty, lastScores],
	);
	const latestPass = useRef(pass);
	// Why an insertion effect: it runs before the ref callback attaches, so a new host runs this render's pass.
	useInsertionEffect(() => {
		latestPass.current = pass;
	});
	const lastRun = useRef<typeof pass | null>(null);
	const hostRef = useRef<HTMLElement | null>(null);
	const observerRef = useRef<MutationObserver | null>(null);
	const run = useCallback((host: HTMLElement) => {
		const observer = observerRef.current;
		release(observer?.takeRecords() ?? [], latestListbox.current.ref.current ?? host);
		lastRun.current = latestPass.current;
		latestPass.current(host);
		// Why: the pass's own writes need no second pass.
		observer?.takeRecords();
	}, []);
	// Why a layout effect, not a new ref callback: the ref sits on the popup box, and a new
	// callback on each keystroke would hide and show the popover again.
	useLayoutEffect(() => {
		if (open && hostRef.current != null && lastRun.current !== pass) {
			run(hostRef.current);
		}
	}, [pass, open, run]);
	return useCallback<RefCallback<HTMLElement>>(
		(host) => {
			if (host == null || !open) {
				return;
			}
			hostRef.current = host;
			// Why an observer: options can mount after the pass, such as async results, or
			// change in place, as a row whose text, keywords, or state a new result changes.
			// Why at attach: the list attaches before the popup, and its ref is gone by the cleanup.
			const list = latestListbox.current.ref.current ?? host;
			const observer = new MutationObserver((records) => {
				release(records, list);
				run(host);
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
					"aria-hidden",
				],
			});
			observerRef.current = observer;
			// Why a pass on each attach: the popup's ref changes as it shows, such as after
			// hydration or an overlay, and the old ref's cleanup showed each option.
			run(host);
			return () => {
				hostRef.current = null;
				observerRef.current = null;
				// Why first: a caller that hid an option in the closing commit keeps its `hidden`.
				release(observer.takeRecords(), list);
				observer.disconnect();
				// Why: the next open picks its highlight before its first pass, so it must not see options the old query hid.
				filterList({ list, query: "", groups, score: () => null });
			};
		},
		[open, groups, run],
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
