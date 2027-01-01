import { importedNames, mantleImports, preferIconProp } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a mantle `Button` that shows text and takes its icon as a child instead of through
 * `icon`. A child icon gets no size, and `isLoading` hides it with the label,
 * where an `icon` gives way to the spinner and the label stays. A button with an `icon` may keep a second icon, such as a trailing caret, in its
 * children.
 *
 * @example
 * // ❌
 * <Button><PlusIcon /> Add model</Button>
 * // ✅
 * <Button icon={<PlusIcon />}>Add model</Button>
 */
export const mantlePreferIconProp: Rule = {
	meta: {},
	create(context) {
		let imports: MantleImports = new Map();
		let names: ReadonlySet<string> = new Set();
		return {
			Program(node) {
				imports = mantleImports(node);
				names = importedNames(node);
			},
			JSXElement(node) {
				const found = preferIconProp(node, { imports, names });
				if (found != null) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
