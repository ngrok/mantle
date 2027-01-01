/**
 * Flags a transition that can animate a layout property: `transition-all`,
 * and a `transition-[…]` or `[transition:…]` class that names a size, a
 * padding, a margin, an inset, a flex basis, a gap, a border width, or a
 * font metric. Such a transition lays out the page on each frame. The browser
 * runs `transform`, `translate`, `scale`, `rotate`, `opacity`, `filter`, and
 * `clip-path` on the compositor with no layout, and color and shadow with
 * paint only. `transition-all` also runs a transition for each property that
 * a later class changes, such as the border width that moved with the OtpInput
 * highlight on each frame.
 *
 * A layout transition that the design needs, such as a disclosure that opens
 * to its content height, disables the rule for the line and names its reason.
 * See docs/motion.md § Animate on the compositor.
 *
 * Scope: every static string in a file, so a class list in a `cx()` call, a
 * `className`, or a variants object is covered.
 *
 * @example
 * // ❌ Incorrect
 * cx("transition-all duration-150");
 * cx("transition-[width,opacity]");
 * cx("[transition:padding_200ms]");
 *
 * // ✅ Correct
 * cx("transition-[opacity,translate]");
 * cx("transition-[color,background-color,border-color,box-shadow]");
 * cx("transition-colors");
 */

/** @import { AstNode, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

/** The CSS properties whose change lays out the page. */
const LAYOUT_PROPERTY =
	/^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|inset(?:-[a-z-]+)?|top|right|bottom|left|flex(?:-basis|-grow|-shrink)?|(?:row-|column-)?gap|grid-template-(?:rows|columns)|border(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?-width|font-size|line-height|letter-spacing)$/;

/**
 * The utility of a class, after its variants: `md:transition-[width]` has `transition-[width]`.
 *
 * @param {string} token
 * @returns {string}
 */
function utilityOf(token) {
	let depth = 0;
	let start = 0;
	for (let index = 0; index < token.length; index++) {
		const character = token[index];
		if (character === "[" || character === "(") {
			depth++;
		} else if (character === "]" || character === ")") {
			depth--;
		} else if (character === ":" && depth === 0) {
			start = index + 1;
		}
	}
	// Why both ends: Tailwind v4 marks important with a trailing `!`, and v3 with a leading one.
	return token.slice(start).replace(/^!|!$/g, "");
}

/**
 * The layout properties that a class transitions, or `all`.
 *
 * @param {string} token
 * @returns {string[]}
 */
function layoutProperties(token) {
	const utility = utilityOf(token);
	if (utility === "transition-all") {
		return ["all"];
	}
	const list = /^transition-\[([^\]]+)\]$/.exec(utility)?.[1];
	if (list != null) {
		// Why `_`: Tailwind reads an underscore in an arbitrary value as a space.
		return list
			.split(",")
			.map((property) => property.replaceAll("_", " ").trim())
			.filter((property) => property === "all" || LAYOUT_PROPERTY.test(property));
	}
	const shorthand = /^\[transition:(.+)\]$/.exec(utility)?.[1];
	if (shorthand != null) {
		return shorthand
			.split(",")
			.map((part) => part.split("_").find(Boolean) ?? "")
			.filter((property) => property === "all" || LAYOUT_PROPERTY.test(property));
	}
	return [];
}

/** @type {Rule} */
const noLayoutTransition = {
	meta: {},
	create(context) {
		/**
		 * @param {Extract<AstNode, { type: "Literal" | "TemplateElement" }>} node
		 * @param {string} value
		 */
		function check(node, value) {
			for (const token of value.split(/\s+/)) {
				const properties = layoutProperties(token);
				if (properties.length === 0) {
					continue;
				}
				const named = properties.includes("all")
					? "every property, including layout ones"
					: properties.map((property) => `\`${property}\``).join(", ");
				context.report({
					message: `\`${token}\` transitions ${named}, which lays out the page on each frame. Transition \`transform\`, \`translate\`, \`scale\`, \`opacity\`, \`filter\`, or \`clip-path\` instead, or name the paint properties, such as colors and \`box-shadow\`. If the design needs it, disable the rule for the line and say why (docs/motion.md § Animate on the compositor).`,
					node,
				});
			}
		}
		return {
			Literal(node) {
				if (typeof node.value === "string") {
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
		"no-layout-transition": noLayoutTransition,
	},
};

export {
	//,
	layoutProperties,
	utilityOf,
};
export default plugin;
