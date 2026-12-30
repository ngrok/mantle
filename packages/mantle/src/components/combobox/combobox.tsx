"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, isValidElement, memo, use, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { composeHandlers, disabledItemGuard } from "../../behaviors/compose-handlers.js";
import { useCombobox, useComboboxInput, useComboboxPopup } from "../../behaviors/use-combobox.js";
import type { UseComboboxProps } from "../../behaviors/use-combobox.js";
import type { ListFilter } from "../../behaviors/list-filter.js";
import {
	childId,
	optionButtonProps,
	useOption,
	useOptionListbox,
} from "../../behaviors/use-listbox.js";
import type { ItemListbox, OptionListbox } from "../../behaviors/use-listbox.js";

/** The props that `Item` gives its memoized body. */
type ItemBodyProps = { listbox: OptionListbox; selected: boolean };
import { useListFilter } from "../../behaviors/use-list-filter.js";
import { usePopup } from "../../behaviors/use-popup.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import { observeScrollEdges } from "../../utils/scroll-edges.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { parseValidation } from "../field/validation.js";
import { useFieldValidation } from "../field/validation-context.js";
import type { WithValidation } from "../field/validation.js";
import { ItemIcon } from "../icon/item-icon.js";
import { Separator } from "../separator/separator.js";
import { Slot } from "../slot/index.js";
import { OptionSlot } from "../slot/option-slot.js";
import { SlotLabel, useSlotContent } from "../slot/slot.js";
import type { OptionRender } from "../slot/option-slot.js";

const ComboboxContext = createContext<ComboboxContextValue | null>(null);

type ComboboxContextValue = ReturnType<typeof useCombobox> &
	Pick<ComboboxProps, "name" | "form" | "disabled" | "filter" | "shouldFilter">;

/**
 * The part of the listbox that each item reads. Why its own context: the root's
 * context changes on each keystroke, and an item must not render again for it.
 */
const ItemListboxContext = createContext<ItemListbox | null>(null);

const useItemListbox = (): ItemListbox => {
	const listbox = use(ItemListboxContext);
	if (listbox == null) {
		throw new Error("Combobox parts must be rendered inside Combobox.Root.");
	}
	return listbox;
};

const useComboboxContext = (): ComboboxContextValue => {
	const context = use(ComboboxContext);
	if (context == null) {
		throw new Error("Combobox parts must be rendered inside Combobox.Root.");
	}
	return context;
};

/** The value of the closest `Combobox.Item`, for `Combobox.ItemValue`. */
const ItemValueContext = createContext<string | undefined>(undefined);

/** The `id` of the closest `Combobox.Group`'s label. */
const GroupLabelContext = createContext<string | undefined>(undefined);

/** The element after the listbox in the open popup, where `Combobox.ContentFooter` renders. */
const FooterHostContext = createContext<HTMLElement | null>(null);

/**
 * The element after the listbox in the popup, where `Empty` renders.
 * Why outside the listbox: a listbox holds only options and groups.
 */
const EmptyHostContext = createContext<HTMLElement | null>(null);

type ComboboxProps = Omit<UseComboboxProps, "textFor"> & {
	children?: ReactNode;
	/**
	 * The name the picked value submits under with its form. The text in
	 * `Combobox.Input` does not submit.
	 */
	name?: string;
	/** The `id` of the form the picked value submits with, when it is not an ancestor. */
	form?: string;
	/** Whether a pick is required before the form submits. */
	required?: boolean;
	/** Whether the combobox is disabled. Its input takes no input, and the pick does not submit. */
	disabled?: boolean;
	/**
	 * Scores an item for the input text: 0 hides it, and a larger number matches better.
	 * The default matches each word of the text anywhere in the item's text or `keywords`,
	 * with no regard to case or accents.
	 */
	filter?: ListFilter;
	/**
	 * Whether the list hides the items that do not match the input text. Pass `false`
	 * to render only the items you want, such as the results of a server search.
	 * @default true
	 */
	shouldFilter?: boolean;
};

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
 * Walks an element tree for the `Combobox.Item` with `value` and returns the
 * text its children show, on one line, else `value`. It reads the elements
 * that the caller wrote, so it works on the server. It misses an item that a
 * component of your own renders, and a component with no `children` prop,
 * such as `Combobox.ItemValue` or an icon, shows no text.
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
	if (!isValidElement<{ children?: ReactNode | OptionRender; value?: string }>(node)) {
		return undefined;
	}
	const { children } = node.props;
	if (node.type === Item && node.props.value === value) {
		const text = typeof children === "function" ? "" : nodeText(children);
		return text.replace(/\s+/g, " ").trim() || value;
	}
	return typeof children === "function" ? undefined : findItemText(children, value);
};

