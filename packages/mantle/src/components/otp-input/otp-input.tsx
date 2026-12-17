"use client";

import { MinusBoldIcon } from "@ngrok/mantle-icons/MinusBold";
import type { ComponentProps, ReactNode } from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import invariant from "tiny-invariant";
import { useControllableState } from "../../behaviors/use-controllable-state.js";
import type { WithAsChild } from "../../types/as-child.js";
import { $cssProperties } from "../../types/index.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { FieldControlContext } from "../field/field-context.js";
import { passwordManagerIgnoreProps } from "../input/password-manager-ignore.js";
import { parseValidation } from "../field/validation.js";
import { useFieldValidation } from "../field/validation-context.js";
import type { Validation, WithValidation } from "../field/validation.js";
import { Slot as AsChildSlot } from "../slot/index.js";
import type { OtpSelection } from "./otp-selection.js";
import { isSlotActive, otpState, slotSelection } from "./otp-selection.js";

/**
 * The color token name (`danger` / `success` / `warning`) that backs each
 * validation value. The `Validation` vocabulary (`"error"` / `"success"` /
 * `"warning"`) doesn't exactly match the color-token vocabulary: the
 * `error` validation maps to the `danger` color hue.
 */
type ValidationHue = "danger" | "success" | "warning";

const validationHues = {
	error: "danger",
	success: "success",
	warning: "warning",
} as const satisfies Record<Exclude<Validation, false>, ValidationHue>;

const validationBorderColor = (hue: ValidationHue) => `var(--color-${hue}-600)`;

const validationRingColor = (hue: ValidationHue) => `var(--ring-color-focus-${hue})`;

const textAlignClasses = {
	left: "text-left",
	center: "text-center",
	right: "text-right",
} as const;

/**
 * The number of slots that `OtpInput.Root` takes. Eight slots in two groups,
 * with one separator, fit a card on a 320px screen.
 */
type OtpInputLength = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** The zero-based index of one slot, below the largest `OtpInputLength`. */
type OtpInputSlotIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The value and selection that each `OtpInput.Slot` reads. */
type OtpInputContextValue = {
	value: string;
	selection: OtpSelection | null;
};

const OtpInputContext = createContext<OtpInputContextValue | null>(null);

/** The width of the gutter for a password manager badge beside the last slot, in px. */
const BADGE_GUTTER = 40;

/**
 * Whether the badge gutter fits between `box` and the nearest ancestor that
 * clips or scrolls horizontally, or the viewport. A gutter that does not fit
 * adds a scrollbar, or puts the badge in a clipped area.
 */
const fitsBadgeGutter = (box: HTMLElement): boolean => {
	const right = box.getBoundingClientRect().right;
	for (let element: HTMLElement | null = box; element != null; element = element.parentElement) {
		if (getComputedStyle(element).overflowX !== "visible") {
			return (
				element.getBoundingClientRect().left + element.clientLeft + element.clientWidth - right >=
				BADGE_GUTTER
			);
		}
	}
	return document.documentElement.clientWidth - right >= BADGE_GUTTER;
};

/** Whitespace and dashes, which a code can show between its groups, such as `BCDF-GHJK`. */
const separatorPattern = /[\s\p{Pd}\u2212]/gu;

/**
 * Whether all of `text` matches `pattern`, as the native `pattern` attribute
 * tests it: anchored, with the `v` flag. A browser ignores an invalid pattern.
 */
const matchesPattern = (pattern: string, text: string): boolean => {
	if (pattern === "") {
		return true;
	}
	try {
		return new RegExp(`^(?:${pattern})$`, "v").test(text);
	} catch {
		return true;
	}
};

/**
 * Whether `text` is a whole code already: empty, or with no separator, within
 * `maxLength`, and matching `pattern`.
 */
const isCode = ({
	text,
	maxLength,
	pattern,
}: {
	text: string;
	maxLength: number;
	pattern: string;
}): boolean =>
	text === "" ||
	(text.length <= maxLength &&
		text.search(separatorPattern) === -1 &&
		matchesPattern(pattern, text));

/** The first `length` code units of `text`, without half of a surrogate pair. */
const cutText = (text: string, length: number): string => {
	const cut = text.slice(0, Math.max(length, 0));
	const last = cut.charCodeAt(cut.length - 1);
	return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut;
};

/** One edit of the input: `text` replaces the characters from `start` to `end`. */
type CodeEdit = { start: number; end: number; text: string };

/**
 * The edit that puts the code in `text` into `value` at the selection from
 * `start` to `end`. Separators drop out. When the result fails `pattern`, each
 * character that `pattern` rejects on its own also drops out. The code
 * replaces the selection and the slots after it, up to `maxLength`. `null`
 * when `text` holds no code character.
 *
 * @example
 * ```ts
 * codeEdit({ value: "", start: 0, end: 0, text: "BCDF-GHJK", maxLength: 8, pattern: "" });
 * // { start: 0, end: 0, text: "BCDFGHJK" }
 * ```
 */
