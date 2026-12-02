"use client";

import { Children, cloneElement, isValidElement, useContext } from "react";
import type { ComponentProps, ReactNode } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { isInteractiveTarget } from "../../utils/interactive-target.js";
import type * as RadioPrimitive from "./primitive.js";
import { RadioItemContext } from "./radio-item-context.js";

type RadioGroupProps = RadioPrimitive.RootProps;

type RadioItemProps = RadioPrimitive.ItemProps;

/** The state of the radio item that a render-props `RadioGroup.Indicator` receives. */
type RadioIndicatorState = {
	checked: boolean;
	disabled: boolean;
};

type RadioIndicatorProps = Omit<ComponentProps<"span">, "children"> & {
	children?: ReactNode | ((state: RadioIndicatorState) => ReactNode);
	/**
	 * Never rendered. `Choice.Indicator` injects the field's `name` for a
	 * control, and a `<span>` has no `name` attribute.
	 */
	name?: string;
} & WithDataSlot;

/**
 * The circle `RadioGroup.Indicator` draws when a consumer passes no children.
 * It reads the item's native radio through the `group/radio` item, so it is
 * right before hydration. Why one element and not a component: it has no
 * props or state, so every indicator shares it and React skips its subtree.
 * @private
 */
const defaultRadioIndicator = (
	<span
		// Why: `RadioGroup.Item` reads this attribute to skip its own focus ring.
		data-radio-default-indicator=""
		className={cx(
			"flex size-4 items-center justify-center rounded-full border shrink-0",
			// Why an outline when unchecked: a solid gray circle reads as disabled.
			"bg-form border-form",
			// Why a transparent border when checked: forced-colors mode removes the fill and
			// paints this border in a system color, so the circle keeps its outline.
			"group-has-[>input:checked]/radio:bg-filled-accent group-has-[>input:checked]/radio:border-transparent",
			"group-hover/radio:group-has-[>input:enabled:not(:checked)]/radio:border-neutral-400",
			"group-hover/radio:group-has-[>input:enabled:checked]/radio:bg-filled-accent-hover",
			"group-has-[>input:disabled]/radio:cursor-default group-has-[>input:disabled]/radio:opacity-50",
			"group-has-[>input:focus-visible]/radio:focus-ring",
		)}
	>
		{/* Why the forced-colors classes: forced-colors mode removes the fill, so the dot keeps a system color. */}
		<span className="hidden group-has-[>input:checked]/radio:block size-2 rounded-full bg-white shrink-0 forced-colors:forced-color-adjust-none forced-colors:bg-[CanvasText]" />
	</span>
);

/**
 * The selection indicator for any radio item.
 * Use it as a child of `RadioGroup.Item`, `RadioGroup.ListItem`, or `RadioGroup.Card`.
 * By default, it's a circle that changes color when checked.
 * You can customize the indicator by passing children:
 * - a different component
 * - a render-props function that receives `{ checked, disabled }` and returns a component.
 *   For hover and keyboard focus, style with `group-hover/radio:` and
 *   `group-has-[>input:focus-visible]/radio:`.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-radio-default-indicator` | `""` | On the default circle, when the indicator has no children. The item drops its own focus ring while it holds one. |
 *
 * @see https://mantle.ngrok.com/components/forms/radio-group#radiogroupindicator
 *
 * @example
 * ```tsx
 * <RadioGroup.Item value="option1">
 *   <RadioGroup.Indicator />
 *   <span>Option 1</span>
 * </RadioGroup.Item>
 * ```
 */
const Indicator = ({
	"data-slot": dataSlot,
	children,
	className,
	name: _name,
	...props
}: RadioIndicatorProps) => {
	const item = useContext(RadioItemContext);
	const indicator =
		typeof children === "function"
			? children({ checked: item?.checked ?? false, disabled: item?.disabled ?? false })
			: children;

	return (
		// Why a span: `Choice.Indicator` is a `<span>`, and a `<div>` inside it is invalid HTML.
		<span
			data-slot={joinDataSlot(dataSlot, "radio-group-indicator")}
			className={cx(
				"radio-indicator inline-flex size-5 select-none items-center justify-center shrink-0",
				className,
			)}
			{...props}
		>
			{children == null ? defaultRadioIndicator : indicator}
		</span>
	);
};

type RadioListItemProps = RadioItemProps & WithDataSlot;

type RadioItemContentProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

type RadioCardProps = RadioItemProps & WithDataSlot;

type RadioInputSandboxProps = ComponentProps<"div"> & WithDataSlot;

/**
 * A sandbox container for input elements composed within radio group items.
 * A click on the input checks the radio and leaves focus on the input. When
 * the item is disabled or unchecked, the input leaves the tab order.
 *
 * @see https://mantle.ngrok.com/components/forms/radio-group#radiogroupinputsandbox
 *
 * @example
 * ```tsx
 * <RadioGroup.Root defaultValue="custom">
 *   <RadioGroup.Item value="custom">
 *     <RadioGroup.Indicator />
 *     <RadioGroup.ItemContent>
 *       <Text>Custom amount</Text>
 *       <RadioGroup.InputSandbox>
 *         <Input type="number" placeholder="Enter amount" />
 *       </RadioGroup.InputSandbox>
 *     </RadioGroup.ItemContent>
 *   </RadioGroup.Item>
 * </RadioGroup.Root>
 * ```
 */
const InputSandbox = ({
	"data-slot": dataSlot,
	children,
	onClick,
	...props
}: RadioInputSandboxProps) => {
	const radioItem = useContext(RadioItemContext);
	const checked = radioItem?.checked ?? false;
	const disabled = radioItem?.disabled ?? false;

	const singleChild = Children.only(children);

	// Prevent the child input from receiving focus when the parent radio group item is disabled or unchecked.
	const shouldPreventTabIndex = disabled || !checked;

	return (
		<div
			role="none"
			data-slot={joinDataSlot(dataSlot, "radio-group-input-sandbox")}
			onClick={(event) => {
				if (disabled) {
					event.stopPropagation();
					event.preventDefault();
					return;
				}
				onClick?.(event);
				if (event.defaultPrevented) {
					return;
				}
				if (!radioItem) {
					return;
				}
				if (!checked) {
					event.currentTarget.ownerDocument.getElementById(radioItem.radioId)?.click();
				}
				// Why: a click on the sandbox around its control, such as the border of an `Input`, focuses the
				// control. The default is prevented, so the item does not move focus to its radio.
				if (!isInteractiveTarget(event.target, event.currentTarget)) {
					event.preventDefault();
					event.currentTarget
						.querySelector<HTMLElement>("input, select, textarea, button, [contenteditable]")
						?.focus();
				}
			}}
			{...props}
		>
			{isValidElement<HTMLInputElement>(singleChild) &&
				cloneElement(singleChild, {
					disabled: disabled || singleChild.props.disabled,
					tabIndex: shouldPreventTabIndex ? -1 : singleChild.props.tabIndex,
				})}
		</div>
	);
};

export {
	//,
	Indicator,
	InputSandbox,
};

export type {
	//,
	RadioCardProps,
	RadioGroupProps,
	RadioItemContentProps,
	RadioItemProps,
	RadioListItemProps,
};
