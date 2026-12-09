/**
 * Requires a literal `key` on the root element of each component that a server module in
 * `packages/mantle/src/components` exports, equal to the part's `data-slot` name. These are the
 * exports that `server-exports.json` lists. COMPONENT_SPEC.md §3.1.
 *
 * Why: React Flight sends a server part as the element it renders, not as a component type. Two
 * parts that render the same tag in the same place then reconcile as one element, so a swap
 * reuses the DOM node. On a translated page that reuse throws `NotFoundError`. A key that names
 * the part makes a different part remount, as a client part does.
 *
 * @example
 * // ❌ Incorrect
 * const Item = ({ className, ...props }) => (
 * 	<li data-slot={joinDataSlot(props["data-slot"], "breadcrumb-item")} {...props} />
 * );
 *
 * // ✅ Correct
 * const Item = ({ className, ...props }) => (
 * 	<li key="breadcrumb-item" data-slot={joinDataSlot(props["data-slot"], "breadcrumb-item")} {...props} />
 * );
 */

const USE_CLIENT = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["']/;

const isPascalCase = (name) => /^[A-Z][A-Za-z0-9]*$/.test(name);

/** The string value of `"x"`, `{"x"}`, or `{joinDataSlot(dataSlot, "x")}`, else `null`. */
function stringValue(value) {
	if (value == null) {
		return null;
	}
	if (value.type === "JSXExpressionContainer") {
		return stringValue(value.expression);
	}
	if (value.type === "Literal" && typeof value.value === "string") {
		return value.value;
	}
	// `joinDataSlot(dataSlot, "part")`: the part name is the last argument.
	if (value.type === "CallExpression") {
		return stringValue(value.arguments.at(-1));
	}
	return null;
}

/**
 * The string value of `"x"` or `{"x"}`, else `null`. Why not a call, as for `data-slot`: a
 * call such as `key={sharedKey("x")}` can return one key for two parts.
 */
function literalValue(value) {
	const literal = value?.type === "JSXExpressionContainer" ? value.expression : value;
	return literal?.type === "Literal" && typeof literal.value === "string" ? literal.value : null;
}

function attribute(element, name) {
	return element.openingElement.attributes.find(
		(item) => item.type === "JSXAttribute" && item.name.name === name,
	);
}

/**
 * The root's `data-slot` part name: from the attribute, or from a spread props object that the
 * component declares, such as `const rootProps = { "data-slot": … }`. `null` when the root has no
 * `data-slot`, which makes the export a primitive (an icon, `Slot`, a theme script), not a part.
 */
function slotName(element, body) {
	const direct = stringValue(attribute(element, "data-slot")?.value);
	if (direct != null) {
		return direct;
	}
	for (const item of element.openingElement.attributes) {
		if (item.type !== "JSXSpreadAttribute" || item.argument.type !== "Identifier") {
			continue;
		}
		const declaration = body.body
			.filter((statement) => statement.type === "VariableDeclaration")
			.flatMap((statement) => statement.declarations)
			.find((declarator) => declarator.id.name === item.argument.name);
		const property =
			declaration?.init?.type === "ObjectExpression"
				? declaration.init.properties.find((prop) => prop.key?.value === "data-slot")
				: undefined;
		const name = stringValue(property?.value);
		if (name != null) {
			return name;
		}
	}
	return null;
}

/** The expressions a component returns, with conditions and `null` branches unwrapped. */
function roots(expression) {
	if (expression == null) {
		return [];
	}
	switch (expression.type) {
		case "ParenthesizedExpression":
			return roots(expression.expression);
		case "ConditionalExpression":
			return [...roots(expression.consequent), ...roots(expression.alternate)];
		case "LogicalExpression":
			return expression.operator === "&&"
				? roots(expression.right)
				: [...roots(expression.left), ...roots(expression.right)];
		case "Literal":
			return expression.value == null ? [] : [expression];
		case "Identifier":
			return expression.name === "undefined" ? [] : [expression];
		default:
			return [expression];
	}
}

/** Each `return` argument of a function body, without nested functions. */
function returnArguments(body) {
	const found = [];
	const visit = (node) => {
		if (node == null || typeof node.type !== "string") {
			return;
		}
		if (/Function/.test(node.type)) {
			return;
		}
		if (node.type === "ReturnStatement") {
			found.push(node.argument);
			return;
		}
		for (const [key, value] of Object.entries(node)) {
			if (key === "parent") {
				continue;
			}
			if (Array.isArray(value)) {
				value.forEach(visit);
			} else if (value != null && typeof value === "object") {
				visit(value);
			}
		}
	};
	body.body.forEach(visit);
	return found;
}

const serverPartKey = {
	meta: {
		type: "problem",
		docs: { description: "Give each server part a literal key that names it." },
	},
	create(context) {
		const filename = context.filename.replaceAll("\\", "/");
		if (
			!filename.includes("packages/mantle/src/components/") ||
			/\.(test|examples)\.tsx?$/.test(filename)
		) {
			return {};
		}
		if (USE_CLIENT.test(context.sourceCode.text)) {
			return {};
		}
		const components = new Map();
		const exported = new Set();

		const check = (name, fn) => {
			const results = fn.body.type === "BlockStatement" ? returnArguments(fn.body) : [fn.body];
			for (const root of results.flatMap(roots)) {
				if (root.type === "JSXFragment") {
					context.report({
						node: root,
						message: `\`${name}\` is a server part, so its root needs a literal \`key\` that names it. Wrap the fragment in \`<Fragment key="…">\` (COMPONENT_SPEC.md §3.1).`,
					});
					continue;
				}
				if (root.type === "CallExpression" && root.callee.name === "cloneElement") {
					const props = root.arguments[1];
					const key =
						props?.type === "ObjectExpression"
							? props.properties.find((item) => item.key?.name === "key")
							: undefined;
					if (key?.value?.type !== "Literal" || typeof key.value.value !== "string") {
						context.report({
							node: root,
							message: `\`${name}\` is a server part, so the element it clones needs a literal \`key\` that names it (COMPONENT_SPEC.md §3.1).`,
						});
					}
					continue;
				}
				if (root.type !== "JSXElement") {
					continue;
				}
				const slot = slotName(root, fn.body.type === "BlockStatement" ? fn.body : { body: [] });
				const key = literalValue(attribute(root, "key")?.value);
				if (key == null) {
					if (slot != null) {
						context.report({
							node: root.openingElement,
							message: `\`${name}\` is a server part, so its root element needs a literal \`key\` equal to its \`data-slot\` name (COMPONENT_SPEC.md §3.1).`,
						});
					}
					continue;
				}
				if (slot != null && slot !== key) {
					context.report({
						node: root.openingElement,
						message: `\`${name}\` has \`key="${key}"\`, but its \`data-slot\` is \`${slot}\`. Use the part name for both (COMPONENT_SPEC.md §3.1).`,
					});
				}
			}
		};

		return {
			"Program > VariableDeclaration > VariableDeclarator"(node) {
				const fn = node.init;
				if (
					node.id.type === "Identifier" &&
					isPascalCase(node.id.name) &&
					(fn?.type === "ArrowFunctionExpression" || fn?.type === "FunctionExpression")
				) {
					components.set(node.id.name, fn);
				}
			},
			"Program > FunctionDeclaration"(node) {
				if (node.id != null && isPascalCase(node.id.name)) {
					components.set(node.id.name, node);
				}
			},
			"Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator"(node) {
				const fn = node.init;
				if (
					node.id.type === "Identifier" &&
					isPascalCase(node.id.name) &&
					(fn?.type === "ArrowFunctionExpression" || fn?.type === "FunctionExpression")
				) {
					components.set(node.id.name, fn);
					exported.add(node.id.name);
				}
			},
			"Program > ExportNamedDeclaration > FunctionDeclaration"(node) {
				if (node.id != null && isPascalCase(node.id.name)) {
					components.set(node.id.name, node);
					exported.add(node.id.name);
				}
			},
			ExportSpecifier(node) {
				if (
					node.parent.exportKind !== "type" &&
					node.exportKind !== "type" &&
					node.local.type === "Identifier"
				) {
					exported.add(node.local.name);
				}
			},
			"Program:exit"() {
				for (const name of exported) {
					const fn = components.get(name);
					if (fn != null) {
						check(name, fn);
					}
				}
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: { "server-part-key": serverPartKey },
};

export default plugin;
