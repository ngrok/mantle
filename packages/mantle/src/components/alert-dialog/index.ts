/**
 * Re-exports for the Alert Dialog component.
 *
 * @see https://mantle.ngrok.com/components/overlays/alert-dialog
 */

import * as AlertDialogParts from "./alert-dialog-parts.js";

/**
 * A modal dialog that interrupts the user with important content and expects a
 * response. Use AlertDialog for destructive or irreversible confirmations
 * (delete, sign out, leave without saving) where the user must explicitly
 * acknowledge before proceeding. It blocks all background interaction by
 * default. For non-destructive input modals or confirmation flows, use
 * `Dialog` instead. For side-panel content (filter panels, detail views,
 * navigation drawers), use `Sheet`.
 *
 * `AlertDialog` renders its floating layer at Tailwind `z-60`, Mantle's overlay
 * tier, above every float (`z-50`). Floats composed inside the content portal
 * into the positioner (`data-slot="alert-dialog-positioner"`) and paint above
 * the content. When multiple overlays are open, the most recently mounted
 * overlay renders on top.
 *
 * @useWhen The user must confirm a destructive or irreversible action, such as a delete or a
 * sign-out, before it runs.
 *
 * @siblings
 * - `Dialog`: a modal window gathers input or confirms a choice that is not destructive.
 * - `Sheet`: the content slides in from the edge of the screen, such as a filter panel or a detail view.
 * - `Sandbar`: the page holds unsaved changes, and a bar waits for the user to save or discard them.
 *
 * @do Set `intent="danger"` on `AlertDialog.Root` for an action that deletes data or cannot be
 * undone, and `intent="info"` for one that does not. `AlertDialog.Icon` and `AlertDialog.Action`
 * take their color from it.
 * @do For an action that validates or waits on a request, control the dialog with `open` and
 * `onOpenChange` on `AlertDialog.Root`, and set `open` to `false` when the action finishes. In a
 * form, make `AlertDialog.Action` the `type="submit"` button and close the dialog from `onSubmit`.
 * @dont Expect `AlertDialog.Action` to close the dialog, as it does in Radix and in the Radix build
 * of shadcn/ui. It runs your `onClick` and leaves the dialog open. `AlertDialog.Cancel`,
 * `AlertDialog.Close`, Escape, and a submit of a `<form method="dialog">` close it. A press on the
 * backdrop does nothing.
 * @dont Put a `Button` inside `AlertDialog.Action` or `AlertDialog.Cancel`. Each one already renders
 * a mantle `Button`, so pass the label as its child.
 * @dont Call an imperative `confirm()` function, as Ant Design `Modal.confirm` teaches, or
 * `window.confirm`. Render `AlertDialog.Root` and its parts.
 *
 * @see https://mantle.ngrok.com/components/overlays/alert-dialog
 *
 * @example
 * Composition:
 * ```
 * AlertDialog.Root
 * ├── AlertDialog.Trigger
 * └── AlertDialog.Content
 *     ├── AlertDialog.Icon
 *     └── AlertDialog.Body
 *         ├── AlertDialog.Header
 *         │   ├── AlertDialog.Title
 *         │   └── AlertDialog.Description
 *         └── AlertDialog.Footer
 *             ├── AlertDialog.Cancel
 *             └── AlertDialog.Action
 * ```
 *
 * @example
 * ```tsx
 * <AlertDialog.Root intent="danger">
 *   <AlertDialog.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Show Danger Alert Dialog
 *     </Button>
 *   </AlertDialog.Trigger>
 *   <AlertDialog.Content>
 *     <AlertDialog.Icon />
 *     <AlertDialog.Body>
 *       <AlertDialog.Header>
 *         <AlertDialog.Title>
 *           Are you absolutely sure?
 *         </AlertDialog.Title>
 *         <AlertDialog.Description>
 *           Proident quis nisi tempor irure sunt ut minim occaecat mollit sunt.
 *         </AlertDialog.Description>
 *       </AlertDialog.Header>
 *       <AlertDialog.Footer>
 *         <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
 *         <AlertDialog.Action type="button">
 *           Continue
 *         </AlertDialog.Action>
 *       </AlertDialog.Footer>
 *     </AlertDialog.Body>
 *   </AlertDialog.Content>
 * </AlertDialog.Root>
 * ```
 */
const AlertDialog = AlertDialogParts;

export {
	//,
	AlertDialog,
};
