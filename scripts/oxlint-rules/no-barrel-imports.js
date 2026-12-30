/**
 * Disallows the `date-fns` barrel module. The barrel re-exports every module
 * in the package, so one import loads every function in every Vitest process
 * and in dev SSR. The compiler erases type imports, so they stay allowed.
 *
 * @example
 * // ❌ Incorrect
 * import { format } from "date-fns";
 *
 * // ✅ Correct
 * import { format } from "date-fns/format";
 * import type { Interval } from "date-fns";
 */

/** @import { AstNode, Rule } from "../../packages/oxlint-plugin/src/types.ts" */

const DATE_FNS = "date-fns";

const BARREL_MESSAGE = `Import one function per module: \`import { format } from "${DATE_FNS}/format"\`. The barrel loads every function. See CONVENTIONS.md § Files & Modules.`;

/** @typedef {Extract<AstNode, { type: "ImportDeclaration" | "ExportAllDeclaration" | "ExportNamedDeclaration" }>} ModuleDeclaration */

/**
 * Whether a node carries `import type` or `export type`.
 *
 * @param {ModuleDeclaration | Extract<ModuleDeclaration, { specifiers: unknown }>["specifiers"][number]} node
 * @returns {boolean}
 */
function hasTypeKind(node) {
	return (
		("importKind" in node && node.importKind === "type") ||
		("exportKind" in node && node.exportKind === "type")
	);
}

/**
 * @param {ModuleDeclaration} node
 * @returns {boolean}
 */
function isTypeOnly(node) {
	if (hasTypeKind(node)) {
		return true;
	}
	const specifiers = "specifiers" in node ? node.specifiers : [];
	return specifiers.length > 0 && specifiers.every(hasTypeKind);
}

/** @type {Rule} */
const noBarrelImports = {
	meta: {},
	create(context) {
		/** @param {ModuleDeclaration} node */
		function check(node) {
			if (node.source?.value === DATE_FNS && !isTypeOnly(node)) {
				context.report({ message: BARREL_MESSAGE, node: node.source });
			}
		}

		return {
			ImportDeclaration: check,
			ExportAllDeclaration: check,
			ExportNamedDeclaration: check,
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"no-barrel-imports": noBarrelImports,
	},
};

export default plugin;
