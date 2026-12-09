/**
 * Re-exports for the Empty component.
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 */

import * as EmptyParts from "./empty-parts.js";

/**
 * Compound component for rendering empty states. Use with `Empty.Root`,
 * `Empty.Icon`, `Empty.Title`, `Empty.Description`, and `Empty.Actions`.
 *
 * @useWhen A region has no data, no results, or no access to show.
 *
 * @siblings
 * - `Skeleton`: the region is still loading.
 * - `Alert`: a message sits beside content that still exists.
 * - `Well`: the state needs an inset panel; compose `Empty.Root` inside a `Well`.
 *
 * @do Compose `Empty.Icon`, `Empty.Title`, `Empty.Description`, and `Empty.Actions` as direct children
 * of `Empty.Root`, and pass the icon to the `svg` prop of `Empty.Icon`.
 * @do Write different copy for no data and for no results: an action that creates the first item, or
 * an action that clears the filter.
 * @do Host it in `DataTable.EmptyRow` inside a `DataTable`. The row spans every column, and
 * `Empty.Root` centers itself.
 * @do Set the heading level with `asChild` on `Empty.Title`, which renders an `h3`.
 * @dont Pass `image` and `description` props, as Ant Design's `Empty` teaches, or wrap the parts in the
 * `EmptyHeader` and `EmptyMedia` parts of shadcn/ui. Compose the parts in `Empty.Root`.
 * @dont Show `Empty` while the data loads. Render it only when the result is known to be empty, and
 * show a `Skeleton` only for a load that is long enough to notice.
 * @dont Center it yourself in a `<td>` with a `colSpan`. Use `DataTable.EmptyRow`.
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * Composition:
 * ```
 * Empty.Root
 * ├── Empty.Icon
 * ├── Empty.Title
 * ├── Empty.Description
 * └── Empty.Actions
 * ```
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Icon svg={<GhostIcon />} />
 *   <Empty.Title>No endpoints yet</Empty.Title>
 *   <Empty.Description>
 *     Create your first endpoint to get started.
 *   </Empty.Description>
 *   <Empty.Actions>
 *     <Button appearance="filled" intent="neutral">Create endpoint</Button>
 *   </Empty.Actions>
 * </Empty.Root>
 * ```
 */
const Empty = EmptyParts;

export {
	//,
	Empty,
};
