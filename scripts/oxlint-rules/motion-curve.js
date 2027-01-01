/**
 * Flags Tailwind's own `ease-in` and `ease-out` curves, in a class or in a
 * Web Animations API `easing`. `ease-in` starts slow, so the UI reads as lag
 * at the moment the user watches it. Tailwind's `ease-out` is too shallow to
 * read as a settle at 200ms. An enter, an exit, or a shape change uses
 * `ease-out-strong`, and a color change keeps the default curve.
 *
 * A curve that the design needs, such as the `ThemeSwitcher` reveal, disables
 * the rule for the line and names its reason.
 * See docs/motion.md § Rules, rule 1.
 *
 * Scope: every static string in a file, so a class list in a `cx()` call, a
 * `className`, a variants object, or an `easing` option is covered.
 *
 * @example
 * // ❌ Incorrect
 * cx("transition-[opacity,translate] duration-200 ease-out");
 * element.animate(keyframes, { duration: 200, easing: "ease-in" });
 *
 * // ✅ Correct
 * cx("transition-[opacity,translate] duration-200 ease-out-strong");
 * cx("transition-colors duration-150");
 */

/** @import { AstNode, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

import { utilityOf } from "./no-layout-transition.js";

/** Why a Map: a token such as `constructor` must not read a key of `Object.prototype`. */
const ADVICE = new Map([
	["ease-in", "starts slow, so the UI reads as lag at the moment the user watches it"],
	["ease-out", "is Tailwind's shallow curve, too weak to read as a settle at 200ms"],
]);

/** @type {Rule} */
const motionCurve = {
	meta: {},
	create(context) {
		/**
		 * @param {Extract<AstNode, { type: "Literal" | "TemplateElement" }>} node
		 * @param {string} value
		 */
		function check(node, value) {
			for (const token of value.split(/\s+/)) {
				const advice = ADVICE.get(utilityOf(token).toLowerCase());
				if (advice == null) {
					continue;
				}
				context.report({
					message: `\`${token}\` ${advice}. Use \`ease-out-strong\` (in JavaScript, \`cubic-bezier(0.23, 1, 0.32, 1)\`) for an enter, an exit, or a shape change, and the default curve for a color change. If the design needs this curve, disable the rule for the line and say why (docs/motion.md rule 1).`,
					node,
				});
			}
		}
		return {
			Literal(node) {
				// Why: a type literal sets no class and no easing.
				if (typeof node.value === "string" && node.parent?.type !== "TSLiteralType") {
					check(node, node.value);
				}
			},
			TemplateElement(node) {
				check(node, node.value.raw);
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"motion-curve": motionCurve,
	},
};

export default plugin;
