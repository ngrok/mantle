import MagicString from "magic-string";
import type { Plugin } from "vite";
import {
	type BindingPattern,
	type BindingRestElement,
	type CallExpression,
	type ImportDeclaration,
	type ParamPattern,
	parseSync,
	type TSModuleDeclaration,
	type TSQualifiedName,
	Visitor,
} from "oxc-parser";

/**
 * The guard each message gets. Why the exact expression `tiny-invariant` reads: every bundler
 * that defines it for `tiny-invariant` folds the guard too, so the guard adds no new requirement.
 * `globalThis.process` would throw in a browser bundle that defines only `process.env.NODE_ENV`,
 * and `import.meta.env.DEV` would throw where no bundler defines it, such as Node SSR.
 * Why `void 0`: a local binding named `undefined` cannot capture it.
 */
const GUARD = 'process.env.NODE_ENV !== "production"';

/** Matches a React hook name, which must not move behind the guard's condition. */
const HOOK_RE = /^use(?:[A-Z0-9]|$)/;

/** A node that can declare names: an identifier, a destructuring pattern, or a parameter. */
type Pattern = BindingPattern | ParamPattern | BindingRestElement | null | undefined;

/** Adds each name that `pattern` declares to `names`. */
const addBindings = (pattern: Pattern, names: string[]): void => {
	switch (pattern?.type) {
		case undefined:
			return;
		case "Identifier":
			names.push(pattern.name);
			return;
		case "ObjectPattern":
			for (const property of pattern.properties) {
				addBindings(property.type === "RestElement" ? property : property.value, names);
			}
			return;
		case "ArrayPattern":
			for (const element of pattern.elements) {
				addBindings(element, names);
			}
			return;
		case "AssignmentPattern":
			addBindings(pattern.left, names);
			return;
		case "RestElement":
			addBindings(pattern.argument, names);
			return;
		case "TSParameterProperty":
			addBindings(pattern.parameter, names);
	}
};

/** The parser language for a module id, which can end in a query such as `?v=1`. */
const langOf = (id: string) => {
	const extension = /\.([cm]?[jt]sx?)(?:$|\?)/.exec(id)?.[1] ?? "";
	if (extension.endsWith("tsx")) {
		return "tsx";
	}
	return extension.includes("ts") ? "ts" : "jsx";
};

/**
 * Makes each `tiny-invariant` message dev-only:
 * `invariant(ok, message)` becomes
 * `invariant(ok, process.env.NODE_ENV !== "production" ? (message) : void 0)`.
 * A production build folds the guard and drops the message, with the code that builds it.
 * `tiny-invariant` then throws a bare `Invariant failed`, as it did before in production.
 *
 * Returns `null` when the module has nothing to change. A module that declares a second binding
 * with the import's name or a binding named `process` stays as written. A message that calls a
 * hook stays too, so the hook runs in every build.
 *
 * @example
 * ```ts
 * guardInvariantMessages('import invariant from "tiny-invariant";\ninvariant(ok, "Needs a Root.");', "a.ts");
 * // { code: '…invariant(ok, process.env.NODE_ENV !== "production" ? ("Needs a Root.") : void 0);', map }
 * ```
 */
