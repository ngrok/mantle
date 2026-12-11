import MagicString from "magic-string";
import {
	type BindingPattern,
	type BindingRestElement,
	type CallExpression,
	type ImportDeclaration,
	type ParamPattern,
	parseSync,
	Visitor,
} from "oxc-parser";

/**
 * The guard each message gets. Why `process.env.NODE_ENV`: Vite replaces it in client, SSR, and
 * production code, and `tiny-invariant` already reads it, so the guard adds no new requirement.
 * `import.meta.env.DEV` would throw on each call where no bundler defines it, such as Node SSR.
 * Why `globalThis.` and `void 0`: a local binding named `process` or `undefined` cannot capture them.
 */
const GUARD = 'globalThis.process.env.NODE_ENV !== "production"';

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

/**
 * Makes each `tiny-invariant` message dev-only:
 * `invariant(ok, message)` becomes
 * `invariant(ok, globalThis.process.env.NODE_ENV !== "production" ? (message) : void 0)`.
 * A production build folds the guard and drops the message, with the code that builds it.
 * `tiny-invariant` then throws a bare `Invariant failed`, as it did before in production.
 *
 * Returns `null` when the module has nothing to change. A module that declares a second binding
 * with the import's name, such as a parameter that shadows it, stays as written.
 *
 * @example
 * ```ts
 * guardInvariantMessages('import invariant from "tiny-invariant";\ninvariant(ok, "Needs a Root.");', "a.ts");
 * // { code: '…invariant(ok, globalThis.process.env.NODE_ENV !== "production" ? ("Needs a Root.") : void 0);', map }
 * ```
 */
export const guardInvariantMessages = (code: string, id: string) => {
	if (!code.includes("tiny-invariant")) {
		return null;
	}
	const { program, errors } = parseSync(id, code, { lang: id.endsWith(".ts") ? "ts" : "tsx" });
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
		ClassDeclaration: (node) => addBindings(node.id, declared),
		ClassExpression: (node) => addBindings(node.id, declared),
		CatchClause: (node) => addBindings(node.param, declared),
		TSEnumDeclaration: (node) => addBindings(node.id, declared),
		CallExpression(node) {
			if (node.callee.type === "Identifier" && names.has(node.callee.name)) {
				calls.push(node);
			}
		},
	}).visit(program);
	if (declared.some((name) => names.has(name))) {
		return null;
	}
	const s = new MagicString(code);
	for (const call of calls) {
		const message = call.arguments[1];
		if (message == null || call.arguments.some((arg) => arg.type === "SpreadElement")) {
			continue;
		}
		s.appendLeft(message.start, `${GUARD} ? (`);
		s.prependRight(message.end, ") : void 0");
	}
	return s.hasChanged()
		? { code: s.toString(), map: s.generateMap({ hires: true, source: id }) }
		: null;
};

/** A rolldown and Vite plugin that runs {@link guardInvariantMessages} over mantle source. */
export const invariantDevMessagesPlugin = () => ({
	name: "invariant-dev-messages",
	transform: {
		filter: {
			id: {
				include: /[\\/]src[\\/].+\.tsx?$/,
				exclude: /\.(?:test|bench|stories)\.tsx?$|\.d\.[cm]?ts$/,
			},
			code: "tiny-invariant",
		},
		handler: (code: string, id: string) => guardInvariantMessages(code, id),
	},
});
