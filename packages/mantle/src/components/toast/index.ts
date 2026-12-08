/**
 * Re-exports for the Toast component.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast
 */

import * as ToastParts from "./toast-parts.js";

export {
	//,
	dismissToast,
	makeToast,
	Toaster,
} from "./toast.js";

/**
 * A brief message that shows the result of an action, such as a save or a failed request, then
 * goes away on its own. Toasts give the user feedback without interrupting their workflow.
 *
 * @useWhen Show the result of an action in a brief message that goes away on its own, such as a
 * saved change, a copied value, or an error when a delete failed.
 *
 * @siblings
 * - `Alert`: the message stays in the page next to the content it describes.
 * - `AlertDialog`: the user must respond before they continue.
 * - `Sandbar`: the message waits for the user to save or discard pending changes.
 *
 * @do Mount one `Toaster` near the root of the app, and call `makeToast` with a `Toast.Root` that sets
 * `intent`: `"success"`, `"info"`, `"warning"`, or `"danger"`.
 * @do Pass `{ duration_ms: Number.POSITIVE_INFINITY }` to `makeToast` to keep a toast open until the
 * user dismisses it. The default is the `duration_ms` of the `Toaster`, 4000.
 * @do Pass an `id` to `makeToast` to change a toast in place, such as a "Saving…" toast that becomes
 * "Saved".
 * @dont Call `toast("Saved")` or `toast.error("Failed")` with a string, as sonner and react-hot-toast
 * teach. `makeToast` renders what you pass, so a string shows with no intent color and no icon. Pass
 * a `Toast.Root` with `intent="danger"` for an error.
 * @dont Render the toast as JSX with `open` state, as MUI's `Snackbar` and Radix `Toast.Root` teach.
 * Call `makeToast` from the event handler.
 * @dont Use a toast for a message that needs a decision, such as unsaved changes. Use a `Sandbar` or
 * an `AlertDialog`.
 *
 * @see https://mantle.ngrok.com/components/feedback/toast
 *
 * @example
 * Composition:
 * ```
 * Toast.Root
 * ├── Toast.Icon
 * ├── Toast.Message
 * └── Toast.Action
 * ```
 *
 * @example
 * ```tsx
 * makeToast(
 *   <Toast.Root intent="success">
 *     <Toast.Icon />
 *     <Toast.Message>Operation completed successfully!</Toast.Message>
 *     <Toast.Action>Dismiss</Toast.Action>
 *   </Toast.Root>
 * );
 * ```
 */
const Toast = ToastParts;

export {
	//,
	Toast,
};

export type {
	//,
	ToastIntent,
} from "./toast.js";
