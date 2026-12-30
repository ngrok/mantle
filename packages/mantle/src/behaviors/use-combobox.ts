"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { findTabbableDescendants } from "../utils/tabbable.js";
import { useControllableState } from "./use-controllable-state.js";
import { useListbox } from "./use-listbox.js";
import type { Listbox, MoveTarget } from "./use-listbox.js";
import { shownText } from "../utils/shown-text.js";

type UseComboboxProps = {
	/**
	 * The controlled text of the input. Pair with `onInputValueChange`.
	 * `Combobox.Content` hides the items that do not match typed text, unless
	 * `shouldFilter` is `false`. The label that a pick writes does not filter.
	 */
	inputValue?: string;
	/**
	 * The text of the input on first render. Use for uncontrolled text.
	 *
	 * @default the text of the `value` or `defaultValue` option, or the value itself when no option has it, else `""`
	 */
	defaultInputValue?: string;
	/** Called when the text of the input changes. */
	onInputValueChange?: (inputValue: string) => void;
	/** The controlled value of the picked option. Pair with `onValueChange`. */
	value?: string;
	/** The value of the picked option on first render. */
	defaultValue?: string;
	/** Called when the user picks an option. */
	onValueChange?: (value: string) => void;
	/** The controlled open state. Pair with `onOpenChange`. */
	open?: boolean;
	/**
	 * Whether the list is open on first render.
	 *
	 * @default false
	 */
	defaultOpen?: boolean;
	/** Called when the open state changes. */
	onOpenChange?: (open: boolean) => void;
	/**
	 * Returns the text that the option with `value` shows, or `undefined` when
	 * no option has it. A preset `value` or `defaultValue`, and a reset, write it
	 * into the input when no input text is set.
	 */
	textFor?: (value: string) => string | undefined;
};

/**
 * The state of one combobox, which its parts read from context.
 */
type ComboboxBehavior = {
	open: boolean;
	setOpen: (open: boolean) => void;
	inputValue: string;
	setInputValue: (value: string) => void;
	/** The text that filters the list: what the user typed since the last pick, else `""`. */
	query: string;
	/**
	 * Sets the input text from a keystroke, so it filters the list. `inserted` is
	 * the text the edit added, `null` for a deletion, or `undefined` when the
	 * browser does not say.
	 */
	type: (value: string, edit?: { inserted?: string | null }) => void;
	listbox: Listbox;
	inputRef: { current: HTMLInputElement | null };
	/** The open popup box, which holds the listbox and an optional footer outside it. */
	popupRef: { current: HTMLElement | null };
	/** The element in the popup box that holds the footer, after the listbox. */
	footerRef: { current: HTMLElement | null };
};

/**
 * Owns the WAI-ARIA editable combobox pattern with list autocomplete: a text
 * input that filters a listbox popup. The consumer filters the options from
 * `inputValue`. DOM focus never leaves the input, so a press outside closes
 * the list through the input's blur, with no document listener. Call it in
 * the root part; call `useComboboxInput` in the input and `useOption` in each
 * option.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/
 */
