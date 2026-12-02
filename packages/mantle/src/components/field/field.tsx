"use client";

import { QuestionIcon } from "@ngrok/mantle-icons/Question";
import {
	cloneElement,
	type ComponentProps,
	isValidElement,
	type ReactElement,
	type ReactNode,
	useCallback,
	useContext,
	useId,
	useMemo,
	useState,
} from "react";
import invariant from "tiny-invariant";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import {
	IconButton,
	type IconButtonAppearance,
	type IconButtonIntent,
	type IconButtonProps,
} from "../button/icon-button.js";
import { Label } from "../label/label.js";
import * as Popover from "../popover/popover-parts.js";
import { Slot } from "../slot/index.js";
import {
	FieldControlContext,
	FieldItemContext,
	resolveFieldControlAriaProps,
	type FieldControlAriaProps,
} from "./field-context.js";
import {
	hasRenderableErrorListChildren,
	isErrorItemRenderable,
	normalizeErrorMessages,
	type FieldErrorMessage,
} from "./error-helpers.js";
import { resolveValidation, type WithValidation } from "./validation.js";
import { FieldValidationProvider } from "./validation-context.js";

/**
 * Props for `Field.Label`: the Mantle `Label` props without `htmlFor`.
 */
type FieldLabelProps = Omit<ComponentProps<typeof Label>, "htmlFor">;

/**
 * Caption for a `Field.Item`. Renders the Mantle `Label` with the same
 * click-to-focus, disabled, and typography behavior, and always points its
 * `htmlFor` at the surrounding `Field.Item`'s control id. `Field.Item` owns
 * that id (its `id` prop, else a generated one), `Field.Control` splats it
 * onto the focusable child, and `Field.Label` follows it. `htmlFor` is not a
 * prop here, so a label and its control cannot drift apart.
 *
 * Render the focusable element inside `Field.Control` so the id lands on it.
 * For a checkbox or switch row, wrap the `Field.Control` in the `Field.Label`;
 * the label then also names the control by nesting.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * // htmlFor is wired automatically from Field.Item.
 * <Field.Item name="apiKey">
 *   <Field.Label>API key</Field.Label>
 *   <Field.Control>
 *     <Input />
 *   </Field.Control>
 * </Field.Item>
 *
 * // Field.Item's id names the control; the label follows it.
 * <Field.Item name="password" id="password">
 *   <Field.Label>Password</Field.Label>
 *   <Field.Control>
 *     <PasswordInput />
 *   </Field.Control>
 * </Field.Item>
 *
 * // A checkbox row: the label wraps the control.
 * <Field.Item name="terms">
 *   <Field.Label className="flex items-center gap-2">
 *     <Field.Control>
 *       <Checkbox />
 *     </Field.Control>
 *     Accept terms and conditions
 *   </Field.Label>
 * </Field.Item>
 * ```
 */
const FieldLabel = ({ "data-slot": dataSlot, ref, ...props }: FieldLabelProps) => {
	const context = useContext(FieldItemContext);

	return (
		<Label
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-label")}
			{...props}
			// Why after the spread: a wider props object can still carry `htmlFor`
			// past the type, and `Field.Item` owns the control id.
			htmlFor={context?.controlId}
		/>
	);
};

/**
 * `Popover.Root` re-export for the help-affordance pattern. Pair with
 * `Field.HelpTrigger` (renders a default question-mark `IconButton`) and
 * `Field.HelpContent` (the popover body) to drop a help button into a
 * `Field.LabelRow` without manually wiring `Popover` + `IconButton` +
 * `QuestionIcon`. All `Popover.Root` props are forwarded: pass `open`,
 * `defaultOpen`, etc. as needed.
 *
 * Popover (not Tooltip) so the affordance is reachable on touch devices.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const Help = Popover.Root;

/**
 * Props for the default help popover trigger. A contextual label is required
 * so repeated help affordances do not all share the same accessible name.
 */
