import type { ComponentProps } from "react";
import type { SelfClosingWithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

type Props = Omit<ComponentProps<"div">, "children"> & SelfClosingWithAsChild & WithDataSlot;

/**
 * A skeleton is a placeholder for content that is loading. By rendering a
 * neutral block where real content will eventually appear, you give the
 * user an early sense of layout and reduce both perceived loading time
 * and Cumulative Layout Shift (CLS).
 *
 * **When to use**
 * - Async-loaded content where the eventual shape is predictable (lists,
 *   cards, tables, avatars).
 * - On initial page load, before data has resolved.
 *
 * **When not to use**
 * - For very short fetches (< 200 ms). A flash of skeleton is more
 *   distracting than helpful.
 * - To convey error or empty states. Use {@link https://mantle.ngrok.com/components/feedback/empty Empty} instead.
 * - As a permanent decorative shape.
 *
 * **Sizing.** Default height is `1rem`. Override `className` with `h-*`,
 * `w-*`, and `rounded-*` utilities to match the real content's dimensions.
 * The more closely the skeleton matches, the less layout shift on swap.
 *
 * **Accessibility.** Skeletons are decorative and convey no semantic
 * meaning to assistive tech, so the element renders `aria-hidden="true"` by
 * default; pass `aria-hidden={false}` to opt out. If the underlying region
 * is loading, also announce it to screen readers, for example wrap it in an
 * element with `role="status"` and a visually-hidden "Loading…" label.
 *
 * @useWhen Hold the place of content while it loads, in the shape that the content will take.
 *
 * @siblings
 * - `Empty`: the region loaded and has no data, no results, or no access to show.
 * - `ProgressBar`: a task shows how much of it is complete.
 *
 * @do Size it with `h-*`, `w-*`, and `rounded-*` classes in `className` to match the content it
 * holds the place of. The default is a bar `1rem` tall.
 * @do Wrap the loading region in an element with `role="status"` and a visually hidden "Loading…"
 * label. `Skeleton` is `aria-hidden`, so it tells assistive technology nothing.
 * @dont Pass `variant="circular"`, `width`, or `height`, as MUI's `Skeleton` teaches. Use classes,
 * such as `className="size-12 rounded-full"`.
 * @dont Wrap the real content in it with a `loading` or `isLoaded` prop, as Ant Design and Chakra
 * teach. Render `Skeleton` in place of the content, then render the content. With `asChild`, its one
 * child is the placeholder element, not the content.
 * @dont Show it for a fetch under about 200 ms. A flash of skeleton distracts more than it helps.
 * @dont Use it for an error state, an empty state, or a permanent decorative shape. Use `Empty` for an
 * error or an empty state.
 *
 * @see https://mantle.ngrok.com/components/feedback/skeleton
 *
 * @example
 * ```tsx
 * import { Skeleton } from "@ngrok/mantle/skeleton";
 *
 * // Text-line placeholder.
 * <Skeleton className="w-1/2" />
 *
 * // Avatar placeholder.
 * <Skeleton className="h-12 w-12 rounded-full" />
 *
 * // Announce loading state to assistive tech.
 * <div role="status" aria-live="polite">
 *   <span className="sr-only">Loading profile…</span>
 *   <Skeleton className="h-12 w-12 rounded-full" />
 * </div>
 * ```
 */
const Skeleton = ({ "data-slot": dataSlot, asChild = false, className, ref, ...props }: Props) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "skeleton")}
			// Why before the spread: a consumer `aria-hidden={false}` must win.
			aria-hidden
			className={cx(
				"h-4 animate-pulse motion-reduce:animate-none rounded-md bg-gray-300/25 dark:bg-gray-950/10",
				className,
			)}
			ref={ref}
			{...props}
		/>
	);
};

export {
	//,
	Skeleton,
};
