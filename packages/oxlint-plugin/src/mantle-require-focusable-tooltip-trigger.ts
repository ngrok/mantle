import { importedNames, mantleImports, unfocusableTooltipTrigger } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a mantle `Tooltip.Trigger` with `asChild` whose child takes no keyboard focus: a DOM
 * element that is not a control, a link with no `href`, an icon, or a mantle `Badge`, `Code`,
 * `Icon`, or `Kbd`. The tooltip opens on hover and on focus, so a keyboard user never sees it. A
 * child with a `tabIndex` or a props spread passes, and so does another component, which can
 * render a control.
 *
 * @example
 * // ❌
 * <Tooltip.Trigger asChild><span>{count}</span></Tooltip.Trigger>
 * // ✅
 * <Tooltip.Trigger asChild><IconButton label="Copy ID" icon={<CopyIcon />} /></Tooltip.Trigger>
 */
export const mantleRequireFocusableTooltipTrigger: Rule = {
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
				const found = unfocusableTooltipTrigger(node, { imports, names });
				if (found != null) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
