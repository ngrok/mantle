import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { InfoIcon } from "@ngrok/mantle-icons/Info";
import { MegaphoneIcon } from "@ngrok/mantle-icons/Megaphone";
import { WarningIcon } from "@ngrok/mantle-icons/Warning";
import { WarningDiamondIcon } from "@ngrok/mantle-icons/WarningDiamond";
import type { ComponentProps, ReactNode } from "react";
import { $cssProperties } from "../../types/css-properties.js";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Button, type ButtonProps } from "../button/button.js";
import { SvgOnly } from "../icon/svg-only.js";
import type { SvgAttributes } from "../icon/types.js";
import { Slot } from "../slot/index.js";

const intents = [
	//,
	"danger",
	"important",
	"info",
	// "neutral",
	"success",
	"warning",
] as const;
type AlertIntent = (typeof intents)[number];

const appearances = ["banner", "default"] as const;
type Appearance = (typeof appearances)[number];

/** The colors of each intent: the status the Alert's color communicates. */
const intentClasses = {
	danger:
		"border-danger-500/50 bg-danger-500/10 text-danger-700 [&_code]:bg-danger-500/10 [&_code]:border-danger-500/20 [&_code]:text-danger-900 [&_a:not([data-slot~=button])]:text-danger-700 [&_a:not([data-slot~=button])]:underline",
	important:
		"border-important-500/50 bg-important-500/10 text-important-700 [&_code]:bg-important-500/10 [&_code]:border-important-500/20 [&_code]:text-important-900 [&_a:not([data-slot~=button])]:text-important-700 [&_a:not([data-slot~=button])]:underline",
	info: "border-info-500/50 bg-info-500/10 text-info-700 [&_code]:bg-info-500/10 [&_code]:border-info-500/20 [&_code]:text-info-900 [&_a:not([data-slot~=button])]:text-info-700 [&_a:not([data-slot~=button])]:underline",
	// neutral: "border-neutral-500/50 bg-neutral-500/10 text-neutral-700",
	success:
		"border-success-500/50 bg-success-500/10 text-success-700 [&_code]:bg-success-500/10 [&_code]:border-success-500/20 [&_code]:text-success-900 [&_a:not([data-slot~=button])]:text-success-700 [&_a:not([data-slot~=button])]:underline",
	warning:
		"border-warning-500/50 bg-warning-500/10 text-warning-700 [&_code]:bg-warning-500/10 [&_code]:border-warning-500/20 [&_code]:text-warning-900 [&_a:not([data-slot~=button])]:text-warning-700 [&_a:not([data-slot~=button])]:underline",
} as const satisfies Record<AlertIntent, string>;

/** "banner" has no rounded corners, sticks to the top, and has no left or right border. */
const appearanceClasses = {
	// TODO: banner bg should color-mix with bg-popover per intent
	banner: "border-x-0 border-t-0 rounded-none z-50 sticky",
	default: "",
} as const satisfies Record<Appearance, string>;

type AlertProps = ComponentProps<"div"> & {
	/**
	 * The intent of the Alert: the status its color communicates to the user,
	 * determining the color and styling of the Alert.
	 *
	 * MUI calls this prop `severity` and Chakra calls it `status`. There is no
	 * `"error"` or `"neutral"` intent: an error is `"danger"`.
	 */
	intent: AlertIntent;
	/**
	 * Controls the visual style of the Alert.
	 * - "default" keeps the standard rounded corners and borders.
	 * - "banner" creates a banner-style alert with no rounded corners, sticky positioning, and no left/right borders.
	 *
	 * @default "default"
	 */
	appearance?: Appearance;
} & WithDataSlot;

