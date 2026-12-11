/**
 * Re-exports for the Segmented Control component.
 *
 * @see https://mantle.ngrok.com/components/forms/segmented-control
 */

import * as SegmentedControlParts from "./segmented-control-parts.js";

/**
 * A row of segments that switches between a few short options, like a view
 * or an environment. A tinted thumb slides to the checked item,
 * and a mouse or a finger can drag it. It is a radio group underneath, with
 * the same keyboard, ARIA, and form contract as `RadioGroup`.
 *
 * @useWhen Switch between a few short options in one compact, inline row, such as a view, an
 * environment, or a filter.
 *
 * @siblings
 * - `RadioGroup`: a form field whose options need a description, or stack in a column.
 * - `Tabs`: each option shows its own panel of content.
 * - `Select`: the set is long, or the row has little space.
 *
 * @do Name the control with `aria-label` on `SegmentedControl.Root`, or with `aria-labelledby` that
 * points at a visible label.
 * @do Set `size` on `SegmentedControl.Root`. The items take no `size`, so all items share one
 * height.
 * @do Pass an icon through `icon` on `SegmentedControl.Item`. For an icon-only item, pass no
 * children, name it with `aria-label`, and set `w-fit` on `SegmentedControl.Root`. The items are
 * then square, like an `IconButton`.
 * @dont Pass an `options` or `data` array, as Ant Design's `Segmented` and Mantine's
 * `SegmentedControl` teach. Compose one `SegmentedControl.Item` for each option.
 * @dont Expect a click on the checked item to clear the value, as MUI's `ToggleButtonGroup`
 * allows. `SegmentedControl` is a radio group, so one item stays checked.
 * @dont Use it when each option shows its own panel of content. Use `Tabs`.
 *
 * @see https://mantle.ngrok.com/components/forms/segmented-control
 *
 * @example
 * Composition:
 * ```
 * SegmentedControl.Root
 * └── SegmentedControl.Item
 * ```
 *
 * @example
 * ```tsx
 * <SegmentedControl.Root aria-label="Environment" defaultValue="production">
 *   <SegmentedControl.Item value="development">Dev</SegmentedControl.Item>
 *   <SegmentedControl.Item value="staging">Staging</SegmentedControl.Item>
 *   <SegmentedControl.Item value="production">Prod</SegmentedControl.Item>
 * </SegmentedControl.Root>
 * ```
 */
const SegmentedControl = SegmentedControlParts;

export {
	//,
	SegmentedControl,
};
