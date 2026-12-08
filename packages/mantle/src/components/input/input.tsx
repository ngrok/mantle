"use client";

import { CheckCircleFillIcon } from "@ngrok/mantle-icons/CheckCircleFill";
import { WarningDiamondFillIcon } from "@ngrok/mantle-icons/WarningDiamondFill";
import { WarningFillIcon } from "@ngrok/mantle-icons/WarningFill";
import type {
	ComponentProps,
	ComponentRef,
	InputHTMLAttributes,
	PropsWithChildren,
	Ref,
	RefObject,
} from "react";
import { createContext, useContext, useMemo, useRef } from "react";
import { parseBooleanish } from "../../types/booleanish.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { clsx } from "../../utils/cx/clsx.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { parseValidation } from "../field/validation.js";
import { useFieldValidation } from "../field/validation-context.js";
import type { Validation, WithValidation } from "../field/validation.js";
import { Icon } from "../icon/icon.js";
import type { WithAutoComplete, WithInputType } from "./types.js";

type BaseProps = WithAutoComplete & WithInputType & WithValidation;

/**
 * The props for the `Input` component.
 */
type InputProps = Omit<ComponentProps<"input">, "autoComplete" | "type"> &
	BaseProps &
	PropsWithChildren;

/**
 * An interactive form control that accepts data from the user. Supports many
 * input types and validation states, and composes with adornment children.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"input"` | The chrome around the input. |
 * | `data-disabled` | present when disabled | On the chrome. Style with `data-disabled:`. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the chrome, from the `validation` prop. Omitted when unset. |
 *
 * @useWhen Accept one line of text from the user, such as a name, an email address, a URL, or a
 * search term.
 *
 * @siblings
 * - `TextArea`: the text spans several lines.
 * - `PasswordInput`: the value is a password or another secret.
 * - `OtpInput`: the value is a one-time passcode.
 * - `Combobox`: the user picks the value from a list of suggestions.
 * - `Query`: the field filters a list with free text and `key:value` qualifiers.
 *
 * @do Read the text with the native `onChange` and `event.target.value`. `Input` is a native
 * `<input>`, so it has no `onValueChange`.
 * @do Put an icon or a button in `Input` as a child, beside an `InputCapture` that renders the
 * `<input>`.
 * @dont Pass `prefix`, `suffix`, or an adornment prop, as Ant Design's `Input` and MUI's
 * `InputAdornment` teach. Put the icon in `Input` as a child, beside an `InputCapture`.
 * @dont Pass children to `Input` without an `InputCapture`. With children, `Input` renders only its
 * chrome, so the field has no `<input>`.
 * @dont Set `type="password"`, `type="checkbox"`, or `type="radio"` on `Input`. Use
 * `PasswordInput`, `Checkbox`, or `RadioGroup`.
 * @dont Pass `error`, `status="error"`, or `isInvalid`, as MUI, Ant Design, and Chakra UI v2 teach. Set
 * `validation="error"`, or render `Field.Errors` in the `Field.Item`.
 *
 * @see https://mantle.ngrok.com/components/forms/input
 *
 * @example
 * ```tsx
 * <Input
 *   type="email"
 *   placeholder="Enter your email"
 *   validation="success"
 * />
 * ```
 */
const Input = ({ children, className, ref, ...props }: InputProps) => {
	const hasChildren = Boolean(children);
	const innerRef = useRef<ComponentRef<"input">>(null);

	if (hasChildren) {
		return (
			<InputContainer className={className} forwardedRef={ref} innerRef={innerRef} {...props}>
				{children}
			</InputContainer>
		);
	}

	return (
		<InputContainer {...props} className={className} forwardedRef={ref} innerRef={innerRef}>
			<InputCapture {...props} />
		</InputContainer>
	);
};

type InputCaptureProps = Omit<ComponentProps<"input">, "autoComplete" | "type"> &
	BaseProps &
	WithDataSlot;

/**
 * The actual <input /> element that captures user input.
 * Used internally by Input component or when you need direct control over the input element.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"input-capture"` | The `<input>` element. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the `<input>`. `Input`'s `validation` also reaches it; this part's `validation` does not reach the chrome. Omitted when unset. |
 *
 * @see https://mantle.ngrok.com/components/forms/input
 *
 * @example
 * ```tsx
 * <Input>
 *   <InputCapture />
 *   <Icon svg={<SearchIcon />} />
 * </Input>
 * ```
 */
const InputCapture = ({
	"aria-invalid": _ariaInvalid,
	"data-slot": dataSlot,
	className,
	ref,
	validation: _validation,
	...restProps
}: InputCaptureProps) => {
	const {
		"aria-invalid": ctxAriaInvalid,
		forwardedRef: ctxForwardedRef,
		innerRef: ctxInnerRef,
		validation: ctxValidation,
		...ctx
	} = useContext(InputContext);
	const fieldValidation = useFieldValidation();

	const { ariaInvalid, validation } = parseValidation({
		"aria-invalid": ctxAriaInvalid ?? _ariaInvalid,
		validation: ctxValidation ?? _validation ?? fieldValidation,
	});
	const props = {
		...ctx,
		...restProps,
		type: restProps.type ?? ctx.type ?? "text",
	};
	const composedRef = useComposedRefs(ref, ctxForwardedRef, ctxInnerRef);

	return (
		<input
			aria-invalid={ariaInvalid}
			data-slot={joinDataSlot(dataSlot, "input-capture")}
			data-validation={validation}
			className={cx(
				"placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-left autofill:shadow-[inset_0_0_0px_1000px_var(--color-blue-50)] focus:outline-hidden",
				className,
			)}
			ref={composedRef}
			{...props}
		/>
	);
};

