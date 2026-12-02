import { clsx } from "../../utils/cx/clsx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { RadioItemContentProps } from "./radio-group.js";

/**
 * The content of any radio item. Use it to wrap any labels, descriptions, or content of a radio item.
 * Use it as a child of `RadioGroup.Item`, `RadioGroup.ListItem`, or `RadioGroup.Card`.
 *
 * @see https://mantle.ngrok.com/components/forms/radio-group#radiogroupitemcontent
 *
 * @example
 * ```tsx
 * <RadioGroup.Root defaultValue="option1">
 *   <RadioGroup.Item value="option1">
 *     <RadioGroup.Indicator />
 *     <RadioGroup.ItemContent>
 *       <Text weight="strong">Option 1</Text>
 *       <Text size="sm">Description for option 1</Text>
 *     </RadioGroup.ItemContent>
 *   </RadioGroup.Item>
 * </RadioGroup.Root>
 * ```
 */
const ItemContent = ({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	...props
}: RadioItemContentProps) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "radio-group-item-content")}
			className={clsx("min-w-0 flex-1 group-has-[>input:disabled]/radio:opacity-50", className)}
			{...props}
		>
			{children}
		</Component>
	);
};

export {
	//,
	ItemContent,
};
