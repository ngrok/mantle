import { joinDataSlot } from "../../utils/data-slot.js";
import { FloatArrow } from "../../utils/float/parts.js";
import type { HoverCardArrowProps } from "./hover-card.js";

/**
 * An optional tip that points from `HoverCard.Content` at its trigger. Render
 * it as a direct child of `HoverCard.Content`. It moves to the edge of the card
 * that faces the trigger and centers on the trigger, also after the card flips
 * or shifts.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-float-arrow` | `""` | On the `<span>` around the arrow's `<svg>`. The float moves it to the edge that faces the anchor. |
 *
 * @see https://mantle.ngrok.com/components/overlays/hover-card#hovercardarrow
 *
 * @example
 * ```tsx
 * <HoverCard.Root>
 *   <HoverCard.Trigger asChild>
 *     <a href="https://ngrok.com">ngrok</a>
 *   </HoverCard.Trigger>
 *   <HoverCard.Content>
 *     <HoverCard.Arrow />
 *     <p>Unified ingress for developers.</p>
 *   </HoverCard.Content>
 * </HoverCard.Root>
 * ```
 */
const Arrow = ({ "data-slot": dataSlot, ...props }: HoverCardArrowProps) => (
	<FloatArrow data-slot={joinDataSlot(dataSlot, "hover-card-arrow")} {...props} />
);

export {
	//,
	Arrow,
};
