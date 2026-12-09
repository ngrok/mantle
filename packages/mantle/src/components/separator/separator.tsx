"use client";

import type { ComponentProps } from "react";
import { createContext, useContext } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

const orientations = ["horizontal", "vertical"] as const;
type Orientation = (typeof orientations)[number];

type SeparatorGroupContextShape = {
	orientation?: Orientation;
};

const SeparatorGroupContext = createContext<SeparatorGroupContextShape>({});

// Module-level constant so the Provider value identity is stable across renders.
const horizontalSeparatorGroupContextValue: SeparatorGroupContextShape = {
	orientation: "horizontal",
};

/**
 * A container to layout a group of horizontal separators and other children.
 * Overrides all children `Separator`s to be `orientation="horizontal"`.
 *
 * | Data Attribute                     | Value                            | Description                                       |
 * | ---------------------------------- | -------------------------------- | ------------------------------------------------- |
 * | `data-slot`                        | `"horizontal-separator-group"`   | Names the part.                                   |
 * | `data-horizontal-separator-group`  | present                          | Presence-only. Child separators stretch under it. |
 *
 * @see https://mantle.ngrok.com/components/structure/separator
 *
 * @example
 * ```tsx
 * <HorizontalSeparatorGroup>
 *   <Separator />
 *   <h3>ngrok mantle</h3>
 *   <Separator />
 * </HorizontalSeparatorGroup>
 *
 * <HorizontalSeparatorGroup>
 *   <h3>ngrok mantle</h3>
 *   <Separator />
 * </HorizontalSeparatorGroup>
 *
 * <HorizontalSeparatorGroup>
 *   <Separator />
 *   <h3>ngrok mantle</h3>
 * </HorizontalSeparatorGroup>
 * ```
 */
const HorizontalSeparatorGroup = ({
	"data-slot": dataSlot,
	className,
	children,
	asChild,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<SeparatorGroupContext.Provider value={horizontalSeparatorGroupContextValue}>
			<Comp
				data-slot={joinDataSlot(dataSlot, "horizontal-separator-group")}
				data-horizontal-separator-group
				className={cx(
					"group flex items-center gap-2 [&>*:not([data-separator])]:shrink-0",
					className,
				)}
				{...props}
			>
				{children}
			</Comp>
		</SeparatorGroupContext.Provider>
	);
};

type SeparatorProps = ComponentProps<"div"> &
	WithAsChild & {
		/**
		 * Either `horizontal` or `vertical`.
		 *
		 * @default "horizontal"
		 */
		orientation?: Orientation;
		/**
		 * If `true`, the separator renders with all accessibility-related attributes and role="separator".
		 * If `false`, the separator is purely decorative and all accessibility-related attributes
		 * are updated so that the rendered element is removed from the accessibility tree.
		 * This is the opposite of Radix's `decorative` prop: a mantle separator is decorative
		 * unless you set `semantic`.
		 *
		 * @default false
		 */
		semantic?: boolean;
	} & WithDataSlot;

/**
 * Visually or semantically separates content.
 *
 * Rendered in the shared `separator` color token (`gray-500/20` in light,
 * `gray-600/20` in dark). Reuse that exact color on
 * your own dividers with `bg-separator` / `border-separator` / `divide-separator`
 * so they stay consistent with separators across the system.
 *
 * The separator does not shrink (`shrink-0`), so it keeps its 1px in a flex
 * container that overflows, such as a scrolling `Dialog.Body`. Inside a
 * `HorizontalSeparatorGroup`, a horizontal separator grows to fill the row.
 *
 * | Data Attribute     | Value                          | Description                                                        |
 * | ------------------ | ------------------------------ | ------------------------------------------------------------------ |
 * | `data-slot`        | `"separator"`                  | Names the part.                                                    |
 * | `data-orientation` | `"horizontal"` \| `"vertical"` | The resolved orientation, after a `HorizontalSeparatorGroup` wins. |
 * | `data-separator`   | present                        | Presence-only. Lets a group exempt separators from `shrink-0`.     |
 *
 * @useWhen Divide adjacent content without a box, in a row or in a column. To put a text
 * label in the middle or at one end of a horizontal divider, wrap the label and the separators
 * in a `HorizontalSeparatorGroup`.
 *
 * @siblings
 * - `Card`: the content needs a border on every side.
 * - `Well`: the content needs a recessed background, not a line.
 * - `DescriptionList`: the content is key and value pairs, which carry their own rows.
 *
 * @do Set `semantic` when the line marks a real boundary between two groups of content. It then
 * renders `role="separator"`.
 * @do Wrap a label and one or two separators in a `HorizontalSeparatorGroup` for a labeled divider.
 * @do Give the parent of `orientation="vertical"` a height, such as `flex h-5 items-center`.
 * @dont Pass `decorative`, as in Radix and shadcn/ui, or expect the line to be read by default.
 * Mantle turns it around: a `Separator` is decorative by default, and `semantic` exposes it.
 * @dont Put the label inside the separator, as MUI and Ant Design `Divider` do with
 * `<Divider>OR</Divider>`. A `Separator` renders no text: put the label beside it in a
 * `HorizontalSeparatorGroup`.
 * @dont Draw a divider with `<hr>` or a hard-coded gray border. Use `Separator`, or the `separator`
 * color token, such as `border-separator` or `divide-separator`, on your own lines.
 *
 * @see https://mantle.ngrok.com/components/structure/separator
 *
 * @example
 * ```tsx
 * <Separator className="my-4" />
 *
 * <Separator className="my-4" semantic />
 *
 * <div className="flex h-5 items-center gap-4 text-sm">
 *   Blog
 *   <Separator orientation="vertical" />
 *   Docs
 *   <Separator orientation="vertical" />
 *   Source
 * </div>
 * ```
 */
const Separator = ({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	orientation: propOrientation,
	ref,
	semantic = false,
	...props
}: SeparatorProps) => {
	const Component = asChild ? Slot : "div";
	const ctx = useContext(SeparatorGroupContext);
	// Prefer the orientation from the context if it's set, else fallback to the prop and then to "horizontal".
	const orientation =
		ctx.orientation ?? (isOrientation(propOrientation) ? propOrientation : "horizontal");
	// `aria-orientation` defaults to `horizontal` so we only need it if `orientation` is vertical
	const ariaOrientation = orientation === "vertical" ? orientation : undefined;
	const semanticProps = semantic
		? { "aria-orientation": ariaOrientation, role: "separator" }
		: { role: "none" };

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "separator")}
			className={cx(
				"separator",
				// Why shrink-0: in a flex container that overflows, a 1px separator
				// otherwise shrinks to 0px and disappears.
				"bg-separator shrink-0",
				orientation === "horizontal"
					? "h-px w-full group-data-horizontal-separator-group:flex-1"
					: "h-full w-px",
				className,
			)}
			data-orientation={orientation}
			data-separator
			{...semanticProps}
			ref={ref}
			{...(asChild ? { children } : {})} // only pass children if asChild is true
			{...props}
		/>
	);
};

export {
	//,
	HorizontalSeparatorGroup,
	Separator,
};

function isOrientation(value: unknown): value is Orientation {
	return typeof value === "string" && orientations.some((item) => item === value);
}
