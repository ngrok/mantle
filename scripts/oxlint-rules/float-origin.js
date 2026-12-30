/**
 * Keeps each top-layer float origin-aware, so it scales in from its trigger.
 *
 * A JSX element with a `popover` attribute is a float. `trackFloat` writes its
 * `transform-origin` on the edge that faces the anchor, and `useFloat` and
 * `usePopup` call it. The rule reports a float in a module that imports
 * neither, and a float whose `className` or `style` sets its own origin.
 * Test files are skipped: their fixtures build bare floats on purpose.
 * See docs/motion.md § Exceptions.
 *
 * @example
 * // ❌ Incorrect
 * <div popover="manual" className="origin-top starting:scale-95" />
 * <div popover="manual" style={{ transformOrigin: "center" }} />
 *
 * // ✅ Correct
 * const { floatingRef } = useFloat({ ... });
 * <div popover="manual" ref={floatingRef} className={floatClassName} />
 */

/** @import { AstNode, JsxAttributeNode, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

/** The imports that place a float with `trackFloat`. */
const PLACERS = new Set(["useFloat", "usePopup", "trackFloat"]);

/**
 * The variants that point a utility at a pseudo-element or a child, not at
 * the float itself: `before:origin-top` and `*:origin-center` set no origin on the float.
 */
const ELSEWHERE_VARIANT =
	/^(?:before|after|placeholder|file|marker|selection|first-line|first-letter|backdrop|\*|\*\*|\[.*&.+\])$/;

/** @typedef {Extract<AstNode, { type: "JSXOpeningElement" }>} JsxOpeningElement */

/**
 * The variants of a class, split on the colons outside brackets: `md:[&>svg]:size-4` has `md` and `[&>svg]`.
 *
 * @param {string} token
 * @returns {{ variants: string[]; utility: string }}
 */
function variantsOf(token) {
	/** @type {string[]} */
	const parts = [];
	let depth = 0;
	let start = 0;
	for (let index = 0; index < token.length; index++) {
		const character = token[index];
		if (character === "[") {
			depth++;
		} else if (character === "]") {
			depth--;
		} else if (character === ":" && depth === 0) {
			parts.push(token.slice(start, index));
			start = index + 1;
		}
	}
	return { variants: parts, utility: token.slice(start) };
}

/**
 * Whether a class string holds an `origin-*` or `[transform-origin:…]` utility that sets the float's own origin.
 *
 * @param {string} classes
 * @returns {boolean}
 */
function setsOwnOrigin(classes) {
	return classes.split(/\s+/).some((token) => {
		const { variants, utility } = variantsOf(token);
		return (
			/^!?(?:origin-|\[transform-origin:)/.test(utility) &&
			!variants.some((variant) => ELSEWHERE_VARIANT.test(variant))
		);
	});
}

/**
 * The JSX attribute with this name on the opening element, or `undefined`.
 *
 * @param {JsxOpeningElement} node
 * @param {string} name
 * @returns {JsxAttributeNode | undefined}
 */
function attributeNamed(node, name) {
	return node.attributes.find(
		/** @returns {attribute is JsxAttributeNode} */
		(attribute) =>
			attribute.type === "JSXAttribute" &&
			attribute.name.type === "JSXIdentifier" &&
			attribute.name.name === name,
	);
}

/**
 * Whether an object is a tree node: it carries a string `type`.
 *
 * @param {object} value
 * @returns {value is AstNode}
 */
function isAstNode(value) {
	return "type" in value && typeof value.type === "string";
}

/**
 * Whether a string literal or a template part anywhere under `node` sets the float's own origin.
 *
 * @param {unknown} node
 * @returns {boolean}
 */
function hasOriginClass(node) {
	if (node == null || typeof node !== "object") {
		return false;
	}
	if (isAstNode(node) && node.type === "Literal" && typeof node.value === "string") {
		return setsOwnOrigin(node.value);
	}
	if (isAstNode(node) && node.type === "TemplateElement") {
		return setsOwnOrigin(node.value.cooked ?? node.value.raw);
	}
	return Object.entries(node).some(
		([key, child]) =>
			key !== "parent" &&
			(Array.isArray(child) ? child.some(hasOriginClass) : hasOriginClass(child)),
	);
}

/**
 * Whether a `style={{ … }}` attribute sets `transformOrigin`.
 *
 * @param {JsxAttributeNode | undefined} attribute
 * @returns {boolean}
 */
function setsOriginStyle(attribute) {
	const value = attribute?.value;
	const expression = value?.type === "JSXExpressionContainer" ? value.expression : undefined;
	return (
		expression?.type === "ObjectExpression" &&
		expression.properties.some(
			(property) =>
				property.type === "Property" &&
				((property.key.type === "Identifier" && property.key.name === "transformOrigin") ||
					(property.key.type === "Literal" && property.key.value === "transformOrigin")),
		)
	);
}

/** @type {Rule} */
const floatOrigin = {
	meta: {},
	create(context) {
		if (/\.(?:browser\.)?test\.[jt]sx?$/.test(context.filename)) {
			return {};
		}
		let placed = false;
		/** @type {JsxOpeningElement[]} */
		const floats = [];
		return {
			ImportSpecifier(node) {
				// Why: TypeScript erases a type-only import, so it places nothing.
				if (
					node.importKind === "type" ||
					(node.parent?.type === "ImportDeclaration" && node.parent.importKind === "type")
				) {
					return;
				}
				const name = node.imported.type === "Identifier" ? node.imported.name : node.imported.value;
				if (PLACERS.has(name)) {
					placed = true;
				}
			},
			JSXOpeningElement(node) {
				if (attributeNamed(node, "popover") == null) {
					return;
				}
				floats.push(node);
				if (
					hasOriginClass(attributeNamed(node, "className")?.value) ||
					setsOriginStyle(attributeNamed(node, "style"))
				) {
					context.report({
						message:
							"A float scales from the `transform-origin` that `trackFloat` sets at its anchor. Remove the `origin-*` class or the `transformOrigin` style (docs/motion.md § Exceptions).",
						node,
					});
				}
			},
			"Program:exit"() {
				if (placed) {
					return;
				}
				for (const node of floats) {
					context.report({
						message:
							"Place a `popover` float with `useFloat` or `usePopup`, so `trackFloat` sets its `transform-origin` at its anchor and it scales from its trigger (docs/motion.md § Exceptions).",
						node,
					});
				}
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"float-origin": floatOrigin,
	},
};

export default plugin;
