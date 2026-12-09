/**
 * Re-exports for the Dialog component.
 *
 * @see https://mantle.ngrok.com/components/overlays/dialog
 */

import * as DialogParts from "./dialog-parts.js";

/**
 * A window overlaid on either the primary window or another dialog window. Use
 * Dialog for a focused modal that interrupts the user to gather input or
 * confirm a non-destructive choice. For destructive or irreversible
 * confirmations (delete, sign out, leave without saving), prefer `AlertDialog`.
 * For side-panel content that slides in from an edge (filter panels, detail
 * views, navigation drawers), prefer `Sheet`.
 *
 * `Dialog` runs on the browser's modal `<dialog>`: the browser makes
 * the page inert, closes it on Escape, paints it in the top layer, and
 * returns focus to the trigger. Floats composed inside the content portal into
 * the `<dialog>` (`data-slot="dialog-positioner"`) and paint above it. The
 * content mounts when the dialog opens; `forceMount` keeps it mounted and
 * server-rendered, so an uncontrolled tap opens it with no React render. Set
 * `modal={false}` on the root for a flow whose frame a third-party script puts
 * on `<body>`, such as a 3-D Secure challenge.
 *
 * @useWhen Gather input or confirm a choice that is not destructive, in a modal window that blocks
 * the page.
 *
 * @siblings
 * - `AlertDialog`: the user must confirm a destructive or irreversible action, such as a delete.
 * - `Sheet`: the content slides in from the edge of the screen, such as a filter panel or a detail view.
 * - `Popover`: the content is small and opens next to its trigger, with no modal backdrop.
 *
 * @do Wrap your `Button` in `Dialog.Trigger asChild`, and give each dialog a `Dialog.Title`. The
 * dialog takes its accessible name from the title.
 * @do Wrap `Dialog.Body` and `Dialog.Footer` in one `<form className="contents">`, so the submit
 * button in the footer submits the form and the body keeps its scroll layout.
 * @do Set `closedby="closerequest"` on `Dialog.Content` for a form that must not lose its input to
 * a stray press outside. Escape and `Dialog.Close` still close it.
 * @do Set `modal={false}` on `Dialog.Root` only for a flow whose frame a third-party script puts on
 * `<body>`, such as a 3-D Secure challenge or a captcha.
 * @dont Look for a `Modal` component, as Bootstrap and MUI teach, or pass `title`, `footer`, `onOk`,
 * and `onCancel` props, as Ant Design `Modal` does. Compose `Dialog.Header`, `Dialog.Title`,
 * `Dialog.Body`, and `Dialog.Footer`, and close with `Dialog.Close`.
 * @dont Wrap `Dialog.Content` in `Dialog.Portal` or add `Dialog.Overlay`, as shadcn/ui and Radix do.
 * Both are deprecated: `Dialog.Content` is a native `<dialog>` that needs neither. By default, it
 * opens as a modal in the top layer and draws its own backdrop.
 * @dont Confirm a delete in a `Dialog` with a danger button. Use `AlertDialog`: a press on its
 * backdrop does not close it.
 * @dont Add a focus trap that wraps Tab from the last control to the first, as Radix and the APG
 * pattern do. The modal `<dialog>` makes the page inert, and Tab reaches the browser UI on purpose.
 * With `modal={false}`, the page stays live, so the frame of a third-party script takes focus.
 *
 * @see https://mantle.ngrok.com/components/overlays/dialog
 *
 * @example
 * Composition:
 * ```
 * Dialog.Root
 * ├── Dialog.Trigger
 * └── Dialog.Content
 *     ├── Dialog.Header
 *     │   ├── Dialog.Title
 *     │   ├── Dialog.Description
 *     │   └── Dialog.CloseIconButton
 *     ├── Dialog.Body
 *     └── Dialog.Footer
 *         └── Dialog.Close
 * ```
 *
 * @example
 * ```tsx
 * <Dialog.Root>
 *   <Dialog.Trigger asChild>
 *     <Button type="button" appearance="filled" intent="neutral">Open Dialog</Button>
 *   </Dialog.Trigger>
 *   <Dialog.Content>
 *     <Dialog.Header>
 *       <Dialog.Title>Dialog Title</Dialog.Title>
 *       <Dialog.Description>This is an optional description.</Dialog.Description>
 *       <Dialog.CloseIconButton />
 *     </Dialog.Header>
 *     <Dialog.Body>
 *       <p>This is the dialog content.</p>
 *     </Dialog.Body>
 *     <Dialog.Footer>
 *       <Dialog.Close asChild>
 *         <Button type="button" appearance="outlined" intent="neutral">Cancel</Button>
 *       </Dialog.Close>
 *       <Button type="button" appearance="filled" intent="neutral">Save</Button>
 *     </Dialog.Footer>
 *   </Dialog.Content>
 * </Dialog.Root>
 * ```
 */
const Dialog = DialogParts;

export {
	//,
	Dialog,
};

export {
	//,
	isDialogOverlayTarget,
} from "./targets.js";
