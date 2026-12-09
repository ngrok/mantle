import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/** The visual style of a `ButtonGroup`. */
type ButtonGroupAppearance = "panel" | "ghost" | "outlined";

const appearanceClasses = {
	panel:
		"bg-form gap-0.5 border p-0.75 [--icon-button-border-radius:0.125rem] [&>.separator]:mx-px",
	ghost: "gap-0.5",
	outlined: "", // TODO(cody): implement me
} as const satisfies Record<ButtonGroupAppearance, string>;

type ButtonGroupProps = ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Defines the visual style of the ButtonGroup.
		 */
		appearance?: ButtonGroupAppearance;
	};

/**
 * A contained group of related buttons.
 *
 * The panel appearance sets `--icon-button-border-radius` to `0.125rem` so
 * nested icon buttons square up to fit the panel chrome.
 *
 * @see https://mantle.ngrok.com/components/actions/button
 *
 * @example
 * ```tsx
 * <ButtonGroup appearance="panel">
 *   <IconButton appearance="ghost" intent="neutral" icon={<Bold />} label="Bold" />
 *   <IconButton appearance="ghost" intent="neutral" icon={<Italic />} label="Italic" />
 *   <IconButton appearance="ghost" intent="neutral" icon={<Underline />} label="Underline" />
 * </ButtonGroup>
 * ```
 */
const ButtonGroup = ({
	"data-slot": dataSlot,
	appearance,
	asChild,
	className,
	children,
	ref,
	...props
}: ButtonGroupProps) => {
	const Comp = asChild ? Slot : "div";
	return (
		<Comp
			key="button-group"
			data-slot={joinDataSlot(dataSlot, "button-group")}
			className={cx(
				"border-form inline-flex items-center rounded-md",
				appearance && appearanceClasses[appearance],
				className,
			)}
			ref={ref}
			{...props}
		>
			{children}
		</Comp>
	);
};

export {
	//,
	ButtonGroup,
};

export type {
	//,
	ButtonGroupProps,
};