const codeEdit = ({
	value,
	start,
	end,
	text,
	maxLength,
	pattern,
}: CodeEdit & { value: string; maxLength: number; pattern: string }): CodeEdit | null => {
	// Why: the start and the end must not cut a character of the value in half.
	const splits = (index: number) => {
		const unit = value.charCodeAt(index);
		return unit >= 0xdc00 && unit <= 0xdfff;
	};
	const from = start > 0 && splits(start) ? start - 1 : start;
	const editFor = (code: string): CodeEdit => {
		const fitted = cutText(code, maxLength - from);
		const to = Math.min(value.length, Math.max(end, from + fitted.length));
		return { start: from, end: splits(to) ? to + 1 : to, text: fitted };
	};
	const code = text.replace(separatorPattern, "");
	let edit = editFor(code);
	// Why the whole value first: a pattern such as `^[0-9]{6}$` rejects each digit on its own.
	if (!matchesPattern(pattern, value.slice(0, edit.start) + edit.text + value.slice(edit.end))) {
		edit = editFor(
			code.replace(/./gsu, (character) => (matchesPattern(pattern, character) ? character : "")),
		);
	}
	return edit.text === "" ? null : edit;
};

/** Whether `edit` is the edit that the browser makes when `text` replaces the selection. */
const isNativeEdit = ({
	edit,
	input,
	text,
}: {
	edit: CodeEdit | null;
	input: HTMLInputElement;
	text: string;
}): boolean =>
	edit != null &&
	edit.start === input.selectionStart &&
	edit.end === input.selectionEnd &&
	edit.text === text;

/** Whether the input takes no edit from the user. */
const isLocked = (input: HTMLInputElement): boolean => input.readOnly || input.matches(":disabled");

/** A selection of the input, with its direction. */
type InputSelection = { start: number; end: number; direction?: "forward" | "backward" | "none" };

/** The inputs that {@link writeInput} writes now. Their `onChange` takes the value as it is. */
const ownWrites = new WeakSet<HTMLInputElement>();

/**
 * Writes `value` and its selection to `input`, then fires `input`, so the
 * root's `onChange` reads it as it reads a keystroke.
 */
const writeInput = (input: HTMLInputElement, next: InputSelection & { value: string }) => {
	// Why the prototype setter: React tracks the value through the element's own setter,
	// and a write there hides the change from `onChange`.
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
		input,
		next.value,
	);
	input.setSelectionRange(next.start, next.end, next.direction);
	ownWrites.add(input);
	try {
		input.dispatchEvent(new Event("input", { bubbles: true }));
	} finally {
		ownWrites.delete(input);
	}
};

/** The selection at `drop`, for each input. Why not the ref callback: a new ref drops its scope. */
const dropSelections = new WeakMap<HTMLInputElement, InputSelection>();

/** The selection of `input`. */
const selectionOf = (input: HTMLInputElement): InputSelection => ({
	start: input.selectionStart ?? input.value.length,
	end: input.selectionEnd ?? input.value.length,
	direction: input.selectionDirection ?? "none",
});

/** Makes `edit` in `input` as an edit of the user. */
const applyEdit = (input: HTMLInputElement, edit: CodeEdit) => {
	input.setSelectionRange(edit.start, edit.end);
	const document = input.ownerDocument;
	// Why `execCommand`: the browser records the edit as the user's, so undo, `minlength`,
	// and the native `change` event still work. It is deprecated, but each engine keeps it.
	// It edits the focused element, and jsdom has none.
	if (
		document.activeElement !== input ||
		!("execCommand" in document) ||
		// oxlint-disable-next-line typescript/no-deprecated -- Why: no other API makes an edit of the user.
		!document.execCommand("insertText", false, edit.text)
	) {
		writeInput(input, {
			value: input.value.slice(0, edit.start) + edit.text + input.value.slice(edit.end),
			start: edit.start + edit.text.length,
			end: edit.start + edit.text.length,
		});
	}
};

/**
 * Returns a ref callback that sends each insertion through {@link codeEdit}: a
 * keystroke, a phone keyboard suggestion, a drop, and an autofill. The browser
 * keeps an insertion that already gives the code, such as one code character.
 */
// Why native listeners: React's `onBeforeInput` reports no `inputType`.
const normalizeInsertions = (maxLength: number) => (input: HTMLInputElement | null) => {
	if (input == null) {
		return;
	}
	// Why: the server markup keeps the native limit for a page with no JavaScript. Here a
	// browser would cut an insertion to it before any event, so separators would take the
	// place of code characters. `codeEdit` cuts the code instead.
	input.removeAttribute("maxlength");
	// Why the selection at `drop`: the browser moves the caret to the drop point before
	// `beforeinput`, and the invisible text is narrower than the slots.
	const handleDrop = () => {
		dropSelections.set(input, selectionOf(input));
	};
	const handleBeforeInput = (event: InputEvent) => {
		const dropped = event.inputType === "insertFromDrop" ? dropSelections.get(input) : undefined;
		dropSelections.delete(input);
		const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
		// Why skip a composition: its text is not final until `compositionend`.
		if (
			event.defaultPrevented ||
			!event.cancelable ||
			!event.inputType.startsWith("insert") ||
			event.inputType.includes("Composition") ||
			event.isComposing ||
			text === "" ||
			isLocked(input)
		) {
			return;
		}
		const edit = codeEdit({
			value: input.value,
			start: dropped?.start ?? input.selectionStart ?? input.value.length,
			end: dropped?.end ?? input.selectionEnd ?? input.value.length,
			text,
			maxLength,
			pattern: input.pattern,
		});
		if (dropped == null && isNativeEdit({ edit, input, text })) {
			return;
		}
		event.preventDefault();
		if (edit != null) {
			applyEdit(input, edit);
		} else if (dropped != null) {
			input.setSelectionRange(dropped.start, dropped.end, dropped.direction);
		}
	};
	input.addEventListener("drop", handleDrop);
	input.addEventListener("beforeinput", handleBeforeInput);
	return () => {
		input.removeEventListener("drop", handleDrop);
		input.removeEventListener("beforeinput", handleBeforeInput);
	};
};