/**
 * The outermost part of a combobox. It holds the query text, the open state, and the selection.
 *
 * Use Combobox for a list of options where the user types to filter: large static lists,
 * async/server-side data, or any single-select where search is helpful. For very small
 * finite lists with no filtering, prefer Select. For multi-selection, prefer MultiSelect.
 *
 * `Combobox.Content` is a `popover="manual"` element in the top layer, so it paints
 * above the page and every overlay. It renders in place, `hidden` while the
 * list is closed, so the server HTML holds each option. In a browser with no
 * popover API, it is a fixed box at Tailwind `z-50`.
 *
 * The list opens on each keystroke. While it is open, Enter in `Combobox.Input`
 * never submits a parent form. If you render `Combobox.Content` conditionally, control `open`
 * and `onOpenChange` with the same condition, so the open state matches what the user sees.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxroot
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *     <Combobox.Item value="Banana" />
 *   </Combobox.Content>
 * </Combobox.Root>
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
	...props
}: ComboboxProps) => {
	const combobox = useCombobox({ ...props, textFor: (value) => findItemText(children, value) });
	const contextValue = useMemo(
		() => ({ ...combobox, name, form, disabled, filter, shouldFilter }),
		[combobox, name, form, disabled, filter, shouldFilter],
	);
	const itemListbox = useOptionListbox(combobox.listbox, { disabled });
	return (
		<ComboboxContext value={contextValue}>
			<ItemListboxContext value={itemListbox}>{children}</ItemListboxContext>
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
					value={combobox.value ?? ""}
					onChange={(event) => combobox.setValue(event.target.value)}
					// Why: a failed `required` check focuses this input, and the user
					// must land on the visible one.
					onFocus={() => combobox.inputRef.current?.focus()}
				/>
			)}
		</ComboboxContext>
	);
};

type ComboboxInputProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "autoComplete"> &
	WithValidation &
	WithDataSlot & {
		/**
		 * Whether the first option gets the highlight as the text changes, so Enter
		 * picks it. `"always"` also highlights it when the list opens.
		 * @default "always"
		 */
		autoSelect?: boolean | "always";
	};

