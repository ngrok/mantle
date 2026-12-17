import { preferPart } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports a raw `<hr>`, `<details>`, `<summary>`, or `<kbd>`. Each mantle part renders the same
 * element with the theme's tokens, and `Kbd` adds `translate="no"`. A raw `<label>` passes: mantle
 * docs teach it as the `asChild` child of `RadioGroup.ItemContent` and `Choice`. The message names
 * the part, its import path, and its docs page.
 *
 * Options: `{ allow?: string[] }`, the element names that a directory may still render.
 *
 * @example
 * // ❌
 * <hr className="my-4" />
 * // ✅
 * <Separator className="my-4" />
 */
export const mantlePreferPart: Rule = {
	meta: {
		schema: [
			{
				type: "object",
				properties: { allow: { type: "array", items: { type: "string" } } },
				additionalProperties: false,
			},
		],
	},
	create(context) {
		const [options] = context.options;
		const allowed =
			typeof options === "object" &&
			options != null &&
			"allow" in options &&
			Array.isArray(options.allow)
				? options.allow.filter((name): name is string => typeof name === "string")
				: [];
		const allow = new Set(allowed);
		return {
			JSXOpeningElement(node) {
				const message = preferPart(node, allow);
				if (message != null) {
					context.report({ node: node.name, message });
				}
			},
		};
	},
};