/**
 * Displays a callout for user attention. Root container for all Alert sub-components.
 *
 * It has no ARIA role of its own. When your code inserts the alert after an
 * action, pass `role="alert"` so a screen reader announces it. Assistive tech
 * can miss a live region that mounts already populated, so also move focus to
 * the alert with `tabIndex={-1}`. Pass `role="status"` on a region that is
 * already mounted for a less urgent message.
 *
 * Trailing controls inherit these public CSS variables:
 *
 * | Variable | Default | Purpose |
 * | --- | --- | --- |
 * | `--alert-control-color` | `var(--color-<intent>-700)` | Control text and icon color. |
 * | `--alert-control-hover-color` | `var(--color-<intent>-800)` | Control text and icon color on hover. |
 * | `--alert-control-hover-bg` | `color-mix(in oklab, var(--color-<intent>-500) 10%, transparent)` | Control background on hover. |
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertroot
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 *```
 */
const Root = ({
	"data-slot": dataSlot,
	appearance = "default",
	className,
	intent,
	ref,
	style,
	...props
}: AlertProps) => {
	return (
		<div
			key="alert"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert")}
			className={cx(
				"relative flex w-full gap-1.5 rounded-xl border p-2.5 text-sm font-sans",
				intentClasses[intent],
				iconShownClasses[intent],
				appearanceClasses[appearance],
				// Each trailing control reserves its own space: the root's right
				// padding makes room for dismiss, and the content's padding makes
				// room for expand. Dismiss stays rightmost, so expand moves left of
				// it. The rule reads the presence attributes, not the slots, because
				// `AlertCenter.DismissIconButton` replaces the dismiss slot value.
				// `--alert-dismiss-room` is the dismiss width plus its inset and the
				// gap. The `xs` and `2xs` sizes fit in the default `sm` room.
				"[--alert-dismiss-room:--spacing(10)]",
				"has-[[data-alert-dismiss][data-size=md]]:[--alert-dismiss-room:--spacing(12)]",
				"has-[[data-alert-dismiss][data-size=lg]]:[--alert-dismiss-room:--spacing(13)]",
				"has-[[data-alert-dismiss][data-size=xl]]:[--alert-dismiss-room:--spacing(15)]",
				"has-data-alert-dismiss:pr-(--alert-dismiss-room)",
				/* oxlint-disable mantle/no-structural-combinator -- Why: each rule styles one part of this alert, and nothing streams into an alert. */
				"has-data-alert-dismiss:[&_[data-alert-expand]]:right-(--alert-dismiss-room)",
				"has-data-alert-expand:[&_[data-slot~=alert-content]]:pr-16",
				"md:has-data-alert-expand:[&_[data-slot~=alert-content]]:pr-24",
				/* oxlint-enable mantle/no-structural-combinator */
				className,
			)}
			style={$cssProperties({
				"--alert-control-color": alertControlTextColor(intent),
				"--alert-control-hover-color": alertControlHoverColor(intent),
				"--alert-control-hover-bg": alertControlHoverBgColor(intent),
				...style,
			})}
			{...props}
		/>
	);
};

type AlertIconProps = Omit<SvgAttributes, "children"> & {
	/**
	 * An optional icon that renders in place of the default icon for the Alert intent.
	 */
	svg?: ReactNode;
} & WithDataSlot;

/**
 * The default icon of each intent. Each one draws at the full 256-unit box of the
 * `<svg>` that holds all five, and `important` turns the megaphone to face right.
 * Why `color="inherit"`: the fill comes from the outer `<svg>`, so a `fill` prop or
 * class on `Alert.Icon` still colors the default icon.
 */
const defaultIcons = {
	danger: <WarningIcon width={256} height={256} color="inherit" />,
	important: (
		<g transform="matrix(-1 0 0 1 256 0)">
			<MegaphoneIcon width={256} height={256} color="inherit" />
		</g>
	),
	info: <InfoIcon width={256} height={256} color="inherit" />,
	// neutral: <BellRinging />,
	success: <CheckCircleIcon width={256} height={256} color="inherit" />,
	warning: <WarningDiamondIcon width={256} height={256} color="inherit" />,
} as const satisfies Record<AlertIntent, ReactNode>;

