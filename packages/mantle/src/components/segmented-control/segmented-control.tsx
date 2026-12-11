"use client";

import { createContext, useContext, useId, useRef } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";
import invariant from "tiny-invariant";
import { useComposedRefs } from "../../utils/compose-refs/index.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { useSlidingThumb } from "../../utils/sliding-thumb.js";
import type { SlidingThumbOptions } from "../../utils/sliding-thumb.js";
import type { ButtonSize } from "../button/sizes.js";
import { hasLabel, ItemIcon } from "../icon/item-icon.js";
import * as RadioPrimitive from "../radio-group/primitive.js";

/**
 * The size of a `SegmentedControl`: the button family's scale. A size renders
 * the same box height as a `Button` or `IconButton` of the same name.
 */
type SegmentedControlSize = ButtonSize;

/** The size of the `SegmentedControl.Root` around a part, or `null` outside one. */
const SizeContext = createContext<SegmentedControlSize | null>(null);

const rootSizeClasses = {
	xs: "h-6",
	sm: "h-7",
	md: "h-9",
	lg: "h-10",
	xl: "h-12",
} as const satisfies Record<SegmentedControlSize, string>;

// Why: the same horizontal padding as a `Button` of the same size. Why a short line at xs and sm:
// the thumb is 8px shorter than the track, so a label line keeps 2px above and below it.
// Why a 1.5rem basis at xs and sm: one-character targets stay 24px apart (WCAG 2.5.8),
// and `min-width: auto` still keeps a long label at its full width.
const itemSizeClasses = {
	xs: "flex-[1_0_1.5rem] px-2 text-xs/3",
	sm: "flex-[1_0_1.5rem] px-2.5 text-sm/4",
	md: "px-3 text-sm",
	lg: "px-3.5 text-sm",
	xl: "px-4 text-sm",
} as const satisfies Record<SegmentedControlSize, string>;

// Why 0.125rem less: as on `Button`, the glyph has its own inset, so it lines up with the text.
const itemIconPaddingStart = {
	xs: "ps-1.5",
	sm: "ps-2",
	md: "ps-2.5",
	lg: "ps-3",
	xl: "ps-3.5",
} as const satisfies Record<SegmentedControlSize, string>;

// Why `size-4` at xs and sm: the thumb there is 16px and 20px high, so a 20px icon would not fit.
const itemIconSizeClasses = {
	xs: "size-4",
	sm: "size-4",
	md: undefined,
	lg: undefined,
	xl: undefined,
} as const satisfies Record<SegmentedControlSize, string | undefined>;

/**
 * The props of `SegmentedControl.Root`: the same props as `RadioGroup.Root`,
 * including `value`, `defaultValue`, `onValueChange`, `name`, `form`, and
 * `disabled`, plus `size`.
 */
type SegmentedControlRootProps = RadioPrimitive.RootProps & {
	/**
	 * The size of the control, default `"md"`. It sets the track height and
	 * the padding of each item, on the button family's scale: `xs` 24px, `sm`
	 * 28px, `md` 36px, `lg` 40px, and `xl` 48px. The control is as high as an
	 * `IconButton` of the same size, or a `Button` with any `appearance` except
	 * `"link"`. At `xs`, the labels are `text-xs`, so they have room inside the
	 * 16px thumb. The items do not accept `size`, so the items of one control
	 * always share one height.
	 */
	size?: SegmentedControlSize;
};

/**
 * The props of `SegmentedControl.Item`: the same props as `RadioGroup.Item`,
 * including `value` and `disabled`, plus `icon`. An item with an `icon` and
 * no children must have `aria-label` or `aria-labelledby`.
 */
type SegmentedControlItemProps = Omit<RadioPrimitive.ItemProps, "children"> & {
	/**
	 * An icon to render before the item's label: one element, such as an svg.
	 *
	 * The item sizes it: `size-4` at `xs` and `sm`, and `size-5` from `md` up.
	 * A size class on the icon element wins. With no children, the item is
	 * square, like an `IconButton`, in a root with `w-fit`: name it with
	 * `aria-label`.
	 */
	icon?: ReactElement | undefined;
} & (
		| { icon?: undefined; children?: ReactNode }
		// Why no null, undefined, or boolean: they render no text, so they cannot name an icon item.
		| { children: Exclude<ReactNode, null | undefined | boolean> }
		| { children?: ReactNode; "aria-label": string }
		| { children?: ReactNode; "aria-labelledby": string }
	);

