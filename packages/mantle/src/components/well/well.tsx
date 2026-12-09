import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/index.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

type WellProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * A recessed, inset container used to visually group and de-emphasize content
 * relative to the surrounding surface, such as code samples, supplementary
 * notes, or read-only summaries.
 *
 * Renders a `<div>` by default. Pass `asChild` to render as a different element
 * or your own component, forwarding all class names, `data-*` attributes, and
 * the ref onto that child.
 *
 * @useWhen De-emphasize a block of content relative to the surface around it.
 *
 * @siblings
 * - `Card`: the content is primary and needs a raised box, a header, or a footer.
 * - `Empty`: the block is a zero-data state; compose `Empty.Root` inside a `Well` to inset it.
 * - `CodeBlock`: the content is code and needs highlighting and a copy button.
 *
 * @do Add the padding you need with a class, such as `className="p-4"`.
 * @do Compose `Empty.Root` inside a `Well` for a zero-data state that needs an inset panel.
 * @do Pass `asChild` with a labeled `<section>` when the block is a region of its own.
 * @dont Expect padding, as the Bootstrap 3 `.well` had, or look for a `Well.Body` part. `Well` is
 * one `<div>` with a border, an inset shadow, and no padding.
 * @dont Put the primary content of a page in a `Well`, or give it a header and a footer. A `Well`
 * pushes its content back: use `Card` for content that leads.
 *
 * @see https://mantle.ngrok.com/components/structure/well
 *
 * @example
 * ```tsx
 * <Well>
 *   <p>Eu ad sint laborum nostrud ullamco esse.</p>
 * </Well>
 * ```
 *
 * @example
 * ```tsx
 * <Well asChild>
 *   <section aria-label="Summary">…</section>
 * </Well>
 * ```
 */
const Well = ({ "data-slot": dataSlot, asChild = false, className, ref, ...props }: WellProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			key="well"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "well")}
			className={cx("border-card-muted bg-base relative rounded-xl border shadow-inner", className)}
			{...props}
		/>
	);
};

export {
	//,
	Well,
};
