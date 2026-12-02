import { QuestionIcon } from "@ngrok/mantle-icons/Question";
import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { IconButton } from "../button/icon-button.js";
import * as Popover from "../popover/popover-parts.js";
import { Slot } from "../slot/index.js";
import type { FieldHelpTriggerProps } from "./field.js";

/**
 * Renders a semantic `<fieldset>` for grouping related controls under a
 * single accessible name. Resets the default browser fieldset chrome
 * (border, padding, `min-width` quirk) so it composes cleanly with
 * `Field.Legend` and `Field.Group`. Always renders a real `<fieldset>` so
 * the grouping semantics cannot be accidentally removed.
 *
 * Reach for `Field.Set` when the grouping carries semantic weight: most
 * commonly a `RadioGroup` (where the legend names the question the radios
 * answer) or a set of related checkboxes. For laying out unrelated fields
 * with consistent spacing, prefer `Field.Group` on its own.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Set>
 *   <Field.Legend>Notification frequency</Field.Legend>
 *   <RadioGroup.Root name="frequency" defaultValue="daily">
 *     <RadioGroup.Item value="daily" id="freq-daily">…</RadioGroup.Item>
 *     <RadioGroup.Item value="weekly" id="freq-weekly">…</RadioGroup.Item>
 *   </RadioGroup.Root>
 * </Field.Set>
 * ```
 */
const FieldSet = ({
	"data-slot": dataSlot,
	className,
	ref,
	...props
}: ComponentProps<"fieldset"> & WithDataSlot) => {
	return (
		<fieldset
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-set")}
			className={cx("flex w-full min-w-0 flex-col gap-4 border-0 p-0", className)}
			{...props}
		/>
	);
};

/**
 * The caption for a `Field.Set`. Always renders a semantic `<legend>` styled
 * to match the `Label` component so a fieldset reads like a section header,
 * and gives screen readers an accessible name for the surrounding group
 * (e.g. "Notification frequency, group, Daily").
 *
 * **Spacing.** Has a default `mb-1.5` so the legend sits 6px above the next
 * sibling, as in the figma. We use a margin (not the parent `Field.Set`'s
 * flex `gap`) because `<legend>` has special browser rendering inside a
 * `<fieldset>` that ignores the parent's flex `gap`. Override the default
 * with any `mb-*` utility on `Field.Legend`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Set>
 *   <Field.Legend>Notification frequency</Field.Legend>
 *   <RadioGroup.Root name="frequency" defaultValue="daily">
 *     <RadioGroup.Item value="daily" id="freq-daily">…</RadioGroup.Item>
 *     <RadioGroup.Item value="weekly" id="freq-weekly">…</RadioGroup.Item>
 *   </RadioGroup.Root>
 * </Field.Set>
 * ```
 */
const Legend = ({
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"legend"> & WithDataSlot) => {
	return (
		<legend
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-legend")}
			// `mb-1.5` (not the parent's `gap-*`) drives the Legend ↔ next-sibling
			// spacing because `<legend>` has special browser rendering inside a
			// `<fieldset>` that ignores the parent's flex `gap`. Pairs with
			// RadioGroup.Item's own `py-1` for a 10px text-bottom-to-radio rhythm
			// matching the figma. Override with any `mb-*` utility on Field.Legend.
			className={cx("text-strong mb-1.5 text-sm font-medium font-sans", className)}
			{...props}
		/>
	);
};

/**
 * Static, label-styled text for a `Field.Item` row that does **not** caption a
 * focusable form control. Renders a `<p>` (not a `<label>`) with the same
 * typography as `Field.Label`, so a read-only row inside a sheet or details
 * panel composes cleanly next to real form fields without misrepresenting
 * itself as a control caption.
 *
 * **When to use**
 * - A `Field.Item` row that displays a derived or system-managed value
 *   (owner, created-at, computed status) where there is no `<input>`,
 *   `<select>`, `<button>`, or other focusable target to label.
 * - Read-only summary rows inside a sheet or detail panel that should
 *   visually align with sibling `Field.Item`s but have no editable control.
 * - Anywhere you would otherwise hand-roll a `<p>` styled to mimic
 *   `Field.Label` typography. Prefer this so intent is explicit at the call site.
 *
 * **When not to use**
 * - The row has a focusable control (input, select, checkbox, switch,
 *   button trigger). Use `Field.Label` so the click-to-focus and
 *   accessible-name association are wired correctly.
 * - For body copy, section headings, or any text whose typography happens
 *   to look similar by accident. Use the appropriate heading or `<p>`
 *   directly instead. `Field.LabelText` exists specifically to slot into the
 *   `Field.Label` position of a `Field.Item`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * ```tsx
 * <Field.Item name="owner">
 *   <Field.LabelText>Owner</Field.LabelText>
 *   <CredentialOwnerCard owner={owner} />
 *   <Field.Description>The user or service user that owns this API key.</Field.Description>
 * </Field.Item>
 * ```
 */
const LabelText = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ComponentProps<"p"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "p";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-label-text")}
			className={cx("text-strong text-sm font-medium font-sans", className)}
			{...props}
		/>
	);
};

