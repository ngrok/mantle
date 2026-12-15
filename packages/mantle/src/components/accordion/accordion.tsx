"use client";

import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import {
	type ComponentProps,
	type ComponentRef,
	createContext,
	useCallback,
	useContext,
	useEffect,
	useId,
	useInsertionEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import invariant from "tiny-invariant";
import { createStore, type Store, useStoreValue } from "../../behaviors/store.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { supportsBeforeMatch } from "../../utils/supports-before-match.js";
import { Icon, type IconProps } from "../icon/icon.js";
import { Slot } from "../slot/index.js";
import { isItemOpen, nextOpenValues, toOpenValues } from "./accordion-state.js";

/**
 * Invokes the consumer's `onValueChange` with the correctly-typed value for the
 * current `type`. Kept as a standalone function so the discriminated-union
 * narrowing on `props.type` (and thus the matching `onValueChange` signature) is
 * preserved without a type assertion.
 *
 * @example
 * ```ts
 * emitValueChange({ type: "single", onValueChange }, ["a"]);        // onValueChange("a")
 * emitValueChange({ type: "multiple", onValueChange }, ["a", "b"]); // onValueChange(["a", "b"])
 * ```
 */
function emitValueChange(props: AccordionRootProps, next: readonly string[]): void {
	if (props.type === "single") {
		props.onValueChange?.(next[0] ?? "");
	} else {
		props.onValueChange?.([...next]);
	}
}

/**
 * Applies a style change with the transition off, forces a style and layout flush so the box
 * settles at its end values, then restores the consumer's inline value. Overrides only the
 * `transition-property` longhand: the `transition` shorthand reads as empty when only some
 * longhands are set, so restoring it would delete them.
 *
 * @example
 * ```ts
 * settle(node, () => { node.style.height = "auto"; });
 * ```
 */
function settle(node: HTMLElement, apply: () => void) {
	const { transitionProperty } = node.style;
	node.style.transitionProperty = "none";
	apply();
	node.getBoundingClientRect();
	node.style.transitionProperty = transitionProperty;
}

type AccordionContextValue = {
	/** The uncontrolled open values. */
	store: Store<{ values: readonly string[] }>;
	setItemOpen: (options: { itemValue: string; open: boolean }) => void;
};

const AccordionContext = createContext<AccordionContextValue | null>(null);

/**
 * The open values of a controlled root, or `null` when the root is uncontrolled.
 * Why a context apart from the store: an `Item` must read a new controlled `value`
 * in the same render, so the commit that carries it shows the new open state.
 */
const AccordionControlledContext = createContext<readonly string[] | null>(null);

/**
 * Reads the nearest {@link Root} context, throwing a helpful error if a part is
 * rendered outside of `Accordion.Root`.
 */
function useAccordionContext(component: string): AccordionContextValue {
	const context = useContext(AccordionContext);
	invariant(context, `\`${component}\` must be rendered within \`Accordion.Root\`.`);
	return context;
}

type AccordionItemContextValue = {
	open: boolean;
	setOpen: (open: boolean) => void;
	/**
	 * The `id` of this item's `Content`, which `Trigger` references through
	 * `aria-controls`. `Item` generates it, so the pair matches in the server HTML.
	 */
	contentId: string;
};

const AccordionItemContext = createContext<AccordionItemContextValue | null>(null);

/**
 * Reads the nearest {@link Item} context, throwing a helpful error if a part is
 * rendered outside of `Accordion.Item`.
 */
function useAccordionItemContext(component: string): AccordionItemContextValue {
	const context = useContext(AccordionItemContext);
	invariant(context, `\`${component}\` must be rendered within \`Accordion.Item\`.`);
	return context;
}

/**
 * `"single"` mode props: at most one item open at a time. Opening a section
 * auto-closes the previously open one. This is the **opt-in** behavior; `type`
 * defaults to `"multiple"`, so you must set `type="single"` explicitly to get
 * the auto-close accordion. `value`/`defaultValue` are the open item's value
 * (`""` for none).
 */
type AccordionSingleProps = {
	/**
	 * Keep at most one section open at a time: opening a section auto-closes the
	 * previously open one. Must be set explicitly: the default is `"multiple"`,
	 * where sections open independently. There is no `collapsible` prop, as in
	 * Radix: a second click closes the open section.
	 */
	type: "single";
	/** The controlled open item value (`""` for none). */
	value?: string;
	/** The initial open item value when uncontrolled. */
	defaultValue?: string;
	/** Called with the newly open item value (`""` when collapsed). */
	onValueChange?: (value: string) => void;
};

/**
 * `"multiple"` mode props, the **default** when `type` is omitted. Any number
 * of items may be open at once, and opening one never closes another.
 * `value`/`defaultValue` are the list of open item values. Use `type="single"`
 * instead if you want opening a section to auto-close the others.
 */
type AccordionMultipleProps = {
	/**
	 * Allow any number of sections open at once. This is the **default** when
	 * `type` is omitted. Opening one section never collapses the others. Switch to
	 * `type="single"` for the accordion that auto-closes the previously open
	 * section. A Bootstrap accordion closes the others when it sets
	 * `data-bs-parent`; this one does not.
	 *
	 * @default "multiple"
	 */
	type?: "multiple";
	/** The controlled list of open item values. */
	value?: string[];
	/** The initial list of open item values when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new list of open item values. */
	onValueChange?: (value: string[]) => void;
};

/**
 * Props for {@link Root}. A discriminated union on `type` so `value`,
 * `defaultValue`, and `onValueChange` are typed as a single string in
 * `"single"` mode and a string array in `"multiple"` mode. `type` is optional
 * and **defaults to `"multiple"`**. Omitting it is the same as
 * `type="multiple"` (sections open independently), so `value` / `defaultValue` /
 * `onValueChange` are typed as string arrays. Set `type="single"` for the
 * accordion that keeps at most one section open at a time. Also accepts all
 * standard `<div>` props (forwarded to the container) plus `asChild`.
 */
type AccordionRootProps = (AccordionSingleProps | AccordionMultipleProps) &
	// `defaultValue` is omitted because the discriminated union above types it per
	// `type` (a `string` or `string[]`), narrower than the DOM's `defaultValue`.
	Omit<ComponentProps<"div">, "defaultValue"> &
	WithAsChild &
	WithDataSlot;

/**
 * A vertically stacked set of disclosure sections. The root owns the open/closed
 * state and passes it to its items.
 *
 * Built without a UI framework's collapsible: each section's collapsed content
 * stays in the DOM with `hidden="until-found"`, so the browser's find-in-page
 * (⌘F / Ctrl-F) can discover and auto-reveal matches inside closed sections (the
 * `beforematch` event syncs that reveal back into this component's state). Works
 * with controlled (`value` + `onValueChange`) and uncontrolled (`defaultValue`)
 * usage in both `"single"` and `"multiple"` modes.
 *
 * `type` is optional and **defaults to `"multiple"`**: sections open
 * independently, and opening one never closes another. Pass `type="single"` for
 * the classic accordion where opening a section auto-closes the previously open
 * one.
 *
 * `between:border-b` on the root draws a hairline divider between items. The
 * shared `separator` token colors it, so it matches `Separator` and every other
 * divider in the system. Disable the dividers with `between:border-b-0` on the
 * root (e.g. pair it with `between:mbe-*` for a spaced-card layout).
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordionroot
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="shipping">
 *   <Accordion.Item value="shipping">
 *     <Accordion.Trigger>
 *       How long does shipping take?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Two to five business days.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Root = (props: AccordionRootProps) => {
	// Pull the accordion-specific props out so the rest (`aria-*`, `data-*`, `id`,
	// `style`, event handlers, …) can be forwarded to the container without leaking
	// non-DOM attributes. `props` stays whole for `emitValueChange`, which relies on
	// the discriminated-union narrowing on `props.type`, so `onValueChange` is only
	// destructured to exclude it from `domProps` (hence the `_` name).
	const {
		// Why `_type`: `setItemOpen` reads `type` from the latest props, so it is
		// only destructured to keep it out of `domProps`.
		type: _type,
		value,
		defaultValue,
		onValueChange: _onValueChange,
		"data-slot": dataSlot,
		asChild,
		children,
		className,
		ref,
		...domProps
	} = props;
	const isControlled = value != null;
	// Why a store for the uncontrolled values: each `Item` reads only whether it is
	// open, so a toggle re-renders the items that open or close, not every item.
	const [store] = useState(() => createStore({ values: toOpenValues(defaultValue) }));
	// Why the memo: `toOpenValues` wraps a controlled single `value` in a fresh
	// array, and a fresh array on every render re-renders every `Item`.
	const controlledValues = useMemo(
		() => (isControlled ? toOpenValues(value) : null),
		[isControlled, value],
	);

	// Why a ref: `setItemOpen` reads the latest render through it, so it stays one
	// function for the life of the accordion.
	// Why an insertion effect: it writes the ref in the mutation phase, before any
	// layout effect or ref callback in the same commit. A descendant's layout
	// effect that clicks a `Trigger` then reads this render's open values. A
	// passive effect (`useCallbackRef`) runs later still: a commit from a
	// non-discrete update defers it to a later task, and a click in that gap reads
	// the previous render.
	const latestRef = useRef({ props, controlledValues });
	useInsertionEffect(() => {
		latestRef.current = { props, controlledValues };
	});

	const [setItemOpen] = useState(
		() =>
			({ itemValue, open }: { itemValue: string; open: boolean }) => {
				const { props: latestProps, controlledValues: latestControlled } = latestRef.current;
				const current = latestControlled ?? store.get().values;
				const next = nextOpenValues({
					openValues: current,
					value: itemValue,
					open,
					type: latestProps.type ?? "multiple",
				});
				if (next === current) {
					return;
				}
				if (latestControlled == null) {
					store.set({ values: next });
				}
				emitValueChange(latestProps, next);
			},
	);

	const context = useMemo<AccordionContextValue>(
		() => ({ store, setItemOpen }),
		[store, setItemOpen],
	);

	const containerProps = {
		...domProps,
		"data-slot": joinDataSlot(dataSlot, "accordion"),
		// Dividers live on the root via `between:border-b` (one border between adjacent items,
		// none trailing) rather than a per-item `border-b` + `last:border-b-0`. The color
		// is the shared `separator` token so dividers match `Separator` across the system.
		className: cx("w-full between:border-b between:border-separator", className),
	};

	return (
		<AccordionContext.Provider value={context}>
			<AccordionControlledContext.Provider value={controlledValues}>
				{asChild ? (
					<Slot ref={ref} {...containerProps}>
						{children}
					</Slot>
				) : (
					<div ref={ref} {...containerProps}>
						{children}
					</div>
				)}
			</AccordionControlledContext.Provider>
		</AccordionContext.Provider>
	);
};

/**
 * A single collapsible section, rendered as a plain `<div role="group">` (the
 * same accessibility role the browser gives a native `<details>`). Derives its
 * open state from {@link Root}.
 *
 * Because the item is a plain `<div>`, its header can be any layout, including a
 * flex row with the {@link Trigger} beside a separate, non-toggling action button.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-open` | present while open | Presence-only. The item's section is open. |
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordionitem
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Item = ({
	"data-slot": dataSlot,
	children,
	value,
	ref,
	...props
}: ComponentProps<"div"> & {
	/** The unique value identifying this item within its accordion. */
	value: string;
} & WithDataSlot) => {
	const { store, setItemOpen } = useAccordionContext("Accordion.Item");
	const controlledValues = useContext(AccordionControlledContext);
	const uncontrolledOpen = useStoreValue(store, (state) => isItemOpen(state.values, value));
	const open = controlledValues == null ? uncontrolledOpen : isItemOpen(controlledValues, value);
	const contentId = useId();

	const setOpen = useCallback(
		(next: boolean) => {
			setItemOpen({ itemValue: value, open: next });
		},
		[setItemOpen, value],
	);

	const itemContext = useMemo<AccordionItemContextValue>(
		() => ({ open, setOpen, contentId }),
		[open, setOpen, contentId],
	);

	return (
		<AccordionItemContext.Provider value={itemContext}>
			<div
				ref={ref}
				{...props}
				role="group"
				data-slot={joinDataSlot(dataSlot, "accordion-item")}
				data-open={open ? "" : undefined}
			>
				{children}
			</div>
		</AccordionItemContext.Provider>
	);
};