/**
 * Renders a combobox input element for filtering a list of items.
 *
 * A click or a Tab into the input opens the list. Focus from script does not.
 *
 * When the combobox is open, Enter selects the active option or does nothing. It
 * never submits a parent form. `autoSelect` defaults to `"always"`, so the first
 * matching option is active and Enter replaces the typed text with it. For free-text
 * entry with suggestions, set `autoSelect={false}` and submit in `onKeyDown` when
 * `aria-activedescendant` is not set.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | The resolved `validation`. Omitted when unset. |
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxinput
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" placeholder="Search fruits..." />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Input = ({
	"aria-invalid": _ariaInvalid,
	autoSelect = "always",
	className,
	"data-slot": dataSlot,
	onBlur,
	onChange,
	onClick,
	onFocus,
	onKeyDown,
	onKeyDownCapture,
	onKeyUp,
	ref,
	validation: _validation,
	...props
}: ComboboxInputProps) => {
	const combobox = useComboboxContext();
	const inputProps = useComboboxInput(combobox, { autoSelect });
	const composedRef = useComposedRefs(ref, inputProps.ref, (input: HTMLInputElement | null) => {
		// Why a ref callback: a form reset returns the pick and the text to their
		// defaults, and the listener lives as long as the input. Root's `form`
		// names the form the pick belongs to.
		const owner =
			combobox.form == null ? input?.form : input?.ownerDocument.getElementById(combobox.form);
		if (!(owner instanceof HTMLFormElement)) {
			return;
		}
		owner.addEventListener("reset", combobox.reset);
		return () => owner.removeEventListener("reset", combobox.reset);
	});
	const fieldValidation = useFieldValidation();
	const { ariaInvalid, validation } = parseValidation({
		"aria-invalid": _ariaInvalid,
		validation: _validation ?? fieldValidation,
	});

	return (
		<input
			{...props}
			{...inputProps}
			// Why: with a Root `name`, the pick submits under it, and the typed text must not.
			name={combobox.name == null ? props.name : undefined}
			disabled={props.disabled ?? combobox.disabled}
			aria-invalid={ariaInvalid}
			data-slot={joinDataSlot(dataSlot, "combobox-input")}
			className={cx(
				"pointer-coarse:text-base h-9 text-sm",
				"bg-form relative block w-full rounded-md border px-3 py-2 border-form text-strong font-sans text-ellipsis",
				"placeholder:text-placeholder",
				"aria-disabled:opacity-50 disabled:opacity-50",
				"hover:border-neutral-400",
				"focus:focus-ring aria-expanded:focus-ring",
				"focus:border-accent-600 aria-expanded:border-accent-600",
				"data-[validation=success]:border-success-600 data-[validation=success]:focus:border-success-600 data-[validation=success]:focus:ring-focus-success data-[validation=success]:aria-expanded:border-success-600 data-[validation=success]:aria-expanded:ring-focus-success",
				"data-[validation=warning]:border-warning-600 data-[validation=warning]:focus:border-warning-600 data-[validation=warning]:focus:ring-focus-warning data-[validation=warning]:aria-expanded:border-warning-600 data-[validation=warning]:aria-expanded:ring-focus-warning",
				"data-[validation=error]:border-danger-600 data-[validation=error]:focus:border-danger-600 data-[validation=error]:focus:ring-focus-danger data-[validation=error]:aria-expanded:border-danger-600 data-[validation=error]:aria-expanded:ring-focus-danger motion-safe:data-[validation=error]:animate-shake",
				"autofill:shadow-(--color-blue-50) autofill:bg-blue-50 autofill:[-webkit-text-fill-color:var(--text-color-strong)]", // Autofill styling on the input itself and any children with autofill styling
				className,
			)}
			data-validation={validation || undefined}
			ref={composedRef}
			onBlur={composeHandlers(onBlur, inputProps.onBlur)}
			onChange={composeHandlers(onChange, inputProps.onChange)}
			onClick={composeHandlers(onClick, inputProps.onClick)}
			onKeyDown={composeHandlers(onKeyDown, inputProps.onKeyDown)}
			onKeyUp={composeHandlers(onKeyUp, inputProps.onKeyUp)}
			onFocus={(event) => {
				onFocus?.(event);
				inputProps.onFocus();
			}}
			onKeyDownCapture={(event) => {
				onKeyDownCapture?.(event);
				inputProps.onKeyDownCapture();
			}}
		/>
	);
};

type ComboboxContentProps = ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Whether the popover is as wide as the input. When `false`, it takes the
		 * width of its widest item.
		 * @default true
		 */
		sameWidth?: boolean;
	};