/**
 * A row of segments, one checked at a time, in a bordered track. A tinted
 * thumb slides to the checked `SegmentedControl.Item`. It is a radio group of
 * native radios: it renders `role="radiogroup"`, arrow keys move the checked
 * item, and with a `name` it submits its value in a form.
 *
 * Name it with `aria-label`, or with `aria-labelledby` that points at a
 * visible label. A mouse or a finger can drag the thumb. A sideways drag on
 * the checked item moves the thumb with the pointer. On release, the thumb
 * slides to the nearest enabled item, and that item becomes checked. A flick
 * carries the thumb further.
 *
 * | Data Attribute  | Value                 | Description                                         |
 * | --------------- | --------------------- | --------------------------------------------------- |
 * | `data-size`     | `"xs"` \| `"sm"` \| `"md"` \| `"lg"` \| `"xl"` | The `size` prop. |
 * | `data-dragging` | present during a drag | The thumb follows the pointer. Presence-only.       |
 *
 * @see https://mantle.ngrok.com/components/forms/segmented-control#segmentedcontrolroot
 *
 * @example
 * ```tsx
 * <SegmentedControl.Root aria-label="Environment" defaultValue="production">
 *   <SegmentedControl.Item value="development">Dev</SegmentedControl.Item>
 *   <SegmentedControl.Item value="staging">Staging</SegmentedControl.Item>
 *   <SegmentedControl.Item value="production">Prod</SegmentedControl.Item>
 * </SegmentedControl.Root>
 * ```
 */
// Why no asChild: the group owns the native radios that carry the arrow keys and the form value.
const Root = ({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	size = "md",
	...props
}: SegmentedControlRootProps) => {
	const groupRef = useRef<HTMLElement>(null);
	const composedRef = useComposedRefs(ref, groupRef);
	return (
		<SizeContext.Provider value={size}>
			<RadioPrimitive.Root
				data-slot={joinDataSlot(dataSlot, "segmented-control")}
				data-size={size}
				className={cx(
					// Why: the same panel as `ButtonGroup`, so a md control matches one around `sm` ghost `IconButton`s.
					"border-form bg-form relative flex flex-row flex-nowrap gap-0.5 rounded-md border p-0.75",
					rootSizeClasses[size],
					"data-dragging:cursor-grabbing",
					className,
				)}
				{...props}
				ref={composedRef}
			>
				{children}
				<Thumb groupRef={groupRef} />
			</RadioPrimitive.Root>
		</SizeContext.Provider>
	);
};

/** Where the thumb of a `SegmentedControl.Root` is drawn, and how a drag checks an item. */
const thumbOptions: SlidingThumbOptions = {
	items: ":scope > :has(> input[type=radio])",
	checked: ":has(> input:checked)",
	disabled: ":has(> input:disabled)",
	pseudo: "::before",
	offset: "--_segmented-control-thumb-offset",
	commit: (item) => item.querySelector<HTMLInputElement>(":scope > input")?.click(),
};

/** Slides the thumb of the group around it to the checked value. Renders nothing. */
const Thumb = ({ groupRef }: { groupRef: RefObject<HTMLElement | null> }) => {
	useSlidingThumb(groupRef, RadioPrimitive.useRadioGroupValue(), thumbOptions);
	return null;
};

/**
 * One segment of a `SegmentedControl.Root`: a `<div>` with a native
 * radio that grows to share the row and keeps its label on one line. Keep the label to one or
 * two words. Pass an icon through `icon`, not as a child. An item with an
 * `icon` and no children is square, like an `IconButton`, in a root with
 * `w-fit`: name it with `aria-label`.
 *
 * Inside `Field.Control`, the item picks up `aria-invalid`,
 * `aria-errormessage`, and `aria-describedby`.
 * Style its state with `has-[>input:checked]:`, `has-[>input:disabled]:`,
 * and `has-[>input:focus-visible]:`.
 *
 * | Data Attribute    | Value                 | Description                                 |
 * | ----------------- | --------------------- | ------------------------------------------- |
 * | `data-thumb-over` | present during a drag | The thumb is over this item. Presence-only. |
 * | `data-slot` | `"segmented-control-item-icon item-icon"` | Only with a truthy `icon`. The box around the icon, before the text. |
 * | `data-slot` | `"segmented-control-item-text"` | The `display: contents` `<div>` around `children`, after the icon. |
 *
 * @see https://mantle.ngrok.com/components/forms/segmented-control#segmentedcontrolitem
 *
 * @example
 * ```tsx
 * <SegmentedControl.Root aria-label="Environment" defaultValue="production">
 *   <SegmentedControl.Item value="development">Dev</SegmentedControl.Item>
 *   <SegmentedControl.Item value="staging">Staging</SegmentedControl.Item>
 *   <SegmentedControl.Item value="production">Prod</SegmentedControl.Item>
 * </SegmentedControl.Root>
 * ```
 *
 * @example
 * ```tsx
 * <SegmentedControl.Root aria-label="Layout" defaultValue="list" className="w-fit">
 *   <SegmentedControl.Item value="list" icon={<ListIcon />} aria-label="List" />
 *   <SegmentedControl.Item value="grid" icon={<SquaresFourIcon />} aria-label="Grid" />
 * </SegmentedControl.Root>
 * ```
 */