const useCombobox = ({
	inputValue: inputValueProp,
	defaultInputValue,
	onInputValueChange,
	value: valueProp,
	defaultValue,
	onValueChange,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	textFor,
}: UseComboboxProps): ComboboxBehavior & {
	/** The value of the picked option. */
	value: string | undefined;
	setValue: (value: string) => void;
	/** Returns the value and the text to their defaults, such as on a form reset. */
	reset: () => void;
} => {
	// Why the value as a fallback: an item that is not loaded, or that a component of
	// your own renders, has no text to read.
	const textOf = (option: string | undefined) =>
		option == null || option === "" ? "" : (textFor?.(option) ?? option);
	// Why lazy states: the walks for the preset texts run once, on the first render.
	// The default's text outlives a filter that later hides its item, for a reset.
	const [defaultText] = useState(() => defaultInputValue ?? textOf(defaultValue));
	const [text, setText] = useState(() =>
		valueProp === undefined || defaultInputValue !== undefined ? defaultText : textOf(valueProp),
	);
	// Why: the text a pick writes names the pick, so a list that reopens shows each option.
	// Other text, such as `defaultInputValue` or a parent's text, filters.
	const [typed, setTyped] = useState(false);
	/** The text a pick or a preset value wrote, which does not filter. */
	const [pickText, setPickText] = useState(() => textOf(valueProp ?? defaultValue));
	/** The value whose text the input shows, to see a controlled `value` change. */
	const [shownFor, setShownFor] = useState(valueProp ?? defaultValue);
	// Why during render: a controlled `value` that the app changes, such as on its own
	// form reset, shows its item's text in the same render, with no effect.
	if (inputValueProp === undefined && valueProp !== undefined && valueProp !== shownFor) {
		setShownFor(valueProp);
		setText(textOf(valueProp));
		setPickText(textOf(valueProp));
		setTyped(false);
	}
	const inputValue = inputValueProp ?? text;
	const setInputValue = (next: string) => {
		if (Object.is(next, inputValue)) {
			return;
		}
		if (inputValueProp === undefined) {
			setText(next);
		}
		onInputValueChange?.(next);
	};
	const [value, setValue] = useControllableState({
		value: valueProp,
		defaultValue,
		onChange: (next: string | undefined) => {
			if (next != null) {
				onValueChange?.(next);
			}
		},
	});
	const [open, setOpen] = useControllableState({
		value: openProp,
		defaultValue: defaultOpen,
		onChange: onOpenChange,
	});
	const inputRef = useRef<HTMLInputElement | null>(null);
	const popupRef = useRef<HTMLElement | null>(null);
	const footerRef = useRef<HTMLElement | null>(null);
	// Why a memo: the item parts render again when this list changes.
	const selected = useMemo(() => (value == null ? [] : [value]), [value]);
	const listbox = useListbox({
		selected,
		onSelect: (next) => {
			// Why: a pick unmounts the popup, so focus in its footer would fall to the page.
			const popup = popupRef.current;
			if (popup != null && popup.contains(popup.ownerDocument.activeElement)) {
				inputRef.current?.focus();
			}
			// Why the option's text: the input shows what the user picked, not an ID.
			// Why before `setValue`: an `onValueChange` that closes the list removes the option.
			const option = Array.from(popup?.querySelectorAll('[role="option"]') ?? []).find(
				(each) => each.getAttribute("data-value") === next,
			);
			const picked =
				(option instanceof HTMLElement &&
					(option.dataset.textValue ??
						shownText(option, { hidden: true, ariaHidden: true }).replace(/\s+/g, " "))) ||
				next;
			setValue(next);
			setShownFor(next);
			setTyped(false);
			setPickText(picked);
			setInputValue(picked);
			setOpen(false);
		},
		ownerRef: inputRef,
		open,
		selectionFollowsHighlight: true,
	});
	const reset = () => {
		// Why today's text: the default's item can be renamed since the first render, and the
		// text the input shows must be the text that does not filter. The first render's text
		// stays the fallback for an item that is gone. A `defaultInputValue` is a search, so it filters.
		const label =
			defaultValue == null || defaultValue === ""
				? ""
				: (textFor?.(defaultValue) ??
					(defaultInputValue === undefined ? defaultText : textOf(defaultValue)));
		setValue(defaultValue ?? "");
		setShownFor(defaultValue);
		setTyped(false);
		setPickText(label);
		setInputValue(defaultInputValue ?? label);
	};
	return {
		value,
		setValue,
		reset,
		open,
		setOpen,
		inputValue,
		setInputValue,
		query: typed || inputValue !== pickText ? inputValue : "",
		type: (next: string) => {
			setTyped(true);
			setInputValue(next);
		},
		listbox,
		inputRef,
		popupRef,
		footerRef,
	};
};

/**
 * Wires the input of a combobox: `role="combobox"`, `aria-autocomplete`, the
 * expanded state, and the keyboard contract of the editable combobox pattern.
 * The input keeps Home, End, and the other editing keys. The open list sets
 * the input's `aria-activedescendant`.
 *
 * `autoSelect` gives the first option the highlight as the text changes, so
 * Enter picks it. `"always"` also highlights it when the list opens.
 *
 * A click or a Tab into the input opens the list. Focus from script does not.
 * `highlight` names the option that a list opened this way highlights:
 * `"selected"` falls back to the first option when none is selected.
 */
/** What an `input` event added: the text of an insert, `null` for a deletion, else `undefined`. */
const editOf = (event: Event): { inserted?: string | null } => {
	const { data = null, inputType = "" } = event as Partial<InputEvent>;
	if (inputType.startsWith("delete")) {
		return { inserted: null };
	}
	return { inserted: inputType.startsWith("insert") && data != null ? data : undefined };
};

