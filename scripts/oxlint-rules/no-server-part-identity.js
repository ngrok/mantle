/**
 * Forbids a client module in `packages/mantle/src` to compare an element's `type` to a server
 * part. COMPONENT_SPEC.md §3.1.
 *
 * Why: React Flight sends a server part as the element it renders, not as its component type, and
 * it does not send the part's props. On the client, `child.type === Item` is then false, so code
 * that finds a part this way, then clones it or reads its props, works in a client-only app and
 * fails silently under RSC. An element that the client module renders itself is safe to clone.
 *
 * A server part is a value that a relative import resolves, through re-exports, to a module
 * with no `"use client"`.
 *
 * @example
 * // ❌ Incorrect, in a "use client" module, when `./item.js` is a server module
 * import { Item } from "./item.js";
 * const items = Children.toArray(children).filter((child) => child.type === Item);
 *
 * // ✅ Correct: read the rendered DOM, such as `[data-slot="x-item"]`, or make `Item` a client part.
 */

/** @import { AstNode, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

import fs from "node:fs";
import path from "node:path";

const USE_CLIENT = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["']/;

/**
 * The file a relative import `source` from `filename` resolves to, else `null`.
 * @param {string} filename
 * @param {string} source
 * @returns {string | null}
 */
function resolveModule(filename, source) {
	if (!source.startsWith(".")) {
		return null;
	}
	const base = path.resolve(path.dirname(filename), source).replace(/\.js$/, "");
	const candidates = [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`];
	return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

const RE_EXPORT = /export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;

/**
 * Whether export `name` of `file` is server code. Why follow re-exports: a parts barrel
 * such as `table-parts.ts` has no `"use client"` but re-exports the client `Root`.
 * @param {string} file
 * @param {string} name
 * @returns {boolean}
 */
function isServerExport(file, name) {
	const text = fs.readFileSync(file, "utf8");
	if (USE_CLIENT.test(text)) {
		return false;
	}
	// Why the defaults: both groups always match, but the type of a capture group allows `undefined`.
	for (const [, list = "", source = ""] of text.matchAll(RE_EXPORT)) {
		// Why strip comments: a `/** @deprecated */` before a name would stay attached to it.
		for (const item of list.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").split(",")) {
			const [local = "", exported = local] = item
				.replace(/^\s*type\s+/, "")
				.trim()
				.split(/\s+as\s+/);
			const target = resolveModule(file, source);
			if (exported === name && target != null) {
				return isServerExport(target, local);
			}
		}
	}
	return true;
}

/**
 * Whether `node` reads `.type`, also as `child?.type`, which oxc wraps in a `ChainExpression`.
 * @param {AstNode | null | undefined} node
 * @returns {boolean}
 */
const isTypeRead = (node) => {
	const read = node?.type === "ChainExpression" ? node.expression : node;
	return read?.type === "MemberExpression" && !read.computed && read.property.name === "type";
};

/** @type {Rule} */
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
		/**
		 * Each imported local name: its module file, and its export name or `null` for `* as`.
		 * @type {Map<string, { file: string; name: string | null }>}
		 */
		const imports = new Map();
		/** @param {AstNode} node */
		const isServerPart = (node) => {
			if (node?.type === "Identifier") {
				const binding = imports.get(node.name);
				return binding?.name != null && isServerExport(binding.file, binding.name);
			}
			if (
				node?.type === "MemberExpression" &&
				!node.computed &&
				node.object.type === "Identifier"
			) {
				const binding = imports.get(node.object.name);
				return (
					binding != null &&
					binding.name == null &&
					isServerExport(binding.file, node.property.name)
				);
			}
			return false;
		};

		return {
			ImportDeclaration(node) {
				const file =
					node.importKind === "type" ? null : resolveModule(context.filename, node.source.value);
				if (file == null) {
					return;
				}
				for (const specifier of node.specifiers) {
					if (specifier.type === "ImportNamespaceSpecifier") {
						imports.set(specifier.local.name, { file, name: null });
					} else if (specifier.type === "ImportDefaultSpecifier") {
						imports.set(specifier.local.name, { file, name: "default" });
					} else if (specifier.importKind !== "type") {
						const { imported } = specifier;
						const name = imported.type === "Identifier" ? imported.name : imported.value;
						imports.set(specifier.local.name, { file, name });
					}
				}
			},
			BinaryExpression(node) {
				if (!["===", "!==", "==", "!="].includes(node.operator)) {
					return;
				}
				/** @type {[AstNode, AstNode][]} */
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
