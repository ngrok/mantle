import { vagueDestructiveLabels } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a destructive mantle button whose label confirms without naming the action, such as
 * "Confirm", "OK", or "Yes". A destructive button is a `Button` with `intent="danger"`, or an
 * `AlertDialog.Action` in an `AlertDialog.Root` with `intent="danger"`. Name the action with a
 * verb and a noun, so the user reads the result before they click.
 *
 * @example
 * // ❌
 * <Button appearance="filled" intent="danger">Confirm</Button>
 * // ✅
 * <Button appearance="filled" intent="danger">Delete endpoint</Button>
 */
export const mantleNoVagueDestructiveLabel: Rule = {
	meta: {},
	create(context) {
		return {
			Program(node) {
				for (const found of vagueDestructiveLabels(node)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
