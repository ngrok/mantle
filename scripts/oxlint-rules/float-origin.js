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

/** The imports that place a float with `trackFloat`. */
const PLACERS = new Set(["useFloat", "usePopup", "trackFloat"]);

/** A Tailwind `origin-*` utility, with or without variants. */
const ORIGIN_CLASS = /(?:^|[\s:])origin-/;

/** The JSX attribute with this name on the opening element, or `undefined`. */
function attributeNamed(node, name) {
	return node.attributes.find(
		(attribute) =>
			attribute.type === "JSXAttribute" &&
			attribute.name.type === "JSXIdentifier" &&
			attribute.name.name === name,
	);
}

/** Whether a string literal or a template part anywhere under `node` holds an `origin-*` class. */
function hasOriginClass(node) {
	if (node == null || typeof node !== "object") {
		return false;
	}
	if (node.type === "Literal" && typeof node.value === "string") {
		return ORIGIN_CLASS.test(node.value);
	}
	if (node.type === "TemplateElement") {
		return ORIGIN_CLASS.test(node.value.cooked ?? node.value.raw);
	}
	return Object.entries(node).some(
		([key, child]) =>
			key !== "parent" &&
			(Array.isArray(child) ? child.some(hasOriginClass) : hasOriginClass(child)),
	);
}

/** Whether a `style={{ … }}` attribute sets `transformOrigin`. */
function setsOriginStyle(attribute) {
	const expression = attribute?.value?.expression;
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

const floatOrigin = {
	meta: {},
	create(context) {
		if (/\.(?:browser\.)?test\.[jt]sx?$/.test(context.filename)) {
			return {};
		}
		let placed = false;
		const floats = [];
		return {
			ImportSpecifier(node) {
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