type FieldHelpTriggerProps = Partial<
	Omit<IconButtonProps, "appearance" | "asChild" | "children" | "icon" | "intent" | "label">
> &
	Pick<IconButtonProps, "label"> & {
		/**
		 * The visual style of the trigger button. Optional here: `Field.HelpTrigger`
		 * defaults to `"ghost"` so the help affordance reads as subtle metadata
		 * next to the label.
		 *
		 * @default "ghost"
		 */
		appearance?: IconButtonAppearance;
		/**
		 * The icon to render inside the trigger button. Defaults to a Phosphor
		 * `QuestionIcon` so the most common case only needs a contextual label.
		 */
		icon?: ReactNode;
		/**
		 * The tone of the trigger button. Optional here: `Field.HelpTrigger`
		 * defaults to `"neutral"` because opening contextual help is a routine
		 * action, and it is the only tone `IconButton` draws.
		 *
		 * @default "neutral"
		 */
		intent?: IconButtonIntent;
	} & SelfClosingWithAsChild;

/**
 * Props for `Field.Item`.
 */
type FieldItemProps = Omit<ComponentProps<"div">, "id"> &
	WithAsChild &
	WithValidation & {
		/**
		 * DOM id for the focusable control, not for the wrapping `<div>`.
		 * `Field.Control` splats it onto the control and `Field.Label` uses it
		 * as the default `htmlFor`. When omitted, `Field.Item` generates a
		 * stable id. Set it when a test locator or an anchor link must find the
		 * control by id.
		 */
		id?: string;
		/**
		 * Form-value name for the field. Required so `Field.Control` can splat
		 * it onto the focusable child while `Field.Item` owns the stable
		 * generated control id used by `Field.Label`'s `htmlFor`.
		 */
		name: string;
	} & WithDataSlot;

/**
 * A single form field: `Label`, a control (`Input`, `Select`, `Checkbox`,
 * etc.), and any `Field.Description`, `Field.Errors`, or `Field.ErrorList` siblings stacked
 * vertically with a consistent `gap-1.5` so help and error messaging sit
 * tightly under the input.
 *
 * Renders a plain `<div>`: the `<label htmlFor>` ↔ control association
 * already carries the right semantics for a single field, so it adds no
 * implicit `role`. `Field.Item` owns the contextual description/error IDs
 * that `Field.Control` applies to the focusable control. Rendered errors
 * infer an `"error"` validation state unless `validation` is supplied as an
 * explicit override.
 *
 * **Server rendering.** The inference runs on the client, so the inferred
 * `"error"` state applies after hydration. Before that, the server HTML
 * carries the error list but no `aria-invalid="true"`, `aria-errormessage`, or
 * `data-validation="error"`. When an error can render on the server, set
 * `validation={messages.length > 0 && "error"}` on `Field.Item`: an explicit
 * `validation` reaches the server HTML.
 *
 * **Control id.** `Field.Item` owns the control's DOM id, so its `id` prop
 * names the control, not the wrapping `<div>`. It generates one by default;
 * pass `id` to set it yourself, and both `Field.Control` and `Field.Label`
 * follow it. An `id` on the control element itself is overwritten.
 *
 * **Single-slot constraint.** A `Field.Item` owns one description ID and one
 * errors ID, so render at most one `Field.Description` and one
 * `Field.Errors` *or* `Field.ErrorList` (not both) per item. A second instance
 * would duplicate the slot `id` in the DOM. Pass multiple messages to
 * `Field.Errors`, or multiple `Field.ErrorItem` children to `Field.ErrorList`,
 * instead.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | The `validation` prop. Without it, `"error"` after hydration while `Field.Errors` or `Field.ErrorList` shows a message. Set `validation` for a server-rendered error. |
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const Item = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	id: idProp,
	name,
	ref,
	validation: validationProp,
	...props
}: FieldItemProps) => {
	const Comp = asChild ? Slot : "div";
	const generatedControlId = useId();
	const controlId = idProp ?? generatedControlId;
	const descriptionId = useId();
	const errorId = useId();
	const [hasErrors, setHasErrors] = useState(false);
	const validation = resolveValidation(validationProp ?? (hasErrors ? "error" : undefined));

	const registerError = useCallback(() => {
		setHasErrors(true);

		return () => {
			setHasErrors(false);
		};
	}, []);

	const context = useMemo(
		() => ({
			controlId,
			descriptionId,
			errorId,
			name,
			registerError,
			validation,
		}),
		[controlId, descriptionId, errorId, name, registerError, validation],
	);

	return (
		<FieldItemContext.Provider value={context}>
			<FieldValidationProvider validation={validation}>
				<Comp
					ref={ref}
					data-slot={joinDataSlot(dataSlot, "field-item")}
					data-validation={validation}
					className={cx("flex w-full flex-col gap-1.5", className)}
					{...props}
				>
					{children}
				</Comp>
			</FieldValidationProvider>
		</FieldItemContext.Provider>
	);
};

type FieldControlSlotProps = Omit<
	ComponentProps<typeof Slot>,
	"aria-describedby" | "aria-errormessage" | "aria-invalid" | "children" | "id"
>;

/**
 * Element-child form of `Field.Control`. Renders via `Slot`, so it accepts
 * any HTML/Slot props, including `ref`. Those land on the single child
 * element along with the generated ARIA props. `id` is not a prop here;
 * `Field.Item` owns the control id.
 */
