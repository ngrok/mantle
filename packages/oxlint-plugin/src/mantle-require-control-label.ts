import { mantleImports, unlabeledControls } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a mantle `Input`, `NumberInput`, `PasswordInput`, `SearchInput`, `TextArea`, or
 * `Select.Trigger` that nothing names. A placeholder is not a name: it disappears once the user
 * types, and many screen readers do not read it. The control passes when it sets `aria-label`,
 * `aria-labelledby`, `id` (a `<label htmlFor>` can name it), or `title`, when it spreads props,
 * or when a `<label>`, mantle `Label`, or `Field.Control` encloses it.
 *
 * @example
 * // ❌
 * <Input placeholder="Header name" />
 * // ✅
 * <Field.Item name="header">
 *   <Field.Label className="sr-only">Header name</Field.Label>
 *   <Field.Control><Input placeholder="Header name" /></Field.Control>
 * </Field.Item>
 */
export const mantleRequireControlLabel: Rule = {
	meta: {},
	create(context) {
		return {
			Program(node) {
				for (const found of unlabeledControls(node, mantleImports(node))) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
