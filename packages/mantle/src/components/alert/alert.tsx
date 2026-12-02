"use client";

import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { InfoIcon } from "@ngrok/mantle-icons/Info";
import { MegaphoneIcon } from "@ngrok/mantle-icons/Megaphone";
import { WarningIcon } from "@ngrok/mantle-icons/Warning";
import { WarningDiamondIcon } from "@ngrok/mantle-icons/WarningDiamond";
import { XIcon } from "@ngrok/mantle-icons/X";
import type { ComponentProps, ReactNode, RefObject } from "react";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import invariant from "tiny-invariant";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { ButtonProps } from "../button/button.js";
import {
	IconButton,
	type IconButtonAppearance,
	type IconButtonProps,
} from "../button/icon-button.js";
import { SvgOnly } from "../icon/svg-only.js";
import type { SvgAttributes } from "../icon/types.js";
import { findTabbableNeighbors, isTabbable } from "./tabbable-neighbors.js";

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

type AlertContextValue = {
	intent: AlertIntent;
	/**
	 * Whether `Alert.DismissIconButton` moves focus to a tabbable neighbor when
	 * it unmounts while it holds focus. `AlertCenter` sets `false`: its bar
	 * owns focus after a dismissal and lands it on the next alert's control.
	 */
	redirectDismissFocus: boolean;
};

const AlertContext = createContext<AlertContextValue | null>(null);

const defaultDismissIcon = <XIcon />;

function useAlertContext() {
	const context = useContext(AlertContext);
	invariant(context, "Alert parts must be rendered inside Alert.Root.");
	return context;
}

/**
 * The single place the Alert context value is built. `Alert.Root` renders it
 * around its own chrome; it is additionally exported from this module for
 * `AlertCenter` (deliberately NOT re-exported from the package) to provide the
 * same context to authored banner parts whose React tree sits outside the
 * chrome `Alert.Root` that renders their DOM: `AlertCenter.Item` portals its
 * children into the chrome, and a portal severs React context from the DOM
 * ancestor, so the projecting composer supplies the same `intent` it hands the
 * chrome and parts like `Alert.Icon` resolve identically in both trees.
 *
 * @example
 * ```tsx
 * createPortal(
 *   <AlertContextProvider intent={intent}>
 *     <div className="contents" data-slot="alert-center-item-label">{children}</div>
 *   </AlertContextProvider>,
 *   host,
 * );
 * ```
 */
const AlertContextProvider = ({
	children,
	intent,
	redirectDismissFocus = true,
}: {
	intent: AlertIntent;
	children?: ReactNode;
	/**
	 * Whether `Alert.DismissIconButton` moves focus to a tabbable neighbor when
	 * it unmounts while it holds focus. Pass `false` when the composing
	 * component owns focus after a dismissal, as `AlertCenter` does.
	 *
	 * @default true
	 */
	redirectDismissFocus?: boolean;
}) => {
	const context: AlertContextValue = useMemo(
		() => ({ intent, redirectDismissFocus }),
		[intent, redirectDismissFocus],
	);
	return <AlertContext.Provider value={context}>{children}</AlertContext.Provider>;
};

/** The colors of each intent: the status the Alert's color communicates. */

/** "banner" has no rounded corners, sticks to the top, and has no left or right border. */

type AlertProps = ComponentProps<"div"> & {
	/**
	 * The intent of the Alert: the status its color communicates to the user,
	 * determining the color and styling of the Alert.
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

type AlertIconProps = Omit<SvgAttributes, "children"> & {
	/**
	 * An optional icon that renders in place of the default icon for the Alert intent.
	 */
	svg?: ReactNode;
} & WithDataSlot;

/**
 * Default `<AlertIcon>` icons for each intent.
 */
const defaultIcons = {
	danger: <WarningIcon />,
	important: <MegaphoneIcon mirrored />,
	info: <InfoIcon />,
	// neutral: <BellRinging />,
	success: <CheckCircleIcon />,
	warning: <WarningDiamondIcon />,
} as const satisfies Record<AlertIntent, ReactNode>;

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
	const ctx = useAlertContext();
	const defaultIcon = defaultIcons[ctx.intent];

	return (
		<SvgOnly
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "alert-icon")}
			className={cx("size-5", className)}
			svg={svg ?? defaultIcon}
			{...props}
		/>
	);
};

type AlertTitleProps = ComponentProps<"h5"> & WithAsChild & WithDataSlot;

type AlertDescriptionProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

type AlertDismissIconButtonProps = Partial<
	Omit<IconButtonProps, "appearance" | "asChild" | "children" | "icon" | "intent">
> & {
	/**
	 * The visual style of the dismiss button. Optional here:
	 * `Alert.DismissIconButton` defaults to `"ghost"` so the dismiss affordance
	 * stays visually quiet inside the Alert.
	 *
	 * @default "ghost"
	 */
	appearance?: IconButtonAppearance;
	/**
	 * An optional icon to render inside the dismiss button. Defaults to an X icon.
	 */
	icon?: ReactNode;
} & SelfClosingWithAsChild &
	WithDataSlot;