type FieldControlElementProps = FieldControlSlotProps & {
	/**
	 * A single control element to receive the field ARIA props.
	 */
	children: ReactElement;
};

/**
 * Render-prop form of `Field.Control`. The caller owns the rendered element,
 * so `Field.Control` itself renders nothing. Extra DOM props and `ref` have
 * no element to attach to and are intentionally not part of this variant.
 * Slot props are marked `never` so passing e.g. `className` alongside a
 * render-prop child is a type error rather than a silently ignored prop.
 */
type FieldControlRenderProps = {
	/**
	 * A render function that places the field ARIA props onto a control of
	 * the caller's choosing. Used for compound controls or wrappers where
	 * `Slot` cannot reach the focusable element.
	 */
	children: (props: FieldControlAriaProps) => ReactNode;
} & { [K in keyof FieldControlSlotProps]?: never };

/**
 * Props for `Field.Control`. A discriminated union over how the caller
 * supplies the focusable element:
 *
 * - `FieldControlElementProps`: pass a single React element child and
 *   `Field.Control` clones the generated ARIA props onto it via `Slot`.
 *   Accepts the full Slot prop surface, including `ref`.
 * - `FieldControlRenderProps`: pass a render function that receives the
 *   ARIA props and places them on a control of the caller's choosing. The
 *   caller owns the rendered element, so DOM/Slot props and `ref` are
 *   excluded from this variant at the type level.
 *
 * @example
 * ```tsx
 * // Element form: Slot splats id, name, and ARIA props onto <Input/>
 * <Field.Item name="email">
 *   <Field.Control>
 *     <Input type="email" />
 *   </Field.Control>
 * </Field.Item>
 *
 * // Render-prop form: caller spreads the props onto its own element
 * <Field.Item name="acceptTerms">
 *   <Field.Control>
 *     {(controlProps) => (
 *       <label>
 *         Accept terms
 *         <input type="checkbox" {...controlProps} />
 *       </label>
 *     )}
 *   </Field.Control>
 * </Field.Item>
 * ```
 */
type FieldControlProps = FieldControlElementProps | FieldControlRenderProps;

