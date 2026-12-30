"use client";

import { useMemo, useRef, useState } from "react";
import type { ComboboxBehavior } from "./use-combobox.js";
import { useControllableState } from "./use-controllable-state.js";
import { useListbox } from "./use-listbox.js";
import { shownText } from "../utils/shown-text.js";

type UseSearchSelectProps = {
	/** The controlled value of the picked option, or `""` for no pick. Pair with `onValueChange`. */
	value?: string;
	/**
	 * The value of the picked option on first render.
	 *
	 * @default ""
	 */
	defaultValue?: string;
	/** Called when the user picks an option, or with `""` when the user clears the pick. */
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
	 * no option has it, so a preset value shows its text on the first paint.
	 */
	textFor?: (value: string) => string | undefined;
};

/**
 * The state of one search select, which its parts read from context. It is a
 * combobox whose text only filters, so `useComboboxInput` wires its input.
 */
type SearchSelectBehavior = ComboboxBehavior & {
	/** The value of the picked option, or `""` for no pick. */
	value: string;
	/** The text the picked option shows, or `""` for no pick. */
	label: string;
	/** Removes the pick, and moves focus to the input. */
	clear: () => void;
	/** Moves focus to the input, and opens or closes the list, as a press on a native select does. */
	toggle: () => void;
	/**
	 * Sets the text that the picked option with `value` shows now, as its own
	 * element reads it. Only an option the walk of `textFor` cannot read, such
	 * as one in a component of your own, needs it.
	 */
	relabel: (value: string, label: string) => void;
	/** Returns the value to its default, such as on a form reset. */
	reset: () => void;
};

/**
 * Owns a select-only combobox with a search: a text input that filters a
 * listbox popup and picks one of its options. The text is never the value.
 * While the list is closed, the input shows the picked option's text. While it
 * is open, the input holds only what the user typed. A close without a pick
 * shows the picked text again. Call it in the root part; call
 * `useComboboxInput` in the input and `useOption` in each option.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-autocomplete-list/
 */
const useSearchSelect = ({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	textFor,
}: UseSearchSelectProps): SearchSelectBehavior => {
	const [value, setValue] = useControllableState({
		value: valueProp,
		defaultValue,
		onChange: onValueChange,
	});
	const [open, setOpen] = useControllableState({
		value: openProp,
		defaultValue: defaultOpen,
		onChange: onOpenChange,
	});
	const [text, setText] = useState("");
	// Why on each closed render, not only in `setOpen`: a parent can close a controlled list, or keep it
	// closed after a keystroke, and the text only filters the open list.
	if (!open && text !== "") {
		setText("");
	}
	// Why: an option that a component of your own renders has no text the walk can read, so a pick keeps the text it showed.
	// `read` is the text the walk read at the pick: once it changes, the option was renamed, and the new text wins.
	const [picked, setPicked] = useState<{ value: string; label: string; read?: string } | null>(
		null,
	);
	const read = value === "" ? undefined : textFor?.(value);
	const pickedLabel = picked?.value === value ? picked.label : undefined;
	const label =
		value === ""
			? ""
			: ((picked?.read === read ? pickedLabel : undefined) ?? read ?? pickedLabel ?? value);
	const inputRef = useRef<HTMLInputElement | null>(null);
	const popupRef = useRef<HTMLElement | null>(null);
	const footerRef = useRef<HTMLElement | null>(null);
	// Why a memo: the item parts render again when this list changes.
	const selected = useMemo(() => (value === "" ? [] : [value]), [value]);
	const listbox = useListbox({
		selected,
		open,
		ownerRef: inputRef,
		selectionFollowsHighlight: true,
		onSelect: (next) => {
			const option = Array.from(popupRef.current?.querySelectorAll('[role="option"]') ?? []).find(
				(each) => each.getAttribute("data-value") === next,
			);
			const optionText =
				option instanceof HTMLElement
					? (option.dataset.textValue ??
						shownText(option, { hidden: true, ariaHidden: true }).replace(/\s+/g, " "))
					: "";
			setPicked({ value: next, label: optionText || next, read: textFor?.(next) });
			setValue(next);
			setOpen(false);
		},
	});
	return {
		value,
		label,
		clear: () => {
			setValue("");
			setText("");
			inputRef.current?.focus();
		},
		toggle: () => {
			inputRef.current?.focus();
			if (!open) {
				listbox.moveOnOpen("selected");
			}
			setOpen(!open);
		},
		reset: () => {
			setValue(defaultValue);
			setText("");
		},
		relabel: (option, next) => {
			if (next === "" || textFor?.(option) != null) {
				return;
			}
			setPicked((previous) =>
				previous?.value === option && previous.label === next
					? previous
					: { value: option, label: next },
			);
		},
		open,
		setOpen,
		inputValue: open ? text : label,
		setInputValue: setText,
		query: text,
		// Why: a closed field shows the pick's text, and an edit there starts a new search with only the new text.
		type: (next, { inserted } = {}) => {
			if (open || label === "") {
				setText(next);
			} else if (inserted !== undefined) {
				setText(inserted ?? "");
			} else if (next.startsWith(label)) {
				setText(next.slice(label.length));
			} else {
				setText(label.startsWith(next) ? "" : next);
			}
		},
		listbox,
		inputRef,
		popupRef,
		footerRef,
	};
};

export {
	//,
	useSearchSelect,
};
export type {
	//,
	SearchSelectBehavior,
	UseSearchSelectProps,
};
