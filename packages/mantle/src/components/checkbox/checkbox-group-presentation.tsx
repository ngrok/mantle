import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { CheckboxGroupItemContentProps } from "./checkbox-group.js";

/**
 * The content of a checkbox card: its title, description, and any other
 * content. It fills the space beside the indicator and dims with a disabled
 * card.
 *
 * @see https://mantle.ngrok.com/components/forms/checkbox#checkboxgroupitemcontent
 *
 * @example
 * ```tsx
 * <CheckboxGroup.Root aria-label="Interests" defaultValue={["tunnels"]} name="interests">
 *   <CheckboxGroup.Card value="tunnels">
 *     <CheckboxGroup.ItemContent>
 *       <p className="text-strong font-medium">Tunnels</p>
 *       <p className="text-muted">Put a local service online.</p>
 *     </CheckboxGroup.ItemContent>
 *     <CheckboxGroup.Indicator />
 *   </CheckboxGroup.Card>
 *   <CheckboxGroup.Card value="gateway">
 *     <CheckboxGroup.ItemContent>
 *       <p className="text-strong font-medium">API gateway</p>
 *       <p className="text-muted">Secure and route API traffic.</p>
 *     </CheckboxGroup.ItemContent>
 *     <CheckboxGroup.Indicator />
 *   </CheckboxGroup.Card>
 * </CheckboxGroup.Root>
 * ```
 */
const ItemContent = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: CheckboxGroupItemContentProps) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "checkbox-group-item-content")}
			className={cx("min-w-0 flex-1 group-has-[>input:disabled]/checkbox:opacity-50", className)}
			{...props}
		/>
	);
};

export {
	//,
	ItemContent,
};
