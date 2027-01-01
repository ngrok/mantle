import { preferParts } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports a raw `<hr>`, `<details>`, `<summary>`, `<kbd>`, or `<code>`. Each mantle part renders the same element with the theme's tokens, and `Kbd` and `Code` add `translate="no"`. A
 * `<code>` inside a `<pre>` passes: `CodeBlock` owns that case. A raw `<label>` passes: mantle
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
			Program(node) {
				for (const found of preferParts(node, allow)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					const opening = found.node as unknown as { name: ReportTarget };
					context.report({ node: opening.name, message: found.message });
				}
			},
		};
	},
};
