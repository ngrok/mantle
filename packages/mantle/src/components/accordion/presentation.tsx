import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * The padded inner region of an `Accordion.Item`'s `Accordion.Content`, where the
 * section's body content lives. Owns the body's padding so `Accordion.Content` can
 * stay a zero-padding animation viewport: a padded `h-0` border-box can't
 * collapse below its padding, so keeping the padding here lets the closed slide
 * reach zero height. The `pt-1` is the focus ring's vertical clearance: the
 * trigger keeps its `py-4` when open, and its `ring-4` paints 4px below the
 * button, so the ring stays off the body's first line (see `Accordion.Trigger`). Text inherits the ambient
 * size rather than being forced to a fixed size. Set a text class where you need one.
 * Override `className` to retune the padding (e.g. `pb-0`, `px-6`); `cx` resolves
 * last-wins.
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#accordionbody
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body className="pb-6">
 *         Yes. It adheres to the WAI-ARIA disclosure pattern.
 *       </Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Body = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		ref={ref}
		{...props}
		data-slot={joinDataSlot(dataSlot, "accordion-body")}
		className={cx("pt-1 pb-4", className)}
	/>
);

export {
	//,
	Body,
};
