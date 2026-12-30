import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon } from "../icon/icon.js";

// Why no "use client": `Details` and `Summary` hold no state and read no context, so a
// Server Component renders them and the browser opens and closes them with no JavaScript.
// Why an inline caret: a Phosphor icon module calls `createContext`, which a Server
// Component cannot import. The path is Phosphor's bold `CaretDown`.

/**
 * A native disclosure section with the `Accordion` look, rendered as a `<details>`.
 * The browser owns the open state, so it needs no client JavaScript and works in a
 * Server Component. Give each section of a group the same `name` to keep at most one
 * open. Put a {@link Summary} first, then the content. Adjacent sections draw a divider
 * between them.
 *
 * Use `Accordion` instead when the page reads or sets the open state, or when a header
 * holds a control beside the toggle. Do not mix `Details` with `Accordion` parts.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"details"` | The section. |
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#details-and-summary
 *
 * @example
 * ```tsx
 * <Details name="faq" open>
 *   <Summary>How long does shipping take?</Summary>
 *   Two to five business days.
 * </Details>
 * <Details name="faq">
 *   <Summary>Can I return it?</Summary>
 *   Within 30 days.
 * </Details>
 * ```
 */
const Details = ({
	"data-slot": dataSlot,
	className,
	...props
}: ComponentProps<"details"> & WithDataSlot) => (
	<details
		{...props}
		data-slot={joinDataSlot(dataSlot, "details")}
		className={cx(
			// Why a top border on the next section: a group of `Details` has no wrapper part,
			// and a closing paragraph after the group must not get a divider.
			"w-full border-separator [[data-slot~=details]+&]:border-t",
			// The same slide and fade as `Accordion.Content`, on the native content box.
			// Why the padding moves with the height: the content box takes no
			// `border-box`, so a closed box with padding would stop short of zero height.
			// oxlint-disable-next-line mantle/no-layout-transition -- Why: the content box opens to its height, as `Accordion.Content` does.
			"[interpolate-size:allow-keywords] details-content:h-0 details-content:overflow-hidden details-content:pt-0 details-content:pb-0 details-content:opacity-0 details-content:transition-[height,opacity,padding,content-visibility] details-content:transition-discrete details-content:duration-200 details-content:ease-out-strong motion-reduce:details-content:transition-none open:details-content:h-auto open:details-content:pt-1 open:details-content:pb-4 open:details-content:opacity-100",
			className,
		)}
	/>
);

// Hoisted so each `Summary` reuses one element.
const caret = (
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor">
		<path d="M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z" />
	</svg>
);

/**
 * The header that toggles its {@link Details}, rendered as a `<summary>` with the
 * `Accordion.Trigger` look and a caret that turns when the section opens. The native
 * marker is hidden. Clicking anywhere in it toggles the section, so it holds only the
 * label. Hide the caret with `[&>[data-slot~=summary-icon]]:hidden`.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"summary"` | The header. |
 * | `data-slot` | `"summary-label"` | The label, a `display: contents` wrapper of `children`. |
 * | `data-slot` | `"summary-icon"` | The caret, the last child of the header. |
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion#details-and-summary
 *
 * @example
 * ```tsx
 * <Details name="faq">
 *   <Summary>Can I return it?</Summary>
 *   Within 30 days.
 * </Details>
 * ```
 */
const Summary = ({
	"data-slot": dataSlot,
	className,
	children,
	...props
}: ComponentProps<"summary"> & WithDataSlot) => (
	<summary
		{...props}
		data-slot={joinDataSlot(dataSlot, "summary")}
		className={cx(
			"flex w-full cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium outline-none [&::-webkit-details-marker]:hidden",
			// Why `-mx-2 px-2`: the focus ring gets room, and the label stays aligned with the content.
			"-mx-2 rounded-md px-2 focus-visible:focus-ring",
			className,
		)}
	>
		{/* Why the wrapper: a translation engine reparents a bare text label, and React then
		cannot swap it beside the caret. `contents` keeps the label in the flex row. */}
		<span data-slot="summary-label" className="contents">
			{children}
		</span>
		<Icon
			data-slot="summary-icon"
			svg={caret}
			className="h-lh w-4 shrink-0 self-start text-muted transition-transform duration-200 ease-out-strong in-[details[open]>summary]:rotate-180 motion-reduce:transition-none"
		/>
	</summary>
);

export {
	//,
	Details,
	Summary,
};
