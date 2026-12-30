"use client";

import { CaretDownIcon } from "@ngrok/mantle-icons/CaretDown";
import { XIcon } from "@ngrok/mantle-icons/X";
import type { ComponentProps, ReactNode } from "react";
import {
	cloneElement,
	createContext,
	isValidElement,
	memo,
	use,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { composeHandlers, disabledItemGuard } from "../../behaviors/compose-handlers.js";
import type { ListFilter } from "../../behaviors/list-filter.js";
import { useComboboxInput } from "../../behaviors/use-combobox.js";
import {
	childId,
	getOptions,
	optionButtonProps,
	useOption,
	useOptionListbox,
} from "../../behaviors/use-listbox.js";
import type { ItemListbox, OptionListbox } from "../../behaviors/use-listbox.js";

/** The props that `Item` gives its memoized body. */
type ItemBodyProps = { listbox: OptionListbox; selected: boolean };
import { useListFilter } from "../../behaviors/use-list-filter.js";
import { usePopup } from "../../behaviors/use-popup.js";
import { useSearchSelect } from "../../behaviors/use-search-select.js";
import type {
	SearchSelectBehavior,
	UseSearchSelectProps,
} from "../../behaviors/use-search-select.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useCallbackRef } from "../../hooks/use-callback-ref.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { observeScrollEdges } from "../../utils/scroll-edges.js";
import { shownText } from "../../utils/shown-text.js";
import { FieldControlContext } from "../field/field-context.js";
import { parseValidation } from "../field/validation.js";
import type { AriaInvalid } from "../field/validation.js";
import type { WithValidation } from "../field/validation.js";
import { useFieldValidation } from "../field/validation-context.js";
import { Separator } from "../separator/separator.js";
import { Slot, SlotLabel, useSlotContent, useSlotHost } from "../slot/slot.js";

type SearchSelectContextValue = SearchSelectBehavior &
	Pick<SearchSelectProps, "disabled" | "filter" | "form" | "required" | "shouldFilter"> & {
		/** The box that holds the input, which the list opens under. */
		triggerRef: { current: HTMLElement | null };
	};

const SearchSelectContext = createContext<SearchSelectContextValue | null>(null);

/** The invalid state that `SearchSelect.Trigger` resolves, for the input it holds. */
const TriggerAriaInvalidContext = createContext<AriaInvalid>(undefined);

/**
 * The part of the listbox that each item reads. Why its own context: the root's
 * context changes on each keystroke, and an item must not render again for it.
 */
const ItemListboxContext = createContext<ItemListbox | null>(null);

/**
 * Sets the root's text for the picked item from the text it shows, for an item in a component of
 * your own, which the walk cannot read. Stable, so a keystroke renders no item.
 */
const RelabelContext = createContext<(value: string, label: string) => void>(() => {});

const useItemListbox = (): ItemListbox => {
	const listbox = use(ItemListboxContext);
	if (listbox == null) {
		throw new Error("SearchSelect parts must be rendered inside SearchSelect.Root.");
	}
	return listbox;
};

const useSearchSelectContext = (): SearchSelectContextValue => {
	const context = use(SearchSelectContext);
	if (context == null) {
		throw new Error("SearchSelect parts must be rendered inside SearchSelect.Root.");
	}
	return context;
};

/**
 * The element after the listbox in the popup, where `SearchSelect.Empty` renders.
 * Why outside the listbox: a listbox holds only options and groups.
 */
const EmptyHostContext = createContext<HTMLElement | null>(null);

/** The `id` of the closest `SearchSelect.Group`'s label. */
const GroupLabelContext = createContext<string | undefined>(undefined);

const isNodeList = (node: ReactNode): node is readonly ReactNode[] => Array.isArray(node);

/** The text that the elements in `node` show, without their `hidden` and `aria-hidden` parts. */
const nodeText = (node: ReactNode): string => {
	if (typeof node === "string" || typeof node === "number") {
		return String(node);
	}
	if (isNodeList(node)) {
		return node.map(nodeText).join("");
	}
	if (
		!isValidElement<{ children?: ReactNode; hidden?: unknown; "aria-hidden"?: unknown }>(node) ||
		Boolean(node.props.hidden) ||
		String(node.props["aria-hidden"]) === "true"
	) {
		return "";
	}
	return nodeText(node.props.children);
};

/**
 * Walks an element tree for the `SearchSelect.Item` with `value` and returns
 * the text it shows. It reads the elements that the caller wrote, so it works
 * on the server, and it misses an item that a component of your own renders.
 */
const findItemText = (node: ReactNode, value: string): string | undefined => {
	if (isNodeList(node)) {
		for (const child of node) {
			const found = findItemText(child, value);
			if (found != null) {
				return found;
			}
		}
		return undefined;
	}
	if (!isValidElement<{ children?: ReactNode; textValue?: string; value?: string }>(node)) {
		return undefined;
	}
	const { children } = node.props;
	if (node.type === Item && node.props.value === value) {
		// Why no value fallback: the text a pick reads from the DOM must win over the ID.
		return node.props.textValue ?? (nodeText(children).replace(/\s+/g, " ").trim() || undefined);
	}
	return findItemText(children, value);
};

type SearchSelectProps = Omit<UseSearchSelectProps, "textFor"> & {
	children?: ReactNode;
	/** The name the picked value submits under with its form. The typed text does not submit. */
	name?: string;
	/** The `id` of the form the picked value submits with, when it is not an ancestor. */
	form?: string;
	/** Whether a pick is required before the form submits. */
	required?: boolean;
	/** Whether the search select is disabled. Its input takes no input, and the pick does not submit. */
	disabled?: boolean;
	/**
	 * Scores an item for the typed text: 0 hides it, and a larger number matches better.
	 * The default matches each word of the text anywhere in the item's text or `keywords`,
	 * with no regard to case or accents.
	 */
	filter?: ListFilter;
	/**
	 * Whether the list hides the items that do not match the typed text. Pass `false`
	 * to render only the items you want, such as the results of a server search.
	 * @default true
	 */
	shouldFilter?: boolean;
};

/**
 * The outermost part of a search select. It holds the pick, the typed text, and the open state.
 *
 * `SearchSelect.Content` is a `popover="manual"` element in the top layer, so it paints
 * above the page and every overlay. It renders in place, `hidden` while the
 * list is closed, so the server HTML holds each option.
 *
 * When composing with `Field.Item`, wrap `SearchSelect.Root` in `Field.Control`.
 * The field's `id`, description, and errors reach `SearchSelect.Input`, and its
 * `name` reaches the hidden input that submits the pick.
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectroot
 *
 * @example
 * ```tsx
 * <SearchSelect.Root name="vault">
 *   <SearchSelect.Trigger>
 *     <SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
 *   </SearchSelect.Trigger>
 *   <SearchSelect.Content>
 *     <SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
 *   </SearchSelect.Content>
 * </SearchSelect.Root>
 * ```
 */
const Root = ({
	children,
	name,
	form,
	required,
	disabled,
	filter,
	shouldFilter,
	value,
	defaultValue,
	onValueChange,
	open,
	defaultOpen,
	onOpenChange,
}: SearchSelectProps) => {
	const searchSelect = useSearchSelect({
		value,
		defaultValue,
		onValueChange,
		open,
		defaultOpen,
		onOpenChange,
		textFor: (item) => findItemText(children, item),
	});
	const triggerRef = useRef<HTMLElement | null>(null);
	const contextValue = useMemo(
		() => ({ ...searchSelect, disabled, filter, form, required, shouldFilter, triggerRef }),
		[searchSelect, disabled, filter, form, required, shouldFilter, triggerRef],
	);
	const itemListbox = useOptionListbox(searchSelect.listbox, { disabled });
	const relabel = useCallbackRef(searchSelect.relabel);
	return (
		<SearchSelectContext value={contextValue}>
			<ItemListboxContext value={itemListbox}>
				<RelabelContext value={relabel}>{children}</RelabelContext>
			</ItemListboxContext>
			{/* Why not type="hidden": a hidden input skips `required`. */}
			{(name != null || required) && (
				<input
					aria-hidden
					tabIndex={-1}
					className="sr-only"
					name={name}
					form={form}
					required={required}
					disabled={disabled}
					value={searchSelect.value}
					onChange={(event) => {
						// Why: autofill can write any text, and only a listed, enabled item can be the pick.
						const next = event.target.value;
						const option = getOptions(searchSelect.listbox.ref.current).find(
							(each) => each.dataset.value === next,
						);
						if (option != null) {
							searchSelect.listbox.select(next);
						}
					}}
					// Why: a failed `required` check focuses this input, and the user must land on the visible one.
					onFocus={() => searchSelect.inputRef.current?.focus()}
				/>
			)}
		</SearchSelectContext>
	);
};

type SearchSelectTriggerProps = ComponentProps<"div"> & WithAsChild & WithValidation & WithDataSlot;

/**
 * The field box around `SearchSelect.Input` and `SearchSelect.Clear`. It draws
 * the border, the focus ring, and the chevron, and the list opens under it. A
 * press on the box outside its controls focuses the input and opens or closes
 * the list. It is `role="presentation"`: the input carries the semantics.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-trigger"` | On the box. |
 * | `data-slot` | `"search-select-trigger-label"` | On the `display: contents` `<span>` wrapping `children`. Not with `asChild`. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | The resolved `validation`. Omitted when unset. |
 * | `data-disabled` | present when disabled | Presence-only. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselecttrigger
 *
 * @example
 * ```tsx
 * <SearchSelect.Trigger>
 *   <SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
 *   <SearchSelect.Clear />
 * </SearchSelect.Trigger>
 * ```
 */
const Trigger = ({
	"aria-invalid": _ariaInvalid,
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	onMouseDown,
	ref,
	validation: _validation,
	...props
}: SearchSelectTriggerProps) => {
	const { disabled, toggle, triggerRef } = useSearchSelectContext();
	const composedRef = useComposedRefs(ref, triggerRef);
	const fieldControl = use(FieldControlContext);
	const fieldValidation = useFieldValidation();
	const { ariaInvalid, validation } = parseValidation({
		"aria-invalid": _ariaInvalid ?? fieldControl?.["aria-invalid"],
		validation: _validation ?? fieldValidation,
	});
	const Component = asChild ? Slot : "div";
	return (
		<TriggerAriaInvalidContext value={ariaInvalid}>
			<Component
				{...props}
				ref={composedRef}
				// Why presentation: the handler only forwards a press to the input, which carries the semantics.
				role="presentation"
				data-slot={joinDataSlot(dataSlot, "search-select-trigger")}
				data-validation={validation || undefined}
				data-disabled={disabled ? "" : undefined}
				className={cx(
					"bg-form border-form text-strong flex h-9 w-full cursor-text items-center gap-1 rounded-md border ps-3 pe-1.5 font-sans text-sm",
					"hover:border-neutral-400 data-disabled:pointer-events-none data-disabled:opacity-50",
					"has-focus-within:focus-ring has-aria-expanded:focus-ring has-focus-within:border-accent-600 has-aria-expanded:border-accent-600",
					"data-[validation=success]:border-success-600 data-[validation=success]:has-focus-within:ring-focus-success",
					"data-[validation=warning]:border-warning-600 data-[validation=warning]:has-focus-within:ring-focus-warning",
					"data-[validation=error]:border-danger-600 data-[validation=error]:has-focus-within:ring-focus-danger motion-safe:data-[validation=error]:animate-shake",
					className,
				)}
				onMouseDown={composeHandlers(onMouseDown, (event) => {
					// Why: a press on the box, the chevron, or its padding acts as a press on a native select.
					if (
						event.button !== 0 ||
						(event.target instanceof Element && event.target.closest("input, button"))
					) {
						return;
					}
					event.preventDefault();
					toggle();
				})}
			>
				{asChild ? (
					children
				) : (
					<>
						{/* Why a label span: a translation engine can move text beside the caret, and React then throws on a swap. */}
						<SlotLabel data-slot="search-select-trigger-label" className="contents">
							{children}
						</SlotLabel>
						<CaretDownIcon aria-hidden className="text-muted size-4 shrink-0" />
					</>
				)}
			</Component>
		</TriggerAriaInvalidContext>
	);
};

type SearchSelectInputProps = Omit<
	ComponentProps<"input">,
	"value" | "defaultValue" | "autoComplete" | "name"
> &
	WithDataSlot;

/**
 * The text input of a search select. While the list is closed, it shows the
 * picked item's text. A click or a Tab into it opens the list, which
 * highlights the picked item, and typing filters the list. The typed text
 * never becomes the value: Escape, or focus that leaves with no pick, shows
 * the picked text again. Backspace in an empty input removes the pick.
 *
 * While the list is open after a pick, `placeholder` shows the picked text.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-input"` | On the input. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectinput
 *
 * @example
 * ```tsx
 * <SearchSelect.Trigger>
 *   <SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
 * </SearchSelect.Trigger>
 * ```
 */
const Input = ({
	className,
	"data-slot": dataSlot,
	disabled,
	onBlur,
	onChange,
	onClick,
	onFocus,
	onKeyDown,
	onKeyDownCapture,
	onKeyUp,
	placeholder,
	ref,
	...props
}: SearchSelectInputProps) => {
	const searchSelect = useSearchSelectContext();
	const { clear, label, open, value } = searchSelect;
	const inputProps = useComboboxInput(searchSelect, { highlight: "selected" });
	const fieldControl = use(FieldControlContext);
	const triggerAriaInvalid = use(TriggerAriaInvalidContext);
	const composedRef = useComposedRefs(ref, inputProps.ref, (input: HTMLInputElement | null) => {
		// Why a ref callback: a form reset returns the pick to its default, and the listener lives as long as the input.
		const owner =
			searchSelect.form == null
				? input?.form
				: input?.ownerDocument.getElementById(searchSelect.form);
		if (!(owner instanceof HTMLFormElement)) {
			return;
		}
		// Why a task, not a microtask: a trusted click runs microtasks between listeners, before
		// the `onReset` that React runs at the root, which can cancel the reset.
		const onReset = (event: Event) => {
			setTimeout(() => {
				if (!event.defaultPrevented) {
					searchSelect.reset();
				}
			});
		};
		owner.addEventListener("reset", onReset);
		return () => owner.removeEventListener("reset", onReset);
	});
	return (
		<input
			{...props}
			{...(fieldControl != null && {
				"aria-describedby": fieldControl["aria-describedby"],
				"aria-errormessage": fieldControl["aria-errormessage"],
				id: fieldControl.id,
			})}
			{...inputProps}
			// Why from the trigger: it resolves `validation` and the field's state, as MultiSelect does.
			aria-invalid={props["aria-invalid"] ?? triggerAriaInvalid ?? fieldControl?.["aria-invalid"]}
			// Why: the form input that holds `required` is hidden, so the combobox must say it.
			aria-required={props["aria-required"] ?? (searchSelect.required || undefined)}
			ref={composedRef}
			// Why a disabled root wins: its form input does not submit, so the field must not look usable.
			disabled={searchSelect.disabled || disabled}
			placeholder={open && label !== "" ? label : placeholder}
			data-slot={joinDataSlot(dataSlot, "search-select-input")}
			className={cx(
				"pointer-coarse:text-base min-w-0 flex-1 truncate border-0 bg-transparent text-sm outline-hidden placeholder:text-placeholder",
				className,
			)}
			onBlur={composeHandlers(onBlur, inputProps.onBlur)}
			onChange={composeHandlers(onChange, inputProps.onChange)}
			onClick={composeHandlers(onClick, inputProps.onClick)}
			onKeyUp={composeHandlers(onKeyUp, inputProps.onKeyUp)}
			onFocus={(event) => {
				onFocus?.(event);
				inputProps.onFocus();
			}}
			onKeyDownCapture={(event) => {
				onKeyDownCapture?.(event);
				inputProps.onKeyDownCapture();
			}}
			onKeyDown={composeHandlers(onKeyDown, (event) => {
				if (
					event.key === "Backspace" &&
					!event.nativeEvent.isComposing &&
					event.currentTarget.value === "" &&
					value !== ""
				) {
					clear();
					return;
				}
				inputProps.onKeyDown(event);
			})}
		/>
	);
};

type SearchSelectClearProps = ComponentProps<"button"> & WithAsChild & WithDataSlot;

/**
 * A button that removes the pick, so the value is `""`. It renders only while
 * there is a pick, and focus stays on the input. It is no Tab stop: Backspace
 * in the empty input does the same. Its children default to an × icon, and its
 * accessible name defaults to "Clear selection".
 *
 * Leave it out of a field that must keep a pick.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-clear"` | On the button. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectclear
 *
 * @example
 * ```tsx
 * <SearchSelect.Trigger>
 *   <SearchSelect.Input aria-label="Vault" />
 *   <SearchSelect.Clear />
 * </SearchSelect.Trigger>
 * ```
 */
const Clear = ({
	"aria-label": ariaLabel = "Clear selection",
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	onClick,
	onMouseDown,
	ref,
	...props
}: SearchSelectClearProps) => {
	const { clear, disabled, value } = useSearchSelectContext();
	if (value === "") {
		return null;
	}
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type="button"
			tabIndex={-1}
			disabled={disabled}
			{...props}
			ref={ref}
			aria-label={ariaLabel}
			data-slot={joinDataSlot(dataSlot, "search-select-clear")}
			className={cx(
				"text-muted hover:text-strong grid size-6 shrink-0 cursor-pointer place-items-center rounded",
				className,
			)}
			// Why: a press keeps focus on the input, so its blur does not close the list.
			onMouseDown={composeHandlers(onMouseDown, (event) => event.preventDefault())}
			onClick={composeHandlers(onClick, clear)}
		>
			{children ?? <XIcon aria-hidden className="size-3.5" />}
		</Component>
	);
};

type SearchSelectContentProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The popup that holds the items. It opens under `SearchSelect.Trigger` at its
 * width, or above it when the space below is too small. It holds a
 * `role="listbox"`, so its children must be `SearchSelect.Item`,
 * `SearchSelect.Group`, `SearchSelect.Separator`, or `SearchSelect.Empty`.
 *
 * `SearchSelect.Content` is a `popover="manual"` element in the top layer, so it paints
 * above the page and every overlay. It renders in place, `hidden` while the
 * list is closed, so the server HTML holds each option. In a browser with no
 * popover API, it is a fixed box at Tailwind `z-50`.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-content"` | On the listbox. |
 * | `data-mantle-popup` | `""` | On the popup box. An enclosing `Dialog` leaves **Escape** to the popup. |
 * | `data-float-scroll` | `""` | On the listbox. The element that scrolls when the popup is shorter than its content. |
 * | `data-open` | present while open | Presence-only. On the popup box and the listbox. |
 * | `data-side` | `"top"` \| `"bottom"` | On the popup box. The side of the trigger the list opened on. |
 * | `data-overflow-top` | present while scrolled down | Presence-only. On the listbox. |
 * | `data-overflow-bottom` | present while more is below | Presence-only. On the listbox. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectcontent
 *
 * @example
 * ```tsx
 * <SearchSelect.Content>
 *   <SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
 *   <SearchSelect.Empty>No vaults match</SearchSelect.Empty>
 * </SearchSelect.Content>
 * ```
 */
