"use client";

import {
	cloneElement,
	createContext,
	useCallback,
	isValidElement,
	useContext,
	useId,
	useMemo,
	useRef,
} from "react";
import type { ComponentProps, MouseEvent, ReactNode, RefObject } from "react";
import invariant from "tiny-invariant";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { isInteractiveTarget } from "../../utils/interactive-target.js";
import { FieldControlContext } from "../field/field-context.js";
import { Label } from "../label/label.js";
import { RadioItemContext } from "../radio-group/radio-item-context.js";
import { Slot } from "../slot/index.js";
import { IS_DEV } from "../../utils/dev.js";

/**
 * Association + identity props `Choice.Indicator` injects onto the control it
 * wraps, so the control, `Choice.Label`'s `htmlFor`, and the description
 * association all resolve from one shared id without the caller threading ids.
 */
type ChoiceControlProps = {
	id: string;
	name: string | undefined;
	disabled: boolean;
	"aria-describedby": string | undefined;
	"aria-invalid": ComponentProps<"input">["aria-invalid"];
	"aria-errormessage": string | undefined;
};

/**
 * Shared identity between the parts of a `Choice`. `Root` owns the control's
 * `id` (used by `Label`'s `htmlFor`) and the description's `id` (referenced by
 * the control's `aria-describedby`), and pre-computes the props `Indicator`
 * injects onto the control.
 */
type ChoiceContextValue = {
	/** DOM id of the control; `Choice.Label` consumes it as its `htmlFor` target. */
	controlId: string;
	/** DOM id of the description slot; the control's `aria-describedby` points here. */
	descriptionId: string;
	/** Whether the choice is disabled, so `Label` / `Title` / `Description` dim in step. */
	disabled: boolean;
	/**
	 * The rendered `Choice.Label` element, or `null` when the choice uses
	 * `Choice.Title`. `Choice.Description` forwards its click here.
	 */
	labelRef: RefObject<HTMLLabelElement | null>;
	/** Props `Choice.Indicator` injects onto its control child. */
	controlProps: ChoiceControlProps;
};

const ChoiceContext = createContext<ChoiceContextValue | null>(null);

/**
 * Read the nearest {@link ChoiceContext}. Throws when a part is rendered outside
 * `Choice.Root` so misuse fails loudly rather than silently dropping the
 * label/description association.
 */
function useChoiceContext(part: string): ChoiceContextValue {
	const context = useContext(ChoiceContext);
	invariant(context, IS_DEV ? `Choice.${part} must be rendered inside Choice.Root.` : undefined);
	return context;
}

/**
 * Props for `Choice.Root`. Extends `<div>` props (minus `id`, narrowed below)
 * with the disabled / id / name controls. Inside a `Field.Control`, the field's
 * `id` / `name` / `aria-*` take precedence over these.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
type ChoiceRootProps = Omit<ComponentProps<"div">, "id"> & {
	/** Marks the choice disabled: dims the title/description and is injected onto the control. */
	disabled?: boolean;
	/**
	 * Explicit control id. Defaults to a generated id, or (when composed inside a
	 * `Field.Control`) the field's id, so `Field.Label` and `Choice.Label` resolve
	 * to the same control.
	 */
	id?: string;
	/** Form value name for the control. Inherited from `Field` when composed within one. */
	name?: string;
	/** `Choice.Indicator`, a `Choice.Content` (with `Label` / `Title` + `Description`). */
	children: ReactNode;
} & WithDataSlot;

