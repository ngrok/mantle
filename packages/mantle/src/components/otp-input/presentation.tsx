import { MinusBoldIcon } from "@ngrok/mantle-icons/MinusBold";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot as AsChildSlot } from "../slot/index.js";
import type { OtpInputGroupProps, OtpInputSeparatorProps } from "./otp-input.js";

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
				"relative flex items-center rounded-md",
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
	Group,
	Separator,
};