type InputContextType = Omit<InputHTMLAttributes<HTMLInputElement>, "autoComplete" | "type"> &
	BaseProps & {
		/**
		 * inner ref for the input element, controlled by `Input`
		 */
		innerRef: RefObject<HTMLInputElement | null>;
		/**
		 * ref to the input element, passed from `Input` to `InputCapture`
		 */
		forwardedRef?: Ref<HTMLInputElement>;
	};

const InputContext = createContext<InputContextType>({
	validation: undefined,
	innerRef: { current: null },
});

type InputContainerProps = InputHTMLAttributes<HTMLInputElement> &
	BaseProps & {
		/**
		 * @private inner ref for the input element, controlled by `Input`
		 */
		innerRef: RefObject<HTMLInputElement | null>;
		/**
		 * @private ref to the input element, passed from `Input` to `InputCapture`
		 */
		forwardedRef: Ref<HTMLInputElement> | undefined;
	};

/**
 * The chrome around a bare `<input>`: the border, the `focus-within` ring, and
 * the `data-slot` hook. A click anywhere on it focuses that input.
 */
const InputContainer = ({
	"aria-invalid": _ariaInvalid,
	"aria-disabled": _ariaDisabled,
	"data-slot": dataSlot,
	children,
	className,
	disabled,
	forwardedRef,
	innerRef,
	style,
	type,
	validation: _validation,
	...props
}: InputContainerProps & WithDataSlot) => {
	const fieldValidation = useFieldValidation();
	const { validation } = parseValidation({
		"aria-invalid": _ariaInvalid,
		validation: _validation ?? fieldValidation,
	});
	const contextValue = useMemo(
		() => ({
			"aria-invalid": _ariaInvalid,
			"aria-disabled": _ariaDisabled,
			disabled,
			type,
			validation: _validation,
			...props,
			forwardedRef,
			innerRef,
		}),
		[_ariaInvalid, _ariaDisabled, disabled, type, _validation, props, forwardedRef, innerRef],
	);
	return (
		<InputContext.Provider value={contextValue}>
			<div
				role="none"
				data-slot={joinDataSlot(dataSlot, "input")}
				// Why parseBooleanish: `aria-disabled="false"` is a string, and the
				// `data-disabled:` variant matches presence, so it must not stamp.
				data-disabled={parseBooleanish(disabled ?? _ariaDisabled) ? "" : undefined}
				data-validation={validation || undefined}
				className={cx(
					"pointer-coarse:text-base h-9 text-sm",
					"bg-form relative flex w-full items-center gap-1.5 rounded-md border px-3 py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium",
					"data-disabled:opacity-50",
					"has-[input:not(:first-child)]:ps-2.5 has-[input:not(:last-child)]:pe-2.5 [&>:not(input)]:shrink-0 [&_svg]:size-5",
					"border-form text-strong focus-within:border-accent-600 focus-within:focus-ring",
					"data-[validation=success]:border-success-600 focus-within:data-[validation=success]:border-success-600 focus-within:data-[validation=success]:ring-focus-success",
					"data-[validation=warning]:border-warning-600 focus-within:data-[validation=warning]:border-warning-600 focus-within:data-[validation=warning]:ring-focus-warning",
					"data-[validation=error]:border-danger-600 focus-within:data-[validation=error]:border-danger-600 focus-within:data-[validation=error]:ring-focus-danger motion-safe:data-[validation=error]:animate-shake",
					// Why `has-`: an `InputCapture` can take its own `validation`, and only the capture then carries `data-validation`.
					"has-[>[data-validation=error]]:border-danger-600 focus-within:has-[>[data-validation=error]]:border-danger-600 focus-within:has-[>[data-validation=error]]:ring-focus-danger motion-safe:has-[>[data-validation=error]]:animate-shake",
					"autofill:shadow-[inset_0_0_0px_1000px_var(--color-blue-50)] has-autofill:bg-blue-50 has-autofill:[-webkit-text-fill-color:var(--text-color-strong)]", // Autofill styling on the input itself and any children with autofill styling
					className,
				)}
				onMouseDown={(event) => {
					// Prevent mousedown on non-input children (icons, buttons, etc.) from
					// blurring the input, which would cause the focus ring to flicker.
					if (event.target !== innerRef?.current) {
						event.preventDefault();
					}
				}}
				onClick={(event) => {
					const input = innerRef.current;
					if (input == null) {
						return;
					}
					// Why `detail`: a keyboard user who activates an adornment button
					// (Enter or Space) must keep focus on it. The browser sets `detail`
					// to 0 on a keyboard or programmatic click and to the click count on
					// a pointer click, so this moves only a pointer click into the input.
					// The focused element cannot tell the two apart: a pointer click on
					// a button that already has focus leaves focus there.
					if (event.detail === 0) {
						return;
					}
					input.focus();
				}}
				style={style}
			>
				{children}
				<ValidationFeedback name={props.name} validation={validation} />
			</div>
		</InputContext.Provider>
	);
};

export {
	//,
	Input,
	InputCapture,
};
export type {
	//,
	InputProps,
	InputCaptureProps,
};

const ValidationFeedback = ({
	name,
	validation,
}: {
	name?: string;
	validation: Validation | undefined;
}) => {
	switch (validation) {
		case "error":
			return (
				<div className="text-danger-600 order-last select-none">
					<span className="sr-only">
						{clsx("The value entered for the", name, "input has failed validation.")}
					</span>
					<Icon svg={<WarningFillIcon aria-hidden />} />
				</div>
			);
		case "success":
			return (
				<div className="text-success-600 order-last select-none">
					<Icon svg={<CheckCircleFillIcon />} />
				</div>
			);
		case "warning":
			return (
				<div className="text-warning-600 order-last select-none">
					<Icon svg={<WarningDiamondFillIcon />} />
				</div>
			);
		default:
			return null;
	}
};
