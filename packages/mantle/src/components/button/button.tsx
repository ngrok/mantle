import { CircleNotchIcon } from "@ngrok/mantle-icons/CircleNotch";
import type { ComponentProps, ReactNode } from "react";
import { isValidElement } from "react";
import invariant from "tiny-invariant";
import { parseBooleanish } from "../../types/index.js";
import type { WithAsChild } from "../../types/index.js";
import { clsx } from "../../utils/cx/clsx.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon } from "../icon/index.js";
import { IconSwap } from "../icon/icon-swap.js";
import { Slot } from "../slot/index.js";
import { overrideSlotChild, SlotLabel, useSlotContent } from "../slot/slot.js";
import { blockClick } from "./block-click.js";
import type { ButtonIntent } from "./intents.js";
import type { ButtonSize } from "./sizes.js";
import { IS_DEV } from "../../utils/dev.js";

/**
 * The visual style of a `Button`: how much visual weight the button carries,
 * independent of its tone (`intent`).
 *
 * - `"filled"`: solid fill; the heaviest weight on the page
 * - `"outlined"`: bordered on the form background
 * - `"ghost"`: no border or fill until hovered
 * - `"link"`: renders like an inline link (inherits surrounding typography)
 *   while remaining a button that runs an action
 *
 * Mantle has no `variant` prop. Other libraries fold weight and tone into one
 * `variant` (shadcn/ui, Chakra) or `variant` plus `color` (MUI); mantle splits
 * them into `appearance` and `intent`, and both are required.
 */
type ButtonAppearance = "filled" | "ghost" | "link" | "outlined";

/**
 * The classes of each appearance. They carry the accent tone; the danger and
 * neutral tones override them with `intentClasses`.
 */
const appearanceClasses = {
	filled:
		"bg-filled-accent text-white not-disabled:hover:bg-filled-accent-hover border border-transparent text-sm font-medium",
	ghost:
		"text-accent-600 not-disabled:hover:bg-accent-500/10 not-disabled:hover:text-accent-700 border border-transparent text-sm font-medium",
	outlined:
		"border-accent-600 bg-form text-accent-600 not-disabled:hover:border-accent-700 not-disabled:hover:bg-accent-500/10 not-disabled:hover:text-accent-700 border text-sm font-medium",
	link: "text-accent-600 not-disabled:hover:underline border-transparent",
} as const satisfies Record<ButtonAppearance, string>;

/** The classes that the danger and neutral tones lay over each appearance's accent classes. */
const intentClasses = {
	filled: {
		accent: "",
		danger:
			"bg-filled-danger focus-visible:ring-focus-danger not-disabled:hover:bg-filled-danger-hover border-transparent",
		neutral:
			"bg-filled-neutral not-disabled:hover:bg-filled-neutral-hover border-transparent focus-visible:border-transparent text-neutral-50",
	},
	ghost: {
		accent: "",
		danger:
			"text-danger-600 focus-visible:ring-focus-danger not-disabled:hover:bg-danger-500/10 not-disabled:hover:text-danger-700 border-transparent",
		neutral:
			"text-strong not-disabled:hover:bg-neutral-500/10 not-disabled:hover:text-strong border-transparent",
	},
	outlined: {
		accent: "",
		danger:
			"border-danger-600 bg-form text-danger-600 focus-visible:ring-focus-danger not-disabled:hover:border-danger-700 not-disabled:hover:bg-danger-500/10 not-disabled:hover:text-danger-700",
		neutral:
			"border-form bg-form text-strong focus-visible:border-accent-600 not-disabled:hover:border-neutral-400 not-disabled:hover:bg-form-hover not-disabled:hover:text-strong focus-visible:not-disabled:hover:border-accent-600 focus-visible:not-disabled:active:border-accent-600",
	},
	link: {
		accent: "",
		danger: "text-danger-600 focus-visible:ring-focus-danger",
		neutral: "text-strong",
	},
} as const satisfies Record<ButtonAppearance, Record<ButtonIntent, string>>;

/**
 * The box height and horizontal padding of each size. A link has no box, so
 * it takes none.
 */