/**
 * Applies `Field.Item` description, error, and validation state to a single
 * focusable control. It always behaves like an `asChild` slot: pass one child
 * element to receive the generated ARIA props, or use a function child to
 * place those props manually. Mantle compound controls that consume
 * `FieldControlContext` can be wrapped at the root when their docs show that
 * composition; otherwise use the render-prop form to place the generated props
 * on the actual focusable element.
 *
 * `Field.Item` owns the full control contract: `id`, `name`, `aria-*`, and
 * `validation` all flow down from the surrounding `Field.Item` and overwrite
 * anything passed on the child. To override these values, set them on
 * `Field.Item` itself (`<Field.Item id="password">`,
 * `<Field.Item validation="error">`); to opt out of the contract entirely,
 * render your control without `Field.Control`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const Control = ({ children, ref, ...props }: FieldControlProps) => {
	const context = useContext(FieldItemContext);
	// Field.Item owns id, name, aria-*, and validation. `cloneElement` below
	// overwrites whatever the child supplied, and the resolver no longer reads
	// child-side overrides. To override any of these, set them on Field.Item.
	const controlState = resolveFieldControlAriaProps({ context });

	if (typeof children === "function") {
		return (
			<FieldValidationProvider validation={controlState.validation}>
				<FieldControlContext.Provider value={context ? controlState.ariaProps : null}>
					{children(controlState.ariaProps)}
				</FieldControlContext.Provider>
			</FieldValidationProvider>
		);
	}

	invariant(
		isValidElement<FieldControlAriaProps>(children),
		"Field.Control expects a single React element child (or a render-prop function). Got a non-element value (string, array, fragment, null, or undefined). Wrap the control in a single element, or use the function child form: <Field.Control>{(props) => <YourControl {...props} />}</Field.Control>.",
	);

	// Both `cloneElement` and `FieldControlContext` flow the same resolved
	// props. `cloneElement` covers the simple case (Input, native input) where
	// the direct child is the focusable element. `FieldControlContext` covers
	// compound widgets like Select / MultiSelect, where the direct child is a
	// context provider (e.g. `Select.Root`) that does not forward ARIA props
	// to its inner focusable trigger. That trigger reads the context itself.
	return (
		<FieldValidationProvider validation={controlState.validation}>
			<FieldControlContext.Provider value={context ? controlState.ariaProps : null}>
				<Slot ref={ref} {...props}>
					{cloneElement(children, controlState.ariaProps)}
				</Slot>
			</FieldControlContext.Provider>
		</FieldValidationProvider>
	);
};

/**
 * Helper / hint text. Renders a `<p>` in the muted body color so it reads
 * as secondary to the bolder content above it. Use inside `Field.Item`, below
 * the control, to clarify expected format or constraints for that single field.
 *
 * **At most one per `Field.Item`.** `Field.Item` owns a single description
 * slot ID and applies it via context, so a second `Field.Description` would
 * duplicate that `id` in the DOM.
 *
 * **Auto-tighten.** When this description sits directly after rendered
 * `Field.Errors` or `Field.ErrorList` output, the parent's `gap-1.5`
 * collapses via a matching negative top margin so error list + helper read as
 * one tight block. Pass any margin utility (`mt-1`, `mt-0`, etc.) to override
 * it. The rule's specificity is flattened to `(0,1,0)`, so a single user class wins.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const Description = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: Omit<ComponentProps<"p">, "id"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "p";
	const context = useContext(FieldItemContext);

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-description")}
			id={context?.descriptionId}
			className={cx(
				"text-body text-sm leading-4",
				// When this description sits directly after a Field.ErrorList
				// sibling, collapse the parent's gap-1.5 with a matching negative
				// top margin so the list + helper read as one tight block.
				// Wrapping the matched selector in :where() flattens its specificity
				// to (0,1,0) so a user-supplied margin utility (mt-2, mt-0, etc.)
				// passed on Field.Description still overrides cleanly.
				"[:where([data-slot=field-error-list]+&)]:-mt-1.5",
				className,
			)}
			{...props}
		/>
	);
};

/**
 * A single error message list item for a field. Renders an `<li>` in
 * `text-danger-600` so it stands out from a sibling `Field.Description`.
 * Must be rendered inside a `Field.ErrorList`. Empty or blank children render
 * nothing so message-less validator results do not produce empty list items.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="username">
 *     <Field.Label>Username</Field.Label>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.ErrorList>
 *       <Field.ErrorItem>Must be at least 3 characters.</Field.ErrorItem>
 *       <Field.ErrorItem>Use letters, numbers, hyphens, or underscores.</Field.ErrorItem>
 *     </Field.ErrorList>
 *     <Field.Description>Pick something memorable.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const FieldErrorItem = ({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	...props
}: ComponentProps<"li"> & WithDataSlot) => {
	if (!isErrorItemRenderable(children)) {
		return null;
	}

	return (
		<li
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-error")}
			className={cx("text-danger-600 text-sm leading-4", className)}
			{...props}
		>
			{children}
		</li>
	);
};

/**
 * Props for the `Field.Errors` convenience renderer. It owns its generated
 * children, so use `Field.ErrorList` / `Field.ErrorItem` directly when custom
 * list contents or polymorphic list markup are needed.
 */