/**
 * Renders a popover that contains combobox content, e.g. Combobox.Items, Combobox.Groups, and Combobox.Separators.
 *
 * `Combobox.Content` is a `popover="manual"` element in the top layer, so it paints
 * above the page and every overlay. It renders in place, `hidden` while the
 * list is closed, so the server HTML holds each option. In a browser with no
 * popover API, it is a fixed box at Tailwind `z-50`.
 *
 * It opens below the input, or above it when the space below is too small.
 *
 * The popover holds a `role="listbox"`, so its children must be `Combobox.Item`,
 * `Combobox.Group`, `Combobox.Separator`, or `Combobox.ContentFooter`. Render an
 * empty-state or "create" row as a `Combobox.Item`: arrow keys skip any other
 * element, and assistive technology does not expect it in a listbox. Give an
 * empty-state row `disabled`, so Enter or a click cannot pick its text. Put a
 * button, a switch, or a link in `Combobox.ContentFooter`, which renders after
 * the listbox and not in it.

 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-mantle-popup` | `""` | On the popover box. An enclosing `Dialog` leaves **Escape** from a footer control to the popup. |
 * | `data-open` | `""` | On the popover box and the listbox while open. An enclosing `Dialog` reads it to leave **Escape** to the list. |
 * | `data-side` | `"top"` \| `"bottom"` | On the popover box. The side of the anchor the popup opened on. |
 * | `data-float-scroll` | `""` | On the listbox. The element that scrolls when the popup is shorter than its content. |
 * | `data-overflow-top` | present while scrolled down | Presence-only. On the listbox. The first item sits past the top edge, so `scroll-cue-y` shows a fade there. |
 * | `data-overflow-bottom` | present while more is below | Presence-only. On the listbox. The last item sits past the bottom edge, so `scroll-cue-y` shows a fade there. |
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxcontent
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content sameWidth={false}>
 *     <Combobox.Item value="Apple" />
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Content = ({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	ref,
	sameWidth = true,
	...props
}: ComboboxContentProps) => {
	const combobox = useComboboxContext();
	const { inputRef, listbox, open, query, filter, shouldFilter } = combobox;
	// Why no outside press: a press outside blurs the input or the footer control, which closes the list, and the click still runs.
	const { shown, popupRef } = usePopup({ open, anchorRef: inputRef, ownerRef: inputRef });
	const { footerRef, ...popupProps } = useComboboxPopup(combobox, { anchorRef: inputRef });
	const [footerHost, setFooterHost] = useState<HTMLElement | null>(null);
	const [emptyHost, setEmptyHost] = useState<HTMLElement | null>(null);
	const hostRef = useComposedRefs(setFooterHost, footerRef);
	const filterRef = useListFilter({
		listbox,
		query,
		open,
		filter,
		shouldFilter,
		groups: '[data-slot~="combobox-group"]',
		empty: '[data-slot~="combobox-empty"]',
	});
	const boxRef = useComposedRefs(popupRef, combobox.popupRef, filterRef);
	const listRef = useComposedRefs(ref, listbox.listboxProps.ref, shown ? observeScrollEdges : null);
	const List = asChild ? Slot : "div";
	return (
		<div
			{...popupProps}
			// Why presentation: the handlers only catch keys and focus from the footer's
			// controls. The listbox inside and the controls carry the semantics.
			role="presentation"
			hidden={!shown}
			ref={boxRef}
			data-slot="combobox-popup"
			data-mantle-popup=""
			data-open={shown ? "" : undefined}
			className={cx(
				"border-popover bg-popover pointer-events-auto fixed inset-auto z-50 m-0 text-inherit max-h-(--available-height) flex flex-col overflow-hidden box-border rounded-md border shadow-md font-sans",
				// It fades and scales in from the `transform-origin` that `usePopup` sets at the input.
				"starting:opacity-0 motion-safe:starting:scale-95 transition-[opacity,scale] duration-200 ease-out-strong",
			)}
		>
			{/* Why only while shown: a closed footer's fields would submit and validate with the form. */}
			<FooterHostContext value={shown ? footerHost : null}>
				{/* Why only while shown: a closed Empty's fields would submit and validate with the form. */}
				<EmptyHostContext value={shown ? emptyHost : null}>
					<List
						{...props}
						{...listbox.listboxProps}
						{...disabledItemGuard(props)}
						onMouseDown={composeHandlers(props.onMouseDown, (event) => {
							// Why: the footer is in this list's React tree, so its presses reach this handler.
							if (event.target instanceof Node && event.currentTarget.contains(event.target)) {
								listbox.listboxProps.onMouseDown(event);
							}
						})}
						ref={listRef}
						data-float-scroll=""
						data-slot={joinDataSlot(dataSlot, "combobox-content")}
						// Why: an enclosing Dialog reads `data-open` on the `aria-controls` target to leave Escape to this list.
						data-open={shown ? "" : undefined}
						className={cx(
							"relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden scrollbar-none [&::-webkit-scrollbar]:hidden overscroll-y-none min-w-32 scroll-cue-y before:-top-1 after:-bottom-1 scroll-py-6 p-1 between:mbe-px outline-hidden",
							// Why less 2px: the popup's border sits outside the listbox, and the popup matches the anchor.
							sameWidth && "w-[calc(var(--anchor-width)-2px)]",
							className,
						)}
					>
						{children}
					</List>
				</EmptyHostContext>
			</FooterHostContext>
			<div ref={setEmptyHost} className="contents" />
			{/* Why a host: the footer's controls must sit outside the listbox, wherever the footer is written. */}
			<div ref={hostRef} className="contents" />
		</div>
	);
};

