import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Content for assistive technology only. Renders a native `<span>` clipped to
 * a one-pixel box (the `sr-only` technique, never `display: none`). Screen
 * readers read the content; sighted users never see it.
 *
 * **When to use**
 * - State context the visual design already carries: "(opens in a new tab)" on an external link, a caption on a layout table.
 * - Give a screen reader a text alternative for content it cannot read, such as a decorative chart.
 * - Style the message of a {@link https://mantle.ngrok.com/components/primitives/live-region LiveRegion}, which builds on the same technique.
 *
 * **When not to use**
 * - To name an icon-only control. Voice-control software skips a control whose only label is hidden DOM text, so use `aria-label`, as {@link https://mantle.ngrok.com/components/actions/icon-button IconButton}'s required `label` prop does.
 * - To hide content from assistive technology too. Use the `hidden` attribute or `aria-hidden`.
 * - For a link that appears on focus. Use {@link https://mantle.ngrok.com/components/primitives/skip-to-main-link SkipToMainLink}.
 *
 * **Polymorphism.** Pass `asChild` to hide a more semantic element instead of
 * the default `<span>` (a `<caption>`, a `<legend>`, a heading).
 *
 * | Data Attribute | Value               | Description                                                               |
 * | -------------- | ------------------- | ------------------------------------------------------------------------- |
 * | `data-slot`    | `"visually-hidden"` | Stamped on the rendered element, and joined onto the child via `asChild`. |
 *
 * @useWhen Give screen readers text that sighted users never see, such as "(opens in a new tab)" on
 * an external link.
 *
 * @siblings
 * - `LiveRegion`: screen readers must announce the text when it changes.
 * - `IconButton`: the text names an icon-only button; pass it as the `label` prop.
 * - `SkipToMainLink`: the hidden content is a skip link that shows on focus.
 *
 * @do Put text that the visual design already carries in it, such as " (opens in a new tab)" after an
 * external link.
 * @do Pass `asChild` to hide a more semantic element, such as a `<caption>` or a `<legend>`.
 * @dont Name an icon-only button with hidden text, as Bootstrap's `visually-hidden` examples teach.
 * Voice-control software skips a control whose only name is hidden text, so use `IconButton` and its
 * required `label`.
 * @dont Hide content with `display: none` or the `hidden` attribute and expect a screen reader to read
 * it. Those hide it from everyone. `VisuallyHidden` keeps it in the accessibility tree.
 * @dont Use it for text that changes and must be announced. Use `LiveRegion`.
 *
 * @see https://mantle.ngrok.com/components/primitives/visually-hidden
 * @see https://webaim.org/techniques/css/invisiblecontent/
 *
 * @example
 * ```tsx
 * import { VisuallyHidden } from "@ngrok/mantle/visually-hidden";
 *
 * <a href="https://status.ngrok.com" target="_blank" rel="noreferrer">
 *   ngrok status
 *   <VisuallyHidden> (opens in a new tab)</VisuallyHidden>
 * </a>
 * ```
 */
const VisuallyHidden = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ComponentProps<"span"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "span";
	return (
		<Comp
			key="visually-hidden"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "visually-hidden")}
			className={cx("sr-only", className)}
			{...props}
		/>
	);
};

export {
	//,
	VisuallyHidden,
};
