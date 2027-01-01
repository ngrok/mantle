import { transitionAll } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a class that transitions every property, such as `transition-all`. It also animates each
 * property that another class changes later, such as a width or a padding, and those lay out the
 * page on each frame. Name the properties that move.
 *
 * @example
 * // ❌
 * <div className="transition-all duration-200" />
 * // ✅
 * <div className="transition-[opacity,translate] duration-200" />
 */
export const mantleNoTransitionAll: Rule = {
	meta: {},
	create(context) {
		return {
			JSXOpeningElement(node) {
				for (const found of transitionAll(node)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					const target = found.attribute as unknown as ReportTarget;
					context.report({ node: target, message: found.message });
				}
			},
		};
	},
};