// Why no asChild: the item is the `<div>` that holds its native radio.
const Item = ({ children, className, icon, ...props }: SegmentedControlItemProps) => {
	const size = useContext(SizeContext);
	invariant(size != null, "SegmentedControl.Item must be rendered inside SegmentedControl.Root.");
	const textId = useId();
	// Why `""` counts as no label: React renders no text for it.
	const iconOnly = Boolean(icon) && (children === "" || !hasLabel(children));
	return (
		<RadioPrimitive.Item
			part="segmented-control-item"
			className={cx(
				"group/radio [&_label]:cursor-inherit text-muted font-medium relative flex flex-1 select-none items-center justify-center rounded-xs",
				// Why 6px beside an icon: the same gap as a `Button` with an icon.
				icon ? "gap-1.5" : "gap-2",
				itemSizeClasses[size],
				Boolean(icon) && !iconOnly && itemIconPaddingStart[size],
				// Why: an icon with no label makes a square item, like an `IconButton`, at every size.
				iconOnly && "aspect-square basis-auto px-0",
				// Why nowrap: `SegmentedControl.Root` has a fixed height, so a wrapped label spills out of the item.
				"whitespace-nowrap",
				"has-[>input:focus-visible]:focus-ring has-[>input:focus-visible]:z-1",
				"cursor-pointer has-[>input:disabled]:cursor-default has-[>input:disabled]:opacity-50",
				"not-has-[>input:disabled]:hover:text-strong",
				// Why a pseudo-element of each item: the checked item draws the thumb, so the
				// server HTML shows it. `useSlidingThumb` slides it from the item checked before.
				"before:pointer-events-none before:absolute before:top-0 before:left-0 before:-z-1 before:size-full before:rounded-xs has-[>input:checked]:before:bg-neutral-500/15",
				// Why a private variable: during a drag, the thumb follows the pointer off its item.
				"has-[>input:checked]:before:translate-x-(--_segmented-control-thumb-offset,0px)",
				// Why: forced colors paint each background in the canvas color, so the thumb draws an outline there.
				"forced-colors:has-[>input:checked]:before:outline-2",
				"has-[>input:checked]:not-in-data-dragging:text-strong",
				// Why: during a drag, the label under the thumb is strong, and the checked item can be away from it.
				"data-thumb-over:text-strong",
				// Why pan-y: a sideways swipe on the checked item drags the thumb, and the page still scrolls.
				"has-[>input:checked]:touch-pan-y has-[>input:checked]:touch-pinch-zoom",
				className,
			)}
			{...props}
			// Why the text alone names the radio: a name in the icon, such as an svg `<title>`, is not
			// the label. Why with no icon too: the id stays the same when `icon` comes and goes. The
			// primitive still drops it for a `<label>` in the item.
			fallbackLabelId={textId}
		>
			{/* Why no label: the item keeps one line in a fixed height, so the icon centers on it. */}
			<ItemIcon
				icon={icon}
				slot="segmented-control-item-icon"
				label={null}
				className={itemIconSizeClasses[size]}
			/>
			{/* Why the text span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			{/* Why a div: the item is a div, so a child such as `Choice.Root` is valid flow content. */}
			<div id={textId} data-slot="segmented-control-item-text" className="contents">
				{children}
			</div>
		</RadioPrimitive.Item>
	);
};

export {
	//,
	Item,
	Root,
};
