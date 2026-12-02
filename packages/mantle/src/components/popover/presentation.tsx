import { joinDataSlot } from "../../utils/data-slot.js";
import { FloatArrow } from "../../utils/float/parts.js";
import type { PopoverArrowProps } from "./popover.js";

/**
 * An optional tip that points from `Popover.Content` at its anchor. Render it
 * as a direct child of `Popover.Content`. It moves to the edge of the content
 * that faces the anchor and centers on the anchor, also after the content
 * flips or shifts. It repaints the content's fill and border across its base,
 * so the two edges read as one line, and casts its own shadow, clipped at
 * that base.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-float-arrow` | `""` | On the `<span>` around the arrow's `<svg>`. The float moves it to the edge that faces the anchor. |
 * | `data-slot` | `"popover-arrow"` | On the `<svg>`, with any composing part's chain ahead of it. |
 *
 * @see https://mantle.ngrok.com/components/overlays/popover#popoverarrow
 *
 * @example
 * ```tsx
 * <Popover.Root>
 *   <Popover.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Open Popover
 *     </Button>
 *   </Popover.Trigger>
 *   <Popover.Content side="right">
 *     <Popover.Arrow />
 *     <p>This is the popover content.</p>
 *   </Popover.Content>
 * </Popover.Root>
 * ```
 */
const Arrow = ({ "data-slot": dataSlot, ...props }: PopoverArrowProps) => (
	<FloatArrow data-slot={joinDataSlot(dataSlot, "popover-arrow")} {...props} />
);

export {
	//,
	Arrow,
};