type OtpInputRootProps = Omit<
	ComponentProps<"input">,
	"children" | "maxLength" | "onChange" | "value"
> &
	WithValidation & {
		children?: ReactNode;
		/**
		 * The class of the element that holds the slots and the input.
		 */
		containerClassName?: string;
		/**
		 * The total number of character slots, from 1 to 8. The slots shrink to
		 * fit the width, so eight slots in two groups, with one separator, fit a
		 * card on a 320px screen.
		 */
		maxLength: OtpInputLength;
		/**
		 * The CSS that shows the input when JavaScript is off, in a `<noscript>`. It
		 * selects the input with `[data-input-otp]`. When omitted, the input shows
		 * with mantle's form colors. `null` turns the fallback off.
		 */
		noScriptCSSFallback?: string | null;
		/**
		 * The new value, after each change.
		 * It receives the string, not an event. `OtpInput.Root` has no `onValueChange`.
		 */
		onChange?: (value: string) => void; // oxlint-disable-line mantle/prop-vocabulary -- Why: the rename to `onValueChange` is a breaking change that waits for a migration.
		/**
		 * The full value, when the value grows to `maxLength` characters: the user
		 * fills the final slot, or a parent sets the full value.
		 */
		onComplete?: (value: string) => void;
		/**
		 * Rewrites the pasted text before the input reads it, for example to take
		 * the code out of a message. The input then drops spaces, dashes, and each
		 * character that `pattern` rejects.
		 */
		pasteTransformer?: (pasted: string) => string;
		/**
		 * `"increase-width"` makes the input reach a 40px gutter past the last slot
		 * when the gutter fits, so a password manager draws its badge there and
		 * not over the last character. `"none"` keeps the input on the slots.
		 *
		 * @default "increase-width"
		 */
		pushPasswordManagerStrategy?: "increase-width" | "none";
		/**
		 * The text alignment of the input, which moves its invisible caret.
		 *
		 * @default "left"
		 */
		textAlign?: keyof typeof textAlignClasses;
		/**
		 * The controlled value.
		 */
		value?: string;
	} & WithDataSlot;

/**
 * The root of the OTP input. Renders one native `<input>` over the slots: it
 * takes the keystrokes, the paste, the SMS and password manager fill, and the
 * focus, and each `OtpInput.Slot` shows one character of its value.
 *
 * Pass `validation="error"` (or `"success"` / `"warning"`) to recolor each
 * group's outer borders and the active focus ring with the matching validation hue.
 * `validation="error"` also sets `aria-invalid` on the underlying input so
 * assistive tech announces the failure state.
 *
 * When composing with `Field.Item`, wrap `OtpInput.Root` in `Field.Control`.
 * `Field.Control` flows the generated `id`, `aria-invalid`, `aria-describedby`,
 * and `aria-errormessage` through to the underlying focusable input via
 * `FieldControlContext`.
 *
 * **Width.** Each slot is 40px square, and it shrinks to fit a narrow
 * container, down to 24px wide and 32px tall. `maxLength` is at most 8, so
 * eight slots in two groups, with one separator, fit a card on a 320px screen.
 *
 * **Accessibility.** The input needs an accessible name. Inside a `Field.Item`,
 * `Field.Label` supplies it. On its own, pass `aria-label`.
 *
 * **Insertion.** A paste, a drop, an autofill, an IME commit, and a phone
 * keyboard suggestion drop spaces, dashes, and each character that `pattern`
 * rejects, then fill the slots from the active one. `BCDF-GHJK` fills eight
 * slots with `BCDFGHJK`.
 *
 * **Password managers.** The input sets `autocomplete="one-time-code"`, so
 * 1Password, Bitwarden, Dashlane, and Proton Pass can fill the code. Each can
 * also show its badge beside the last slot. Do not add their ignore
 * attributes: an ignore attribute also stops the fill. LastPass does not fill
 * one-time codes, so the input carries `data-lpignore`.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-otp-state` | `"idle"` \| `"caret"` \| `"range"` \| `"all"` | On the `group/otp` wrapper of the slots. How many slots the selection covers: none, one, some, or all. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the `group/otp` wrapper of the slots. The resolved `validation`. Omitted when unset. |
 * | `data-input-otp-container` | `"true"` | On the box that holds the slots and the input. A page style can select it. |
 * | `data-input-otp` | `"true"` | On the `<input>`. A `noScriptCSSFallback` or a page style can select it. |
 * | `data-input-otp-mss` | a number | On the `<input>`. The selection start. Omitted before the input has a selection. |
 * | `data-input-otp-mse` | a number | On the `<input>`. The selection end. Omitted before the input has a selection. |
 * | `data-input-otp-placeholder-shown` | `"true"` | On the `<input>` while it is empty. Its value is `"true"`, not presence, so existing page styles still match. |
 * | `data-lpignore` | `"true"` | On the `<input>`. Keeps the LastPass badge off; LastPass does not fill one-time codes. |
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 *
 * @example
 * ```tsx
 * <OtpInput.Root maxLength={6}>
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={0} />
 *     <OtpInput.Slot index={1} />
 *     <OtpInput.Slot index={2} />
 *   </OtpInput.Group>
 *   <OtpInput.Separator />
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={3} />
 *     <OtpInput.Slot index={4} />
 *     <OtpInput.Slot index={5} />
 *   </OtpInput.Group>
 * </OtpInput.Root>
 * ```
 */
