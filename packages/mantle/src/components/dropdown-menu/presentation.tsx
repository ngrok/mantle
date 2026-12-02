import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Separator } from "../separator/separator.js";
import { Slot } from "../slot/index.js";

/**
 * A group container for organizing related dropdown menu items.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenugroup
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Group>
 *       <DropdownMenu.Label>Account</DropdownMenu.Label>
 *       <DropdownMenu.Item>Profile</DropdownMenu.Item>
 *       <DropdownMenu.Item>Settings</DropdownMenu.Item>
 *     </DropdownMenu.Group>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Group = ({
	asChild = false,
	"data-slot": dataSlot,
	className,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-group")}
			role="group"
			className={cx("between:mbe-px", className)}
			{...props}
		/>
	);
};

/**
 * A label for a group of dropdown menu items.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenulabel
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Label>My Account</DropdownMenu.Label>
 *     <DropdownMenu.Item>Profile</DropdownMenu.Item>
 *     <DropdownMenu.Item>Settings</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Label = ({
	asChild = false,
	className,
	"data-slot": dataSlot,
	inset,
	...props
}: ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/** Adds left padding, to line up with items that have an icon. */
		inset?: boolean;
	}) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-label")}
			className={cx("px-2 py-1.5 text-sm font-medium", inset && "pl-8", className)}
			{...props}
		/>
	);
};

/**
 * A visual separator between dropdown menu items or groups.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenuseparator
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>Edit</DropdownMenu.Item>
 *     <DropdownMenu.Item>Copy</DropdownMenu.Item>
 *     <DropdownMenu.Separator />
 *     <DropdownMenu.Item>Delete</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const DropdownSeparator = ({
	"data-slot": dataSlot,
	className,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		data-slot={joinDataSlot(dataSlot, "dropdown-menu-separator")}
		className={cx("-mx-1.25 my-1 w-auto", className)}
		{...props}
	/>
);

/**
 * A keyboard shortcut indicator for dropdown menu items. It locks
 * `translate="no"`, because a translated key name names the wrong key.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu#dropdownmenushortcut
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>
 *       Save
 *       <DropdownMenu.Shortcut>⌘S</DropdownMenu.Shortcut>
 *     </DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const Shortcut = ({
	"data-slot": dataSlot,
	className,
	...props
}: Omit<ComponentProps<"span">, "translate"> & WithDataSlot) => {
	return (
		<span
			data-slot={joinDataSlot(dataSlot, "dropdown-menu-shortcut")}
			className={cx("ml-auto text-xs tracking-widest opacity-60", className)}
			{...props}
			// Why after the spread: a wider props object can still carry `translate`
			// past the type, and a translated shortcut key names the wrong key.
			translate="no"
		/>
	);
};

export {
	//,
	Group,
	Label,
	DropdownSeparator,
	Shortcut,
};
