import { mantleImports, noButtonAnchor } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a mantle `Button` or `IconButton` with `asChild` whose child is a mantle `Anchor`. Two
 * parts then style one `<a>`: the button's icon stacks above its text, and the link's underline
 * and color fight the button's. Put a plain `<a>` or a router `Link` under `asChild`.
 *
 * @example
 * // ❌
 * <Button asChild><Anchor href="/docs">Docs</Anchor></Button>
 * // ✅
 * <Button asChild><Link to="/docs">Docs</Link></Button>
 */
export const mantleNoButtonAnchor: Rule = {
	meta: {},
	create(context) {
		let imports: MantleImports = new Map();
		return {
			Program(node) {
				imports = mantleImports(node);
			},
			JSXElement(node) {
				const found = noButtonAnchor(node, imports);
				if (found != null) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