type ComboboxItemProps = Omit<ComponentProps<"div">, "children" | "value"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * The item's content, which defaults to its `value`. A function renders the
		 * item as the element it returns, with the item's props and `{ highlighted }`:
		 * spread `props` on that element.
		 *
		 * The input is a plain text input, so a pick puts only text in it, never
		 * the content's elements. It writes the text the content shows, without its
		 * `hidden` and `aria-hidden` parts, so filter on that text. A preset `value`
		 * writes it too.
		 *
		 * @default value
		 */
		children?: ReactNode | OptionRender;
		/**
		 * Whether the item is inert.
		 * A disabled item runs no click handler, and an `asChild` link does not navigate.
		 */
		disabled?: boolean;
		/**
		 * An icon to render before the item's text children. A pick writes no
		 * text from it into the input.
		 *
		 * Pass the icon here, not as a child. When `icon` is set, even to
		 * `false`, the item wraps its label in a label span and renders the icon
		 * before it. A falsy `icon` renders no icon. To show an icon only some of
		 * the time, pass `false` when it is hidden, not `undefined`: then the
		 * icon never inserts before bare text that a browser translation engine
		 * has moved.
		 *
		 * The icon gets `size-5`. A size class on the icon element wins, as in
		 * `icon={<GearIcon className="size-4" />}`.
		 *
		 * The icon is one element: an svg, or an image-like element such as an
		 * `Avatar`. It sits in a box one line tall at the top of the row, so it
		 * centers on the first line of a label that wraps. With an icon, the
		 * row's start padding is 0.125rem less, as on `Button`.
		 */
		icon?: ReactNode;
		/**
		 * More words that match the item for the built-in filter, such as an ID or an
		 * alias. They do not show.
		 */
		keywords?: string[];
		/**
		 * The value that picking the item sets on `Combobox.Root`, such as an ID. An
		 * item with no value is static text that the keyboard skips, and the built-in
		 * filter never hides it.
		 */
		value?: string;
	};

/**
 * The body of an item. Why a memo: an item renders again only when its own
 * props or its selection change, not on each pick in the list.
 */
const ItemBody = memo(function ItemBody({
	listbox,
	selected: isSelected,
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	disabled,
	icon,
	keywords,
	onClick,
	onPointerMove,
	ref,
	value,
	...props
}: ComboboxItemProps & ItemBodyProps) {
	// Why only when `icon` is set: an item with no `icon` passes its children through as they are,
	// so a function child or a void element such as `<input>` keeps working under it.
	const hasIcon = icon !== undefined;
	const { selected, optionProps } = useOption(listbox, {
		selected: isSelected,
		value: value ?? "",
		disabled: disabled || value == null,
		id: childId({ asChild, children, id: props.id }),
		// Why: a function child can render text only while highlighted, so a pick
		// writes `value`, as a preset value does.
		textValue: typeof children === "function" ? value : undefined,
	});
	const elementProps = {
		...props,
		...optionProps,
		...optionButtonProps({ asChild, children: children }),
		onClick: composeHandlers(onClick, optionProps.onClick),
		onPointerMove: composeHandlers(onPointerMove, optionProps.onPointerMove),
		// Why: in the APG combobox pattern, the highlighted option is the selected
		// one, and the open list writes the attribute with the highlight.
		"aria-selected": undefined,
		// Why `data-selected`: `aria-selected` follows the highlight, so the picked option needs its own attribute.
		"data-selected": selected ? "" : undefined,
		"data-keywords": keywords?.join("\n"),
		// Why: a row with no `value` is static text, which the filter always shows, unlike `value=""`.
		"data-value": value,
		ref,
		"data-slot": joinDataSlot(dataSlot, "combobox-item"),
		className: cx(
			"cursor-pointer rounded-md px-2 py-1.5 text-strong text-sm flex min-w-0 gap-2 items-center [&_svg]:shrink-0",
			// Why two rules: with `icon` set, a child svg sits in the label span, and a bare `[&>svg]`
			// would beat a size class on the icon. With no `icon`, `[&>svg]` merges with a caller's own.
			hasIcon ? "[&>[data-slot=combobox-item-label]>svg]:size-5" : "[&>svg]:size-5",
			// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text of a row with no icon.
			Boolean(icon) && "ps-1.5",
			"data-highlighted:bg-active-menu-item",
			"aria-disabled:cursor-default aria-disabled:opacity-50",
			className,
		),
	};
	const renderContent = (inner: ReactNode) => (
		<>
			<ItemIcon icon={icon} slot="combobox-item-icon" label={inner} />
			<SlotLabel data-slot="combobox-item-label" className="contents">
				{inner}
			</SlotLabel>
		</>
	);
	const slotted = useSlotContent(
		typeof children === "function" ? undefined : children,
		renderContent,
		{
			enabled: asChild && hasIcon && typeof children !== "function",
			followAsChild: true,
		},
	);
	const withIcon = (inner: ReactNode) => (asChild ? slotted : renderContent(inner ?? value));
	const Component = asChild ? Slot : "div";
	return (
		<ItemValueContext value={value}>
			{typeof children === "function" ? (
				<OptionSlot
					{...elementProps}
					listbox={listbox}
					render={children}
					renderContent={hasIcon ? renderContent : undefined}
					// Why follow: the icon and label are two nodes, so they go into the element a chained host renders.
					followAsChild
				/>
			) : (
				<Component {...elementProps}>
					{hasIcon ? withIcon(children) : (children ?? value)}
				</Component>
			)}
		</ItemValueContext>
	);
});

