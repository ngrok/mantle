/**
 * Forbids a client module in `packages/mantle/src` to compare an element's `type` to a server
 * part. COMPONENT_SPEC.md §3.1.
 *
 * Why: React Flight sends a server part as the element it renders, not as its component type, and
 * it does not send the part's props. On the client, `child.type === Item` is then false, so code
 * that finds a part this way, then clones it or reads its props, works in a client-only app and
 * fails silently under RSC. An element that the client module renders itself is safe to clone.
 *
 * A server part is any value imported from a relative module that has no `"use client"`.
 *
 * @example
 * // ❌ Incorrect, in a "use client" module, when `./item.js` is a server module
 * import { Item } from "./item.js";
 * const items = Children.toArray(children).filter((child) => child.type === Item);
 *
 * // ✅ Correct: read the rendered DOM, such as `[data-slot="x-item"]`, or make `Item` a client part.
 */

import fs from "node:fs";
import path from "node:path";

const USE_CLIENT = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["']/;

/** Whether the relative import `source` from `filename` resolves to a server module. */
function isServerModule(filename, source) {
	if (!source.startsWith(".")) {
		return false;
	}
	const base = path.resolve(path.dirname(filename), source).replace(/\.js$/, "");
	for (const candidate of [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`]) {
		if (fs.existsSync(candidate)) {
			return !USE_CLIENT.test(fs.readFileSync(candidate, "utf8"));
		}
	}
	return false;
}

/** The local name a reference starts from: `Item`, or `Alert` in `Alert.Root`. */
function rootName(node) {
	if (node?.type === "Identifier" || node?.type === "JSXIdentifier") {
		return node.name;
	}
	if (node?.type === "MemberExpression" || node?.type === "JSXMemberExpression") {
		return rootName(node.object);
	}
	return null;
}

const isTypeRead = (node) =>
	node?.type === "MemberExpression" && !node.computed && node.property.name === "type";

const noServerPartIdentity = {
	meta: {
		type: "problem",
		docs: { description: "Do not compare an element type to a server part in a client module." },
	},
	create(context) {
		const filename = context.filename.replaceAll("\\", "/");
		if (!filename.includes("packages/mantle/src/") || /\.(test|examples)\.tsx?$/.test(filename)) {
			return {};
		}
		if (!USE_CLIENT.test(context.sourceCode.text)) {
			return {};
		}
		const serverNames = new Set();
		const isServerPart = (node) => {
			const name = rootName(node);
			return name != null && serverNames.has(name);
		};

		return {
			ImportDeclaration(node) {
				if (node.importKind === "type" || !isServerModule(context.filename, node.source.value)) {
					return;
				}
				for (const specifier of node.specifiers) {
					if (specifier.importKind !== "type") {
						serverNames.add(specifier.local.name);
					}
				}
			},
			BinaryExpression(node) {
				if (!["===", "!==", "==", "!="].includes(node.operator)) {
					return;
				}
				const sides = [
					[node.left, node.right],
					[node.right, node.left],
				];
				if (sides.some(([read, other]) => isTypeRead(read) && isServerPart(other))) {
					context.report({
						node,
						message:
							"A client module cannot compare `type` to a server part: under RSC the client gets the rendered element, not the part. Read the rendered DOM or make the part a client part (COMPONENT_SPEC.md §3.1).",
					});
				}
			},
			SwitchStatement(node) {
				if (!isTypeRead(node.discriminant)) {
					return;
				}
				for (const item of node.cases) {
					if (item.test != null && isServerPart(item.test)) {
						context.report({
							node: item,
							message:
								"A client module cannot match `type` against a server part: under RSC the client gets the rendered element, not the part (COMPONENT_SPEC.md §3.1).",
						});
					}
				}
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: { "no-server-part-identity": noServerPartIdentity },
};

export default plugin;