const Content = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: SearchSelectContentProps) => {
	const searchSelect = useSearchSelectContext();
	const { filter, inputRef, listbox, open, query, shouldFilter, triggerRef } = searchSelect;
	// Why no outside press: a press outside blurs the input, which closes the list, and the click still runs.
	const { shown, popupRef } = usePopup({ open, anchorRef: triggerRef, ownerRef: inputRef });
	const filterRef = useListFilter({
		listbox,
		query,
		open,
		filter,
		shouldFilter,
		groups: '[data-slot~="search-select-group"]',
		empty: '[data-slot~="search-select-empty"]',
	});
	const boxRef = useComposedRefs(popupRef, searchSelect.popupRef, filterRef);
	const [emptyHost, setEmptyHost] = useState<HTMLElement | null>(null);
	const listRef = useComposedRefs(ref, listbox.listboxProps.ref, shown ? observeScrollEdges : null);
	const List = asChild ? Slot : "div";
	return (
		<div
			// Why presentation: the box only places the list. The listbox inside carries the semantics.
			role="presentation"
			hidden={!shown}
			ref={boxRef}
			data-slot="search-select-popup"
			data-mantle-popup=""
			data-open={shown ? "" : undefined}
			className={cx(
				"border-popover bg-popover pointer-events-auto fixed inset-auto z-50 m-0 text-inherit max-h-(--available-height) flex flex-col overflow-hidden box-border rounded-md border shadow-md font-sans",
				// It fades and scales in from the `transform-origin` that `usePopup` sets at the trigger.
				"starting:opacity-0 motion-safe:starting:scale-95 transition-[opacity,scale] duration-200 ease-out-strong",
			)}
		>
			{/* Why only while shown: a closed Empty's fields would submit and validate with the form. */}
			<EmptyHostContext value={shown ? emptyHost : null}>
				<List
					{...props}
					{...listbox.listboxProps}
					{...disabledItemGuard(props)}
					onMouseDown={composeHandlers(props.onMouseDown, listbox.listboxProps.onMouseDown)}
					ref={listRef}
					data-float-scroll=""
					data-slot={joinDataSlot(dataSlot, "search-select-content")}
					// Why: an enclosing Dialog reads `data-open` on the `aria-controls` target to leave Escape to this list.
					data-open={shown ? "" : undefined}
					className={cx(
						"relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden scrollbar-none [&::-webkit-scrollbar]:hidden overscroll-y-none min-w-32 scroll-cue-y before:-top-1 after:-bottom-1 scroll-py-6 p-1 between:mbe-px outline-hidden",
						// Why less 2px: the popup's border sits outside the listbox, and the popup matches the anchor.
						"w-[calc(var(--anchor-width)-2px)]",
						className,
					)}
				>
					{children}
				</List>
			</EmptyHostContext>
			<div ref={setEmptyHost} className="contents" />
		</div>
	);
};

