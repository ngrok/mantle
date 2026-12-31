import { offGridSpacing } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a padding, margin, gap, or `space-*` class whose length is off the spacing scale, such
 * as `p-[13px]` or `gap-1.25`. The scale moves in 4px steps, with 2px half steps, such as
 * `gap-1.5`, for tight space inside a control. 1px passes, because a border offset needs it.
 *
 * @example
 * // ❌
 * <div className="p-[13px]" />
 * // ✅
 * <div className="p-3" />
 */
export const mantleNoOffGridSpacing: Rule = {
	meta: {},
	create(context) {
		return {
			JSXOpeningElement(node) {
				for (const found of offGridSpacing(node)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					const target = found.attribute as unknown as ReportTarget;
					context.report({ node: target, message: found.message });
				}
			},
		};
	},
};
