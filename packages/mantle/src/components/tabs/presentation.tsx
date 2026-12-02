import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * A badge to render inside a tab trigger, typically a count or a status indicator.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value          | Description           |
 * | -------------- | -------------- | --------------------- |
 * | `data-slot`    | `"tabs-badge"` | On the badge element. |
 *
 * @see https://mantle.ngrok.com/components/navigation/tabs#tabsbadge
 *
 * @example
 * ```tsx
 * <Tabs.Root defaultValue="account">
 *   <Tabs.List>
 *     <Tabs.Trigger value="account">
 *       Account <Tabs.Badge>5</Tabs.Badge>
 *     </Tabs.Trigger>
 *     <Tabs.Trigger value="password">Password</Tabs.Trigger>
 *   </Tabs.List>
 *   <Tabs.Separator />
 * </Tabs.Root>
 * ```
 */
const Badge = ({
	className,
	children,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"span"> & WithDataSlot) => (
	<span
		data-slot={joinDataSlot(dataSlot, "tabs-badge")}
		className={cx(
			"rounded-full bg-neutral-500/20 px-1.5 text-xs font-medium text-gray-600",
			"group-aria-selected/tab-trigger:bg-neutral-950/10 group-aria-selected/tab-trigger:text-strong group-hover/tab-trigger:group-enabled/tab-trigger:group-aria-selected/tab-trigger:text-strong",
			"group-hover/tab-trigger:group-enabled/tab-trigger:text-gray-700",
			className,
		)}
		{...props}
	>
		{children}
	</span>
);

export {
	//,
	Badge,
};
