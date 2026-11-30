import { preferControl } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports a raw `<input>`, `<select>`, `<textarea>`, `<table>`, or `<dialog>` where mantle ships
 * the part, which carries the design tokens, the `Field` wiring, and the accessibility behavior.
 * An input that the code shows is hidden passes: `type="hidden"`, `hidden`, `aria-hidden`, or a
 * literal `hidden` class.
 *
 * Options: `{ allow?: string[] }`, the element names that a directory may still render, such as
 * `table` in a blog post.
 *
 * @example
 * // ❌
 * <textarea value={notes} onChange={…} />
 * // ✅
 * <TextArea value={notes} onChange={…} />
 */
export const mantlePreferControl: Rule = {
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
				const message = preferControl(node, allow);
				if (message != null) {
					context.report({ node: node.name, message });
				}
			},
		};
	},
};
