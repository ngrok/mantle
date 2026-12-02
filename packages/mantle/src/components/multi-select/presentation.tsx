import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Separator } from "../separator/separator.js";
import type { MultiSelectEmptyProps, MultiSelectGroupDescriptionProps } from "./multi-select.js";

/**
 * Renders a description below a `MultiSelect.GroupLabel` inside a `MultiSelect.Group`.
 * States the group's purpose or constraints.
 *
 * @see https://mantle.ngrok.com/components/forms/multi-select#multiselectgroupdescription
 *
 * @example
 * ```tsx
 * <MultiSelect.Root>
 *   <MultiSelect.Trigger>
 *     <MultiSelect.TagValues />
 *     <MultiSelect.Input placeholder="Select regions..." />
 *   </MultiSelect.Trigger>
 *   <MultiSelect.Content>
 *     <MultiSelect.Group>
 *       <MultiSelect.GroupLabel>Regional Aliases</MultiSelect.GroupLabel>
 *       <MultiSelect.GroupDescription>
 *         Include all points of presence that are geographically within the region.
 *       </MultiSelect.GroupDescription>
 *       <MultiSelect.Item value="global">global</MultiSelect.Item>
 *     </MultiSelect.Group>
 *   </MultiSelect.Content>
 * </MultiSelect.Root>
 * ```
 */
const GroupDescription = ({
	"data-slot": dataSlot,
	className,
	children,
	ref,
	...props
}: MultiSelectGroupDescriptionProps) => {
	return (
		<p
			data-slot={joinDataSlot(dataSlot, "multi-select-group-description")}
			className={cx("text-muted px-2 pb-1 text-xs", className)}
			ref={ref}
			{...props}
		>
			{children}
		</p>
	);
};

/**
 * Renders a separator between MultiSelect.Items or MultiSelect.Groups.
 *
 * @see https://mantle.ngrok.com/components/forms/multi-select#multiselectseparator
 *
 * @example
 * ```tsx
 * <MultiSelect.Root>
 *   <MultiSelect.Trigger>
 *     <MultiSelect.TagValues />
 *     <MultiSelect.Input placeholder="Select items..." />
 *   </MultiSelect.Trigger>
 *   <MultiSelect.Content>
 *     <MultiSelect.Group>
 *       <MultiSelect.Item value="apple">Apple</MultiSelect.Item>
 *     </MultiSelect.Group>
 *     <MultiSelect.Separator />
 *     <MultiSelect.Group>
 *       <MultiSelect.Item value="carrot">Carrot</MultiSelect.Item>
 *     </MultiSelect.Group>
 *   </MultiSelect.Content>
 * </MultiSelect.Root>
 * ```
 */
const MultiSelectSeparatorComponent = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<typeof Separator> & WithDataSlot) => (
	<Separator
		data-slot={joinDataSlot(dataSlot, "multi-select-separator")}
		ref={ref}
		className={cx("my-1 w-auto", className)}
		{...props}
	/>
);

/**
 * Renders a message when no items match the current filter.
 *
 * @see https://mantle.ngrok.com/components/forms/multi-select#multiselectempty
 *
 * @example
 * ```tsx
 * <MultiSelect.Root>
 *   <MultiSelect.Trigger>
 *     <MultiSelect.TagValues />
 *     <MultiSelect.Input placeholder="Select items..." />
 *   </MultiSelect.Trigger>
 *   <MultiSelect.Content>
 *     {matches.length === 0 && (
 *       <MultiSelect.Empty>No results found</MultiSelect.Empty>
 *     )}
 *   </MultiSelect.Content>
 * </MultiSelect.Root>
 * ```
 */
const Empty = ({
	"data-slot": dataSlot,
	className,
	children,
	ref,
	...props
}: MultiSelectEmptyProps) => {
	return (
		<div
			data-slot={joinDataSlot(dataSlot, "multi-select-empty")}
			className={cx("mx-1 text-muted px-2 py-6 text-center text-sm", className)}
			ref={ref}
			role="presentation"
			{...props}
		>
			{children}
		</div>
	);
};

export {
	//,
	MultiSelectSeparatorComponent,
	Empty,
	GroupDescription,
};
