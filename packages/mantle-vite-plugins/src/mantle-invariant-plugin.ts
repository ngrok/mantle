import MagicString from "magic-string";
import type { Plugin } from "vite";
import {
	type BindingPattern,
	type BindingRestElement,
	type CallExpression,
	type Expression,
	type ImportDeclaration,
	type ParamPattern,
	parseSync,
	type TSModuleDeclaration,
	type TSQualifiedName,
	Visitor,
} from "oxc-parser";

/** The module-level flag that each guard reads. */
const FLAG = "__invariantDev";

/**
 * The flag's declaration. Why the exact expression `tiny-invariant` reads: every bundler that
 * defines it for `tiny-invariant` folds the flag too, so the guard adds no new requirement.
 * `globalThis.process` would throw in a browser bundle that defines only `process.env.NODE_ENV`,
 * and `import.meta.env.DEV` would throw where no bundler defines it, such as Node SSR.
 * Why once per module: `tiny-invariant` also reads the mode once, when its module loads, so a
 * server that sets `NODE_ENV` later keeps the same mode for both. Why `var`: a call during a
 * circular import reads `undefined` and drops the message, where a `const` would throw.
 */
const DECLARATION = `var ${FLAG} = process.env.NODE_ENV !== "production";`;

/** Whether `node` reads a name or a property, as in `${part}` or `${alert.id}`. */
const isNameRead = (node: Expression): boolean =>
	node.type === "Identifier" ||
	(node.type === "MemberExpression" &&
		!node.computed &&
		node.property.type === "Identifier" &&
		isNameRead(node.object));

/**
 * Whether evaluating `message` can do nothing observable, so production can skip it: a string, a
 * template with no substitutions, or a function. Any other expression can run a getter, a hook,
 * a conversion, or a throw, so it stays as written.
 */
const isSkippable = (message: Expression): boolean => {
	switch (message.type) {
		case "ParenthesizedExpression":
			return isSkippable(message.expression);
		case "Literal":
			return typeof message.value === "string";
		case "TemplateLiteral":
			return message.expressions.length === 0;
		case "ArrowFunctionExpression":
		case "FunctionExpression":
			return true;
		default:
			return false;
	}
};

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

/** Options for {@link guardInvariantMessages}. */
type GuardOptions = {
	/**
	 * Also wrap a template with substitutions and a bare identifier. Only for source whose
	 * substitutions are strings and whose identifiers are bound, as mantle's own messages are.
	 * Calls stay as written either way.
	 */
	trustSubstitutions?: boolean;
};

/**
 * Makes each `tiny-invariant` message dev-only:
 * `invariant(ok, message)` becomes
 * `invariant(ok, __invariantDev ? (message) : void 0)`, with
 * `var __invariantDev = process.env.NODE_ENV !== "production";` at the top of the module.
 * A production build folds the guard and drops the message, with the code that builds it.
 * `tiny-invariant` then throws a bare `Invariant failed`, as it did before in production.
 *
 * Returns `null` when the module has nothing to change. A module that declares a second binding
 * with the import's name or a binding named `process` stays as written. Only a string, a template
 * with no substitutions, or a function is wrapped, so production never skips observable work.
 *
 * @example
 * ```ts
 * guardInvariantMessages('import invariant from "tiny-invariant";\ninvariant(ok, "Needs a Root.");', "a.ts");
 * // { code: 'var __invariantDev = …;\n…invariant(ok, __invariantDev ? ("Needs a Root.") : void 0);', map }
 * ```
 */
export const guardInvariantMessages = (
	code: string,
	id: string,
	{ trustSubstitutions = false }: GuardOptions = {},
) => {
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
		TSDeclareFunction: addFunction,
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
			// Why: a member, quoted or not, is in scope in later initializers, so it can capture the guard.
			if (node.id.type === "Identifier") {
				declared.push(node.id.name);
			} else if (node.id.type === "Literal") {
				declared.push(node.id.value);
			} else {
				declared.push(node.id.quasis.map((quasi) => quasi.value.cooked ?? "").join(""));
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
			if (node.callee.type === "Identifier" && names.has(node.callee.name)) {
				calls.push(node);
			}
		},
	}).visit(program);
	// Why `process` and the flag: a local binding with either name would capture the guard.
	if (declared.some((name) => names.has(name) || name === "process" || name === FLAG)) {
		return null;
	}
	const s = new MagicString(code);
	for (const call of calls) {
		const message = call.arguments[1];
		if (
			message == null ||
			message.type === "SpreadElement" ||
			call.arguments.some((arg) => arg.type === "SpreadElement") ||
			!(
				isSkippable(message) ||
				(trustSubstitutions &&
					(message.type === "Identifier" ||
						(message.type === "TemplateLiteral" && message.expressions.every(isNameRead))))
			)
		) {
			continue;
		}
		s.appendLeft(message.start, `${FLAG} ? (`);
		s.prependRight(message.end, ") : void 0");
	}
	if (!s.hasChanged()) {
		return null;
	}
	// Why after the directives and a hashbang: `"use client"` and `#!` must stay first.
	const prologue = program.body.findLast(
		(statement) =>
			statement.type === "ExpressionStatement" && typeof statement.directive === "string",
	);
	const at = prologue?.end ?? program.hashbang?.end ?? 0;
	s.appendLeft(at, at === 0 ? `${DECLARATION}\n` : `\n${DECLARATION}`);
	return s.hasChanged()
		? { code: s.toString(), map: s.generateMap({ hires: true, source: id }) }
		: null;
};

/** Builds the plugin. `options` go to {@link guardInvariantMessages}. */
const invariantPlugin = (options: GuardOptions): Plugin => ({
	name: "mantle-invariant",
	enforce: "pre",
	// Why each environment: library mode leaves `process.env.NODE_ENV` as written, and a browser
	// library can run with no `process`. An app's build can hold a library environment.
	applyToEnvironment: (environment) => !environment.config.build.lib,
	transform: {
		filter: {
			// Why not node_modules: a package ships its own build, and mantle's already has the check.
			id: {
				include: /\.[cm]?[jt]sx?(?:$|\?)/,
				exclude: /[\\/]node_modules[\\/]|\.d\.[cm]?ts(?:$|\?)/,
			},
			code: "tiny-invariant",
		},
		handler: (code, id) => guardInvariantMessages(code, id, options),
	},
});

/**
 * Drops `tiny-invariant` messages from your production build. It wraps the
 * message of each `invariant(ok, message)` call in your own modules in a
 * `NODE_ENV` check, so `vite build` removes the strings. It wraps only a
 * message that production can skip: a string, a template with no
 * substitutions, or a function. `vite dev` and SSR in development still throw
 * the full message. mantle's own invariants need no plugin: its dist ships
 * with the check.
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
export const mantleInvariantPlugin = (): Plugin => invariantPlugin({});

/**
 * The plugin mantle's own build runs. It also wraps templates and identifiers, because mantle's
 * messages interpolate only strings. Not exported from the package.
 */
export const mantleSourceInvariantPlugin = (): Plugin =>
	invariantPlugin({ trustSubstitutions: true });
