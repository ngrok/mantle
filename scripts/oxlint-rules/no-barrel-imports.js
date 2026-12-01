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

const DATE_FNS = "date-fns";

const BARREL_MESSAGE = `Import one function per module: \`import { format } from "${DATE_FNS}/format"\`. The barrel loads every function. See CONVENTIONS.md § Files & Modules.`;

function isTypeSpecifier(specifier) {
	return specifier.importKind === "type" || specifier.exportKind === "type";
}

function isTypeOnly(node) {
	if (node.importKind === "type" || node.exportKind === "type") {
		return true;
	}
	const specifiers = node.specifiers ?? [];
	return specifiers.length > 0 && specifiers.every(isTypeSpecifier);
}

const noBarrelImports = {
	meta: {},
	create(context) {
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