/**
 * Root of a `Choice`: the indicator-left / content-right layout for pairing a
 * checkbox or radio with a titled, multi-line label. Owns the control's `id` and the
 * description's `id`. When rendered inside a `Field.Control`, it reads the
 * field's `id` / `name` / `aria-*` from `FieldControlContext` and merges them
 * into the props `Indicator` injects onto the control (the field's
 * `aria-describedby` is concatenated with this `Choice`'s own description id).
 * Outside a `Field` it falls back to its own generated ids, so the two compose
 * but neither requires the other.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Root = ({
	"data-slot": dataSlot,
	"aria-describedby": ariaDescribedBy,
	"aria-errormessage": ariaErrorMessage,
	"aria-invalid": ariaInvalid,
	children,
	className,
	disabled = false,
	id,
	name,
	ref,
	...props
}: ChoiceRootProps) => {
	const fieldControl = useContext(FieldControlContext);
	// Read the field values as primitives. `Field.Control` rebuilds its context
	// object every render, so depending on the object would defeat the memo
	// below. Depend on these stable strings instead.
	const fieldId = fieldControl?.id;
	const fieldName = fieldControl?.name;
	const fieldDescribedBy = fieldControl?.["aria-describedby"];
	const fieldAriaInvalid = fieldControl?.["aria-invalid"];
	const fieldErrorMessage = fieldControl?.["aria-errormessage"];
	const radioItem = useContext(RadioItemContext);
	const generatedId = useId();
	const generatedDescriptionId = useId();
	// Why the radio item's id: its native radio already points `aria-describedby` at it.
	const descriptionId = radioItem?.descriptionId ?? generatedDescriptionId;
	const labelRef = useRef<HTMLLabelElement>(null);
	const controlId = fieldId ?? id ?? generatedId;
	// Reference our own description slot and append any inherited describedby
	// (a Field.Control's description/error ids, or a caller-supplied one). Inside
	// a Field the value can arrive via both context and a cloned prop, so prefer
	// one (`??`, not both) to avoid listing the same id twice. Per WAI-ARIA an
	// unresolved IDREF is ignored, so the description id is harmless when no
	// Description is rendered.
	const inheritedDescribedBy = fieldDescribedBy ?? ariaDescribedBy;
	const describedBy = [inheritedDescribedBy, descriptionId].filter(Boolean).join(" ") || undefined;

	const context = useMemo<ChoiceContextValue>(
		() => ({
			controlId,
			descriptionId,
			disabled,
			labelRef,
			controlProps: {
				id: controlId,
				name: fieldName ?? name,
				disabled,
				"aria-describedby": describedBy,
				"aria-invalid": fieldAriaInvalid ?? ariaInvalid,
				"aria-errormessage": fieldErrorMessage ?? ariaErrorMessage,
			},
		}),
		[
			controlId,
			descriptionId,
			disabled,
			describedBy,
			fieldName,
			name,
			fieldAriaInvalid,
			ariaInvalid,
			fieldErrorMessage,
			ariaErrorMessage,
		],
	);

	return (
		<ChoiceContext.Provider value={context}>
			{/* items-start so the indicator aligns to the first line when the title wraps. */}
			<div
				ref={ref}
				data-slot={joinDataSlot(dataSlot, "choice")}
				className={cx("flex w-full items-start gap-2", className)}
				{...props}
			>
				{children}
			</div>
		</ChoiceContext.Provider>
	);
};

type ChoiceIndicatorProps = ComponentProps<"span"> & WithDataSlot;

/**
 * The left control slot of a `Choice`: drop the control here (a `Checkbox`, a
 * radio indicator, a `Switch`, …). Its single element child is cloned with the
 * shared `id` / `name` / `aria-*` / `disabled` from `Root`, so a control placed
 * here is wired to `Choice.Label` and the description without the caller
 * threading ids. A non-element child (or none) is rendered untouched.
 *
 * The slot is one line tall (`h-lh`) using the same `text-sm` line box as the
 * title, and centers its child, so the control sits centered on the title's
 * first line and stays put when the title wraps.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Indicator = ({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	...props
}: ChoiceIndicatorProps) => {
	const { controlProps } = useChoiceContext("Indicator");
	// Inject the association props onto the control. `id` and `aria-describedby`
	// are owned by Choice and always win. `disabled` / `name` / `aria-invalid` /
	// `aria-errormessage`, though, may have been set on the control itself. Only
	// override those when Choice (or a Field) actually carries a value, so a
	// `<Checkbox disabled name="x" />` placed here isn't silently reset.
	const control: ReactNode = isValidElement<Record<string, unknown>>(children)
		? cloneElement(children, {
				...controlProps,
				disabled: controlProps.disabled || children.props.disabled === true,
				name: controlProps.name ?? children.props.name,
				"aria-invalid": controlProps["aria-invalid"] ?? children.props["aria-invalid"],
				"aria-errormessage":
					controlProps["aria-errormessage"] ?? children.props["aria-errormessage"],
			})
		: children;

	return (
		<span
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "choice-indicator")}
			// `h-lh` resolves to this element's own line-height, so it must share the
			// title's `text-sm` line box (14px / 20px). Otherwise the slot would size
			// to the inherited line-height and the control could not center on the
			// title's first line. `items-center` then centers the control in that
			// one-line box; `items-start` on Root keeps it on the first line when the
			// title wraps.
			className={cx("flex h-lh shrink-0 items-center text-sm", className)}
			{...props}
		>
			{control}
		</span>
	);
};

type ChoiceContentProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The right column of a `Choice`: stacks a `Choice.Label` / `Choice.Title` over
 * an optional `Choice.Description`. `min-w-0` so long titles truncate instead of
 * pushing the row wide.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Content = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ChoiceContentProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "choice-content")}
			className={cx("flex min-w-0 flex-1 flex-col gap-0.5", className)}
			{...props}
		/>
	);
};

/**
 * Props for `Choice.Label`. The mantle `Label` props, minus `htmlFor` and
 * `disabled`. `Choice.Root` owns those (the control id and the choice's
 * disabled state). They are not part of the public surface, so consumer props
 * can never override the label-to-control wiring.
 */