/**
 * Renders a combobox item inside a Combobox.Content component.
 *
 * **Icons.** Pass the icon through the `icon` prop, not as a child. It renders
 * before the label span, and a size class on the icon element wins.
 *
 * **Structure.** With no `icon`, `children`, else `value`, render as you
 * write them, and an `asChild` or function-child element keeps its own
 * children. When `icon` is set, even to `false`, the label renders inside a
 * `<span data-slot="combobox-item-label">`, and a truthy icon renders before
 * that span. On the `asChild` and function-child paths, both go inside your
 * element, so that element must take children. The span is
 * `display: contents`, so the icon and the label stay flex items of the item
 * and keep its `gap`. An icon you pass as a child of an item with `icon` set
 * is a grandchild, so size it with
 * `[&>[data-slot=combobox-item-label]>svg]:size-4`, not `[&>svg]:size-4`.
 *
 * **Function child.** `(props, { highlighted }) => element` renders the item as
 * the element it returns. Spread `props` on it.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"combobox-item"` | On the item element. |
 * | `data-slot` | `"combobox-item-label"` | Only with `icon`. On the `display: contents` `<span>` wrapping `children`, else `value`, after the icon. |
 * | `data-slot` | `"combobox-item-icon item-icon"` | Only with a truthy `icon`. The box one line tall around the icon, before the label. |
 * | `data-value` | the `value` prop | The option's value. Omitted on a row with no `value`, which the filter always shows. |
 * | `data-keywords` | the `keywords` prop, one per line | Set only with `keywords`. The built-in filter reads it. |
 * | `data-filter-hidden` | present while the filter hides the item | Presence-only. Set with `hidden` by the built-in filter, so a `hidden` that you set stays. |
 * | `data-text-value` | the `value` prop | Set only when `children` is a function. A pick writes this text into the input, and the built-in filter matches it and the shown text. |
 * | `data-highlighted` | present when highlighted | Presence-only. The item under the pointer or the keyboard focus. |
 * | `data-selected` | present when selected | Presence-only. The item's value is the root's value. |
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxitem
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *     <Combobox.Item value="Banana" />
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Item = (props: ComboboxItemProps) => {
	const { listbox, selected } = useItemListbox();
	return <ItemBody {...props} listbox={listbox} selected={selected.has(props.value ?? "")} />;
};

type ComboboxGroupProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * Renders a group for Combobox.Item elements.
 *
 * Optionally, render a Combobox.GroupLabel as a child to label the group.
 *
 * You should only reach for this component when it semantically makes sense to group items together, such as when a label is needed.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxgroup
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Group>
 *       <Combobox.GroupLabel>Fruits</Combobox.GroupLabel>
 *       <Combobox.Item value="Apple" />
 *     </Combobox.Group>
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Group = ({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	ref,
	...props
}: ComboboxGroupProps) => {
	const labelId = useId();
	const Component = asChild ? Slot : "div";
	return (
		<GroupLabelContext value={labelId}>
			<Component
				role="group"
				aria-labelledby={labelId}
				data-slot={joinDataSlot(dataSlot, "combobox-group")}
				className={cx("between:mbe-px", className)}
				ref={ref}
				{...props}
			>
				{children}
			</Component>
		</GroupLabelContext>
	);
};

type ComboboxGroupLabelProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * Renders a label in a combobox group.
 *
 * This component should be wrapped with Combobox.Group so the aria-labelledby is correctly set on the group element.
 *
 * You should only reach for this component when it semantically makes sense to group items together, such as when a label is needed.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxgrouplabel
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Group>
 *       <Combobox.GroupLabel>Fruits</Combobox.GroupLabel>
 *       <Combobox.Item value="Apple" />
 *     </Combobox.Group>
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const GroupLabel = ({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	ref,
	...props
}: ComboboxGroupLabelProps) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			id={use(GroupLabelContext)}
			data-slot={joinDataSlot(dataSlot, "combobox-group-label")}
			className={cx("text-muted px-2 py-1 text-xs font-medium", className)}
			ref={ref}
			{...props}
		>
			{children}
		</Component>
	);
};

type ComboboxItemValueProps = Omit<ComponentProps<"span">, "children"> &
	WithDataSlot & {
		/**
		 * The text to split. Defaults to the closest `Combobox.Item`'s value.
		 *
		 * @default the closest `Combobox.Item`'s value
		 */
		value?: string;
		/**
		 * The text to find in `value`. Defaults to the text of `Combobox.Input`.
		 *
		 * @default the text of `Combobox.Input`
		 */
		userValue?: string;
	};

