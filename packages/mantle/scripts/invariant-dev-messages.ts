import MagicString from "magic-string";
import { type CallExpression, type ImportDeclaration, parseSync, Visitor } from "oxc-parser";

/**
 * The guard each message gets. Why `process.env.NODE_ENV`: Vite replaces it in client, SSR, and
 * production code, and `tiny-invariant` already reads it, so the guard adds no new requirement.
 * `import.meta.env.DEV` would throw on each call where no bundler defines it, such as Node SSR.
 */
const GUARD = 'process.env.NODE_ENV !== "production"';

/**
 * Makes each `tiny-invariant` message dev-only:
 * `invariant(ok, message)` becomes
 * `invariant(ok, process.env.NODE_ENV !== "production" ? (message) : undefined)`.
 * A production build folds the guard and drops the message, with the code that builds it.
 * `tiny-invariant` then throws a bare `Invariant failed`, as it did before in production.
 *
 * Returns `null` when the module has nothing to change. A module that uses the import's name for
 * anything but a call, such as a parameter that shadows it, stays as written.
 *
 * @example
 * ```ts
 * guardInvariantMessages('import invariant from "tiny-invariant";\ninvariant(ok, "Needs a Root.");', "a.ts");
 * // { code: '…invariant(ok, process.env.NODE_ENV !== "production" ? ("Needs a Root.") : undefined);', map }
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
	const known = new Set<number>();
	for (const declaration of imports) {
		for (const specifier of declaration.specifiers) {
			if (specifier.type === "ImportDefaultSpecifier") {
				names.add(specifier.local.name);
				known.add(specifier.local.start);
			}
		}
	}
	if (names.size === 0) {
		return null;
	}
	const calls: CallExpression[] = [];
	let isShadowed = false;
	new Visitor({
		Identifier(node) {
			isShadowed ||= names.has(node.name) && !known.has(node.start);
		},
		CallExpression(node) {
			if (node.callee.type === "Identifier" && names.has(node.callee.name)) {
				known.add(node.callee.start);
				calls.push(node);
			}
		},
	}).visit(program);
	if (isShadowed) {
		return null;
	}
	const s = new MagicString(code);
	for (const call of calls) {
		const message = call.arguments[1];
		if (
			message == null ||
			call.arguments.some((arg) => arg.type === "SpreadElement") ||
			code.startsWith(GUARD, message.start)
		) {
			continue;
		}
		s.appendLeft(message.start, `${GUARD} ? (`);
		s.prependRight(message.end, ") : undefined");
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