type ChoiceLabelProps = Omit<ComponentProps<typeof Label>, "htmlFor" | "disabled"> & WithDataSlot;

/**
 * The emphasized title of a `Choice`, rendered as a real `<label>` wired to the
 * control by `htmlFor`, so clicking it toggles the control and it supplies the
 * control's accessible name. Use this when the `Choice` owns the labeling (a
 * standalone checkbox, a raw `<form>`, React-state-only).
 *
 * It is the mantle {@link Label} (not a re-implementation), so it keeps every
 * base-label behavior (cursor, the double-click text-selection guard, and the
 * auto `font-medium`). `Field.Label` reuses `Label` the same way. Inside a
 * `RadioGroup` item, it labels the item's radio. When an ancestor already owns
 * the labeling and click target (a fully-clickable list row that is a
 * `<label>`), use `Choice.Title` instead: a label-less `<p>` that accepts
 * `asChild`, so labels never nest or compete.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const ChoiceLabel = ({ "data-slot": dataSlot, className, ref, ...props }: ChoiceLabelProps) => {
	const { controlId, disabled, labelRef } = useChoiceContext("Label");
	// Why: in a radio item, the label is the title line of the item's native radio.
	const radioId = useContext(RadioItemContext)?.radioId;
	// `Choice.Description` clicks this element to reach the control.
	const composedRef = useComposedRefs(labelRef, ref);

	// Reuse the real `Label` rather than re-implementing it, so the title keeps
	// all of `Label`'s styling and behavior. `htmlFor` / `disabled` come from
	// `Choice.Root` and are applied after `{...props}` so the wiring always wins.
	return (
		<Label
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "choice-label")}
			className={cx(disabled && "opacity-50", className)}
			{...props}
			htmlFor={radioId ?? controlId}
			disabled={disabled}
		/>
	);
};

/**
 * The emphasized title of a `Choice`, label-styled but **not** a `<label>`:
 * renders a `<p>`. Mirrors `Field.LabelText`. Use this when something else owns
 * the control's labeling and click target: a fully-clickable list row or a
 * `RadioGroup` item, where it registers itself as the radio's name. It avoids nesting two `<label>`s or splitting
 * the click target. Pass `asChild` to supply your own element. For a standalone
 * control (or inside a `Field`) where the title can be the label, use
 * `Choice.Label`.
 *
 * Inside a radio item, the title takes the id that the item's radio points
 * `aria-labelledby` at, so the title alone names the option. The description
 * stays out of the name. Leave `id` unset there: a custom id falls back to
 * the whole item text as the name. Elsewhere, the `id` defaults to a
 * generated one.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root id="onboarding-key">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Title>Onboarding Key</Choice.Title>
 *     <Choice.Description>ng-3FaThZL***8xiA</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Title = ({
	"data-slot": dataSlot,
	asChild,
	className,
	id,
	ref,
	...props
}: ComponentProps<"p"> & WithAsChild & WithDataSlot) => {
	const { disabled } = useChoiceContext("Title");
	const radioItem = useContext(RadioItemContext);
	const generatedId = useId();
	const titleId = id ?? radioItem?.titleId ?? generatedId;
	const radioId = radioItem?.radioId;
	const contentId = radioItem?.contentId;
	// Why a ref callback that writes the DOM: the radio's name becomes the title with no
	// second render of the item. It changes only a name the item set from its own text.
	const nameRadio = useCallback(
		(title: HTMLElement | null) => {
			const radio = radioId == null ? null : title?.ownerDocument.getElementById(radioId);
			if (radio == null || radio.getAttribute("aria-labelledby") !== contentId) {
				return;
			}
			radio.setAttribute("aria-labelledby", titleId);
			return () => {
				if (radio.getAttribute("aria-labelledby") === titleId && contentId != null) {
					radio.setAttribute("aria-labelledby", contentId);
				}
			};
		},
		[radioId, contentId, titleId],
	);
	const composedRef = useComposedRefs(ref, nameRadio);
	const Comp = asChild ? Slot : "p";

	return (
		<Comp
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "choice-title")}
			className={cx(
				"text-strong text-sm font-medium font-sans",
				disabled && "opacity-50",
				className,
			)}
			{...props}
			id={titleId}
		/>
	);
};

/**
 * Whether a click on the description should forward to the `Choice.Label`.
 * Returns `false` when a consumer handler called `preventDefault()`, when the
 * click landed on interactive content inside the description (the same rule a
 * `List` row applies), or when an ancestor `<label>` already forwards the click
 * (a second forward would toggle the control twice).
 */