const useComboboxInput = (
	combobox: ComboboxBehavior,
	{
		autoSelect = "always",
		highlight = "first",
	}: { autoSelect?: boolean | "always"; highlight?: "first" | "selected" } = {},
) => {
	const { open, setOpen, listbox, inputValue, type } = combobox;
	/** Whether focus entered the input since its last key press, so a Tab's keyup there is an entry. */
	const entered = useRef(false);

	// Why no flushSync: the list moves to `target` when it mounts, in the
	// commit that opens it.
	const openTo = (target: MoveTarget | null) => {
		if (target == null) {
			listbox.activate(null);
		} else {
			listbox.moveOnOpen(target);
		}
		setOpen(true);
	};

	return {
		ref: combobox.inputRef,
		role: "combobox",
		autoComplete: "off",
		"aria-autocomplete": "list" as const,
		"aria-expanded": open,
		"aria-controls": open ? listbox.id : undefined,
		// Why: the open list writes this attribute, so no consumer value may render over it.
		"aria-activedescendant": undefined,
		value: inputValue,
		onChange: (event: ChangeEvent<HTMLInputElement>) => {
			const next = event.target.value;
			const edit = editOf(event.nativeEvent);
			if (autoSelect === false) {
				type(next, edit);
				openTo(null);
				return;
			}
			// Why flushSync: the consumer filters the options from the new text, and
			// the highlight must land on the first option of the new list. A layout
			// effect would run on each render instead of on each keystroke.
			flushSync(() => {
				type(next, edit);
				setOpen(true);
			});
			listbox.move("first");
		},
		onClick: () => {
			if (!open) {
				openTo(autoSelect === "always" ? highlight : null);
			}
		},
		onFocus: () => {
			entered.current = true;
		},
		// Why the capture phase: a consumer's `onKeyDown` that cancels Tab keeps focus
		// here, and its keyup must not count as an entry.
		onKeyDownCapture: () => {
			entered.current = false;
		},
		onKeyUp: (event: KeyboardEvent<HTMLInputElement>) => {
			// Why the keyup: Tab's keyup lands on the control that Tab focused, so a Tab
			// into the field opens the list as a click does. Focus from script, such as a
			// dialog's autofocus or the return from the footer, opens nothing.
			// Why Alt counts: Safari moves between fields and links with Option+Tab.
			const entry = event.key === "Tab" && !event.ctrlKey && !event.metaKey && entered.current;
			entered.current = false;
			if (entry && !open) {
				openTo(autoSelect === "always" ? highlight : null);
			}
		},
		onBlur: (event: FocusEvent<HTMLInputElement>) => {
			// Why the footer only: focus that moves to a footer control stays in the combobox.
			// Focus on an option, such as a link whose own `tabIndex` wins, leaves it.
			const { relatedTarget } = event;
			if (!(relatedTarget instanceof Node && combobox.footerRef.current?.contains(relatedTarget))) {
				setOpen(false);
			}
		},
		onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
			// Why: an input method uses the arrows, Enter, and Escape for its own candidates.
			if (event.nativeEvent.isComposing) {
				return;
			}
			// Why: Shift, Ctrl, or Meta with an arrow selects or moves through the text.
			const arrow = event.key === "ArrowDown" || event.key === "ArrowUp";
			if (arrow && (event.shiftKey || event.ctrlKey || event.metaKey)) {
				return;
			}
			switch (event.key) {
				case "Tab": {
					// Why: Tab moves into the popup's footer, and the list stays open. With
					// no control there, Tab leaves the field and the blur closes the list.
					// Why the footer only: options are no Tab stops; the arrows reach them.
					const footer = open ? combobox.footerRef.current : null;
					const first = footer == null ? undefined : findTabbableDescendants(footer)[0];
					if (!event.shiftKey && first != null) {
						event.preventDefault();
						first.focus();
					}
					return;
				}
				case "ArrowDown": {
					event.preventDefault();
					if (!open) {
						openTo(event.altKey ? null : highlight);
						return;
					}
					listbox.move("next");
					return;
				}
				case "ArrowUp": {
					event.preventDefault();
					if (!open) {
						openTo("last");
						return;
					}
					listbox.move("previous");
					return;
				}
				case "Enter": {
					// Why: while the list is open, Enter picks or does nothing. It never
					// submits the form.
					if (!open) {
						return;
					}
					event.preventDefault();
					// Why a click: it runs the item's own handlers, and an `asChild` link
					// navigates, as with a pointer.
					const { activeId } = listbox.getStore().get();
					const active = activeId == null ? null : document.getElementById(activeId);
					if (active?.dataset.value != null && active.getAttribute("aria-disabled") !== "true") {
						active.click();
					}
					return;
				}
				case "Escape": {
					if (open) {
						event.preventDefault();
						setOpen(false);
					}
					return;
				}
				default: {
					// The input keeps every other key.
				}
			}
		},
	};
};

/** The controls that take focus from a press in the popup's footer. */
const TEXT_ENTRY =
	'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type="button"], [type="checkbox"], [type="radio"], [type="submit"], [type="reset"], [type="image"])';

/**
 * The first element after `anchor` in document order, outside `popup`, that
 * takes focus. Returns `false` when none does, so the browser's own Tab runs.
 */