// Why no asChild: the root owns the input that every slot reads its state from,
// and the element under the slots that takes the pointer.
const Root = ({
	"aria-invalid": ariaInvalid,
	"data-slot": dataSlot,
	autoComplete,
	children,
	className,
	containerClassName,
	defaultValue,
	inputMode = "numeric",
	maxLength,
	noScriptCSSFallback,
	onBlur,
	onChange,
	onComplete,
	onCompositionEnd,
	onCompositionStart,
	onFocus,
	onPaste,
	pasteTransformer,
	pattern,
	placeholder,
	pushPasswordManagerStrategy = "increase-width",
	ref,
	spellCheck = false,
	style,
	textAlign = "left",
	validation: _validation,
	value: valueProp,
	...props
}: OtpInputRootProps) => {
	const fieldValidation = useFieldValidation();
	const fieldControl = useContext(FieldControlContext);
	const { ariaInvalid: resolvedAriaInvalid, validation } = parseValidation({
		"aria-invalid": ariaInvalid,
		defaultAriaInvalid: false,
		validation: _validation ?? fieldValidation,
	});
	const [value, setValue] = useControllableState({
		value: valueProp,
		defaultValue: typeof defaultValue === "string" ? defaultValue : "",
		onChange,
	});
	// Why `null` while blurred: no slot is active then, so focus is part of the selection.
	const [selection, setSelection] = useState<OtpSelection | null>(null);
	const [pushesBadge, setPushesBadge] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	// Why a ref: `slotSelection` reads the last selection to tell which way the caret moved.
	const lastSelection = useRef<OtpSelection | null>(null);
	// Why: after an edit, the caret moved because the value changed, not because of an arrow key.
	const lastSelectionValue = useRef<string | null>(null);
	// Why: after a deletion, the caret still moves from the last selection, as an arrow key does.
	const lastInputType = useRef("");
	const lastValue = useRef(value);
	// Why a ref: the value and selection before an IME composition, which outlive a ref change.
	const composition = useRef<(InputSelection & { value: string }) | null>(null);
	// Why: an IME draft is not the code yet, and a write of another value ends the composition.
	const [draft, setDraft] = useState<string | null>(null);
	const shown = draft ?? value;
	const insertionRef = useMemo(() => normalizeInsertions(maxLength), [maxLength]);
	const composedRef = useComposedRefs(ref, inputRef, insertionRef);

	// Why `useCallback`: the `selectionchange` listener effect depends on it.
	const syncSelection = useCallback(
		(input: HTMLInputElement) => {
			const next = slotSelection({
				selection: {
					start: input.selectionStart ?? 0,
					end: input.selectionEnd ?? 0,
					direction: input.selectionDirection ?? "none",
				},
				length: input.value.length,
				maxLength,
				previous:
					lastSelectionValue.current === input.value || lastInputType.current.startsWith("delete")
						? lastSelection.current
						: null,
			});
			if (next.start !== input.selectionStart || next.end !== input.selectionEnd) {
				input.setSelectionRange(next.start, next.end, next.direction);
			}
			lastSelection.current = next;
			lastSelectionValue.current = input.value;
			setSelection((current) =>
				current?.start === next.start && current.end === next.end ? current : next,
			);
		},
		[maxLength],
	);

	// Why `pattern` here: a native `pattern` only marks the value invalid, and the slots
	// must never show a character it rejects.
	const measureBadgeGutter = (input: HTMLInputElement) => {
		if (pushPasswordManagerStrategy === "increase-width" && input.parentElement != null) {
			setPushesBadge(fitsBadgeGutter(input.parentElement));
		}
	};

	const changeValue = (next: string): boolean => {
		if (next.length > 0 && !matchesPattern(pattern ?? "", next)) {
			return false;
		}
		setValue(next);
		return true;
	};

	// Why here and not in `onChange`: a parent that sets the full value also completes the code.
	const complete = (next: string) => {
		if (next === lastValue.current) {
			return;
		}
		if (next.length === maxLength && lastValue.current.length < maxLength) {
			onComplete?.(next);
		}
		lastValue.current = next;
	};

	const focused = selection != null;
	// Why a document listener in the capture phase: a browser fires `selectionchange` at the
	// input for a click, an arrow key, a select-all, and a script that moves the selection.
	useEffect(() => {
		const input = inputRef.current;
		if (!focused || input == null) {
			return;
		}
		const handleSelectionChange = () => {
			if (document.activeElement === input) {
				syncSelection(input);
			} else {
				setSelection(null);
			}
		};
		document.addEventListener("selectionchange", handleSelectionChange, { capture: true });
		return () => {
			document.removeEventListener("selectionchange", handleSelectionChange, { capture: true });
		};
	}, [focused, syncSelection]);

	// Why after each render: React reports none of the DOM changes this reads. Before
	// hydration, the input keeps what the user typed, what the browser restored, and the focus.
	// A browser fires no `selectionchange` when a new value is empty.
	useEffect(() => {
		const input = inputRef.current;
		if (input == null) {
			return;
		}
		// Why not while composing: an IME draft is not the code yet.
		if (composition.current == null) {
			if (input.value !== value) {
				const next =
					codeEdit({
						value: "",
						start: 0,
						end: 0,
						text: input.value,
						maxLength,
						pattern: input.pattern,
					})?.text ?? "";
				changeValue(next);
				// Why the write: the browser keeps text that the code drops, and a form sends it.
				// A parent that takes the change renders the new value over it. An uncontrolled
				// input that holds the code keeps its selection and validity.
				if (valueProp !== undefined || next !== input.value) {
					input.value = value;
				}
			}
			complete(value);
		}
		if (selection == null) {
			if (document.activeElement === input && document.hasFocus()) {
				measureBadgeGutter(input);
				syncSelection(input);
			}
		} else if (input.selectionStart !== selection.start || input.selectionEnd !== selection.end) {
			syncSelection(input);
		}
	});

	const context = useMemo(() => ({ value: shown, selection }), [shown, selection]);

	const hue = validation ? validationHues[validation] : undefined;
	// Descendant slot and group classes read these variables, so one class covers each hue.
	const validationStyle = hue
		? $cssProperties({
				"--otp-validation-border": validationBorderColor(hue),
				"--otp-validation-ring": validationRingColor(hue),
			})
		: undefined;

	return (
		<>
			{noScriptCSSFallback != null && (
				<noscript>
					{/* Why the layer: it lets the fallback win over the `!important` rules of `otp-input-overlay`. */}
					<style>{`@layer utilities{${noScriptCSSFallback}}`}</style>
				</noscript>
			)}
			{/* Why `max-w-full` and `min-w-0`: a parent that sizes the box to its content, such as
			a centered flex column or a grid track, gets the full slot width, and the slots then
			shrink to the parent. */}
			<div
				className={cx(
					"pointer-events-none relative flex max-w-full min-w-0 items-center gap-2 select-none has-disabled:opacity-50",
					containerClassName,
				)}
				data-input-otp-container
				translate="no"
			>
				<OtpInputContext value={context}>
					{/* Why `display: contents`: the element keeps the `group/otp` selectors working and adds no layout box. */}
					<div
						className="group/otp contents"
						data-otp-state={otpState({ selection, maxLength })}
						data-validation={validation || undefined}
						style={validationStyle}
					>
						{children}
					</div>
				</OtpInputContext>
				{/* Why a size container: the input's font size follows the slot height.
				Why `[&>*]:pointer-events-auto!`: a password manager badge beside the input
				takes the pointer. A `+*` rule makes Chromium restyle a whole subtree
				each time a node is inserted before another one, anywhere on the page. */}
				<div className="pointer-events-none absolute inset-0 [container-type:size] [&>*]:pointer-events-auto!">
					<input
						autoComplete={autoComplete || "one-time-code"}
						aria-invalid={resolvedAriaInvalid}
						aria-placeholder={placeholder}
						data-slot={joinDataSlot(dataSlot, "otp-input")}
						// Why the `data-input-otp` attributes: a `noScriptCSSFallback` or a page style can select them.
						data-input-otp
						data-input-otp-mss={selection?.start}
						data-input-otp-mse={selection?.end}
						// oxlint-disable-next-line mantle/data-attribute-contract -- Why: input-otp emitted `"true"`, and page styles written for it select that value.
						data-input-otp-placeholder-shown={shown.length === 0 || undefined}
						// LastPass does not fill one-time codes, so only its badge is kept off.
						data-lpignore={passwordManagerIgnoreProps["data-lpignore"]}
						inputMode={inputMode}
						spellCheck={spellCheck}
						{...props}
						{...(fieldControl
							? {
									"aria-describedby": fieldControl["aria-describedby"],
									"aria-errormessage": fieldControl["aria-errormessage"],
									id: fieldControl.id,
									name: fieldControl.name,
								}
							: undefined)}
						ref={composedRef}
						className={cx(
							"otp-input-overlay disabled:cursor-not-allowed",
							noScriptCSSFallback === undefined &&
								"noscript:rounded-md! noscript:border! noscript:border-form! noscript:bg-form! noscript:text-center! noscript:text-base! noscript:tracking-[.25em]! noscript:text-strong! noscript:caret-current!",
							textAlignClasses[textAlign],
							className,
						)}
						style={
							pushesBadge && pushPasswordManagerStrategy === "increase-width"
								? { ...style, ...$cssProperties({ "--_otp-badge-gutter": `${BADGE_GUTTER}px` }) }
								: style
						}
						maxLength={maxLength}
						pattern={pattern}
						value={shown}
						onBlur={(event) => {
							setSelection(null);
							composition.current = null;
							setDraft(null);
							onBlur?.(event);
						}}
						onChange={(event) => {
							const input = event.currentTarget;
							const native = event.nativeEvent instanceof InputEvent ? event.nativeEvent : null;
							if (native?.isComposing && composition.current != null) {
								setDraft(input.value);
								return;
							}
							// Why: an input that is not composing ends a composition that the browser
							// dropped with no `compositionend`.
							composition.current = null;
							setDraft(null);
							lastInputType.current = native?.inputType ?? "";
							const raw = input.value;
							const focused = document.activeElement === input;
							// Why: an edit with no cancelable `beforeinput`, a password manager, and a
							// script change the value with no `codeEdit`. A deletion, an undo, and this
							// root's own write keep the value as it is.
							if (
								!ownWrites.has(input) &&
								(native == null
									? !isCode({ text: raw, maxLength, pattern: input.pattern })
									: native.inputType.startsWith("insert"))
							) {
								const before = lastSelectionValue.current === value ? lastSelection.current : null;
								// Why: a fill without focus, or with the whole value as its data, replaces
								// the whole code. Another edit replaced the last selection when the new
								// value still holds what was around it; else the changed middle.
								let start = 0;
								let end = value.length;
								let text = raw;
								if (focused && native?.data !== raw) {
									if (
										before != null &&
										raw.startsWith(value.slice(0, before.start)) &&
										raw.endsWith(value.slice(before.end)) &&
										raw.length - (value.length - before.end) >= before.start
									) {
										start = before.start;
										end = before.end;
										text = raw.slice(start, raw.length - (value.length - end));
									} else {
										while (start < value.length && value[start] === raw[start]) {
											start++;
										}
										let kept = 0;
										while (
											kept < Math.min(value.length, raw.length) - start &&
											value.at(-1 - kept) === raw.at(-1 - kept)
										) {
											kept++;
										}
										end = value.length - kept;
										text = raw.slice(start, raw.length - kept);
									}
								}
								const edit =
									text === ""
										? null
										: codeEdit({ value, start, end, text, maxLength, pattern: input.pattern });
								const next = edit
									? value.slice(0, edit.start) + edit.text + value.slice(edit.end)
									: value;
								if (next !== raw) {
									input.value = next;
									if (edit != null && focused) {
										const caret = edit.start + edit.text.length;
										input.setSelectionRange(caret, caret);
									} else if (focused) {
										input.setSelectionRange(
											before?.start ?? start,
											before?.end ?? start,
											before?.direction,
										);
									}
								}
							}
							// Why the focus check: a password manager or a script can fill the input
							// without focus, and then no slot is active.
							if (changeValue(input.value.slice(0, maxLength)) && focused) {
								syncSelection(input);
							}
						}}
						onCompositionStart={(event) => {
							const input = event.currentTarget;
							composition.current = { ...selectionOf(input), value: input.value };
							onCompositionStart?.(event);
						}}
						onCompositionEnd={(event) => {
							onCompositionEnd?.(event);
							const input = event.currentTarget;
							const before = composition.current;
							composition.current = null;
							setDraft(null);
							if (before == null || isLocked(input)) {
								return;
							}
							const edit = codeEdit({
								value: before.value,
								start: before.start,
								end: before.end,
								text: event.data,
								maxLength,
								pattern: input.pattern,
							});
							const next = edit
								? before.value.slice(0, edit.start) + edit.text + before.value.slice(edit.end)
								: before.value;
							// Why the old selection when the commit holds no code: the next key
							// replaces the slots that the user selected.
							const caret = edit ? edit.start + edit.text.length : null;
							const selection: InputSelection =
								caret == null ? before : { start: caret, end: caret };
							if (next === input.value) {
								// Why no write: React already holds the draft, so it reports no change.
								input.setSelectionRange(selection.start, selection.end, selection.direction);
								changeValue(next);
							} else {
								writeInput(input, { ...selection, value: next });
							}
						}}
						onFocus={(event) => {
							const input = event.currentTarget;
							const length = input.value.length;
							input.setSelectionRange(Math.min(length, maxLength - 1), length);
							measureBadgeGutter(input);
							syncSelection(input);
							onFocus?.(event);
						}}
						onPaste={(event) => {
							onPaste?.(event);
							const input = event.currentTarget;
							if (event.defaultPrevented || isLocked(input)) {
								return;
							}
							const pasted = event.clipboardData.getData("text/plain");
							const edit = codeEdit({
								value: input.value,
								start: input.selectionStart ?? input.value.length,
								end: input.selectionEnd ?? input.value.length,
								text: pasteTransformer ? pasteTransformer(pasted) : pasted,
								maxLength,
								pattern: input.pattern,
							});
							// Why iOS: a native paste into this input fails in iOS Safari.
							if (
								isNativeEdit({ edit, input, text: pasted }) &&
								!globalThis.CSS?.supports?.("-webkit-touch-callout", "none")
							) {
								return;
							}
							event.preventDefault();
							if (edit != null) {
								applyEdit(input, edit);
							}
						}}
					/>
				</div>
			</div>
		</>
	);
};

type OtpInputGroupProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * Groups one or more `OtpInput.Slot` parts into a visually-connected segment.
 * Slots inside a group share rounded corners on the outer edges and join with
 * shared borders between adjacent slots.
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 *
 * @example
 * ```tsx
 * <OtpInput.Root maxLength={6}>
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={0} />
 *     <OtpInput.Slot index={1} />
 *     <OtpInput.Slot index={2} />
 *   </OtpInput.Group>
 *   <OtpInput.Separator />
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={3} />
 *     <OtpInput.Slot index={4} />
 *     <OtpInput.Slot index={5} />
 *   </OtpInput.Group>
 * </OtpInput.Root>
 * ```
 */
const Group = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	ref,
	...props
}: OtpInputGroupProps) => {
	const Comp = asChild ? AsChildSlot : "div";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "otp-input-group")}
			className={cx(
				// Why `min-w-0`: the group shrinks below the width of its slots, so the slots shrink too.
				"relative flex min-w-0 items-center rounded-md",
				// A "range" selection within this group means two or more
				// slots are simultaneously active. CSS `:has()` with the
				// general sibling combinator catches that without us
				// having to count: if any active slot is preceded by
				// another active slot at the same nesting level, the
				// group has at least 2 actives → draw the ring.
				"has-[[data-highlighted]~[data-highlighted]]:ring-focus-accent has-[[data-highlighted]~[data-highlighted]]:ring-4",
				// Validation override for the group-level range/all ring.
				// `OtpInput.Root` sets `--otp-validation-ring` based on
				// the validation value, so a single class covers
				// error/success/warning instead of one per hue.
				"group-data-validation/otp:has-[[data-highlighted]~[data-highlighted]]:ring-(--otp-validation-ring)",
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

type OtpInputSlotProps = Omit<ComponentProps<"div">, "translate"> & {
	/**
	 * The zero-based index of the character slot to render, from 0 to 7. Must be
	 * below the `maxLength` of the parent `OtpInput.Root`.
	 */
	index: OtpInputSlotIndex;
} & WithDataSlot;

/**
 * Renders a single character slot for the OTP input. Reads its display state
 * (the typed character, active/focused state, and fake caret position) from
 * the nearest `OtpInput.Root` via context, so this part must always be
 * rendered inside an `OtpInput.Root`.
 *
 * **Translation.** The slot always carries `translate="no"`, so a browser
 * translation engine skips the character inside it. A translated passcode
 * character is wrong. The engine also wraps that character's text node in a
 * `<font>`, which detaches the node React holds. The next keystroke then makes
 * React remove a node its parent no longer owns, and the DOM raises
 * `NotFoundError`. The `translate` prop is omitted from the type, so no call
 * site can turn the guard off.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-highlighted` | present when active | Presence-only. The caret or the selection is on the slot. |
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate
 *
 * @example
 * ```tsx
 * <OtpInput.Root maxLength={6}>
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={0} />
 *     <OtpInput.Slot index={1} />
 *     <OtpInput.Slot index={2} />
 *   </OtpInput.Group>
 *   <OtpInput.Separator />
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={3} />
 *     <OtpInput.Slot index={4} />
 *     <OtpInput.Slot index={5} />
 *   </OtpInput.Group>
 * </OtpInput.Root>
 * ```
 */
// Why no asChild: the slot renders its character, its active state, and the
// caret into a fixed structure, and a swapped element would lose the caret and
// the active ring.
const OtpInputSlotImpl = ({
	"data-slot": dataSlot,
	className,
	index,
	ref,
	...props
}: OtpInputSlotProps) => {
	const context = useContext(OtpInputContext);
	invariant(context != null, "OtpInput.Slot must be rendered inside OtpInput.Root.");
	const char = context.value[index];
	const isActive = isSlotActive({ selection: context.selection, index });

	return (
		<div
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "otp-input-slot")}
			data-highlighted={isActive ? "" : undefined}
			className={cx(
				// Why: a slot is 40px square, and it shrinks to fit a narrow container. Below
				// 32px wide it stops at 32px tall, so the box never reads as a thin bar. A slot
				// that a class widens stays 40px tall.
				"border-form bg-form text-strong relative flex aspect-square max-h-10 min-h-8 w-10 min-w-6 items-center justify-center border-y border-e text-sm shadow-sm outline-hidden transition-all duration-150 ease-out",
				"first:rounded-s-md first:border-s last:rounded-e-md",
				// When this slot is immediately followed by the caret
				// slot, hide our `border-e` so the active slot's
				// `border-s` is the only line at the boundary. Without
				// this, the two adjacent 1px borders read as a doubled
				// edge. We use an arbitrary `&:has(+ ...)` variant
				// because Tailwind's `has-[...]` shorthand doesn't
				// parse the nested bracketed attribute selector here.
				// oxlint-disable-next-line mantle/no-structural-combinator -- Why: the sibling test reads the next slot of one short code, and it styles one slot.
				"[&:has(+[data-highlighted])]:group-data-[otp-state=caret]/otp:border-e-transparent",
				// Per-slot ring renders only in `caret` state (single
				// active slot). When more than one slot is active, the
				// surrounding `OtpInput.Group` draws a single ring
				// around the whole group (see Group's `:has()` rule).
				// We also recolor the slot's own borders to accent and
				// fill in `border-s` (groups normally only render
				// `border-s` on `:first-child`), so the slot reads as
				// one cohesive highlighted box rather than a ring with
				// a gray box inside.
				"data-highlighted:group-data-[otp-state=caret]/otp:border-accent-600",
				"data-highlighted:group-data-[otp-state=caret]/otp:border-s",
				"data-highlighted:group-data-[otp-state=caret]/otp:ring-focus-accent",
				"data-highlighted:group-data-[otp-state=caret]/otp:z-20",
				"data-highlighted:group-data-[otp-state=caret]/otp:ring-4",
				// Select-all: tint *every* border on the slot accent.
				// Tinting only the outside edges leaves the internal
				// vertical divider (gray `border-e`) meeting the
				// accent top/bottom borders at the corner, producing a
				// visible 1px miter spike. Coloring all borders the
				// same accent-600 hue removes the spike while still
				// keeping the slot grid readable at full opacity.
				"group-data-[otp-state=all]/otp:border-accent-600",
				// Validation overrides. Only the *outer* edges of the
				// group are tinted (top + bottom on every slot, the start
				// edge of the first slot, the end edge of the last slot) so adjacent
				// slots still join with a neutral divider. This matches how
				// `Input` tints the container border, not the internal
				// elements. The all-state and caret-active overrides
				// still recolor every border so a fully-active slot or
				// select-all reads as a solid tinted box. `OtpInput.Root`
				// sets `--otp-validation-{border,ring}` per validation
				// value, so a single set of classes covers
				// error/success/warning.
				"group-data-validation/otp:border-y-(--otp-validation-border)",
				"group-data-validation/otp:first:border-s-(--otp-validation-border)",
				"group-data-validation/otp:last:border-e-(--otp-validation-border)",
				"group-data-validation/otp:data-highlighted:group-data-[otp-state=caret]/otp:border-(--otp-validation-border)",
				"group-data-validation/otp:data-highlighted:group-data-[otp-state=caret]/otp:ring-(--otp-validation-ring)",
				"group-data-validation/otp:group-data-[otp-state=all]/otp:border-(--otp-validation-border)",
				className,
			)}
			{...props}
			// Why after the spread: a wider props object can still carry `translate`
			// past the type, and a translated passcode character is wrong at every
			// call site.
			translate="no"
		>
			{char}
			{/* Why the length check: after a reset, the slots read the empty value one commit
			before the selection collapses, so only the insertion slot may draw a caret. */}
			{isActive && index === context.value.length && (
				// The input's own caret is hidden, so the slot draws one like it: 1px of the
				// text color. Why an empty inline span with a border: its box is the font's
				// content area, which is the height a native caret takes. Why `absolute`: an
				// empty slot keeps its height when the caret mounts; the flex box still centers it.
				<span aria-hidden className="absolute motion-safe:animate-caret-blink">
					<span className="border-s border-current" />
				</span>
			)}
		</div>
	);
};