/**
 * Highlights the match between the current Combobox.Input value (userValue) and parent Combobox.Item value.
 *
 * Renders a span element with the combobox item value as children.
 * The value is split into span elements.
 * Portions of the value matching the user input will have a data-user-value attribute, while the rest will have a data-autocomplete-value attribute.
 *
 * Should only be used as a child of Combobox.Item.
 * The item value is automatically set to the value of the closest Combobox.Item component's value prop.
 * The user input value is automatically set to the text of `Combobox.Input`.
 * Passing `value` or `userValue` overrides them, respectively.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-user-value` | present on the match | Presence-only. On the `<span>` around the text that matches the query. |
 * | `data-autocomplete-value` | present on the rest | Presence-only. On each `<span>` around text that does not match the query. |
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxitemvalue
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple">
 *       🍎
 *       <Combobox.ItemValue />
 *     </Combobox.Item>
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const ItemValue = ({
	"data-slot": dataSlot,
	className,
	ref,
	userValue: userValueProp,
	value: valueProp,
	...props
}: ComboboxItemValueProps) => {
	const contextItemValue = use(ItemValueContext);
	const { inputValue } = useComboboxContext();
	const itemValue = valueProp ?? contextItemValue ?? "";
	const userValue = userValueProp ?? inputValue;
	const start = userValue === "" ? -1 : itemValue.toLowerCase().indexOf(userValue.toLowerCase());
	const end = start + userValue.length;
	// Why the last match: when the text stops matching, the match span keeps its text, so its line can
	// transition out (`combobox-match-line` in mantle.css). Set during render, so the exit starts on this commit.
	// Why the item value in it: a new label must not inherit the old label's line.
	const [lastMatch, setLastMatch] = useState<readonly [string, number, number] | null>(null);
	if (
		start !== -1 &&
		(lastMatch?.[0] !== itemValue || lastMatch[1] !== start || lastMatch[2] !== end)
	) {
		setLastMatch([itemValue, start, end]);
	}
	const matched = start !== -1;
	const exiting = !matched && lastMatch?.[0] === itemValue ? lastMatch : null;
	const from = matched ? start : (exiting?.[1] ?? 0);
	const to = matched ? end : (exiting?.[2] ?? itemValue.length);
	return (
		<span
			data-slot={joinDataSlot(dataSlot, "combobox-item-value")}
			className={cx(
				"flex-1 shrink-0 text-strong font-normal",
				// Why a line and not a weight: a heavier glyph is wider, so the row text moves as the user types.
				"combobox-match-line",
				className,
			)}
			ref={ref}
			{...props}
		>
			{/* Why a span for each slice: docs/browser-translation.md
			    Why the start in the key: React keeps the match span while its start stays, so its line can
			    transition. A match at a new start gets a new span, and its line grows in. */}
			{[
				from > 0 && (
					<span key="before" data-autocomplete-value="">
						{itemValue.slice(0, from)}
					</span>
				),
				<span
					key={`match-${from}`}
					data-user-value={matched ? "" : undefined}
					data-autocomplete-value={matched ? undefined : ""}
					// Why: after the exit, one text run again keeps the kerning across the old cut. A hidden tab
					// fires no event, and the label then stays split, which only costs that kerning.
					onTransitionEnd={
						exiting
							? (event) => {
									if (event.propertyName === "background-size") {
										setLastMatch(null);
									}
								}
							: undefined
					}
				>
					{itemValue.slice(from, to)}
				</span>,
				to < itemValue.length && (
					<span key="after" data-autocomplete-value="">
						{itemValue.slice(to)}
					</span>
				),
			]}
		</span>
	);
};