/**
 * The `--_alert-icon-<intent>` values that `Alert.Root` sets: `inline` for its intent and
 * `none` for the others. Why every intent: a custom property inherits, so an alert inside
 * another alert must hide the outer alert's icon too. Why classes and not a `style`
 * attribute: a page whose CSP blocks inline styles still shows one icon.
 */
const iconShownClasses = {
	danger:
		"[--_alert-icon-danger:inline] [--_alert-icon-important:none] [--_alert-icon-info:none] [--_alert-icon-success:none] [--_alert-icon-warning:none]",
	important:
		"[--_alert-icon-danger:none] [--_alert-icon-important:inline] [--_alert-icon-info:none] [--_alert-icon-success:none] [--_alert-icon-warning:none]",
	info: "[--_alert-icon-danger:none] [--_alert-icon-important:none] [--_alert-icon-info:inline] [--_alert-icon-success:none] [--_alert-icon-warning:none]",
	success:
		"[--_alert-icon-danger:none] [--_alert-icon-important:none] [--_alert-icon-info:none] [--_alert-icon-success:inline] [--_alert-icon-warning:none]",
	warning:
		"[--_alert-icon-danger:none] [--_alert-icon-important:none] [--_alert-icon-info:none] [--_alert-icon-success:none] [--_alert-icon-warning:inline]",
} as const satisfies Record<AlertIntent, string>;

/** The class that shows each intent's group of the default icon when its root says so. */
const iconGroupClasses = {
	danger: "[display:var(--_alert-icon-danger,none)]",
	important: "[display:var(--_alert-icon-important,none)]",
	info: "[display:var(--_alert-icon-info,none)]",
	success: "[display:var(--_alert-icon-success,none)]",
	warning: "[display:var(--_alert-icon-warning,none)]",
} as const satisfies Record<AlertIntent, string>;

/**
 * The default icon: one `<svg>` that holds the icon of each intent. `Alert.Root` sets
 * which one shows, so the icon needs no React context and renders on the server. The
 * value reaches the icon through the DOM, so the icon must stay inside its `Alert.Root`
 * element; `AlertCenter.Item` portals into a host inside its chrome. Outside an alert,
 * no icon shows.
 */
const defaultIcon = (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width="1em"
		height="1em"
		viewBox="0 0 256 256"
		fill="currentColor"
	>
		{intents.map((intent) => (
			<g key={intent} className={iconGroupClasses[intent]}>
				{defaultIcons[intent]}
			</g>
		))}
	</svg>
);

/**
 * An optional icon that visually represents the intent of the `Alert`.
 *
 * Pass the `svg` prop to replace the default icon.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alerticon
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const Icon = ({ "data-slot": dataSlot, className, ref, svg, ...props }: AlertIconProps) => {
	return (
		<SvgOnly
			key="alert-icon"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-icon")}
			className={cx("size-5", className)}
			svg={svg ?? defaultIcon}
			{...props}
		/>
	);
};

/**
 * The container for the content slot of an alert. Place the title, description,
 * and trailing controls as direct children.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertcontent
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 *```
 */
const Content = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		key="alert-content"
		ref={ref}
		data-slot={joinDataSlot(dataSlot, "alert-content")}
		className={cx("min-w-0 flex-1 has-data-alert-dismiss:pr-6", className)}
		{...props}
	/>
);

type AlertTitleProps = ComponentProps<"h5"> & WithAsChild & WithDataSlot;

/**
 * The title of an alert. Default renders as an h5 element, use asChild to render something else.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alerttitle
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 *```
 */
const Title = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: AlertTitleProps) => {
	const Component = asChild ? Slot : "h5";

	return (
		<Component
			key="alert-title"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-title")}
			className={cx("font-medium", className)}
			{...props}
		/>
	);
};

type AlertDescriptionProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The optional description of an alert.
 * Renders as a `div` by default, but can be changed to any other element using
 * the `asChild` prop.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertdescription
 *
 * @example
 * ```tsx
 * <Alert.Root intent="info">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Alert Title</Alert.Title>
 *     <Alert.Description>
 *       Alert description text.
 *     </Alert.Description>
 *     <Alert.ExpandButton count={2} expanded={false} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const Description = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: AlertDescriptionProps) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			key="alert-description"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-description")}
			className={cx("text-sm", className)}
			{...props}
		/>
	);
};

const alertControlTextColor = (intent: AlertIntent) => `var(--color-${intent}-700)`;

const alertControlHoverColor = (intent: AlertIntent) => `var(--color-${intent}-800)`;

const alertControlHoverBgColor = (intent: AlertIntent) =>
	`color-mix(in oklab, var(--color-${intent}-500) 10%, transparent)`;

type AlertExpandButtonProps = Omit<
	ButtonProps,
	// `asChild` is omitted: ExpandButton always renders two children (the count and
	// the word), which would trip Button's single-child `Children.only` invariant at
	// runtime, so the invalid configuration is unrepresentable.
	"appearance" | "asChild" | "children" | "icon" | "iconPlacement" | "intent" | "size"
> & {
	/** The number of alerts hidden by a collapsed alert center. */
	count: number;
	/** Whether the alerts controlled by this button are currently visible. */
	expanded: boolean;
} & WithDataSlot;

/**
 * A compact, trailing control for expanding or collapsing related alerts.
 *
 * It sits at the trailing edge. When `Alert.DismissIconButton` is also
 * present, it moves to the left of the dismiss control, which stays
 * rightmost. It marks the alert so `Alert.Content` reserves room for its
 * plus-prefixed count and caret on narrow viewports. It shares the
 * `--alert-control-*` color variables from `Alert.Root` with the dismiss
 * control.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-alert-expand` | `"true"` | Always present. `Alert.Root` reserves room for the button with `has-data-alert-expand:`. |
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertexpandbutton
 *
 * @example
 * ```tsx
 * <Alert.Root intent="warning">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Usage limit approaching</Alert.Title>
 *     <Alert.ExpandButton count={2} expanded={isExpanded} onClick={toggle} />
 *     <Alert.DismissIconButton />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const ExpandButton = ({
	"data-slot": dataSlot,
	count,
	expanded,
	className,
	...props
}: AlertExpandButtonProps) => {
	return (
		<Button
			key="alert-expand-button"
			type="button"
			appearance="ghost"
			intent="neutral"
			size="sm"
			aria-expanded={expanded}
			aria-label={
				expanded
					? "Collapse additional alerts"
					: `Show ${count} more ${count === 1 ? "alert" : "alerts"}`
			}
			data-slot={joinDataSlot(dataSlot, "alert-expand-button")}
			data-alert-expand
			icon={
				<CaretDownBoldIcon
					className={cx(
						"size-4 transition-transform duration-200 ease-out-strong motion-reduce:transition-none",
						expanded && "-rotate-180",
					)}
				/>
			}
			iconPlacement="end"
			className={cx(
				// Why two longhands instead of `px-1.5`: `Button` tightens the icon side
				// by 0.125rem so the glyph reads optically aligned, and it spells that as
				// `pe-2`. A shorthand cannot override a longhand: tailwind-merge keeps
				// both, and Tailwind emits `pe-*` after `px-*`, so `pe-2` would win and
				// leave the caret side looser than the text side. `pe-1` is `ps-1.5` less
				// that same 0.125rem, and it replaces `pe-2` outright.
				"right-1.5 top-1.5 absolute gap-1 ps-1.5 pe-1",
				"text-(--alert-control-color,currentColor)",
				"not-disabled:hover:bg-(--alert-control-hover-bg,transparent) not-disabled:hover:text-(--alert-control-hover-color,currentColor)",
				className,
			)}
			{...props}
		>
			<span className="min-w-[2ch] text-center tabular-nums">+{count}</span>
			<span className="hidden md:inline">more</span>
		</Button>
	);
};

export {
	//,
	Root,
	Content,
	ExpandButton,
	Description,
	Icon,
	Title,
};
