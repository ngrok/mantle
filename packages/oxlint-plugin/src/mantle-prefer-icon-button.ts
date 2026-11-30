import { importedNames, mantleImports, preferIconButton } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports a mantle `Button` whose only content is an icon and that has no `aria-label`,
 * `aria-labelledby`, or `title`. A screen reader announces it as "button" with no name.
 * `IconButton` requires a `label`, so it cannot ship without a name.
 *
 * @example
 * // ❌
 * <Button appearance="ghost"><TrashIcon /></Button>
 * // ✅
 * <IconButton appearance="ghost" label="Delete endpoint" icon={<TrashIcon />} />
 */
export const mantlePreferIconButton: Rule = {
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
				const message = preferIconButton(node, imports, names);
				if (message != null) {
					context.report({ node: node.openingElement.name, message });
				}
			},
		};
	},
};