type ComboboxContentFooterProps = ComponentProps<"div"> & WithDataSlot;

/**
 * Renders a footer at the bottom of the open `Combobox.Content`, after the
 * listbox and not in it, for controls such as a "Show expired" switch or a
 * "Load more" button.
 *
 * Tab from the input moves to the footer's first control, and the list stays
 * open. Shift+Tab from that control returns to the input. Escape closes the list
 * and returns focus to the input. Arrow keys in the input still move through the
 * options.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxcontentfooter
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Release" />
 *   <Combobox.Content>
 *     <Combobox.Item value="v1.2.0" />
 *     <Combobox.ContentFooter>
 *       <Button type="button" appearance="ghost" intent="accent" onClick={loadMore}>
 *         Load more releases
 *       </Button>
 *     </Combobox.ContentFooter>
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const ContentFooter = ({
	"data-slot": dataSlot,
	className,
	children,
	ref,
	...props
}: ComboboxContentFooterProps) => {
	const host = use(FooterHostContext);
	return (
		host != null &&
		createPortal(
			<div
				ref={ref}
				data-slot={joinDataSlot(dataSlot, "combobox-content-footer")}
				// Why contain-inline-size: the footer takes the popup's width and never widens it.
				className={cx("bg-popover border-popover shrink-0 border-t contain-inline-size", className)}
				{...props}
			>
				{children}
			</div>,
			host,
		)
	);
};

/**
 * Renders a separator between Combobox.Items or Combobox.Groups.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxseparator
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *     <Combobox.Separator />
 *     <Combobox.Item value="Banana" />
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const ComboboxSeparatorComponent = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "combobox-separator")}
		className={cx("-mx-1.25 my-1 w-auto", className)}
		{...props}
	/>
);

type ComboboxEmptyProps = ComponentProps<"div"> & WithDataSlot;

/**
 * Renders a message that shows only while no item in the open list shows, such
 * as when no item matches the input text. It shows and hides by itself. It
 * renders after the listbox, not in it, wherever you write it in
 * `Combobox.Content`, because a listbox holds only options and groups.
 *
 * It holds text and icons. Put an action, such as a "Create" button, in
 * `Combobox.ContentFooter`: a form control in `Empty` submits and validates
 * with the form while a match hides it.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"combobox-empty"` | On the message element. |
 *
 * @see https://mantle.ngrok.com/components/forms/combobox#comboboxempty
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input aria-label="Fruit" />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *     <Combobox.Empty>No fruits match</Combobox.Empty>
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Empty = ({ "data-slot": dataSlot, className, ref, ...props }: ComboboxEmptyProps) => {
	const host = use(EmptyHostContext);
	return (
		host != null &&
		createPortal(
			<div
				{...props}
				ref={ref}
				data-slot={joinDataSlot(dataSlot, "combobox-empty")}
				className={cx("text-muted px-2 py-6 text-center text-sm", className)}
			/>,
			host,
		)
	);
};

export {
	//,
	Root,
	Content,
	ContentFooter,
	Empty,
	Group,
	GroupLabel,
	Input,
	Item,
	ItemValue,
	ComboboxSeparatorComponent,
};