const sizeClasses = {
	xs: "h-6 px-2",
	sm: "h-7 px-2.5",
	md: "h-9 px-3",
	lg: "h-10 px-3.5",
	xl: "h-12 px-4",
} as const satisfies Record<ButtonSize, string>;

/**
 * When an icon is present (and the appearance is not "link"), the icon-side
 * padding is the size's horizontal padding reduced by 0.125rem so the icon
 * reads as optically aligned with the text block.
 */
const iconPaddingStart = {
	xs: "ps-1.5",
	sm: "ps-2",
	md: "ps-2.5",
	lg: "ps-3",
	xl: "ps-3.5",
} as const satisfies Record<ButtonSize, string>;

const iconPaddingEnd = {
	xs: "pe-1.5",
	sm: "pe-2",
	md: "pe-2.5",
	lg: "pe-3",
	xl: "pe-3.5",
} as const satisfies Record<ButtonSize, string>;

/**
 * The props for the `Button` component.
 */
type ButtonProps = ComponentProps<"button"> &
	WithAsChild & {
		/**
		 * The visual style of the Button. Required: there is no default, so
		 * every call site states the visual weight it means.
		 *
		 * @enum
		 * - `"filled"`: solid fill; the heaviest visual weight
		 * - `"outlined"`: bordered on the form background
		 * - `"ghost"`: no border or fill until hovered
		 * - `"link"`: renders like an inline link (inherits surrounding typography) while remaining a button
		 */
		appearance: ButtonAppearance;
		/**
		 * The tone of the Button (the purpose its color communicates to the
		 * user). Required: there is no default, so every call site states the
		 * tone it means.
		 *
		 * @enum
		 * - `"neutral"`: the workhorse tone: routine and secondary actions, and the default primary action (`appearance="filled" intent="neutral"`)
		 * - `"accent"`: deliberate brand emphasis; reach for it when an action should carry the brand color, not as the routine primary
		 * - `"danger"`: a destructive or irreversible action
		 *
		 * There is no `"primary"` intent. The primary action is
		 * `appearance="filled" intent="neutral"`, not `"accent"`, even though
		 * Bootstrap and MUI color their primary button blue.
		 */
		intent: ButtonIntent;
		/**
		 * Whether the button is in a loading state. Setting `isLoading`
		 * replaces any `icon` with a spinner, or adds one when the button has no icon.
		 * It also disables user interaction with the button and sets `disabled`.
		 * @default false
		 */
		isLoading?: boolean;
		/**
		 * The size of the Button, controlling its box height and horizontal
		 * padding. Shared scale with `IconButton`: the same size
		 * name renders the same box height. Has no effect when `appearance` is `"link"`:
		 * link buttons inherit the surrounding typography and have no box to
		 * size.
		 * @default "md"
		 */
		size?: ButtonSize;
		/**
		 * An icon to render inside the button, beside the button's text
		 * children. When `isLoading` is `true`, a spinner replaces the icon.
		 *
		 * Pass the icon here, never as a child. A child icon is an anti-pattern:
		 * it gets no `size-5` and no `shrink-0`, the padding on its side does not
		 * tighten, and `isLoading` adds a spinner beside it instead of in its place.
		 *
		 * The icon gets `size-5`. A size class on the icon element wins, as in
		 * `icon={<GearIcon className="size-4" />}`.
		 *
		 * For an icon-only button, do not use `Button`. Use `IconButton`
		 * instead: it requires an accessible `label` and renders a square box
		 * on the same shared size scale.
		 */
		icon?: ReactNode;
		/**
		 * The side that the icon will render on, if one is present. When
		 * `isLoading` is `true`, the spinner renders on this side too.
		 * @default "start"
		 */
		iconPlacement?: "start" | "end";
		/**
		 * The behavior of the button when activated. Defaults to `"button"`, so the
		 * button does not accidentally submit a surrounding `<form>`. Pass
		 * `type="submit"` to submit a form, or `type="reset"` to reset it.
		 *
		 * When `asChild` is used, `type` has no effect and is not forwarded to the
		 * child, so a wrapped anchor never inherits a `button` `type`. See:
		 * https://developer.mozilla.org/en-US/docs/Web/HTML/Element/a#type
		 *
		 * @default "button"
		 * @enum
		 * - `"button"`: The button has no default behavior, and does nothing when pressed by default. It can have client-side scripts listen to the element's events, which are triggered when the events occur.
		 * - `"reset"`: The button resets all the controls to their initial values.
		 * - `"submit"`: The button submits the form data to the server.
		 *
		 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/button#type
		 */
		type?: ComponentProps<"button">["type"];
	} & WithDataSlot;

