import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

type LiveRegionProps = ComponentProps<"span"> &
	WithAsChild & {
		/**
		 * How urgently a screen reader announces a changed message: `"polite"`
		 * waits for the current utterance to finish, `"assertive"` interrupts it.
		 * `"polite"` renders `role="status"`; `"assertive"` renders `role="alert"`.
		 *
		 * @default "polite"
		 */
		politeness?: "polite" | "assertive";
	} & WithDataSlot;

/**
 * Announces its text to screen readers when the text changes. Renders a
 * persistent, visually hidden `<span>` live region with `role="status"` and
 * `aria-live="polite"`. When `politeness` is `"assertive"`, it renders
 * `role="alert"` alone: the role already carries assertive live-region
 * semantics, and a redundant `aria-live` makes VoiceOver on iOS announce the
 * message twice.
 *
 * A live region announces reliably only when it already exists in the
 * accessibility tree before its text changes. Keep `LiveRegion` mounted from
 * first paint and swap only its children. A screen reader does not
 * re-announce a message identical to the previous one; when the same message
 * must repeat, clear the children first. The derived `role` and `aria-live`
 * read as defaults: a `role` or `aria-live` prop wins.
 *
 * **When to use**
 * - Announce a completed client-side navigation: the new page name, after a route change.
 * - Announce an async result that moves focus nowhere: "3 results found", "Draft saved".
 *
 * **When not to use**
 * - For status the user must see. Use {@link https://mantle.ngrok.com/components/feedback/toast Toast}, which announces its message, or {@link https://mantle.ngrok.com/components/feedback/alert Alert}, which announces only when you pass it a `role`.
 * - For hidden text that never changes. Use {@link https://mantle.ngrok.com/components/primitives/visually-hidden VisuallyHidden}.
 *
 * **Polymorphism.** Pass `asChild` to render the live region as a different
 * element instead of the default `<span>`.
 *
 * | Data Attribute | Value           | Description                                                               |
 * | -------------- | --------------- | ------------------------------------------------------------------------- |
 * | `data-slot`    | `"live-region"` | Stamped on the rendered element, and joined onto the child via `asChild`. |
 *
 * @useWhen Announce a change to screen readers with no visible message, such as a save result or a
 * count of search results.
 *
 * @siblings
 * - `Toast`: sighted users also need to see the message.
 * - `Alert`: the message stays visible in the page. It announces only when you pass it a `role`.
 * - `VisuallyHidden`: the hidden text is static and needs no announcement.
 *
 * @do Mount `LiveRegion` from the first paint, and change only its children.
 * @do Clear the children before you repeat the same message. A screen reader does not announce a
 * message that is equal to the last one.
 * @do Keep the default `politeness="polite"`. Use `"assertive"` only for a message that must interrupt
 * the reader, such as a failure.
 * @dont Mount the region together with its message, such as `{saved && <LiveRegion>Saved</LiveRegion>}`.
 * A live region that mounts with text is often not announced. Mount it empty, then set its children.
 * @dont Pass `aria-live="assertive"` with `role="alert"`, as many examples do. Set
 * `politeness="assertive"`, which renders `role="alert"` alone, because VoiceOver on iOS reads both
 * twice.
 * @dont Use it for a message that sighted users must also see. Use a `Toast`, which announces its
 * message.
 *
 * @see https://mantle.ngrok.com/components/primitives/live-region
 * @see https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions
 *
 * @example
 * ```tsx
 * import { LiveRegion } from "@ngrok/mantle/live-region";
 *
 * // Mount the region before the first message, then swap the message.
 * function SearchResults({ results }: { results: string[] }) {
 *   return (
 *     <>
 *       <LiveRegion>{`${results.length} results found`}</LiveRegion>
 *       <ul>
 *         {results.map((result) => (
 *           <li key={result}>{result}</li>
 *         ))}
 *       </ul>
 *     </>
 *   );
 * }
 * ```
 */
const LiveRegion = ({
	"data-slot": dataSlot,
	asChild,
	className,
	politeness = "polite",
	ref,
	...props
}: LiveRegionProps) => {
	const Comp = asChild ? Slot : "span";
	return (
		<Comp
			key="live-region"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "live-region")}
			// Why a redundant aria-live next to role="status" only: some screen
			// reader and browser pairs honor only one of the two, but the same
			// pairing with role="alert" double-speaks in VoiceOver on iOS.
			role={politeness === "assertive" ? "alert" : "status"}
			aria-live={politeness === "assertive" ? undefined : "polite"}
			aria-atomic="true"
			className={cx("sr-only", className)}
			{...props}
		/>
	);
};

export {
	//,
	LiveRegion,
};