type OtpInputSeparatorProps = ComponentProps<"div"> &
	WithAsChild & {
		/**
		 * If `true`, the separator renders with `role="separator"` so assistive
		 * tech announces it as a divider between OTP groups.
		 * If `false`, the separator is purely decorative and is removed from
		 * the accessibility tree. Prefer `false` inside an OTP control where the
		 * minus icon is visual chrome between slot groups.
		 *
		 * @default false
		 */
		semantic?: boolean;
	} & WithDataSlot;

/**
 * A visual separator between two `OtpInput.Group` segments. Renders a minus
 * icon by default; pass `children` to override the visual.
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 *
 * @example
 * ```tsx
 * <OtpInput.Root maxLength={6}>
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={0} />
 *     <OtpInput.Slot index={1} />
 *     <OtpInput.Slot index={2} />
 *   </OtpInput.Group>
 *   <OtpInput.Separator />
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={3} />
 *     <OtpInput.Slot index={4} />
 *     <OtpInput.Slot index={5} />
 *   </OtpInput.Group>
 * </OtpInput.Root>
 * ```
 */
const Separator = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	ref,
	semantic = false,
	...props
}: OtpInputSeparatorProps) => {
	const Comp = asChild ? AsChildSlot : "div";
	const semanticProps = semantic ? { role: "separator" } : { "aria-hidden": true, role: "none" };

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "otp-input-separator")}
			className={cx("text-separator flex items-center", className)}
			{...semanticProps}
			{...props}
		>
			{children ?? <MinusBoldIcon />}
		</Comp>
	);
};

export {
	//,
	Root,
	Group,
	OtpInputSlotImpl,
	Separator,
};
