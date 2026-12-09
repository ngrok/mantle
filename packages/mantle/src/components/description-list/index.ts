/**
 * Re-exports for the Description List component.
 *
 * @see https://mantle.ngrok.com/components/data-display/description-list
 */

import * as DescriptionListParts from "./description-list-parts.js";

/**
 * A semantically correct description list built on the HTML `<dl>` element.
 * Renders a list of label/value pairs with alternating row backgrounds,
 * commonly used in detail views to display metadata about a resource
 * (e.g., API keys, secrets, domains).
 *
 * Compose with `DescriptionList.Item`, `DescriptionList.Label`, and
 * `DescriptionList.Value` as direct children.
 *
 * @useWhen Show the label and value pairs of one resource, such as the metadata on a detail page.
 *
 * @siblings
 * - `Table`: several records share the same columns.
 * - `Strata`: the pairs are headed sections of controls, not read-only data.
 *
 * @do Wrap each pair in `DescriptionList.Item`, with one `DescriptionList.Label` and one
 * `DescriptionList.Value` inside it.
 * @do Put an action beside a value as an `IconButton` with `size="2xs"`, and wrap the value text in
 * its own element. A row with the action is then the same height as a row without one.
 * @do Show a long URL or ID with `TruncatedText` when it must stay on one line, or set
 * `wrap-anywhere` on `DescriptionList.Value` to show all of it. The value column already has a `0` minimum width.
 * @dont Pass an `items` array or `column` and `bordered` props, as Ant Design `Descriptions` does.
 * Compose one `DescriptionList.Item` for each pair.
 * @dont Put `DescriptionList.Label` and `DescriptionList.Value` straight in `DescriptionList.Root`,
 * as a native `<dl>` allows. The root stripes every other child, so the stripes then fall on
 * labels and values, not on rows.
 * @dont Build label and value pairs from a two-column `Table` or a grid of text, as an MUI layout
 * does. Use `DescriptionList` for one record, and `Table` when several records share the same
 * columns.
 *
 * @see https://mantle.ngrok.com/components/data-display/description-list
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dl
 *
 * @example
 * Composition:
 * ```
 * DescriptionList.Root
 * └── DescriptionList.Item
 *     ├── DescriptionList.Label
 *     └── DescriptionList.Value
 * ```
 *
 * @example
 * ```tsx
 * <DescriptionList.Root>
 *   <DescriptionList.Item>
 *     <DescriptionList.Label>Name</DescriptionList.Label>
 *     <DescriptionList.Value>my-api-key</DescriptionList.Value>
 *   </DescriptionList.Item>
 *   <DescriptionList.Item>
 *     <DescriptionList.Label>ID</DescriptionList.Label>
 *     <DescriptionList.Value>
 *       aigk_2fKm9x8Hn3QpYT7zKlR0vW5
 *     </DescriptionList.Value>
 *   </DescriptionList.Item>
 * </DescriptionList.Root>
 * ```
 */
const DescriptionList = DescriptionListParts;

export {
	//,
	DescriptionList,
};

export type {
	//,
	DescriptionListItemProps,
	DescriptionListLabelProps,
	DescriptionListProps,
	DescriptionListValueProps,
} from "./description-list.js";
