"use client";

import {
	isValidElement,
	useCallback,
	useId,
	useInsertionEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type {
	HTMLAttributes,
	MouseEvent,
	MouseEventHandler,
	ReactNode,
	RefCallback,
	RefObject,
} from "react";
import { useCallbackRef } from "../hooks/use-callback-ref.js";
import { useIsomorphicLayoutEffect } from "../hooks/use-isomorphic-layout-effect.js";
import { optionButtonProps } from "./option-button-props.js";
import { createStore } from "./store.js";
import type { Store } from "./store.js";
import { typeahead } from "./typeahead.js";

/** How long a typeahead search keeps the characters typed before it, in ms. */
const TYPEAHEAD_RESET_MS = 500;

/**
 * The hot state of a listbox. It lives in a store, so a move of the highlight
 * re-renders the two options that change, not the whole list.
 */
type ListboxState = {
	/** The `id` of the option that has visual focus, or `null`. */
	activeId: string | null;
	/**
	 * The label each option reported, by value, so a closed select can show the
	 * selected one. A pick that the owner rejects keeps the selected label. Under
	 * `asChild`, `host` is the option's child, which holds the label.
	 */
	itemLabels: ReadonlyMap<
		string,
		{
			value: string;
			label?: ReactNode;
			host?: ReactNode;
			translate?: "yes" | "no";
		}
	>;
};

type MoveTarget = "next" | "previous" | "first" | "last" | "selected";

/**
 * The listbox behavior that `useOption`, `useSelect`, and `useCombobox` share.
 */
type Listbox = {
	id: string;
	/** The store of the hot state. The first call creates it. */
	getStore: () => Store<ListboxState>;
	ref: RefObject<HTMLElement | null>;
	selected: readonly string[];
	select: (value: string) => void;
	activate: (option: HTMLElement | null) => void;
	move: (target: MoveTarget) => void;
	/** Call before the owner opens a closed list: the list moves to `target` when it mounts. */
	moveOnOpen: (target: MoveTarget) => void;
	typeahead: (key: string) => boolean;
	listboxProps: HTMLAttributes<HTMLElement> & {
		ref: RefCallback<HTMLElement>;
		onMouseDown: MouseEventHandler<HTMLElement>;
	};
};

/**
 * The enabled options of a listbox in DOM order. The DOM is the collection. An
 * option with the `hidden` attribute, such as one that a query filters out,
 * or an option in a hidden group, is not in it.
 */
const getOptions = (listbox: HTMLElement | null): HTMLElement[] =>
	listbox == null
		? []
		: Array.from(
				listbox.querySelectorAll<HTMLElement>(
					'[role="option"]:not([aria-disabled="true"]):not([hidden])',
				),
			).filter((option) => {
				const hiddenParent = option.parentElement?.closest("[hidden]");
				return hiddenParent == null || !listbox.contains(hiddenParent);
			});

/**
 * Scrolls `list` so that `option` shows in full, clear of the list's
 * `scroll-padding`, as `scrollIntoView` would. It moves no other scroll
 * container, and it reads offsets, so the open animation's scale changes
 * nothing.
 */
const scrollIntoList = (list: HTMLElement, option: HTMLElement): void => {
	let top = 0;
	for (
		let node: Element | null = option;
		node instanceof HTMLElement && node !== list;
		node = node.offsetParent
	) {
		top += node.offsetTop;
	}
	top -= list.clientTop;
	// Why: a list with `scroll-cue-y` sets `scroll-py-6`, so an option the
	// keyboard reaches stays out of the faded edges. `auto` parses to 0. A list
	// too short for both paddings shares the room left, so the option still shows.
	// A percentage resolves against the list height, as for `scrollIntoView`.
	const style = getComputedStyle(list);
	const room = Math.max((list.clientHeight - option.offsetHeight) / 2, 0);
	const padding = (value: string) =>
		Math.min(
			(Number.parseFloat(value) || 0) * (value.endsWith("%") ? list.clientHeight / 100 : 1),
			room,
		);
	const paddingTop = padding(style.scrollPaddingTop);
	const paddingBottom = padding(style.scrollPaddingBottom);
	if (top - paddingTop < list.scrollTop) {
		list.scrollTop = top - paddingTop;
	} else if (top + option.offsetHeight + paddingBottom > list.scrollTop + list.clientHeight) {
		list.scrollTop = top + option.offsetHeight + paddingBottom - list.clientHeight;
	}
};

/**
 * Finds the option to move to, wrapping at neither end. Pure, so the keyboard
 * contract is testable without a DOM.
 */
const findTarget = <T>({
	options,
	activeIndex,
	selectedIndex,
	target,
}: {
	options: readonly T[];
	activeIndex: number;
	selectedIndex: number;
	target: MoveTarget;
}): T | undefined => {
	switch (target) {
		case "first": {
			return options[0];
		}
		case "last": {
			return options.at(-1);
		}
		case "selected": {
			return options[selectedIndex] ?? options[0];
		}
		case "next": {
			return activeIndex === -1
				? options[0]
				: options[Math.min(activeIndex + 1, options.length - 1)];
		}
		case "previous": {
			return activeIndex === -1 ? options.at(-1) : options[Math.max(activeIndex - 1, 0)];
		}
		default: {
			return undefined;
		}
	}
};

/**
 * The parts of a listbox that live as long as its owner: the element refs,
 * the list ref, the typeahead text, a pending move, and the store. The store starts on its
 * first read, which an open list makes, so a closed picker holds none.
 */
const createListboxState = () => {
	let store: Store<ListboxState> | null = null;
	return {
		ref: { current: null as HTMLElement | null },
		searchRef: { current: { text: "", time: 0 } },
		// A move that found no options, such as before async results arrive.
		pendingMoveRef: { current: null as MoveTarget | null },
		// Whether an open list is attached now.
		liveRef: { current: false },
		getStore: (): Store<ListboxState> => {
			store ??= createStore<ListboxState>({ activeId: null, itemLabels: new Map() });
			return store;
		},
	};
};

/**
 * Owns the WAI-ARIA listbox pattern with `aria-activedescendant`: the active
 * option, selection, and typeahead. DOM focus stays on the element that owns
 * the listbox, such as a select trigger or a combobox input.
 *
 * It holds no open state and renders nothing. `useSelect` and `useCombobox`
 * compose it, and `useOption` wires each option. The open list writes the
 * owner's `aria-activedescendant` and the highlighted option's
 * `data-highlighted` (and `aria-selected`, with `selectionFollowsHighlight`)
 * straight to the DOM, so a move of the highlight renders nothing.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/listbox/
 */
const useListbox = ({
	selected,
	onSelect,
	ownerRef,
	open = true,
	selectionFollowsHighlight = false,
}: {
	selected: readonly string[];
	onSelect: (value: string) => void;
	ownerRef: RefObject<HTMLElement | null>;
	/**
	 * Whether the list is open. A closed list can stay mounted, such as for the
	 * server HTML, and then holds no observer and no subscription.
	 * @default true
	 */
	open?: boolean;
	/** Whether the highlighted option is the one with `aria-selected`, as in the APG combobox pattern. */
	selectionFollowsHighlight?: boolean;
}): Listbox => {
	const id = useId();
	const [{ ref, searchRef, pendingMoveRef, liveRef, getStore }] = useState(createListboxState);

	// Why it drops a pending move: a highlight the owner sets, such as none for free text, wins over an old move.
	const activate = (option: HTMLElement | null) => {
		pendingMoveRef.current = null;
		getStore().set({ activeId: option?.id ?? null });
		if (option != null && ref.current != null) {
			scrollIntoList(ref.current, option);
		}
	};

	const moveOnOpen = (target: MoveTarget) => {
		pendingMoveRef.current = target;
		getStore().set({ activeId: null });
	};

	const move = (target: MoveTarget) => {
		const options = getOptions(ref.current);
		const activeId = getStore().get().activeId;
		const next = findTarget({
			options,
			activeIndex: options.findIndex((option) => option.id === activeId),
			selectedIndex: options.findIndex((option) => selected.includes(option.dataset.value ?? "")),
			target,
		});
		activate(next ?? null);
		pendingMoveRef.current = options.length === 0 ? target : null;
	};

	// Why it returns a boolean: the owner prevents the key's default only when
	// the key was a typeahead character.
	const typeaheadKey = (key: string): boolean => {
		// Why the time first: reading the options can take long enough to end the search.
		const now = Date.now();
		const previous = searchRef.current;
		const options = getOptions(ref.current);
		const activeId = getStore().get().activeId;
		const result = typeahead({
			key,
			text: now - previous.time <= TYPEAHEAD_RESET_MS ? previous.text : "",
			items: options,
			current: options.findIndex((option) => option.id === activeId),
		});
		if (result == null) {
			return false;
		}
		searchRef.current = { text: result.text, time: now };
		const [match] = result.matches;
		if (match != null) {
			activate(match);
		}
		return true;
	};

	// Why a stable callback: React detaches and attaches a new ref callback on each render, which
	// would rebuild the observer and the subscription on each keystroke.
	// Why an insertion effect: the ref callback and the observer can run in the same commit, before
	// a passive effect (`useCallbackRef`) writes this render's `move`.
	const moveRef = useRef(move);
	useInsertionEffect(() => {
		moveRef.current = move;
	});
	const listboxRef = useCallback<RefCallback<HTMLElement>>(
		(node) => {
			ref.current = node;
			if (node == null || !open) {
				return;
			}
			const store = getStore();
			// Why an observer: options can mount after the move that needed them, such
			// as async results, or replace the active option. The highlight then
			// moves when the options change, with no effect and no extra render.
			const reconcile = () => {
				const { activeId } = store.get();
				const stale = activeId != null && !node.contains(document.getElementById(activeId));
				if (pendingMoveRef.current != null || stale) {
					moveRef.current(pendingMoveRef.current ?? "first");
				}
				// Why: React can replace the highlighted option's element and keep its id.
				showActive();
			};
			const observer = new MutationObserver(reconcile);
			// Why the attributes: a filter can show an option in place, a result can enable one, and React can
			// reuse an option's element under a new id. A move that found no option waits for them.
			observer.observe(node, {
				childList: true,
				subtree: true,
				attributeFilter: ["hidden", "aria-disabled", "id"],
			});
			// Why the open list writes these attributes: no part subscribes, so a
			// move renders nothing. Each write reads the owner ref, because the list
			// can attach first, and the cleanup removes the attribute from the owner
			// it wrote to, because the owner's ref can detach in the closing commit.
			let owner: HTMLElement | null = null;
			let highlighted: HTMLElement | null = null;
			const showActive = () => {
				const { activeId } = store.get();
				const option = activeId == null ? null : document.getElementById(activeId);
				if (option !== highlighted) {
					highlighted?.removeAttribute("data-highlighted");
					option?.setAttribute("data-highlighted", "");
					if (selectionFollowsHighlight) {
						highlighted?.removeAttribute("aria-selected");
						option?.setAttribute("aria-selected", "true");
					}
					highlighted = option;
				}
				owner = ownerRef.current ?? owner;
				if (activeId == null) {
					owner?.removeAttribute("aria-activedescendant");
				} else {
					owner?.setAttribute("aria-activedescendant", activeId);
				}
			};
			const unsubscribe = store.subscribe(showActive);
			showActive();
			// Why now too: the commit that attaches the list can also replace the
			// options before the observer starts.
			reconcile();
			liveRef.current = true;
			return () => {
				observer.disconnect();
				unsubscribe();
				liveRef.current = false;
				// Why after the commit: a new ref callback attaches the same list again, and only a close
				// ends the highlight, so a function child of a closed list stops reporting it.
				queueMicrotask(() => {
					if (!liveRef.current && node.isConnected) {
						store.set({ activeId: null });
					}
				});
				owner?.removeAttribute("aria-activedescendant");
				// Why: a closed list stays mounted, so the highlight must not outlive the open list.
				highlighted?.removeAttribute("data-highlighted");
				// Why remove, not restore: the parts that follow the highlight render no `aria-selected`,
				// and a hidden list is not in the accessibility tree.
				if (selectionFollowsHighlight) {
					highlighted?.removeAttribute("aria-selected");
				}
				ref.current = null;
			};
		},
		[ref, getStore, pendingMoveRef, liveRef, ownerRef, selectionFollowsHighlight, open],
	);

	return {
		id,
		getStore,
		ref,
		selected,
		select: onSelect,
		activate,
		move,
		moveOnOpen,
		typeahead: typeaheadKey,
		listboxProps: {
			id,
			ref: listboxRef,
			role: "listbox",
			tabIndex: -1,
			// Why: a press inside the list must not move DOM focus off the owner.
			onMouseDown: (event) => {
				event.preventDefault();
			},
		},
	};
};

/**
 * The id an option renders with: under `asChild`, the child's own `id` wins
 * over the part's, as `Slot` merges it.
 */
const childId = ({
	asChild,
	children,
	id,
}: {
	asChild: boolean;
	/** The option's children: an element under `asChild`, or content or a function child otherwise. */
	children: unknown;
	id: string | undefined;
}): string | undefined =>
	asChild && isValidElement<{ id?: string }>(children) ? (children.props.id ?? id) : id;

/** The selected values that the options of a listbox read. */
type Selection = {
	get: () => readonly string[];
	subscribe: (listener: () => void) => () => void;
};

/**
 * The part of a listbox that its options read: the store, the selected
 * values, the pick, and whether the whole list is disabled.
 */
type OptionListbox = Pick<Listbox, "getStore" | "select"> & {
	/** The selected values. Each option reads whether it holds its own value. */
	selection: Selection;
	/** Whether each option is inert, such as in a disabled picker. */
	disabled?: boolean;
};

/** Whether two lists of values hold the same values in the same order. */
const isSameValues = (left: readonly string[], right: readonly string[]): boolean =>
	left.length === right.length && left.every((value, index) => value === right[index]);

/** A selection that the root writes as it renders and announces after the commit. */
const createSelection = (initial: readonly string[]) => {
	let selected = initial;
	const listeners = new Set<() => void>();
	return {
		get: () => selected,
		write: (next: readonly string[]) => {
			selected = next;
		},
		announce: () => {
			for (const listener of listeners) {
				listener();
			}
		},
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
};

/**
 * Returns the part of `listbox` that its options read, as an object that
 * changes only when `disabled` changes. Provide it in a context of its own:
 * then typing, which renders the root, renders no option.
 */
const useOptionListbox = (
	listbox: Listbox,
	{ disabled = false }: { disabled?: boolean } = {},
): OptionListbox => {
	const { getStore } = listbox;
	const select = useCallbackRef(listbox.select);
	// Why a store, not a context value: a pick would then re-render each option
	// of the list. An option reads only whether it is selected, so a pick
	// re-renders the options whose selection changes.
	const [selection] = useState(() => createSelection(listbox.selected));
	// Why a write in render: an option that renders in this pass, such as one
	// that mounts with the new value, reads the new selection in its render,
	// refs, and effects. The layout effect then tells the options that did not render.
	if (!isSameValues(selection.get(), listbox.selected)) {
		selection.write(listbox.selected);
	}
	const selected = selection.get();
	useIsomorphicLayoutEffect(() => {
		selection.announce();
	}, [selection, selected]);
	return useMemo(
		() => ({ getStore, select, selection, disabled }),
		[getStore, select, selection, disabled],
	);
};

/**
 * Wires one option into its listbox: an `id`, `role="option"`,
 * `aria-selected`, highlight on hover, and selection on click. The open list
 * writes its `data-highlighted`, and the option reads only whether it is
 * selected, so it re-renders only when its selection changes.
 */
/**
 * Whether a click on an option opens its link in another tab or window: the
 * option is a link, and the click has a modifier or a non-primary button. Such
 * a click must not pick, so this page keeps its value.
 */
const opensElsewhere = (event: MouseEvent<HTMLElement>) =>
	event.currentTarget.matches("a[href]") &&
	(event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);

const useOption = (
	listbox: OptionListbox,
	{
		value,
		disabled = false,
		textValue,
		id: idProp,
	}: {
		value: string;
		disabled?: boolean;
		textValue?: string;
		/** The id the option renders with, such as an `asChild` child's own `id`. */
		id?: string;
	},
) => {
	const generatedId = useId();
	const id = idProp ?? generatedId;
	const selected = useSyncExternalStore(
		listbox.selection.subscribe,
		() => listbox.selection.get().includes(value),
		() => listbox.selection.get().includes(value),
	);
	const inert = disabled || listbox.disabled === true;
	return {
		selected,
		optionProps: {
			id,
			role: "option",
			// Why: focus stays on the owner, so an `asChild` link or button is no Tab stop.
			tabIndex: -1,
			"aria-selected": selected,
			"aria-disabled": inert || undefined,
			"data-value": value,
			"data-text-value": textValue,
			onPointerMove: (event: { currentTarget: HTMLElement }) => {
				// Why not `activate`: a hover must not scroll a half-visible option.
				if (!inert) {
					listbox.getStore().set({ activeId: event.currentTarget.id });
				}
			},
			onClick: (event: MouseEvent<HTMLElement>) => {
				// Why a hidden list: a closed list's button can take a form's implicit submission, which must not pick.
				if (!inert && !opensElsewhere(event) && event.currentTarget.closest("[hidden]") == null) {
					listbox.select(value);
				}
			},
		},
	};
};

export {
	//,
	optionButtonProps,
	childId,
	opensElsewhere,
	findTarget,
	getOptions,
	scrollIntoList,
	useListbox,
	useOption,
	useOptionListbox,
};
export type {
	//,
	Listbox,
	OptionListbox,
	ListboxState,
	MoveTarget,
};