type SearchSelectItemProps = Omit<ComponentProps<"div">, "value"> &
	WithAsChild &
	WithDataSlot & {
		/** The value that picking the item sets on `SearchSelect.Root`, such as an ID. */
		value: string;
		/** Whether the item is inert: a click or Enter does not pick it. */
		disabled?: boolean;
		/**
		 * More words that match the item for the built-in filter, such as an ID or an
		 * alias. They do not show.
		 */
		keywords?: string[];
		/**
		 * The text the input shows for the item, and the text the filter matches. Set it
		 * when the children show more than the name, such as a description.
		 * @default the text the children show
		 */
		textValue?: string;
	};

/**
 * The body of an item. Why a memo: an item renders again only when its own
 * props or its selection change, not on each pick in the list.
 */
const ItemBody = memo(function ItemBody({
	listbox,
	selected: isSelected,
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	disabled,
	keywords,
	onClick,
	onPointerMove,
	ref,
	textValue,
	value,
	...props
}: SearchSelectItemProps & ItemBodyProps) {
	const relabel = use(RelabelContext);
	const host = useSlotHost(children, { enabled: asChild });
	const { selected, optionProps } = useOption(listbox, {
		selected: isSelected,
		value,
		disabled,
		textValue,
		id: childId({ asChild, children: host, id: props.id }),
	});
	const elementRef = useRef<HTMLElement | null>(null);
	const composedRef = useComposedRefs(ref, elementRef);
	// Why a layout effect: the text a component of your own renders is in the DOM only after the
	// commit, and a rename of the picked item must show in the closed input in the same paint.
	// Only the picked item runs it, and an item renders only when its pick or its own props change.
	useLayoutEffect(() => {
		const element = elementRef.current;
		if (selected && element != null) {
			relabel(
				value,
				element.dataset.textValue ??
					shownText(element, { hidden: true, ariaHidden: true }).replace(/\s+/g, " ").trim(),
			);
		}
	});
	const renderContent = (inner: ReactNode) => (
		<>
			<SlotLabel data-slot="search-select-item-label" className="contents">
				{inner}
			</SlotLabel>
			{selected && (
				<span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
					<svg
						aria-hidden
						data-slot="icon svg-only"
						viewBox="0 0 256 256"
						fill="currentColor"
						className="size-4 shrink-0 text-accent-600"
					>
						<path d="M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z" />
					</svg>
				</span>
			)}
		</>
	);
	const slotted = useSlotContent(children, renderContent, {
		enabled: asChild,
		followAsChild: true,
	});
	const Component = asChild ? Slot : "div";
	return (
		<Component
			{...props}
			{...optionProps}
			{...optionButtonProps({ asChild, children: host })}
			// Why: in the APG combobox pattern, the highlighted option is the selected one, and the open list writes the attribute.
			aria-selected={undefined}
			data-selected={selected ? "" : undefined}
			data-keywords={keywords?.join("\n")}
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "search-select-item")}
			onClick={composeHandlers(onClick, optionProps.onClick)}
			onPointerMove={composeHandlers(onPointerMove, optionProps.onPointerMove)}
			className={cx(
				"relative flex w-full cursor-pointer select-none items-center gap-2 rounded-md py-1.5 ps-2 pe-8 text-strong text-sm outline-hidden",
				"data-highlighted:bg-active-menu-item data-selected:bg-selected-menu-item data-highlighted:data-selected:bg-active-selected-menu-item",
				"aria-disabled:pointer-events-none aria-disabled:opacity-50",
				className,
			)}
		>
			{asChild ? slotted : renderContent(children)}
		</Component>
	);
});