/**
 * Renders a button or a component that looks like a button, an interactive
 * element activated by a user with a mouse, keyboard, finger, voice command, or
 * other assistive technology. Once activated, it then runs an action, such
 * as submitting a form or opening a dialog.
 *
 * `appearance` (visual weight) and `intent` (tone) are required: every call
 * site states what it means; there are no implicit defaults.
 *
 * The primary action button should be `appearance="filled" intent="neutral"`,
 * the system's default primary action. Reserve `intent="accent"` for
 * deliberate brand emphasis.
 *
 * An icon-only button is not a `Button`. Use `IconButton` instead: an
 * icon-only `Button` has no accessible name and keeps its text-box padding,
 * while `IconButton` requires a screen-reader `label` and renders a square
 * box on the same shared size scale.
 *
 * **Icons.** Pass the icon through the `icon` prop, never as a child. A child
 * icon is an anti-pattern: it gets no size, no `shrink-0`, and no padding
 * adjustment, and `isLoading` adds a spinner beside it.
 *
 * **Structure.** `children` render inside a `<span data-slot="button-label">`,
 * beside the `icon` slot. The span carries `display: contents`, so it lays out
 * nothing of its own: every child stays a flex item of the button, and the
 * button's `gap` still falls between them. The span exists so a newly-appearing
 * icon inserts before an element sibling: a browser translation engine reparents
 * text nodes, and an insert aimed at one throws. To style the label as a box
 * (`truncate` to clamp a long one), give the slot a display of its own first, with
 * `[&>[data-slot=button-label]]:block`.
 *
 * **Disabled and loading.** A native `<button>` gets the `disabled` attribute.
 * Under `asChild`, the child gets no `disabled` attribute, because it is inert
 * on an `<a>`: the child gets `aria-disabled="true"`, leaves the tab order
 * with `tabIndex={-1}`, and a click on it is cancelled before any handler runs.
 * An explicit `disabled` wins over `isLoading`, so `disabled={false}` keeps a
 * loading button enabled. `aria-disabled={false}` cannot re-enable the button.
 * To gate a button on readiness and on a pending action, put both in
 * `disabled`: `disabled={!isReady || isPending}`.
 *
 * **`asChild`.** Wrap a plain `<a>` or a router `Link`. Do not wrap `Anchor`:
 * `Anchor` puts its children in its own label `<span>`, so a button `icon`
 * stacks above the text.
 *
 * | Data Attribute    | Value                                                  | Description                                                                                   |
 * | ----------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
 * | `data-slot`       | `"button"`                                             | On the button element, or on the `asChild` child.                                             |
 * | `data-slot`       | `"button-label"`                                       | On the `<span>` wrapping `children`. `display: contents`, so it changes no layout by itself. |
 * | `data-appearance` | `"filled"` \| `"ghost"` \| `"link"` \| `"outlined"`     | The `appearance` prop.                                                                        |
 * | `data-intent`     | `"accent"` \| `"danger"` \| `"neutral"`                 | The `intent` prop.                                                                            |
 * | `data-size`       | `"xs"` \| `"sm"` \| `"md"` \| `"lg"` \| `"xl"`            | The `size` prop. Omitted when `appearance` is `"link"`, which has no box to size.             |
 * | `data-loading`    | present when `isLoading`                               | Presence-only, never `"false"`.                                                               |
 *
 * @useWhen Run an action on a click: submit a form, save a change, or open a dialog.
 *
 * @siblings
 * - `IconButton`: the button shows one icon and no text.
 * - `SplitButton`: a default action sits beside a menu of related actions.
 * - `Anchor`: the control goes to another address and runs no action.
 *
 * @do Use `appearance="filled" intent="neutral"` for the one primary action in a view. Use
 * `appearance="outlined"` or `appearance="ghost"` with `intent="neutral"` for the routine actions
 * beside it, such as Cancel. Use `intent="danger"` for a destructive action.
 * @do Set `type="submit"` on a button that submits a form. `Button` defaults to `type="button"`, so
 * a `Button` without it in a `<form>` submits nothing.
 * @do Pass an icon through `icon`, with `iconPlacement="end"` for a trailing icon.
 * @do Wrap a router `Link` or a plain `<a>` with `asChild` for a link that looks like a button.
 * @dont Look for a `primary` or `secondary` intent, or a `variant` or `color` prop, as in Bootstrap
 * (`btn-primary`), MUI (`color="primary"`), or shadcn/ui (`variant="default"`). Mantle has none.
 * `intent="accent"` is not the primary action: it is for deliberate brand emphasis, such as an
 * upgrade prompt.
 * @dont Put two filled buttons side by side. One filled button carries the primary action of a view.
 * @dont Render a `Button` with only an icon. Use `IconButton`, which requires a `label`.
 * @dont Pass the button's icon as a child. A child icon gets no size, and `isLoading` draws a spinner
 * beside it. A second icon, such as a trailing caret, is the one icon that goes in `children`.
 * @dont Wrap `Anchor` with `asChild`: the icon stacks above the text. Wrap a plain `<a>` or a router
 * `Link`.
 *
 * @see https://mantle.ngrok.com/components/actions/button
 *
 * @example
 * The default primary action (filled + neutral):
 * ```tsx
 * <Button appearance="filled" intent="neutral" onClick={handleClick}>
 *   Click me
 * </Button>
 * ```
 *
 * @example
 * Submit a form. Opt in with `type="submit"` (the default `"button"` does not submit):
 * ```tsx
 * <Button type="submit" appearance="filled" intent="neutral">
 *   Save
 * </Button>
 * ```
 *
 * @example
 * Pass the icon through `icon`, never as a child:
 * ```tsx
 * // ❌ <Button appearance="filled" intent="neutral"><PlusIcon />Create endpoint</Button>
 * <Button appearance="filled" intent="neutral" icon={<PlusIcon />}>
 *   Create endpoint
 * </Button>
 * ```
 *
 * @example
 * Gate the button on readiness and on a pending action. An explicit `disabled`
 * wins over `isLoading`, so `disabled` must cover both:
 * ```tsx
 * <Button
 *   type="submit"
 *   appearance="filled"
 *   intent="neutral"
 *   isLoading={isPending}
 *   disabled={!isReady || isPending}
 * >
 *   Save
 * </Button>
 * ```
 *
 * @example
 * A button-styled link wraps a plain `<a>`, not `Anchor`:
 * ```tsx
 * <Button asChild appearance="outlined" intent="neutral" icon={<ArrowSquareOutIcon />} iconPlacement="end">
 *   <a href="https://ngrok.com/docs" target="_blank" rel="noreferrer">
 *     Read the docs
 *   </a>
 * </Button>
 * ```
 *
 * @example
 * Icon-only buttons are not `Button`s. Use `IconButton` instead (an icon-only
 * `Button` has no accessible name and keeps its text-box padding):
 * ```tsx
 * // ❌ <Button appearance="outlined" intent="neutral" icon={<CopyIcon />} onClick={copyPage} />
 * <IconButton appearance="outlined" intent="neutral" icon={<CopyIcon />} label="Copy page" onClick={copyPage} />
 * ```
 */
