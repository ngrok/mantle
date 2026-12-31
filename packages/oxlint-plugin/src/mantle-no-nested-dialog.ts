import { nestedDialogs } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a mantle `Dialog`, `Sheet`, `Drawer`, or `AlertDialog` that opens inside the `Content`
 * of the same kind. A second layer of the same kind hides the task the user came from, and each
 * Escape closes one layer. Kinds can stack: a `Sheet` over a `Dialog`, or an `AlertDialog` that
 * confirms an action in a `Sheet`, passes.
 *
 * @example
 * // ❌
 * <Dialog.Content><Dialog.Root>…</Dialog.Root></Dialog.Content>
 * // ✅ show the next step in the same dialog, or confirm with an AlertDialog
 * <Dialog.Content><AlertDialog.Root intent="danger">…</AlertDialog.Root></Dialog.Content>
 */
export const mantleNoNestedDialog: Rule = {
	meta: {},
	create(context) {
		return {
			Program(node) {
				for (const found of nestedDialogs(node)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