type FieldErrorsProps = Omit<ComponentProps<"ul">, "children" | "id"> & {
	/**
	 * Validation messages to render. Strings are trimmed, and empty, nullish,
	 * or false values are ignored before rendering the list.
	 */
	messages?: readonly FieldErrorMessage[];
};

/**
 * Convenience renderer for string validation messages. Trims each message,
 * filters empty values, and renders a semantic `Field.ErrorList` containing
 * one `Field.ErrorItem` per remaining message.
 *
 * Accepts strings directly so product code can map any validation library's
 * error shape into messages without coupling Mantle to that library.
 * Deliberately does not support `asChild` because it owns the generated list
 * items; use `Field.ErrorList` with `asChild` for custom list markup.
 *
 * **At most one per `Field.Item`.** `Field.Errors` renders a `Field.ErrorList`
 * under the hood, and `Field.Item` owns a single errors slot ID. Use either
 * `Field.Errors` *or* `Field.ErrorList` per item, not both, and pass multiple
 * messages to one `Field.Errors` instead of rendering it twice.
 *
 * **Server rendering.** The `"error"` state this list infers applies after
 * hydration. The server HTML carries the list but not the invalid state. When
 * the messages can render on the server, set
 * `validation={messages.length > 0 && "error"}` on `Field.Item`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const FieldErrors = ({ messages, ref, ...props }: FieldErrorsProps) => (
	<FieldErrorList ref={ref} {...props}>
		{normalizeErrorMessages(messages).map((message) => (
			<FieldErrorItem key={message}>{message}</FieldErrorItem>
		))}
	</FieldErrorList>
);

/**
 * Wraps one or more `Field.ErrorItem` children in a semantic `<ul>` with
 * `role="list"` so a list of validation errors is announced as a list by
 * screen readers, including Safari/VoiceOver combinations that drop list
 * semantics when list styling is removed. Renders nothing when no children are
 * passed, or when all `Field.ErrorItem` children are empty.
 *
 * The list strips its default browser styling (`list-none`, `p-0`, `m-0`) and
 * stacks items as a flex column with no gap so consecutive errors read as a
 * single tight block.
 *
 * **At most one per `Field.Item`.** `Field.Item` owns a single errors slot ID
 * and applies it via context. Use either `Field.ErrorList` *or* `Field.Errors`
 * per item, not both, and put multiple `Field.ErrorItem` children inside the
 * single list instead of rendering two `Field.ErrorList`s.
 *
 * **Server rendering.** The `"error"` state this list infers applies after
 * hydration. The server HTML carries the list but not the invalid state. When
 * the items can render on the server, set
 * `validation={errors.length > 0 && "error"}` on `Field.Item`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="username">
 *     <Field.Label>Username</Field.Label>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.ErrorList>
 *       <Field.ErrorItem>Must be at least 3 characters.</Field.ErrorItem>
 *       <Field.ErrorItem>Use letters, numbers, hyphens, or underscores.</Field.ErrorItem>
 *     </Field.ErrorList>
 *     <Field.Description>Pick something memorable.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const FieldErrorList = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	ref,
	...props
}: Omit<ComponentProps<"ul">, "id"> & WithAsChild & WithDataSlot) => {
	const hasRenderableChildren = hasRenderableErrorListChildren({
		children,
		errorItemType: FieldErrorItem,
	});
	const context = useContext(FieldItemContext);
	const registerError = context?.registerError;

	// Why an effect: the list is a later sibling of `Field.Control`, so the
	// render pass cannot hand its state to the control. The server runs no
	// effects, so the server HTML carries the error state only when
	// `Field.Item` gets an explicit `validation`.
	useIsomorphicLayoutEffect(() => {
		if (!hasRenderableChildren || registerError == null) {
			return;
		}

		return registerError();
	}, [hasRenderableChildren, registerError]);

	if (!hasRenderableChildren) {
		return null;
	}

	const Comp = asChild ? Slot : "ul";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-error-list")}
			id={context?.errorId}
			role="list"
			className={cx("m-0 flex w-full flex-col list-none p-0", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

const defaultHelpTriggerIcon = <QuestionIcon />;

/**
 * The trigger for a `Field.Help` popover: a `Popover.Trigger` wired to a
 * ghost-appearance `IconButton` with a default Phosphor `QuestionIcon`.
 * Requires a contextual screen-reader label, and accepts `icon` or other
 * `IconButton` props for visual customization.
 *
 * Pre-styled with `text-body` (matching the figma) so the icon reads as
 * subtle metadata at rest; `IconButton`'s ghost `hover:text-strong` still
 * brightens it on interaction. Carries a default `-my-0.5` so the 24px
 * `xs` button keeps a full click target while contributing only 20px to
 * the `Field.LabelRow` flex line. That matches the label's text line-height,
 * so the label text is not pushed off-center.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Group>
 *   <Field.Item name="apiKey">
 *     <Field.LabelRow>
 *       <Field.Label>
 *         API key <Field.Optional />
 *       </Field.Label>
 *       <Field.Help>
 *         <Field.HelpTrigger label="What is an API key?" />
 *         <Field.HelpContent>Copy this from the dashboard.</Field.HelpContent>
 *       </Field.Help>
 *     </Field.LabelRow>
 *     <Field.Control>
 *       <Input />
 *     </Field.Control>
 *     <Field.Errors messages={["API key is required."]} />
 *     <Field.Description>You can find this in the ngrok dashboard.</Field.Description>
 *   </Field.Item>
 * </Field.Group>
 * ```
 */
const HelpTrigger = ({
	appearance = "ghost",
	className,
	"data-slot": dataSlot,
	icon = defaultHelpTriggerIcon,
	intent = "neutral",
	label,
	ref,
	size = "xs",
	type = "button",
	...props
}: FieldHelpTriggerProps) => (
	<Popover.Trigger asChild data-slot={joinDataSlot(dataSlot, "field-help-trigger")}>
		<IconButton
			ref={ref}
			appearance={appearance}
			// `-my-0.5` keeps the 24px (`size-6`) `xs` IconButton click target while
			// trimming 4px (2px each side) off its flex-line contribution so the row
			// height matches the label's 20px line-height. Without this the trigger
			// drives the LabelRow to 24px and pushes the label text down 2px.
			className={cx("text-body -my-0.5", className)}
			icon={icon}
			intent={intent}
			label={label}
			size={size}
			type={type}
			{...props}
		/>
	</Popover.Trigger>
);

export {
	//,
	Item,
	Control,
	FieldLabel,
	Help,
	Description,
	FieldErrors,
	FieldErrorList,
	FieldErrorItem,
	HelpTrigger,
};

export type { FieldHelpTriggerProps };
