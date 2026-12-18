import type { ComponentProps, ReactNode } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { SvgOnly } from "../icon/svg-only.js";
import type { SvgAttributes } from "../icon/types.js";
import { Slot } from "../slot/index.js";

/**
 * The root container for an empty state. Centers content horizontally
 * with consistent vertical padding and max-width.
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Title>No results found</Empty.Title>
 *   <Empty.Description>Try adjusting your search or filters.</Empty.Description>
 * </Empty.Root>
 * ```
 */
const Root = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "empty")}
			className={cx("mx-auto flex max-w-lg flex-col items-center p-6 text-center", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

type EmptyIconProps = Omit<SvgAttributes, "children"> & {
	/**
	 * A single SVG icon element.
	 */
	svg: ReactNode;
} & WithDataSlot;

/**
 * Renders a large icon for the empty state. Pass a single SVG icon element
 * via the `svg` prop (e.g. from `@ngrok/mantle-icons`).
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Icon svg={<GhostIcon />} />
 * </Empty.Root>
 * ```
 */
const Icon = ({ "data-slot": dataSlot, className, svg, ...props }: EmptyIconProps) => {
	return (
		<SvgOnly
			data-slot={joinDataSlot(dataSlot, "empty-icon")}
			className={cx("mb-1 size-10 text-neutral-400", className)}
			svg={svg}
			{...props}
		/>
	);
};

/**
 * The heading text for the empty state. Renders as an `h3` by default. Use the
 * `asChild` prop to render as a different heading level (e.g. `h1`, `h2`).
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Title asChild>
 *     <h2>No endpoints yet</h2>
 *   </Empty.Title>
 * </Empty.Root>
 * ```
 */
const Title = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	...props
}: ComponentProps<"h3"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "h3";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "empty-title")}
			className={cx("text-strong text-pretty text-sm font-medium font-sans", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * Supporting descriptive text below the title. Renders as a `div` with
 * `between:mbe-4` so multiple paragraphs can be placed inside. Use the `asChild`
 * prop to render as a different element.
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Description>
 *     <p>Something went wrong.</p>
 *     <p>Please try again in a few minutes.</p>
 *   </Empty.Description>
 * </Empty.Root>
 * ```
 */
const Description = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "empty-description")}
			className={cx("text-muted between:mbe-4 text-pretty text-sm font-sans", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * A container for action buttons or links in the empty state.
 *
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * <Empty.Root>
 *   <Empty.Actions>
 *     <Button type="button" appearance="filled" intent="neutral">Create endpoint</Button>
 *     <Button type="button" appearance="outlined" intent="neutral">Go back</Button>
 *   </Empty.Actions>
 * </Empty.Root>
 * ```
 */
const Actions = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "empty-actions")}
			className={cx("mt-4 flex items-center gap-2", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

export {
	//,
	Root,
	Icon,
	Title,
	Description,
	Actions,
};