/**
 * One item of a search select. The picked item shows a check at its end.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-item"` | On the option element. |
 * | `data-slot` | `"search-select-item-label"` | On the `display: contents` `<span>` wrapping `children`. |
 * | `data-value` | the `value` prop | The option's value. |
 * | `data-keywords` | the `keywords` prop, one per line | Set only with `keywords`. The built-in filter reads it. |
 * | `data-filter-hidden` | present while the filter hides the item | Presence-only. Set with `hidden` by the built-in filter, so a `hidden` that you set stays. |
 * | `data-text-value` | the `textValue` prop | Set only with `textValue`. |
 * | `data-highlighted` | present when highlighted | Presence-only. The item under the pointer or the keyboard focus. |
 * | `data-selected` | present when picked | Presence-only. The item's value is the root's value. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectitem
 *
 * @example
 * ```tsx
 * <SearchSelect.Item value="v1" keywords={["vault_1"]}>
 *   prod-deploy-keys
 * </SearchSelect.Item>
 * ```
 */
const Item = (props: SearchSelectItemProps) => {
	const { listbox, selected } = useItemListbox();
	return <ItemBody {...props} listbox={listbox} selected={selected.has(props.value)} />;
};

type SearchSelectGroupProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * A group of related items. Pair it with `SearchSelect.GroupLabel`, which
 * gives the group its accessible name. The built-in filter hides a group with
 * no match.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-group"` | On the group element. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectgroup
 *
 * @example
 * ```tsx
 * <SearchSelect.Group>
 *   <SearchSelect.GroupLabel>Production</SearchSelect.GroupLabel>
 *   <SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
 * </SearchSelect.Group>
 * ```
 */
