import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Separator } from "../separator/separator.js";

/**
 * Used to visually separate items or groups of items in the select content.
 *
 * | Data Attribute | Value                | Description               |
 * | -------------- | -------------------- | ------------------------- |
 * | `data-slot`    | `"select-separator separator"` | On the separator element, joined ahead of `Separator`'s own slot. |
 *
 * @see https://mantle.ngrok.com/components/forms/select#selectseparator
 *
 * @example
 * ```tsx
 * <Select.Root>
 *   <Select.Trigger>
 *     <Select.Value placeholder="Select a fruit" />
 *   </Select.Trigger>
 *   <Select.Content>
 *     <Select.Group>
 *       <Select.Label>Fruits</Select.Label>
 *       <Select.Item value="apple">Apple</Select.Item>
 *       <Select.Item value="banana">Banana</Select.Item>
 *       <Select.Item value="cherry">Cherry</Select.Item>
 *     </Select.Group>
 *     <Select.Separator />
 *     <Select.Group>
 *       <Select.Label>Veggies</Select.Label>
 *       <Select.Item value="carrot">Carrot</Select.Item>
 *       <Select.Item value="cucumber">Cucumber</Select.Item>
 *     </Select.Group>
 *   </Select.Content>
 * </Select.Root>
 * ```
 */
const SelectSeparatorComponent = ({
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "select-separator")}
		className={cx("-mx-1 my-1 h-px w-auto", className)}
		{...props}
	/>
);

export {
	//,
	SelectSeparatorComponent,
};
