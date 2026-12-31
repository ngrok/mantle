import { mantleImports, preferVisibleOptions } from "./mantle-checks.ts";
import type { MantleImports } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports a mantle `Select` with two or three fixed options. A few options read faster when they
 * all show: `RadioGroup` in a form, or `SegmentedControl` to switch a view or a mode. Options
 * from an expression, such as a `.map()`, or from a local component pass.
 *
 * @example
 * // ❌
 * <Select.Root>…<Select.Item value="day">Day</Select.Item><Select.Item value="week">Week</Select.Item>…</Select.Root>
 * // ✅
 * <SegmentedControl.Root aria-label="Range">…</SegmentedControl.Root>
 */
export const mantlePreferVisibleOptions: Rule = {
	meta: {},
	create(context) {
		let imports: MantleImports = new Map();
		return {
			Program(node) {
				imports = mantleImports(node);
			},
			JSXElement(node) {
				const message = preferVisibleOptions(node, imports);
				if (message != null) {
					context.report({ node: node.openingElement.name, message });
				}
			},
		};
	},
};
