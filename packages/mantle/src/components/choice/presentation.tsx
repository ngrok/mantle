import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { ChoiceContentProps } from "./choice.js";

/**
 * The right column of a `Choice`: stacks a `Choice.Label` / `Choice.Title` over
 * an optional `Choice.Description`. `min-w-0` so long titles truncate instead of
 * pushing the row wide.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Content = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ChoiceContentProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "choice-content")}
			className={cx("flex min-w-0 flex-1 flex-col gap-0.5", className)}
			{...props}
		/>
	);
};

export {
	//,
	Content,
};
