/**
 * Re-exports for the Field component.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 */

import * as FieldParts from "./field-parts.js";

/**
 * Compound component for semantic, accessible form fields. Composes a
 * `Field.Label`, control (`Input`, `Select`, etc.), `Field.Description`, and
 * validation errors (`Field.Errors` / `Field.ErrorList` + `Field.ErrorItem`)
 * with consistent spacing and ARIA wiring. Stack multiple fields with
 * `Field.Group`; use `Field.Set` + `Field.Legend` for radios / related
 * checkboxes that share one accessible name.
 *
 * @useWhen Group one form control with its label, its description, and its validation errors.
 *
 * @siblings
 * - `Label`: the control needs only a caption, with no description or errors.
 * - `Choice`: a checkbox, a radio, or a switch sits beside a title and a description.
 *
 * @do Put the parts of a `Field.Item` in this order: `Field.Label`, `Field.Control`,
 * `Field.Errors`, then `Field.Description`.
 * @do Set `name` on `Field.Item`, and `id` when a test must find the control. Wrap the one
 * focusable control in `Field.Control`, which gives the control both values.
 * @do Set `validation="error"` on `Field.Item` when the errors come from the server. Without it,
 * the control gets `aria-invalid="true"` only after the page hydrates.
 * @dont Look for `label`, `helperText`, or `error` props, as MUI's `TextField` and Ant Design's
 * `Form.Item` teach. Compose `Field.Label`, `Field.Description`, and `Field.Errors` as parts.
 * @dont Put `Field.Description` between the label and the control. `Field.Item` renders its
 * children in source order, so the help text shows above the control and nothing warns you.
 * @dont Set `id` or `name` on the control inside `Field.Control`, as on a bare `<input>`.
 * `Field.Item` owns both and overwrites the values on the control.
 * @dont Expect `Field` to validate, as the `rules` of Ant Design's `Form.Item` do. Validate with a
 * form library, such as TanStack Form, and pass its errors to `Field.Errors` through
 * `toErrorMessages`.
 * @dont Wrap a stack of unrelated fields in `Field.Set`. Use `Field.Group`. A `Field.Set` with a
 * `Field.Legend` names one question, such as a `RadioGroup`.
 *
 * @see https://mantle.ngrok.com/components/forms/field
 *
 * @example
 * Composition:
 * ```
 * Field.Group
 * └── Field.Item
 *     ├── Field.LabelRow
 *     │   ├── Field.Label            (or Field.LabelText for control-less rows)
 *     │   │   └── Field.Optional
 *     │   └── Field.Help
 *     │       ├── Field.HelpTrigger
 *     │       └── Field.HelpContent
 *     ├── Field.Control
 *     │   └── (control)
 *     ├── Field.Errors             (or)
 *     ├── Field.ErrorList
 *     │   └── Field.ErrorItem
 *     └── Field.Description
 * ```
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
const Field = FieldParts;

export {
	//,
	Field,
};
export {
	//,
	toErrorMessages,
} from "./field-error-messages.js";
export type {
	//,
	FieldError,
} from "./field-error-messages.js";
export {
	//,
	isAriaInvalid,
	parseValidation,
	resolveValidation,
} from "./validation.js";
export type {
	//,
	AriaInvalid,
	ParsedValidation,
	Validation,
	ValidationProp,
	ValidationState,
	WithValidation,
} from "./validation.js";
