import { Children, type ComponentProps, type ReactNode, cloneElement, isValidElement } from "react";
import invariant from "tiny-invariant";
import type { WithAsChild } from "../../types/as-child.js";
import type { Color } from "../../utils/color/index.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { SvgOnly } from "../icon/svg-only.js";
import { Slot } from "../slot/index.js";
import { SlotLabel, useSlotChild } from "../slot/slot.js";
import { IS_DEV } from "../../utils/dev.js";

const appearances = ["muted" /*"strong" */] as const;
type Appearance = (typeof appearances)[number];

type BadgeProps = ComponentProps<"span"> &
	WithAsChild & {
		/**
		 * The color variant of the badge. Accepts named colors and functional colors from the mantle color palette.
		 * There is no `primary`, `secondary`, `error`, or `default` color, as in MUI: use `"danger"`
		 * for an error and `"neutral"` for a plain label.
		 *
		 * @default "neutral"
		 */
		color?: Color;
		/**
		 * The icon to render inside the badge. Decorative by default: it renders
		 * `aria-hidden` unless the SVG carries `aria-label`, `aria-labelledby`,
		 * `role`, or an explicit `aria-hidden`.
		 */
		icon?: ReactNode;
		/**
		 * The visual style of the badge. Required, with `"muted"` as its only
		 * value.
		 */
		appearance: Appearance;
	} & WithDataSlot;

/**
 * A non-interactive label used to highlight short, scannable information
 * (a status, a category tag, or a count) in the smallest possible footprint.
 *
 * **When to use**
 * - Status indicators: `Succeeded`, `Failed`, `Pending`, `Beta`.
 * - Category or tag chips alongside list items, table rows, or cards.
 * - Counts (e.g. `12 new`) when paired with brief context.
 *
 * **When not to use**
 * - For interactive UI. Badges are not buttons or links. Use {@link https://mantle.ngrok.com/components/actions/button Button}
 *   or {@link https://mantle.ngrok.com/components/navigation/anchor Anchor} (optionally with `asChild` styling) instead.
 * - For long-form text. Keep labels to one or two short words.
 * - As the sole signal of meaning. Pair color with a label or icon so the
 *   distinction works without color (color blindness, monochrome themes).
 *
 * **Choosing a `color`.** Prefer functional colors (`success`, `warning`,
 * `danger`, `info`, `accent`, `neutral`) for status meaning so theming
 * stays coherent. Reach for named hues only when the badge's semantic role
 * isn't already covered.
 *
 * **Polymorphism.** Pass `asChild` to render the badge as a single child
 * element. This is useful when the badge wraps a link or other semantic element
 * while keeping the badge styling.
 *
 * **Structure.** `children` render inside a `<span data-slot="badge-label">`,
 * beside the `icon` slot. The span carries `display: contents`, so it lays out
 * nothing of its own: every child stays a flex item of the badge, and the badge's
 * `gap` still falls between them. The span exists so a newly-appearing icon
 * inserts before an element sibling: a browser translation engine reparents text
 * nodes, and an insert aimed at one throws. A label that must shrink stays a child
 * you own, because that child is still a flex item.
 *
 * | Data Attribute | Value           | Description                                                                                  |
 * | -------------- | --------------- | -------------------------------------------------------------------------------------------- |
 * | `data-slot`    | `"badge-label"` | On the `<span>` wrapping `children`. `display: contents`, so it changes no layout by itself. |
 *
 * @useWhen Label an item with a short status or state (such as active, paused, or unknown), a
 * category tag, or a count, shown as one or two words on a colored background.
 *
 * @siblings
 * - `Button`: the label must respond to a click.
 * - `Kbd`: the label is a keyboard key or a shortcut.
 * - `MultiSelect`: the tags are values that the user picks and removes.
 *
 * @do Set `appearance="muted"` on every badge. It is required, and `"muted"` is its only value.
 * @do Pick a functional color for a status: `success`, `warning`, `danger`, `info`, `important`,
 * `accent`, or `neutral`. `color` defaults to `"neutral"`. Use a named hue, such as `pink`, only
 * for a category that no functional color covers.
 * @do Pair the color with a text label, so the badge reads without color. An `icon` alone needs
 * `role="img"` and an `aria-label` on its SVG, or the badge has no name.
 * @dont Look for `color="primary"`, `"secondary"`, `"error"`, or `"default"`, as in MUI, or a
 * `variant` such as `"destructive"`, as in shadcn/ui. Use `color="danger"` for an error and
 * `color="neutral"` for a plain label.
 * @dont Use `Badge` as a count bubble pinned over an icon, as the MUI (`badgeContent`) and
 * Ant Design (`count`) `Badge` do. A mantle `Badge` is an inline label, such as `12 new`.
 * @dont Make a removable chip with `onDelete` or `closable`, as MUI `Chip` or Ant Design `Tag`
 * do. Use `MultiSelect` for tags that the user picks and removes.
 * @dont Put an `onClick` on a `Badge`. It is not interactive: use a `Button`, or wrap a router
 * `Link` with `asChild` for a link that looks like a badge.
 *
 * @see https://mantle.ngrok.com/components/data-display/badge
 *
 * @example
 * ```tsx
 * import { Badge } from "@ngrok/mantle/badge";
 * import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
 *
 * <Badge appearance="muted" color="success" icon={<CheckCircleIcon />}>
 *   Succeeded
 * </Badge>
 *
 * // Polymorphic: render the badge as a link, preserving its styling.
 * <Badge appearance="muted" color="info" asChild>
 *   <a href="/status">Operational</a>
 * </Badge>
 * ```
 */