/**
 * The interactive header that toggles its section, rendered as a `<button>` with
 * `aria-expanded`: the disclosure semantics a native `<summary>` carries, but
 * via a real button so the role is consistent across browsers (native summary's
 * role varies). Its `aria-controls` points at the item's {@link Content}, as the
 * WAI-ARIA disclosure pattern requires. Place the {@link TriggerIcon} as the last
 * child so the default `justify-between` layout pushes it to the trailing edge.
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordiontrigger
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Trigger = ({
	"data-slot": dataSlot,
	className,
	children,
	onClick,
	ref,
	...props
}: Omit<ComponentProps<"button">, "type"> & WithDataSlot) => {
	const { open, setOpen, contentId } = useAccordionItemContext("Accordion.Trigger");

	return (
		<button
			ref={ref}
			{...props}
			// Why after the spread: a `type: undefined` in spread props would drop the
			// type, and a typeless button in a form submits it.
			type="button"
			data-slot={joinDataSlot(dataSlot, "accordion-trigger")}
			aria-expanded={open}
			aria-controls={contentId}
			className={cx(
				"group flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left font-medium outline-none",
				// `-mx-2 px-2` gives the focus ring (and tap target) horizontal breathing room
				// without shifting the trigger's content: the negative margin cancels the padding,
				// the same trick the tabs trigger uses. `rounded-md` matches Button/IconButton.
				"-mx-2 rounded-md px-2",
				// Why the padding never changes with the open state: the trigger keeps one size,
				// so its label, its focus ring, and the gap to the content stay still while only
				// `Accordion.Content` moves. `Accordion.Body`'s `pt-1` keeps the `ring-4` focus
				// ring off the body's first line.
				"focus-visible:focus-ring",
				className,
			)}
			onClick={(event) => {
				onClick?.(event);
				setOpen(!open);
			}}
		>
			{children}
		</button>
	);
};

// Hoisted so the default `svg` is a stable element reference instead of a new
// element allocated on every render.
const defaultTriggerIcon = <CaretDownBoldIcon />;

/**
 * The icon that indicates the open/closed state of its {@link Trigger}. Defaults
 * to a downward caret that rotates 180° when the section is open. Pass `svg` to
 * override it with any icon (the rotation-on-open still applies; override
 * `className` to change that).
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordiontriggericon
 *
 * @example
 * ```tsx
 * // Default caret
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 *
 * @example
 * ```tsx
 * // Custom icon
 * import { PlusIcon } from "@ngrok/mantle-icons/Plus";
 *
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon svg={<PlusIcon />} />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const TriggerIcon = ({
	"data-slot": dataSlot,
	className,
	svg = defaultTriggerIcon,
	...props
}: Omit<IconProps, "svg"> & {
	/** The icon to render. Defaults to a downward caret that rotates open. */
	svg?: IconProps["svg"];
} & WithDataSlot) => (
	<Icon
		{...props}
		data-slot={joinDataSlot(dataSlot, "accordion-trigger-icon")}
		svg={svg}
		// Why `self-start h-lh w-4`: the svg is one line tall at the top of the
		// trigger, and its default `preserveAspectRatio` centers the 16px glyph in
		// that line. When the label wraps, the icon stays on the first line. When the
		// label is one line, the row is one line tall, so the trigger's `items-center`
		// keeps the icon centered with shorter children, such as a `text-sm` label.
		className={cx(
			"h-lh w-4 shrink-0 self-start text-muted transition-transform duration-200 ease-out-strong group-aria-expanded:rotate-180 motion-reduce:transition-none",
			className,
		)}
	/>
);

