import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * The emphasized title line inside a `List.Item`, in the stronger foreground
 * color. A styled `<span>`.
 *
 * @see https://mantle.ngrok.com/components/data-display/list
 *
 * @example
 * ```tsx
 * <List.Root aria-label="Your accounts" className="max-h-80">
 *   {accounts.map((account) => (
 *     <List.Item key={account.id} onClick={() => switchTo(account.id)}>
 *       <List.ItemTitle>{account.name}</List.ItemTitle>
 *       <List.ItemDescription>{account.plan}</List.ItemDescription>
 *     </List.Item>
 *   ))}
 * </List.Root>
 * ```
 */
const ItemTitle = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"span"> & WithDataSlot) => (
	<span
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "list-item-title")}
		className={cx("text-strong font-medium", className)}
		{...props}
	/>
);

/**
 * The de-emphasized sub-line inside a `List.Item`, in the muted body color. A
 * styled `<span>`.
 *
 * @see https://mantle.ngrok.com/components/data-display/list
 *
 * @example
 * ```tsx
 * <List.Root aria-label="Your accounts" className="max-h-80">
 *   {accounts.map((account) => (
 *     <List.Item key={account.id} onClick={() => switchTo(account.id)}>
 *       <List.ItemTitle>{account.name}</List.ItemTitle>
 *       <List.ItemDescription>{account.plan}</List.ItemDescription>
 *     </List.Item>
 *   ))}
 * </List.Root>
 * ```
 */
const ItemDescription = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"span"> & WithDataSlot) => (
	<span
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "list-item-description")}
		className={cx("text-body leading-4", className)}
		{...props}
	/>
);

export {
	//,
	ItemTitle,
	ItemDescription,
};
