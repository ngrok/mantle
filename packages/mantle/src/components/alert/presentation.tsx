import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Button } from "../button/button.js";
import { Slot } from "../slot/index.js";
import type { AlertDescriptionProps, AlertExpandButtonProps, AlertTitleProps } from "./alert.js";

/**
 * The container for the content slot of an alert. Place the title, description,
 * and trailing controls as direct children.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertcontent
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 *```
 */
const Content = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "alert-content")}
		className={cx("min-w-0 flex-1 has-data-alert-dismiss:pr-6", className)}
		{...props}
	/>
);

/**
 * The title of an alert. Default renders as an h5 element, use asChild to render something else.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alerttitle
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 *```
 */
const Title = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: AlertTitleProps) => {
	const Component = asChild ? Slot : "h5";

	return (
		<Component
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-title")}
			className={cx("font-medium", className)}
			{...props}
		/>
	);
};

/**
 * The optional description of an alert.
 * Renders as a `div` by default, but can be changed to any other element using
 * the `asChild` prop.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertdescription
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const Description = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: AlertDescriptionProps) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-description")}
			className={cx("text-sm", className)}
			{...props}
		/>
	);
};

/**
 * A compact, trailing control for expanding or collapsing related alerts.
 *
 * It sits at the trailing edge. When `Alert.DismissIconButton` is also
 * present, it moves to the left of the dismiss control, which stays
 * rightmost. It marks the alert so `Alert.Content` reserves room for its
 * plus-prefixed count and caret on narrow viewports. It shares the
 * `--alert-control-*` color variables from `Alert.Root` with the dismiss
 * control.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-alert-expand` | `"true"` | Always present. `Alert.Root` reserves room for the button with `has-data-alert-expand:`. |
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertexpandbutton
 *
 * @example
 * ```tsx
 * <Alert.Root intent="warning">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Usage limit approaching</Alert.Title>
 *     <Alert.ExpandButton count={2} expanded={isExpanded} onClick={toggle} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const ExpandButton = ({
	"data-slot": dataSlot,
	count,
	expanded,
	className,
	...props
}: AlertExpandButtonProps) => {
	return (
		<Button
			type="button"
			appearance="ghost"
			intent="neutral"
			size="sm"
			aria-expanded={expanded}
			aria-label={
				expanded
					? "Collapse additional alerts"
					: `Show ${count} more ${count === 1 ? "alert" : "alerts"}`
			}
			data-slot={joinDataSlot(dataSlot, "alert-expand-button")}
			data-alert-expand
			icon={
				<CaretDownBoldIcon
					className={cx(
						"size-4 transition-transform duration-200 ease-out-strong motion-reduce:transition-none",
						expanded && "-rotate-180",
					)}
				/>
			}
			iconPlacement="end"
			className={cx(
				// Why two longhands instead of `px-1.5`: `Button` tightens the icon side
				// by 0.125rem so the glyph reads optically aligned, and it spells that as
				// `pe-2`. A shorthand cannot override a longhand: tailwind-merge keeps
				// both, and Tailwind emits `pe-*` after `px-*`, so `pe-2` would win and
				// leave the caret side looser than the text side. `pe-1` is `ps-1.5` less
				// that same 0.125rem, and it replaces `pe-2` outright.
				"right-1.5 top-1.5 absolute gap-1 ps-1.5 pe-1",
				"text-(--alert-control-color,currentColor)",
				"not-disabled:hover:bg-(--alert-control-hover-bg,transparent) not-disabled:hover:text-(--alert-control-hover-color,currentColor)",
				className,
			)}
			{...props}
		>
			<span className="min-w-[2ch] text-center tabular-nums">+{count}</span>
			<span className="hidden md:inline">more</span>
		</Button>
	);
};

export {
	//,
	Content,
	Title,
	Description,
	ExpandButton,
};