/**
 * Moves keyboard focus to the alert's nearest tabbable neighbor when the
 * dismiss button unmounts while it holds focus. Removing the focused element
 * fires no blur and silently resets `document.activeElement` to `<body>`, so
 * the next Tab restarts at the top of the page. A screen reader user also gets
 * no confirmation that the alert left.
 *
 * Two cleanups split the work. The layout cleanup runs while the alert is
 * still in the document, so it can read which element has focus and collect
 * the neighbors. The passive cleanup runs after the whole commit, so a
 * consumer layout effect that placed focus in the meantime wins. A consumer
 * `useEffect` runs later still and overrides the move. The passive cleanup
 * moves focus only when focus did fall to `<body>`, and only to a neighbor
 * that the same commit left connected and tabbable. It tries the neighbors
 * in order until one holds focus.
 *
 * @example
 * ```tsx
 * const buttonRef = useRef<HTMLButtonElement | null>(null);
 * useDismissFocusRedirect({ buttonRef, enabled: true });
 * return <IconButton ref={buttonRef} … />;
 * ```
 */
function useDismissFocusRedirect({
	buttonRef,
	enabled,
}: {
	buttonRef: RefObject<HTMLButtonElement | null>;
	/** `false` when the composing component owns focus after a dismissal. */
	enabled: boolean;
}): void {
	const neighborsRef = useRef<HTMLElement[]>([]);

	useIsomorphicLayoutEffect(() => {
		if (!enabled) {
			return;
		}
		return () => {
			const button = buttonRef.current;
			if (button == null || document.activeElement !== button) {
				return;
			}
			// `~=` matches the token inside an `asChild` slot chain.
			const anchor = button.closest('[data-slot~="alert"]') ?? button;
			neighborsRef.current = findTabbableNeighbors(anchor);
		};
	}, [buttonRef, enabled]);

	useEffect(() => {
		if (!enabled) {
			return;
		}
		return () => {
			const neighbors = neighborsRef.current;
			neighborsRef.current = [];
			if (neighbors.length === 0) {
				return;
			}
			const { activeElement } = document;
			if (activeElement != null && activeElement !== document.body) {
				return;
			}
			// The same commit can disable, hide, or detach a recorded neighbor, and
			// an engine without `checkVisibility` can pass one that `focus()` then
			// refuses, so each candidate has to confirm the move.
			for (const element of neighbors) {
				if (!element.isConnected || !isTabbable(element)) {
					continue;
				}
				element.focus();
				if (document.activeElement === element) {
					return;
				}
			}
		};
	}, [enabled]);
}

/**
 * A compact, trailing control for dismissing an alert.
 *
 * It removes nothing itself: stop rendering the alert in its `onClick`
 * handler. When that unmount happens while the button holds focus, focus
 * moves to the nearest tabbable element outside the alert (the next one in
 * document order, else the previous one) instead of falling to `<body>`. If
 * your handler or a layout effect places focus first, that choice stands.
 *
 * It inherits `--alert-control-color`, `--alert-control-hover-color`, and
 * `--alert-control-hover-bg` from `Alert.Root`, shared with
 * `Alert.ExpandButton` when both controls are composed together.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-alert-dismiss` | `"true"` | Always present. `Alert.Root` reserves room for the button with `has-data-alert-dismiss:`. |
 *
 * @see https://mantle.ngrok.com/components/feedback/alert#alertdismissiconbutton
 *
 * @example
 * ```tsx
 * <Alert.Root intent="warning">
 *   <Alert.Icon />
 *   <Alert.Content>
 *     <Alert.Title>Usage limit approaching</Alert.Title>
 *     <Alert.ExpandButton count={2} expanded={isExpanded} onClick={toggle} />
 *     <Alert.DismissIconButton onClick={dismiss} />
 *   </Alert.Content>
 * </Alert.Root>
 * ```
 */
const DismissIconButton = ({
	"data-slot": dataSlot,
	size = "sm",
	type = "button",
	label = "Dismiss Alert",
	appearance = "ghost",
	className,
	icon = defaultDismissIcon,
	ref,
	...props
}: AlertDismissIconButtonProps) => {
	// Read without the invariant: the button has no other need for the
	// context, so a standalone render keeps working and takes the default.
	const context = useContext(AlertContext);
	const buttonRef = useRef<HTMLButtonElement | null>(null);
	const composedRef = useComposedRefs(buttonRef, ref);
	useDismissFocusRedirect({
		buttonRef,
		enabled: context?.redirectDismissFocus ?? true,
	});

	return (
		<IconButton
			ref={composedRef}
			appearance={appearance}
			icon={icon}
			// not a public prop: the dismiss button's visible tone is dictated by
			// the parent Alert's intent via the CSS custom properties below, so a
			// consumer-passed intent would only half-apply (focus ring, outlined
			// border) and read as a bug
			intent="neutral"
			label={label}
			size={size}
			data-slot={joinDataSlot(dataSlot, "alert-dismiss-icon-button")}
			data-alert-dismiss
			className={cx(
				"right-1.5 top-1.5 absolute",
				"text-(--alert-control-color,currentColor)",
				"not-disabled:hover:bg-(--alert-control-hover-bg,transparent) not-disabled:hover:text-(--alert-control-hover-color,currentColor)",
				className,
			)}
			type={type}
			{...props}
		/>
	);
};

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

export {
	//,
	DismissIconButton,
	Icon,
	// Why: internal projection support for AlertCenter (portal children need
	// the chrome's context from their own tree). index.ts does not re-export it.
	AlertContextProvider,
};

export type {
	//,
	AlertDescriptionProps,
	AlertExpandButtonProps,
	AlertIntent,
	AlertProps,
	AlertTitleProps,
	Appearance,
};