const Group = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: SearchSelectGroupProps) => {
	const labelId = useId();
	const Component = asChild ? Slot : "div";
	return (
		<GroupLabelContext value={labelId}>
			<Component
				role="group"
				aria-labelledby={labelId}
				{...props}
				ref={ref}
				data-slot={joinDataSlot(dataSlot, "search-select-group")}
				className={cx("between:mbe-px", className)}
			>
				{children}
			</Component>
		</GroupLabelContext>
	);
};

type SearchSelectGroupLabelProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The label of a `SearchSelect.Group`. The keyboard skips it.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-group-label"` | On the label element. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectgrouplabel
 *
 * @example
 * ```tsx
 * <SearchSelect.GroupLabel>Production</SearchSelect.GroupLabel>
 * ```
 */
const GroupLabel = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: SearchSelectGroupLabelProps) => {
	const Component = asChild ? Slot : "div";
	const id = use(GroupLabelContext);
	return (
		<Component
			{...props}
			// Why after the props: `SearchSelect.Group` names itself with this id.
			id={id}
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "search-select-group-label")}
			className={cx("text-muted px-2 py-1 text-xs font-medium", className)}
		>
			{/* Why: an `asChild` host's own id wins in `Slot`, so the host takes the group's id. */}
			{asChild && isValidElement<{ id?: string }>(children)
				? cloneElement(children, { id })
				: children}
		</Component>
	);
};

