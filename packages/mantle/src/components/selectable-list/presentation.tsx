import type { ComponentProps } from "react";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import * as Choice from "../choice/choice-parts.js";

/**
 * The emphasized title of a `SelectableList.Item`, rendered as `Choice.Label`:
 * a real `<label>` wired to the row's checkbox, so clicking it toggles the row
 * and it supplies the checkbox's accessible name.
 *
 * @see https://mantle.ngrok.com/components/data-display/selectable-list
 *
 * @example
 * ```tsx
 * <SelectableList.Root options={options} value={selected} onValueChange={setSelected}>
 *   <SelectableList.Filter placeholder="Filter access keys…" />
 *   <SelectableList.SelectAll>Select all</SelectableList.SelectAll>
 *   <SelectableList.Viewport aria-label="Access keys" className="max-h-80">
 *     {(option) => (
 *       <SelectableList.Item value={option.value}>
 *         <SelectableList.ItemTitle>{option.label}</SelectableList.ItemTitle>
 *         <SelectableList.ItemDescription>{option.description}</SelectableList.ItemDescription>
 *       </SelectableList.Item>
 *     )}
 *   </SelectableList.Viewport>
 *   <SelectableList.Empty>No access keys found.</SelectableList.Empty>
 * </SelectableList.Root>
 * ```
 */
const ItemTitle = ({
	"data-slot": dataSlot,
	...props
}: ComponentProps<typeof Choice.Label> & WithDataSlot) => (
	<Choice.Label data-slot={joinDataSlot(dataSlot, "selectable-list-item-title")} {...props} />
);

/**
 * The de-emphasized sub-line of a `SelectableList.Item`, rendered as
 * `Choice.Description`, wired to the row's checkbox via `aria-describedby`
 * (never a second label).
 *
 * @see https://mantle.ngrok.com/components/data-display/selectable-list
 *
 * @example
 * ```tsx
 * <SelectableList.Root options={options} value={selected} onValueChange={setSelected}>
 *   <SelectableList.Filter placeholder="Filter access keys…" />
 *   <SelectableList.SelectAll>Select all</SelectableList.SelectAll>
 *   <SelectableList.Viewport aria-label="Access keys" className="max-h-80">
 *     {(option) => (
 *       <SelectableList.Item value={option.value}>
 *         <SelectableList.ItemTitle>{option.label}</SelectableList.ItemTitle>
 *         <SelectableList.ItemDescription>{option.description}</SelectableList.ItemDescription>
 *       </SelectableList.Item>
 *     )}
 *   </SelectableList.Viewport>
 *   <SelectableList.Empty>No access keys found.</SelectableList.Empty>
 * </SelectableList.Root>
 * ```
 */
const ItemDescription = ({
	"data-slot": dataSlot,
	...props
}: ComponentProps<typeof Choice.Description> & WithDataSlot) => (
	<Choice.Description
		data-slot={joinDataSlot(dataSlot, "selectable-list-item-description")}
		{...props}
	/>
);

export {
	//,
	ItemTitle,
	ItemDescription,
};