export const guardInvariantMessages = (code: string, id: string) => {
	if (!code.includes("tiny-invariant")) {
		return null;
	}
	const { program, errors } = parseSync(id, code, { lang: langOf(id) });
	if (errors.length > 0) {
		return null;
	}
	const imports = program.body.filter(
		(statement): statement is ImportDeclaration =>
			statement.type === "ImportDeclaration" &&
			statement.source.value === "tiny-invariant" &&
			statement.importKind !== "type",
	);
	const names = new Set<string>();
	for (const declaration of imports) {
		for (const specifier of declaration.specifiers) {
			const isDefault =
				specifier.type === "ImportDefaultSpecifier" ||
				(specifier.type === "ImportSpecifier" &&
					specifier.importKind !== "type" &&
					(specifier.imported.type === "Identifier"
						? specifier.imported.name
						: specifier.imported.value) === "default");
			if (isDefault) {
				names.add(specifier.local.name);
			}
		}
	}
	if (names.size === 0) {
		return null;
	}
	// Why declarations, not every identifier: a property key or a type query binds no name.
	const declared: string[] = [];
	const calls: CallExpression[] = [];
	// Why: a hook in the message would run only in development, which breaks the rules of hooks.
	const hookStarts: number[] = [];
	const addFunction = (node: { id?: Pattern; params: ParamPattern[] }) => {
		addBindings(node.id, declared);
		for (const param of node.params) {
			addBindings(param, declared);
		}
	};
	new Visitor({
		VariableDeclarator: (node) => addBindings(node.id, declared),
		FunctionDeclaration: addFunction,
		FunctionExpression: addFunction,
		ArrowFunctionExpression: addFunction,
		ClassDeclaration: (node) => addBindings(node.id, declared),
		ClassExpression: (node) => addBindings(node.id, declared),
		CatchClause: (node) => addBindings(node.param, declared),
		TSEnumDeclaration: (node) => addBindings(node.id, declared),
		TSImportEqualsDeclaration: (node) => addBindings(node.id, declared),
		ImportDeclaration(node) {
			// Why only `process`: the module's own `tiny-invariant` import shares its name with the calls.
			for (const specifier of node.specifiers) {
				if (specifier.local.name === "process") {
					declared.push("process");
				}
			}
		},
		TSEnumMember(node) {
			// Why: a member is in scope in later initializers, so it can capture the guard.
			if (node.id.type === "Identifier") {
				declared.push(node.id.name);
			}
		},
		TSModuleDeclaration(node) {
			// Why each part of `namespace A.process`: each one declares a binding.
			let name: TSModuleDeclaration["id"] | TSQualifiedName["left"] = node.id;
			while (name.type === "TSQualifiedName") {
				declared.push(name.right.name);
				name = name.left;
			}
			if (name.type === "Identifier") {
				declared.push(name.name);
			}
		},
		CallExpression(node) {
			const { callee } = node;
			if (callee.type === "Identifier" && names.has(callee.name)) {
				calls.push(node);
				return;
			}
			const name =
				callee.type === "MemberExpression" && callee.property.type === "Identifier"
					? callee.property.name
					: callee.type === "Identifier" && callee.name;
			if (name && HOOK_RE.test(name)) {
				hookStarts.push(node.start);
			}
		},
	}).visit(program);
	// Why `process`: a local binding with that name would capture the guard.
	if (declared.some((name) => names.has(name) || name === "process")) {
		return null;
	}
	const s = new MagicString(code);
	for (const call of calls) {
		const message = call.arguments[1];
		if (
			message == null ||
			call.arguments.some((arg) => arg.type === "SpreadElement") ||
			hookStarts.some((start) => start >= message.start && start < message.end)
		) {
			continue;
		}
		s.appendLeft(message.start, `${GUARD} ? (`);
		s.prependRight(message.end, ") : void 0");
	}
	return s.hasChanged()
		? { code: s.toString(), map: s.generateMap({ hires: true, source: id }) }
		: null;
};

/**
 * Drops `tiny-invariant` messages from your production build. It wraps the
 * message of each `invariant(ok, message)` call in your own modules in a
 * `NODE_ENV` check, so `vite build` removes the strings and the code that
 * builds them. `vite dev` and SSR in development still throw the full message.
 * mantle's own invariants need no plugin: its dist ships with the check.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import { mantleInvariantPlugin } from "@ngrok/mantle-vite-plugins";
 * import { defineConfig } from "vite";
 *
 * export default defineConfig({
 *   plugins: [mantleInvariantPlugin()],
 * });
 * ```
 */
export const mantleInvariantPlugin = (): Plugin => {
	let isLibrary = false;
	return {
		name: "mantle-invariant",
		enforce: "pre",
		configResolved(config) {
			// Why: library mode leaves `process.env.NODE_ENV` as written, and a browser library can run with no `process`.
			isLibrary = Boolean(config.build.lib);
		},
		transform: {
			filter: {
				// Why not node_modules: a package ships its own build, and mantle's already has the check.
				id: {
					include: /\.[cm]?[jt]sx?(?:$|\?)/,
					exclude: /[\\/]node_modules[\\/]|\.d\.[cm]?ts(?:$|\?)/,
				},
				code: "tiny-invariant",
			},
			handler: (code, id) => (isLibrary ? null : guardInvariantMessages(code, id)),
		},
	};
};