/**
 * A line between items or groups.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-separator"` | On the separator. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectseparator
 *
 * @example
 * ```tsx
 * <SearchSelect.Separator />
 * ```
 */
const SearchSelectSeparatorComponent = ({
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "search-select-separator")}
		className={cx("-mx-1.25 my-1 w-auto", className)}
		{...props}
	/>
);

type SearchSelectEmptyProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * A message that shows only while no item in the open list shows, such as
 * when no item matches the typed text. It shows and hides by itself.
 *
 * It holds text and icons. Put no form control in it: one submits and
 * validates with the form while a match hides it.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-select-empty"` | On the message element. |
 *
 * @see https://mantle.ngrok.com/components/forms/search-select#searchselectempty
 *
 * @example
 * ```tsx
 * <SearchSelect.Empty>No vaults match</SearchSelect.Empty>
 * ```
 */
const Empty = ({
	asChild = false,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: SearchSelectEmptyProps) => {
	const host = use(EmptyHostContext);
	const Component = asChild ? Slot : "div";
	return (
		host != null &&
		createPortal(
			<Component
				{...props}
				ref={ref}
				data-slot={joinDataSlot(dataSlot, "search-select-empty")}
				className={cx("text-muted px-2 py-6 text-center text-sm", className)}
			/>,
			host,
		)
	);
};

export {
	//,
	Root,
	Trigger,
	Input,
	Clear,
	Content,
	Item,
	Group,
	GroupLabel,
	SearchSelectSeparatorComponent,
	Empty,
};
export type {
	//,
	SearchSelectClearProps,
	SearchSelectContentProps,
	SearchSelectEmptyProps,
	SearchSelectGroupLabelProps,
	SearchSelectGroupProps,
	SearchSelectInputProps,
	SearchSelectItemProps,
	SearchSelectProps,
	SearchSelectTriggerProps,
};