/**
 * The collapsible region of an {@link Item} (the zero-padding viewport that
 * slides open and closed). Wrap its children in {@link Body} for the standard
 * padding (text inherits the ambient size); `Content` itself stays unpadded so
 * its `h-0` collapse can reach zero height. Always rendered into the DOM. When
 * collapsed, it leaves the accessibility tree and the tab order, like a closed
 * `<details>`: in browsers that support `hidden="until-found"` it carries that
 * attribute, so its text stays discoverable by find-in-page and a `beforematch`
 * listener opens the section when the browser reveals a match; in other
 * browsers, and in the server HTML, it carries `inert`. Its `id` is the target
 * of the {@link Trigger}'s `aria-controls`; `Item` generates it, so `id` is not
 * a prop here. It is flow content, so it may contain anything, including
 * interactive elements.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-open` | present while open | Presence-only. Drives the height and opacity slide. |
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordioncontent
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Content = ({
	"data-slot": dataSlot,
	className,
	children,
	ref,
	...props
}: Omit<ComponentProps<"div">, "id"> & WithDataSlot) => {
	const { open, setOpen, contentId } = useAccordionItemContext("Accordion.Content");
	// Track the node ourselves (for the find-in-page reveal check below) while
	// still forwarding it to any ref the consumer passes.
	const nodeRef = useRef<ComponentRef<"div">>(null);
	// Counts find-in-page reveals. Each one commits with the open it asks for.
	const [reveals, setReveals] = useState(0);
	// The pending frame of the check below. A new reveal cancels it in its event, so a check of
	// a refused reveal cannot hide a later reveal before that one commits.
	const checkFrameRef = useRef(0);

	// When the browser is about to reveal a find-in-page match inside this
	// (collapsed) region, open the item so our state agrees and it stays open.
	// Why a ref callback: it subscribes in the commit that attaches the node, so a
	// mount runs no effect for it.
	const beforeMatchRef = useCallback(
		(node: ComponentRef<"div"> | null) => {
			if (node == null || !supportsBeforeMatch()) {
				return;
			}
			const handleBeforeMatch = () => {
				// The browser reveals and highlights the match synchronously right after
				// this event, but our React-driven height (`data-open:h-auto`) only
				// applies a tick later. Without expanding now, the box is still
				// `h-0 overflow-hidden` when the browser paints its find highlight, so the
				// match opens but its highlight is clipped to zero height and lost. Removing
				// `hidden` restores `content-visibility`, so setting `height: auto` lays the
				// text out at full height before the highlight paints. The closed state is
				// also transparent, so show the content at full opacity for the same paint.
				// The height transition would start the box at zero and slide it open, so
				// the highlight would still be clipped when it paints. The close branch of
				// the effect below clears the inline height and opacity so the slide and
				// the fade resume.
				settle(node, () => {
					node.removeAttribute("hidden");
					node.style.height = "auto";
					node.style.opacity = "1";
				});
				cancelAnimationFrame(checkFrameRef.current);
				// Why one batch: the reveal count commits with an open the root accepts at once, so
				// the check below sees that open.
				setOpen(true);
				setReveals((count) => count + 1);
			};

			node.addEventListener("beforematch", handleBeforeMatch);

			return () => {
				node.removeEventListener("beforematch", handleBeforeMatch);
			};
		},
		[setOpen],
	);
	const composedRef = useComposedRefs(nodeRef, beforeMatchRef, ref);

	// Why an effect: a root can refuse the open, and only a commit shows the answer. Why after
	// the commit: WebKit and Firefox can run two frames before React commits an open that the
	// root accepts at once, and a check started in the event hid that content again. A root
	// that accepts in a transition commits later, so wait two frames more. Content that is
	// still closed then was refused, so hide it again. Why `settle`: the close slide keeps the
	// refused content visible and interactive for its whole duration.
	useEffect(() => {
		const node = nodeRef.current;
		if (reveals === 0 || !node || node.hasAttribute("data-open")) {
			return;
		}
		checkFrameRef.current = requestAnimationFrame(() => {
			checkFrameRef.current = requestAnimationFrame(() => {
				if (!node.hasAttribute("data-open")) {
					settle(node, () => {
						node.setAttribute("hidden", "until-found");
						node.style.height = "";
						node.style.opacity = "";
					});
				}
			});
		});
		return () => {
			cancelAnimationFrame(checkFrameRef.current);
		};
	}, [reveals]);

	// Toggle `hidden="until-found"` with the open state, imperatively: React types
	// `hidden` as boolean-only (no `"until-found"`) and has no `onBeforeMatch`, so
	// going through the JSX attribute is impossible without a type assertion.
	// Layout effect so the collapsed item is hidden before first paint (no flash).
	useIsomorphicLayoutEffect(() => {
		const node = nodeRef.current;
		if (!node) {
			return;
		}

		if (!supportsBeforeMatch()) {
			// Why: the JSX `inert` below already takes the collapsed region out of
			// the accessibility tree and the tab order in this browser.
			return;
		}

		// Why: `inert` also hides content from find-in-page, and `hidden="until-found"`
		// already removes it from the accessibility tree, so the two never coexist.
		node.removeAttribute("inert");

		if (open) {
			node.removeAttribute("hidden");
		} else {
			node.setAttribute("hidden", "until-found");
			// Drop the inline height and opacity a find-in-page reveal set so the
			// class-driven `h-0 ↔ h-auto` slide and fade take over again.
			node.style.height = "";
			node.style.opacity = "";
		}
	}, [open]);

	return (
		<div
			ref={composedRef}
			{...props}
			// Why after the spread: `Trigger` is a sibling and reads the same id from
			// `Item`, so a wider props object must not carry an `id` past the type.
			id={contentId}
			// Why: the server and browsers without `beforematch` need the collapsed
			// region out of the accessibility tree and the tab order, and `inert`
			// does that without stopping the height animation. The layout effect
			// above removes it where `hidden="until-found"` takes over.
			inert={!open}
			data-slot={joinDataSlot(dataSlot, "accordion-content")}
			data-open={open ? "" : undefined}
			className={cx(
				// Animate height 0 <-> auto via `interpolate-size` (Chromium only; other
				// engines snap, which is fine: the slide is a progressive enhancement and
				// find-in-page works regardless). The strong ease-out moves most of the
				// distance early and then settles, so the section answers the click at
				// once. The content fades with the height, so it never shows clipped at
				// full opacity. `content-visibility` transitions with
				// `allow-discrete` so the content stays rendered through the close slide
				// before `hidden="until-found"` skips it; `overflow-hidden` clips. Padding
				// lives on `Accordion.Body`, never here: a padded `h-0` border-box can't
				// collapse below its padding, so the closed section would stop short of
				// zero height instead of fully collapsing.
				"h-0 overflow-hidden opacity-0 transition-[height,opacity,content-visibility] duration-200 ease-out-strong [interpolate-size:allow-keywords] transition-discrete data-open:h-auto data-open:opacity-100 motion-reduce:transition-none",
				className,
			)}
		>
			{children}
		</div>
	);
};

/**
 * The padded inner region of an {@link Item}'s {@link Content}, where the
 * section's body content lives. Owns the body's padding so {@link Content} can
 * stay a zero-padding animation viewport: a padded `h-0` border-box can't
 * collapse below its padding, so keeping the padding here lets the closed slide
 * reach zero height. The `pt-1` is the focus ring's vertical clearance: the
 * trigger keeps its `py-4` when open, and its `ring-4` paints 4px below the
 * button, so the ring stays off the body's first line (see {@link Trigger}). Text inherits the ambient
 * size rather than being forced to a fixed size. Set a text class where you need one.
 * Override `className` to retune the padding (e.g. `pb-0`, `px-6`); `cx` resolves
 * last-wins.
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordionbody
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body className="pb-6">
 *         Yes. It adheres to the WAI-ARIA disclosure pattern.
 *       </Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Body = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		ref={ref}
		{...props}
		data-slot={joinDataSlot(dataSlot, "accordion-body")}
		className={cx("pt-1 pb-4", className)}
	/>
);

export {
	//,
	Root,
	Item,
	Trigger,
	TriggerIcon,
	Content,
	Body,
	// Why: parts built on an item, such as `Work.Trigger`, read its open state. Not in accordion-parts.
	useAccordionItemContext,
};