function shouldForwardDescriptionClick(event: MouseEvent<HTMLElement>): boolean {
	if (event.defaultPrevented) {
		return false;
	}
	if (isInteractiveTarget(event.target, event.currentTarget)) {
		return false;
	}
	return event.currentTarget.closest("label") == null;
}

/**
 * The de-emphasized supplementary line of a `Choice`, in the muted body color
 * and wired to the control via `aria-describedby` (never a second label).
 * Renders a `<p>`; pass `asChild` to supply your own element. `Choice.Root`
 * owns its `id`, so `id` is not a prop.
 *
 * A click on the description forwards to the sibling `Choice.Label`, so the
 * whole content column toggles the control while the accessible name stays the
 * label alone. The forward skips a click on a link or other interactive content
 * inside the description. After it forwards, it marks the click handled with
 * `preventDefault()`, so a click-to-activate ancestor (a `SelectableList` row)
 * does not toggle the control a second time. When the choice uses
 * `Choice.Title`, the description forwards nothing, because an ancestor owns
 * that click.
 *
 * Inside a radio item, the description takes the id that the item's radio
 * points `aria-describedby` at.
 *
 * @see https://mantle.ngrok.com/components/forms/choice
 *
 * @example
 * ```tsx
 * <Choice.Root name="notify">
 *   <Choice.Indicator>
 *     <Checkbox />
 *   </Choice.Indicator>
 *   <Choice.Content>
 *     <Choice.Label>Email</Choice.Label>
 *     <Choice.Description>Get notified by email.</Choice.Description>
 *   </Choice.Content>
 * </Choice.Root>
 * ```
 */
const Description = ({
	"data-slot": dataSlot,
	asChild,
	className,
	onClick,
	ref,
	...props
}: Omit<ComponentProps<"p">, "id"> & WithAsChild & WithDataSlot) => {
	const { descriptionId, disabled, labelRef } = useChoiceContext("Description");
	const Comp = asChild ? Slot : "p";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "choice-description")}
			className={cx(
				"text-body text-sm leading-4",
				// The description extends the label's click target, so it shares the
				// label's pointer cursor. The sibling selector keeps the text cursor when
				// the choice uses `Choice.Title` and an ancestor owns the click.
				!disabled && "[[data-slot~=choice-label]~&]:cursor-pointer",
				disabled && "opacity-50",
				className,
			)}
			onClick={(event: MouseEvent<HTMLParagraphElement>) => {
				onClick?.(event);
				if (shouldForwardDescriptionClick(event)) {
					// `HTMLElement.click()` on the label runs its activation behavior, so
					// the control receives the same click a direct label click sends.
					labelRef.current?.click();
					// Why: a click-to-activate ancestor (a `SelectableList` row) reads
					// `defaultPrevented` as "handled", so the forward toggles once.
					event.preventDefault();
				}
			}}
			{...props}
			// Why after the spread: the control's `aria-describedby` points at this
			// id, and a wider props object can still carry an `id` past the type.
			id={descriptionId}
		/>
	);
};

export {
	//,
	Root,
	Indicator,
	Content,
	ChoiceLabel,
	Title,
	Description,
};

export type {
	//,
	ChoiceRootProps,
};