const Button = ({
	"aria-disabled": _ariaDisabled,
	"data-slot": dataSlot,
	appearance,
	asChild,
	children,
	className,
	disabled: _disabled,
	icon: propIcon,
	iconPlacement = "start",
	intent,
	isLoading = false,
	ref,
	size = "md",
	type,
	...props
}: ButtonProps) => {
	// Why `??` then `||`: an explicit `disabled` wins over `isLoading`, so
	// `disabled={false}` keeps a loading button enabled and focused (`Sandbar`
	// relies on it), and `aria-disabled={false}` cannot re-enable a disabled button.
	const disabled = parseBooleanish(_disabled ?? isLoading) || parseBooleanish(_ariaDisabled);
	const loadingIcon = <CircleNotchIcon className="animate-spin" />;
	const iconClassName = clsx(iconPlacement === "end" && "order-last");
	// Why a swap only with an icon: a button without one has no icon slot to
	// keep mounted, so the spinner mounts and unmounts with `isLoading`.
	const icon = propIcon ? (
		<IconSwap
			active={isLoading ? "loading" : "idle"}
			icons={{ idle: propIcon, loading: loadingIcon }}
			className={iconClassName}
		/>
	) : (
		isLoading && <Icon svg={loadingIcon} className={iconClassName} />
	);

	/**
	 * If the button has an icon and is not a link, add padding-start or padding-end to the button depending on the icon placement.
	 */
	const hasSpecialIconPadding = icon && appearance !== "link";

	const buttonProps = {
		"aria-disabled": disabled,
		"data-slot": joinDataSlot(dataSlot, "button"),
		className: cx(
			"inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md",
			"focus-visible:focus-ring",
			"disabled:cursor-default disabled:opacity-50",
			"aria-disabled:cursor-default aria-disabled:opacity-50",
			"not-disabled:active:scale-97 ease-out transition-transform duration-150",
			appearanceClasses[appearance],
			isLoading && "opacity-50",
			appearance !== "link" && sizeClasses[size],
			// Why `?.`: a JavaScript caller can leave out `appearance`, and the button must still render.
			intentClasses[appearance]?.[intent],
			appearance !== "link" && "font-sans", // only enforce font-sans on non-link button appearances
			hasSpecialIconPadding && iconPlacement === "start" && iconPaddingStart[size],
			hasSpecialIconPadding && iconPlacement === "end" && iconPaddingEnd[size],
			className,
		),
		"data-appearance": appearance,
		"data-intent": intent,
		"data-loading": isLoading ? "" : undefined,
		"data-size": appearance === "link" ? undefined : size,
		ref,
		...props,
	};

	// Why `useSlotContent`: it resolves a lazy or keyed child from React Flight, and a
	// router link's render-function children stay a function that it calls.
	const content = useSlotContent(
		children,
		(inner) => (
			<>
				{icon}
				{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
				<SlotLabel data-slot="button-label" className="contents">
					{inner}
				</SlotLabel>
			</>
		),
		{ enabled: asChild === true },
	);

	if (asChild) {
		invariant(
			isValidElement(content),
			IS_DEV
				? "When using `asChild`, Button must be passed a single child as a JSX tag."
				: undefined,
		);
		return (
			// Why no capture handler of the part while disabled: `Slot` would run it on the
			// child before the blocker in `disabledChildProps` cancels the click.
			<Slot {...buttonProps} onClickCapture={disabled ? undefined : props.onClickCapture}>
				{disabled ? overrideSlotChild(content, disabledChildProps) : content}
			</Slot>
		);
	}

	return (
		// oxlint-disable-next-line react/button-has-type -- `type` defaults to "button" at runtime via the `?? "button"` fallback; the static analyzer can't resolve that expression.
		<button {...buttonProps} disabled={disabled} type={type ?? "button"}>
			{icon}
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<span data-slot="button-label" className="contents">
				{children}
			</span>
		</button>
	);
};

/**
 * Props that make a disabled `asChild` child inert. The native `disabled`
 * attribute does nothing on an `<a>`, so the child leaves the tab order and a
 * click is cancelled in the capture phase, before the child's own `onClick` or
 * a router's navigation runs.
 *
 * Why on the child through `cloneElement`, not on the `Slot`: `Slot` composes a
 * child handler ahead of a slot handler, so a child's own `onClickCapture`
 * would run before the blocker. Set on the child, these props replace it, also
 * a child's own `aria-disabled="false"`.
 *
 * `blockClick` comes from a client module, so a server `Button` sends it as a
 * client reference and the button itself stays server code.
 */
const disabledChildProps = {
	"aria-disabled": true,
	tabIndex: -1,
	onClickCapture: blockClick,
} as const;

export {
	//,
	Button,
	disabledChildProps,
};

export type {
	//,
	ButtonAppearance,
	ButtonProps,
};