const focusAfter = (anchor: HTMLElement, popup: HTMLElement): boolean => {
	const candidates = findTabbableDescendants(anchor.ownerDocument.body).filter(
		(element) =>
			!popup.contains(element) &&
			(anchor.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
			!anchor.contains(element),
	);
	for (const candidate of candidates) {
		candidate.focus();
		if (candidate.ownerDocument.activeElement === candidate) {
			return true;
		}
	}
	return false;
};

/**
 * Wires the open popup box of a combobox. The box holds the listbox and an
 * optional footer, which sits outside the listbox because a listbox holds only
 * options and groups. Focus in the footer keeps the list open:
 *
 * - Escape closes the list, and focus returns to the input.
 * - Shift+Tab from the first footer control returns to the input.
 * - Tab from the last one moves to the control after `anchorRef`, and the list closes.
 * - Focus that leaves the box and `anchorRef` closes the list.
 * - A footer control that turns disabled or unmounts while it has focus returns focus to the input.
 * - A press on a footer control keeps focus on the input, unless the control is a text field.
 *
 * Put `footerRef` on the element that holds the footer.
 */
const useComboboxPopup = (
	combobox: ComboboxBehavior,
	{ anchorRef }: { anchorRef: { current: HTMLElement | null } },
) => {
	const { inputRef, open, setOpen, footerRef: footerElementRef } = combobox;
	// Why a stable callback: a new ref callback on each render would rebuild the observer.
	const footerRef = useCallback(
		(host: HTMLElement | null) => {
			footerElementRef.current = host;
			// Why only while open: the closed list stays mounted, and its footer must not take focus from the page.
			if (host == null || !open) {
				return () => {
					footerElementRef.current = null;
				};
			}
			const observer = new MutationObserver(() => {
				const { activeElement, body } = host.ownerDocument;
				if (activeElement == null || activeElement === body) {
					inputRef.current?.focus();
				}
			});
			observer.observe(host, { childList: true, subtree: true });
			return () => {
				observer.disconnect();
				footerElementRef.current = null;
			};
		},
		[inputRef, footerElementRef, open],
	);
	const inAnchor = (node: unknown) =>
		node instanceof Node && anchorRef.current?.contains(node) === true;
	return {
		onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
			// Why: `Content`'s own `onKeyDown` runs first and can cancel the key, and an
			// input method in a footer text field uses Escape for its own candidates.
			if (event.defaultPrevented || event.nativeEvent.isComposing) {
				return;
			}
			const box = event.currentTarget;
			if (event.key === "Escape") {
				// Why: a modal dialog closes on an Escape that nothing prevented.
				event.preventDefault();
				setOpen(false);
				inputRef.current?.focus();
				return;
			}
			if (event.key !== "Tab") {
				return;
			}
			const footer = footerElementRef.current;
			const tabbables = footer == null ? [] : findTabbableDescendants(footer);
			if (event.shiftKey && event.target === tabbables[0]) {
				event.preventDefault();
				inputRef.current?.focus();
				return;
			}
			const anchor = anchorRef.current;
			// Why: the box is in a portal, so the browser's next stop is not the control after the field.
			if (!event.shiftKey && event.target === tabbables.at(-1) && anchor != null) {
				// Why no setOpen: the footer control's blur closes the list, unless `Content.onBlur` cancels it.
				if (focusAfter(anchor, box)) {
					event.preventDefault();
				}
			}
		},
		onBlur: (event: FocusEvent<HTMLElement>) => {
			// Why: `Content`'s own `onBlur` runs first and can keep the list open.
			if (event.defaultPrevented) {
				return;
			}
			const { relatedTarget } = event;
			const inside =
				relatedTarget instanceof Node &&
				(event.currentTarget.contains(relatedTarget) || inAnchor(relatedTarget));
			if (inside) {
				return;
			}
			// Why: a footer control that turns disabled, such as "Load more" while it
			// loads, drops focus to the page. Focus returns to the input, and the list stays open.
			if (relatedTarget == null && event.target.matches(":disabled")) {
				inputRef.current?.focus();
				return;
			}
			setOpen(false);
		},
		// Why an observer: a focused control that unmounts sends no blur that React sees,
		// and focus falls to the page.
		footerRef,
		onMouseDown: (event: { target: EventTarget; preventDefault: () => void }) => {
			// Why: only a text field takes focus from a press. A press on a button, a switch,
			// or a link keeps focus on the input, and its click still runs. Safari never
			// focuses a button on a press, so the input's blur would close the list first.
			const target = event.target instanceof Element ? event.target : null;
			if (target?.closest(TEXT_ENTRY) == null) {
				event.preventDefault();
			}
		},
	};
};

export {
	//,
	useCombobox,
	useComboboxInput,
	useComboboxPopup,
};
export type {
	//,
	ComboboxBehavior,
	UseComboboxProps,
};
