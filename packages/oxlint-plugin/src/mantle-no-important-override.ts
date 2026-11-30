import { mantleImports, noImportantOverride } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports an important class, such as `py-2!`, in the `className` of a mantle part. The `!`
 * overrides the part's own styles, so the part's look forks from the design system. The message
 * points to the part's variants, or to a mantle gap report.
 *
 * @example
 * // ❌
 * <Combobox.Item className="py-2!" />
 * // ✅
 * <Combobox.Item className="col-span-2" />
 */
export const mantleNoImportantOverride: Rule = {
	meta: {},
	create(context) {
		let imports: MantleImports = new Map();
		return {
			Program(node) {
				imports = mantleImports(node);
			},
			JSXOpeningElement(node) {
				const message = noImportantOverride(node, imports);
				if (message != null) {
					context.report({ node: node.name, message });
				}
			},
		};
	},
};