const Badge = ({
	"data-slot": dataSlot,
	appearance,
	asChild = false,
	children: childrenProp,
	className,
	color = "neutral",
	icon,
	...props
}: BadgeProps) => {
	// Why resolve first: React Flight can send a server child lazy or keyed, and only
	// the element it holds can be checked or cloned.
	const children = useSlotChild(childrenProp, asChild);
	const bgColor = computeBgColor(color, appearance);
	const textColor = computeTextColor(color, appearance);

	const badgeClasses = cx(
		"inline-flex w-fit shrink-0 cursor-default items-center gap-1 rounded px-1.5 py-0.5 font-medium text-xs font-sans",
		icon && "ps-1",
		bgColor,
		textColor,
		className,
	);

	if (asChild) {
		const singleChild = Children.only(children);
		invariant(
			isValidElement<BadgeProps>(singleChild),
			IS_DEV
				? "When using `asChild`, Badge must be passed a single child as a JSX tag."
				: undefined,
		);
		const grandchildren = singleChild.props?.children;

		return (
			<Slot data-slot={joinDataSlot(dataSlot, "badge")} className={badgeClasses} {...props}>
				{cloneElement(
					singleChild,
					{},
					<>
						{icon && <SvgOnly className="size-4" svg={icon} />}
						{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
						<SlotLabel data-slot="badge-label" className="contents">
							{grandchildren}
						</SlotLabel>
					</>,
				)}
			</Slot>
		);
	}

	return (
		<span data-slot={joinDataSlot(dataSlot, "badge")} className={badgeClasses} {...props}>
			{icon && <SvgOnly className="size-4" svg={icon} />}
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<span data-slot="badge-label" className="contents">
				{children}
			</span>
		</span>
	);
};

// MARK: - Exports

export {
	//,
	Badge,
};

export type {
	//,
	BadgeProps,
};

// MARK: - Private

const mutedBgColorLookup = {
	amber: "bg-amber-500/20",
	blue: "bg-blue-500/20",
	cyan: "bg-cyan-500/20",
	emerald: "bg-emerald-500/20",
	fuchsia: "bg-fuchsia-500/20",
	gray: "bg-gray-500/20",
	green: "bg-green-500/20",
	indigo: "bg-indigo-500/20",
	lime: "bg-lime-500/20",
	orange: "bg-orange-500/20",
	pink: "bg-pink-500/20",
	purple: "bg-purple-500/20",
	red: "bg-red-500/20",
	rose: "bg-rose-500/20",
	sky: "bg-sky-500/20",
	teal: "bg-teal-500/20",
	violet: "bg-violet-500/20",
	yellow: "bg-yellow-500/20",
	accent: "bg-accent-500/20",
	danger: "bg-danger-500/20",
	important: "bg-important-500/20",
	info: "bg-info-500/20",
	neutral: "bg-neutral-500/20",
	success: "bg-success-500/20",
	warning: "bg-warning-500/20",
} satisfies Record<Color, string>;

function computeBgColor(color: Color, appearance: Appearance) {
	switch (appearance) {
		case "muted":
			return mutedBgColorLookup[color];
		default:
			invariant(false, IS_DEV ? `Invalid appearance: ${String(appearance)}` : undefined);
	}
}

const textColorMutedLookup = {
	amber: "text-amber-700",
	blue: "text-blue-700",
	cyan: "text-cyan-700",
	emerald: "text-emerald-700",
	fuchsia: "text-fuchsia-700",
	gray: "text-gray-700",
	green: "text-green-700",
	indigo: "text-indigo-700",
	lime: "text-lime-700",
	orange: "text-orange-700",
	pink: "text-pink-700",
	purple: "text-purple-700",
	red: "text-red-700",
	rose: "text-rose-700",
	sky: "text-sky-700",
	teal: "text-teal-700",
	violet: "text-violet-700",
	yellow: "text-yellow-700",
	accent: "text-accent-700",
	danger: "text-danger-700",
	important: "text-important-700",
	info: "text-info-700",
	neutral: "text-neutral-700",
	success: "text-success-700",
	warning: "text-warning-700",
} satisfies Record<Color, string>;

function computeTextColor(color: Color, appearance: Appearance) {
	switch (appearance) {
		case "muted":
			return textColorMutedLookup[color];
		default:
			invariant(false, IS_DEV ? `Invalid appearance: ${String(appearance)}` : undefined);
	}
}