/**
 * Horizontal layout container for the label area of a field. Aligns a
 * `<Field.Label>` (which may contain `Field.Optional`) with adjacent affordances
 * like a help-icon `Popover.Trigger` on a shared center line with a tight
 * `gap-1`. Center-alignment is used (not baseline) so SVG icon buttons,
 * which have no text baseline, sit visually centered next to the label
 * text rather than dropping to the box bottom.
 *
 * Use this when the label needs sibling decorations that can't live inside
 * the `<Field.Label>` itself (e.g. an interactive help button: clicking inside a
 * `<label>` would forward focus to the associated control). For a label
 * with only an `(Optional)` suffix, place `Field.Optional` directly inside
 * the `<Field.Label>` instead, with no `LabelRow`.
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
const LabelRow = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-label-row")}
			className={cx("flex items-center gap-1", className)}
			{...props}
		/>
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

/**
 * The popover body for a `Field.Help`. Wraps `Popover.Content` so all
 * positioning / sizing options (`side`, `align`, `preferredWidth`, etc.)
 * work as expected, and overrides the inherited `data-slot` to
 * `field-help-content` so consumers can target it as part of a `Field`
 * subtree without colliding with other popovers.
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
const HelpContent = ({
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<typeof Popover.Content> & WithDataSlot) => (
	<Popover.Content ref={ref} data-slot={joinDataSlot(dataSlot, "field-help-content")} {...props} />
);

/**
 * Inline "(Optional)" suffix to mark a field as optional. Defaults to the
 * literal string `(Optional)` so the common case is `<Field.Optional />` with
 * no children. Pass children to translate or replace the text. Renders a
 * `<span>` in `text-muted` at `text-sm` / `font-normal` so it reads as
 * secondary metadata next to the bolder Label text.
 *
 * Place inside the `<Field.Label>` so screen readers announce it as part of the
 * accessible name (e.g. "Email, Optional, edit text"). Pair with a small
 * `gap` on the label's flex layout, or rely on the natural inline spacing.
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
const Optional = ({
	"data-slot": dataSlot,
	asChild,
	children,
	className,
	ref,
	...props
}: ComponentProps<"span"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "span";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-optional")}
			className={cx("text-muted text-sm font-normal font-sans", className)}
			{...props}
		>
			{children ?? "(Optional)"}
		</Comp>
	);
};

/**
 * Layout container that stacks multiple `Field.Item`s vertically with
 * `gap-4` between them. This is the default way to compose multiple fields:
 * most forms only need a `Field.Group` of `Field.Item`s. Reach for
 * `Field.Set` + `Field.Legend` only when the grouping carries semantic
 * weight (e.g. a `RadioGroup` or related checkboxes).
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
const Group = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "field-group")}
			className={cx("flex w-full flex-col gap-4", className)}
			{...props}
		/>
	);
};

export {
	//,
	FieldSet,
	Legend,
	Group,
	LabelText,
	LabelRow,
	Optional,
	HelpTrigger,
	HelpContent,
};
