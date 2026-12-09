/**
 * Re-exports for the Alert component.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert
 */

import * as AlertParts from "./alert-parts.js";

/**
 * Displays a callout for user attention.
 *
 * @useWhen Show a persistent message in the page, such as a warning about degraded data, an error,
 * or a success note, beside the content it describes.
 *
 * @siblings
 * - `Toast`: the message is brief and goes away on its own.
 * - `AlertDialog`: the user must respond before they continue.
 * - `AlertCenter`: several account-level alerts share one bar at the top of the app.
 * - `Empty`: a region has no data, no results, or no access to show.
 *
 * @do Set `intent` on `Alert.Root` to the status: `"danger"` for an error, `"warning"`, `"success"`,
 * `"info"`, or `"important"` for an announcement. It is required and has no default.
 * @do Compose `<Alert.Icon />` first, then `Alert.Title` and `Alert.Description` inside `Alert.Content`.
 * @do Pass `role="alert"` and `tabIndex={-1}` on an alert that your code shows after an action, and
 * move focus to it. `Alert.Root` has no ARIA role of its own.
 * @do Stop rendering the alert in the `onClick` of `Alert.DismissIconButton`. The button removes
 * nothing itself.
 * @dont Look for a `severity`, `status`, `variant`, or `type` prop, or an `"error"` value, as MUI
 * (`severity="error"`), Chakra (`status`), Bootstrap (`alert-danger`), and Ant Design (`type`) teach.
 * Set `intent`, and use `intent="danger"` for an error.
 * @dont Expect an icon by default, as MUI's `Alert` draws one. Compose `<Alert.Icon />`, which picks
 * the icon for the intent.
 * @dont Pass `title`, `message`, `description`, `closable`, or `onClose` props, as Ant Design's `Alert`
 * teaches. Compose `Alert.Title`, `Alert.Description`, and `Alert.DismissIconButton` as parts.
 *
 * @see https://mantle.ngrok.com/components/feedback/alert
 *
 * @example
 * Composition:
 * ```
 * Alert.Root
 * ├── Alert.Icon
 * ├── Alert.Content
 *     ├── Alert.Title
 *     ├── Alert.Description
 *     ├── Alert.ExpandButton
 *     └── Alert.DismissIconButton
 * ```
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
const Alert = AlertParts;

export {
	//,
	Alert,
};
