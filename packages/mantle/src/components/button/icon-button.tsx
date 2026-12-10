import { CircleNotchIcon } from "@ngrok/mantle-icons/CircleNotch";
import type { ComponentProps, ReactNode } from "react";
import { Children, cloneElement, isValidElement } from "react";
import invariant from "tiny-invariant";
import type { SelfClosingWithAsChild } from "../../types/as-child.js";
import { parseBooleanish } from "../../types/index.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon } from "../icon/icon.js";
import { Slot } from "../slot/index.js";
import { useSlotChild } from "../slot/slot.js";
import { disabledChildProps } from "./button.js";
import type {
	IconButtonAppearance,
	IconButtonIntent,
	IconButtonVariants,
} from "./icon-button-variants.js";
import { iconButtonVariants } from "./icon-button-variants.js";
import { IS_DEV } from "../../utils/dev.js";

/**
 * The props for the `IconButton` component.
 */
type IconButtonProps = Omit<ComponentProps<"button">, "aria-label" | "children"> &
	SelfClosingWithAsChild &
	Omit<IconButtonVariants, "appearance" | "intent"> & {
		/**
		 * Not part of the API: `label` is the single way to name the button.
		 * Typed `never` rather than only omitted because TypeScript skips
		 * excess-attribute checks for hyphenated JSX attributes; the `never`
		 * type makes the JSX call site a compile error.
		 */
		"aria-label"?: never;
		/**
		 * The visual style of the IconButton. Required: there is no default,
		 * so every call site states the visual weight it means. The union matches
		 * `Button`'s without `link`.
		 *
		 * @enum
		 * - `"filled"`: solid fill; the heaviest visual weight
		 * - `"ghost"`: no border or fill until hovered
		 * - `"outlined"`: bordered on the form background
		 */
		appearance: IconButtonAppearance;
		/**
		 * The tone of the IconButton: the purpose its color communicates to the
		 * user. Narrower than `Button`'s: `"neutral"` is the only tone
		 * `IconButton` draws, so the accent and danger tones are a type error
		 * here. Still required, so a call site reads the same on
		 * both components and keeps compiling if more tones land.
		 *
		 * @enum
		 * - `"neutral"`: the workhorse tone: routine and secondary actions
		 */
		intent: IconButtonIntent;
		/**
		 * The accessible name for the button, rendered as its `aria-label` (like
		 * the `alt` text on an `<img>`). Passing `aria-label` directly is a
		 * compile error, so this prop is the only way to name the button. Why an
		 * attribute and not hidden text: voice-control tools treat DOM text as a
		 * visible label, so they skip a button that hides one.
		 *
		 * Name the action, not the icon: `"Delete API key"`, not `"Trash"` or
		 * `"Trash icon"`. Keep it short: a voice-control user speaks the label
		 * to click the button. Keep it specific: `"Delete"` alone cannot tell
		 * two delete buttons on the same page apart. Never include the word
		 * "button": the role already announces it, so a screen reader would say
		 * "Delete button, button".
		 */
		label: string;
		/**
		 * An icon to render inside the button. When `isLoading` is `true`, a
		 * spinner replaces the icon.
		 */
		icon: ReactNode;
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
 * A button that renders one icon and nothing else. Its required `label` prop
 * carries the accessible name.
 *
 * `appearance` (visual weight) and `intent` (tone) are required: every call
 * site states what it means; there are no implicit defaults.
 *
 * `IconButton` draws all three of `Button`'s box appearances, each in the
 * neutral tone only, and each one matches its `Button` twin. `link` stays off
 * the union: an icon-only link has no text to read as a link. The accent and
 * danger tones stay off `intent`: an icon carries no text to name the action
 * a tone colors.
 *
 * `children` type-check only with `asChild`, where the one child is the element
 * that renders. Without `asChild`, the button renders the `icon` alone.
 *
 * The border radius is driven by the `--icon-button-border-radius` CSS
 * variable (default: `0.375rem`). Wrappers can set it to slot icon buttons
 * into their chrome. For example, `ButtonGroup`'s panel appearance tightens
 * it to `0.125rem`.
 *
 * **Disabled and loading.** A native `<button>` gets the `disabled` attribute.
 * Under `asChild`, the child gets no `disabled` attribute, because it is inert
 * on an `<a>`: the child gets `aria-disabled="true"`, leaves the tab order
 * with `tabIndex={-1}`, and a click on it is cancelled before any handler runs.
 * An explicit `disabled` wins over `isLoading`, so `disabled={false}` keeps a
 * loading button enabled. `aria-disabled={false}` cannot re-enable the button.
 *
 * | Data Attribute     | Value                                        | Description                                                            |
 * | ------------------ | -------------------------------------------- | ---------------------------------------------------------------------- |
 * | `data-slot`        | `"icon-button"`                              | On the button element, or on the `asChild` child.                      |
 * | `data-icon-button` | `"true"`                                     | Always present. Lets a wrapper style every icon button it contains.    |
 * | `data-appearance`  | `"filled"` \| `"ghost"` \| `"outlined"`       | The `appearance` prop.                                                 |
 * | `data-intent`      | `"neutral"`                                  | The `intent` prop.                                                     |
 * | `data-size`        | `"2xs"` \| `"xs"` \| `"sm"` \| `"md"` \| `"lg"` \| `"xl"` | The `size` prop.                                          |
 * | `data-loading`     | present when `isLoading`                     | Presence-only, never `"false"`.                                        |
 *
 * @useWhen Run an action from a compact button that shows one icon and no text, such as a close or
 * a copy button.
 *
 * @siblings
 * - `Button`: the button shows a text label.
 *
 * @do Name the action in `label`, such as `"Delete API key"`, not the icon, such as `"Trash"`.
 * @do Set `type="submit"` on an icon button that submits a form. It defaults to `type="button"`.
 * @dont Pass `aria-label` or hidden text, as MUI's `IconButton` and shadcn/ui's `size="icon"` button
 * teach. `label` is the one way to name the button, and `aria-label` is a type error.
 * @dont Put "button" or "icon" in the `label`. A screen reader already announces the role, so it
 * reads "Delete button, button".
 * @dont Look for `intent="danger"`, `intent="accent"`, or `appearance="link"`. An icon has no text to
 * name the action that a tone colors, so `IconButton` draws the neutral tone only. Use a `Button`
 * with text for a destructive action.
 *
 * @see https://mantle.ngrok.com/components/actions/icon-button
 *
 * @example
 * ```tsx
 * <IconButton
 *   icon={<TrashIcon />}
 *   label="Delete item"
 *   appearance="ghost"
 *   intent="neutral"
 *   size="sm"
 *   onClick={handleDelete}
 * />
 * ```
 *
 * @example
 * Submit a form. Opt in with `type="submit"` (the default `"button"` does not submit):
 * ```tsx
 * <IconButton
 *   type="submit"
 *   appearance="outlined"
 *   intent="neutral"
 *   icon={<MagnifyingGlassIcon />}
 *   label="Search"
 * />
 * ```
 */
const IconButton = ({
	"aria-disabled": _ariaDisabled,
	"data-slot": dataSlot,
	appearance,
	asChild = false,
	children: childrenProp,
	className,
	disabled: _disabled,
	icon: propIcon,
	intent,
	isLoading = false,
	label,
	ref,
	size = "md",
	type,
	...props
}: IconButtonProps) => {
	// Why resolve first: React Flight can send a server child lazy or keyed, and only
	// the element it holds can be checked or cloned.
	const children = useSlotChild(childrenProp, asChild);
	// Why `??` then `||`: an explicit `disabled` wins over `isLoading`, so
	// `disabled={false}` keeps a loading button enabled and focused (`Sandbar`
	// relies on it), and `aria-disabled={false}` cannot re-enable a disabled button.
	const disabled = parseBooleanish(_disabled ?? isLoading) || parseBooleanish(_ariaDisabled);

	const buttonProps = {
		"aria-disabled": disabled,
		"data-slot": joinDataSlot(dataSlot, "icon-button"),
		className: cx(iconButtonVariants({ appearance, intent, isLoading, size }), className),
		"data-appearance": appearance,
		"data-icon-button": true,
		"data-intent": intent,
		"data-loading": isLoading ? "" : undefined,
		"data-size": size,
		ref,
		...props,
		// Why after the spread: untyped JS can still put `aria-label` in props
		// at runtime, and a second name source would silently beat `label`.
		"aria-label": label,
	};

	// Why a wrapper: the fade must not replace a transition the icon has, such as
	// a rotating caret, and it must hide an icon that drops `className`. The
	// spinner mounts only while loading, as an absolute flex child over the icon.
	const innerChildren = (
		<>
			<span
				className={cx(
					"grid place-items-center",
					"motion-safe:transition-[opacity,scale,filter,visibility] motion-safe:duration-200 motion-safe:ease-out-strong",
					isLoading &&
						"invisible opacity-0 motion-safe:scale-50 motion-safe:blur-[2px] motion-safe:duration-150",
				)}
			>
				<Icon svg={propIcon} />
			</span>
			{isLoading && (
				<Icon
					svg={<CircleNotchIcon className="animate-spin" />}
					className={cx(
						"absolute",
						"motion-safe:transition-[opacity,scale,filter] motion-safe:duration-200 motion-safe:ease-out-strong",
						"starting:opacity-0 motion-safe:starting:scale-50 motion-safe:starting:blur-[2px]",
					)}
				/>
			)}
		</>
	);

	if (asChild) {
		invariant(
			isValidElement(children) && Children.only(children),
			IS_DEV
				? "When using `asChild`, IconButton must be passed a single child as a JSX tag."
				: undefined,
		);

		return (
			// Why no capture handler of the part while disabled: `Slot` would run it on the
			// child before the blocker in `disabledChildProps` cancels the click.
			<Slot {...buttonProps} onClickCapture={disabled ? undefined : props.onClickCapture}>
				{cloneElement(children, disabled ? disabledChildProps : {}, innerChildren)}
			</Slot>
		);
	}

	return (
		// oxlint-disable-next-line react/button-has-type -- `type` defaults to "button" at runtime via the `?? "button"` fallback; the static analyzer can't resolve that expression.
		<button {...buttonProps} disabled={disabled} type={type ?? "button"}>
			{innerChildren}
		</button>
	);
};

export {
	//,
	IconButton,
	iconButtonVariants,
};

export type {
	//,
	IconButtonAppearance,
	IconButtonIntent,
	IconButtonProps,
};
