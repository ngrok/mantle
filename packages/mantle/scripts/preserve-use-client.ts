import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

import type {
	Argument,
	ExportAllDeclaration,
	ExportNamedDeclaration,
	ImportDeclaration,
	ImportDeclarationSpecifier,
	PropertyKey,
} from "oxc-parser";
import { parseSync, Visitor } from "oxc-parser";

const require = createRequire(import.meta.url);

/** Matches an import of the React Compiler runtime in an output chunk. */
const COMPILER_RUNTIME_IMPORT_RE = /["']react\/compiler-runtime["']/;

/**
 * Matches a module whose directive prologue may hold `"use client"`. Only a
 * module that matches is parsed, which confirms the directive.
 */
const MAYBE_USE_CLIENT_RE =
	/^(?:\s|\/\/[^\n]*\n|\/\*(?:[^*]|\*(?!\/))*\*\/|["'][^"'\n]*["'];?)*["']use client["']/;

/** Matches the source modules that the build transforms, and a bundled dependency's TypeScript at any path, but not their declarations. */
const SOURCE_RE = /[\\/](?:src|node_modules)[\\/].+\.(?:tsx?|[cm]ts)$/;
/** Matches the package's own JavaScript source modules, which the build does not transform. */
const OWN_JS_SOURCE_RE = /^(?!.*[\\/]node_modules[\\/]).*[\\/]src[\\/].+\.[cm]?jsx?$/;
/** Whether a module is source that the plugin sorts into client and server modules. */
const isSourceModule = (id: string) =>
	(SOURCE_RE.test(id) || OWN_JS_SOURCE_RE.test(id)) && !DECLARATION_RE.test(id);
const DECLARATION_RE = /\.d\.[cm]?ts$/;
/** Matches a module of a bundled dependency. */
const DEPENDENCY_RE = /[\\/]node_modules[\\/]/;
/** Matches a bundled dependency's JavaScript module. */
const DEPENDENCY_JS_RE = /[\\/]node_modules[\\/].+\.[cm]?jsx?$/;
/** Matches a dependency module that can be a client boundary: TypeScript under the package's own `src`. */
const DEPENDENCY_BOUNDARY_RE =
	/[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+[\\/]src[\\/](?:(?![\\/]node_modules[\\/]).)+\.tsx?$/;
/**
 * Whether a module can be a client boundary: Mantle's own source, or a
 * dependency's TypeScript under its `src`, as long as rolldown did not detect
 * CommonJS. Why not CommonJS: rolldown exports its initializer, which the
 * server would call as a client reference. Why not other dependency files:
 * rolldown can export a format or namespace object from their chunk that a
 * client reference cannot stand for.
 */
const canBeClientBoundary = (id: string, inputFormat: string) =>
	isSourceModule(id) &&
	inputFormat !== "cjs" &&
	(!DEPENDENCY_RE.test(id) || DEPENDENCY_BOUNDARY_RE.test(id));

/** The format that rolldown detects for a module. */
type InputFormat = "es" | "cjs" | "unknown";

/** The parser's source type for each format that rolldown detects. */
const SOURCE_TYPES = { es: "module", cjs: "commonjs", unknown: "unambiguous" } as const;

/** Parses a module in the format that rolldown detected, so a CommonJS module can `return` at the top level. */
const parseModule = (code: string, fileName: string, inputFormat: InputFormat) =>
	parseSync(fileName, code, { sourceType: SOURCE_TYPES[inputFormat] });

/**
 * Reports whether a module's directive prologue holds `"use client"`.
 * `fileName` sets the parser's language.
 *
 * Why parse: a string that starts an expression, such as `"use client".trim()`,
 * is not a directive, and a comment or a line break does not decide that.
 *
 * @example
 * hasUseClientDirective('"use strict"; "use client";\nimport { useState } from "react";'); // => true
 */
function hasUseClientDirective(
	code: string,
	fileName = "chunk.js",
	inputFormat: InputFormat = "es",
): boolean {
	if (!MAYBE_USE_CLIENT_RE.test(code)) {
		return false;
	}
	for (const node of parseModule(code, fileName, inputFormat).program.body) {
		if (node.type !== "ExpressionStatement" || node.directive == null) {
			return false;
		}
		if (node.directive === "use client") {
			return true;
		}
	}
	return false;
}

/**
 * Reports whether an output chunk must start with `"use client"`: it holds a
 * client module, or it imports `react/compiler-runtime`. The React Compiler
 * adds a hook to each component it compiles, so its output is client code
 * even when the source has no directive.
 *
 * @example
 * chunkNeedsUseClient({ code: 'import{c}from"react/compiler-runtime";', moduleIds: [], clientModuleIds: new Set() }); // => true
 */
function chunkNeedsUseClient({
	code,
	moduleIds,
	clientModuleIds,
}: {
	code: string;
	moduleIds: readonly string[];
	clientModuleIds: ReadonlySet<string>;
}): boolean {
	return (
		COMPILER_RUNTIME_IMPORT_RE.test(code) ||
		moduleIds.some((moduleId) => clientModuleIds.has(moduleId))
	);
}

/** An output chunk, as far as {@link findClientImport} and {@link findClientHelperExports} read it. */
type OutputChunkLike = {
	type: string;
	code?: string;
	imports?: readonly string[];
	dynamicImports?: readonly string[];
	exports?: readonly string[];
	isEntry?: boolean;
	moduleIds?: readonly string[];
};

/**
 * Finds a client chunk that a server-callable entry imports, directly or
 * through other chunks. Returns the chunk files from the entry to that chunk,
 * or `undefined` when the entry reaches no client chunk.
 *
 * @example
 * findClientImport("utils.js", {
 *   "utils.js": { type: "chunk", code: 'import"./a.js";', imports: ["a.js"] },
 *   "a.js": { type: "chunk", code: '"use client";', imports: [] },
 * }); // => ["utils.js", "a.js"]
 */
function findClientImport(
	entry: string,
	bundle: Readonly<Record<string, OutputChunkLike>>,
): string[] | undefined {
	const seen = new Set<string>();
	const visit = (fileName: string, path: string[]): string[] | undefined => {
		const chunk = bundle[fileName];
		if (chunk == null || chunk.type !== "chunk" || seen.has(fileName)) {
			return undefined;
		}
		seen.add(fileName);
		if (hasUseClientDirective(chunk.code ?? "")) {
			return path;
		}
		for (const imported of chunk.imports ?? []) {
			const found = visit(imported, [...path, imported]);
			if (found != null) {
				return found;
			}
		}
		return undefined;
	};
	return visit(entry, [entry]);
}

/** Matches an export name for a component, a namespace of parts, or a hook: anything but a plain helper. */
const COMPONENT_OR_HOOK_NAME_RE = /^(?:[A-Z](?![A-Z\d_]*$)|use[A-Z])/;

/** Captures the directory under `src/components`, `src/utils`, or `src/` that owns a module. */
const OWNER_DIR_RE = /[\\/]src[\\/](?:(?:components|utils)[\\/])?([^\\/.]+)[\\/]/;

/**
 * Reports whether a transformed source module is client code: it starts with
 * `"use client"`, or the React Compiler gave it a hook from
 * `react/compiler-runtime`. An icon from `@ngrok/mantle-icons` has no
 * hooks or context, so a module that only imports icons stays server code.
 *
 * @example
 * isClientModule({ code: "export {};", importedIds: ["react/compiler-runtime"] }); // => true
 */
function isClientModule({
	code,
	importedIds,
	fileName,
}: {
	code: string;
	importedIds: readonly string[];
	fileName?: string;
}): boolean {
	return hasUseClientDirective(code, fileName) || importedIds.includes("react/compiler-runtime");
}

/** The name of an event handler prop, such as `onMouseDown`. */
const HANDLER_NAME_RE = /^on[A-Z]/;

/** Whether a node is a function written in place. */
const isInlineFunction = (node: { type: string } | null | undefined): boolean =>
	node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression";

/**
 * Lists the event handlers that a module writes in place, as a JSX attribute
 * or an object key, such as `onMouseDown={(event) => …}`. A server module
 * cannot render one: React Flight rejects a function in the props it sends, so
 * the page fails with a 500. A forwarded handler, such as `onClick={onClick}`,
 * is the caller's and passes.
 *
 * @example
 * findInlineHandlers("<label onMouseDown={(event) => {}} />"); // => ["onMouseDown"]
 */
function findInlineHandlers(code: string): string[] {
	const found: string[] = [];
	new Visitor({
		JSXAttribute: (node) => {
			if (
				node.name.type === "JSXIdentifier" &&
				HANDLER_NAME_RE.test(node.name.name) &&
				node.value?.type === "JSXExpressionContainer" &&
				isInlineFunction(node.value.expression)
			) {
				found.push(node.name.name);
			}
		},
		Property: (node) => {
			if (
				!node.computed &&
				node.key.type === "Identifier" &&
				HANDLER_NAME_RE.test(node.key.name) &&
				isInlineFunction(node.value)
			) {
				found.push(node.key.name);
			}
		},
	}).visit(parseSync("module.tsx", code).program);
	return found;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value != null && !Array.isArray(value);
}

/** Returns the names that a React package's `react-server` build exports. */
function reactServerExports(packageName: string): Set<string> {
	const reactPackage = require.resolve(`${packageName}/package.json`);
	const reactPackageJson: unknown = JSON.parse(fs.readFileSync(reactPackage, "utf8"));
	const rootExport =
		isRecord(reactPackageJson) && isRecord(reactPackageJson.exports)
			? reactPackageJson.exports["."]
			: undefined;
	const serverPath = isRecord(rootExport) ? rootExport["react-server"] : undefined;
	if (typeof serverPath !== "string") {
		throw new Error(`${reactPackage} has no "react-server" export.`);
	}
	const serverEntry: unknown = require(path.join(path.dirname(reactPackage), serverPath));
	if (!isRecord(serverEntry)) {
		throw new Error(`The "react-server" build of ${packageName} exports no object.`);
	}
	return new Set(Object.keys(serverEntry));
}

/**
 * The values that React's `react-server` build exports in both the installed
 * React and the oldest React of the `^19` peer range, which
 * `react-server-floor` pins. A server module that imports any other value
 * from `react`, such as `createContext` or `useState`, gets `undefined` in an
 * RSC app on one of them and throws when it loads. Why read it, not list it:
 * a list goes stale on the next React release.
 */
const REACT_SERVER_EXPORTS: ReadonlySet<string> = reactServerExports("react").intersection(
	reactServerExports("react-server-floor"),
);

/**
 * Lists the values that a module reads from `react` and that React's server
 * build does not export: a named import or re-export, or a static member of a
 * default or namespace import, such as `React.createContext`,
 * `React["createContext"]`, or `const { createContext } = React`.
 *
 * Why it also lists each other use of `react`: the check cannot see which
 * values it reads. These are `export * from "react"`, a re-export of the
 * default, `import("react")`, `require("react")` or `module.require("react")`,
 * a dynamic import or a `require` with a computed specifier, `require` as a
 * value, an import, re-export, `require`, or `process.getBuiltinModule` of
 * Node's `module` package, a computed key such as
 * `React[key]`, a rest element in `const { ...rest } = React`, and the
 * default or namespace used as a value, such as `const R = React`. A type
 * import is gone after the transform, so it does not count. `fileName` sets
 * the parser's language, and `inputFormat` its module format.
 *
 * @example
 * findClientOnlyReactImports('import { createContext, memo } from "react";', "module.ts"); // => ["createContext"]
 */
function findClientOnlyReactImports(
	code: string,
	fileName: string,
	inputFormat: InputFormat = "es",
): string[] {
	const found: string[] = [];
	const { program, errors } = parseModule(code, fileName, inputFormat);
	// Why throw: a module that does not parse gives an empty program, which would pass the check.
	if (errors.length > 0) {
		throw new Error(`${fileName} does not parse: ${errors[0]?.message}`);
	}
	const check = (name: string | undefined, unverified: string) => {
		if (name == null) {
			found.push(unverified);
		} else if (!REACT_SERVER_EXPORTS.has(name)) {
			found.push(name);
		}
	};
	/** The local names of `import React from "react"` and `import * as React from "react"`. */
	const namespaces = new Set<string>();
	for (const node of program.body) {
		if (
			node.type === "ImportDeclaration" &&
			node.source.value === "react" &&
			node.importKind !== "type"
		) {
			for (const specifier of node.specifiers) {
				const name = importedName(specifier);
				if (name === "default" || name === "*") {
					namespaces.add(specifier.local.name);
				} else if (specifier.type !== "ImportSpecifier" || specifier.importKind !== "type") {
					check(name, name);
				}
			}
		} else if (
			node.type === "ExportNamedDeclaration" &&
			node.source?.value === "react" &&
			node.exportKind !== "type"
		) {
			for (const specifier of node.specifiers) {
				if (specifier.exportKind !== "type") {
					const name = specifierName(specifier.local);
					// Why: a module that imports the re-exported default reads members that this check cannot see.
					check(name === "default" ? undefined : name, 'export { default } from "react"');
				}
			}
		} else if (
			(node.type === "ImportDeclaration" ||
				node.type === "ExportNamedDeclaration" ||
				node.type === "ExportAllDeclaration") &&
			node.source != null &&
			NODE_MODULE_SPECIFIERS.has(node.source.value) &&
			!isTypeOnly(node)
		) {
			// Why: a loader from `createRequire` can load React under a name the check cannot follow.
			// A re-export passes that loader to a module that imports it from a path the check does not know.
			found.push(
				`${node.type === "ImportDeclaration" ? "import" : "export"} from "${node.source.value}"`,
			);
		} else if (
			node.type === "ExportAllDeclaration" &&
			node.source.value === "react" &&
			node.exportKind !== "type"
		) {
			found.push('export * from "react"');
		} else if (
			(node.type === "ImportDeclaration" ||
				node.type === "ExportNamedDeclaration" ||
				node.type === "ExportAllDeclaration") &&
			node.source != null &&
			NODE_PROCESS_SPECIFIERS.has(node.source.value) &&
			!isTypeOnly(node) &&
			(node.type === "ExportAllDeclaration" ||
				node.specifiers.some((specifier) =>
					specifier.type === "ExportSpecifier"
						? specifier.exportKind !== "type" &&
							specifierName(specifier.local) === "getBuiltinModule"
						: specifier.type === "ImportSpecifier" &&
							specifier.importKind !== "type" &&
							importedName(specifier) === "getBuiltinModule",
				))
		) {
			// Why: a renamed `getBuiltinModule` loads Node's `module` under a name the check cannot follow.
			found.push(
				`${node.type === "ImportDeclaration" ? "import" : "export"} getBuiltinModule from "${node.source.value}"`,
			);
		}
	}
	/** The identifiers named like a namespace or `require`, and the ones that are a checked read or not a reference. */
	const references: { name: string; start: number; end: number }[] = [];
	const checked = new Set<object>();
	const skipKey = (node: { key: object; computed: boolean }) => {
		if (!node.computed) {
			checked.add(node.key);
		}
	};
	/** The `getBuiltinModule` and `module.require` callees, whose specifier the call check reads. */
	const loaderCalls = new Set<object>();
	/** The source ranges of type and ambient code, which the transform removes. */
	const erased: { start: number; end: number }[] = [];
	const isErased = (node: { start: number; end: number }) =>
		erased.some((range) => range.start <= node.start && node.end <= range.end);
	/** Skips the parameters of a type or an ambient function, which are gone after the transform. */
	const skipParams = (node: { params: readonly { start: number; end: number }[] }) => {
		erased.push(...node.params);
	};
	new Visitor({
		// Why reject a computed specifier: the bundler can fold `import(pkg)` into `import("react")`.
		ImportExpression: (node) => {
			const specifier = staticString(node.source);
			if (specifier == null || specifier === "react" || NODE_MODULE_SPECIFIERS.has(specifier)) {
				found.push(`import(${specifier == null ? "…" : JSON.stringify(specifier)})`);
			}
		},
		// Why `module.require` and `process.getBuiltinModule`: each loads a package or Node's `module` without an import.
		CallExpression: (node) => {
			const { callee } = node;
			let loader: string | undefined;
			if (callee.type === "Identifier" && callee.name === "require") {
				checked.add(callee);
				loader = "require";
			} else if (callee.type === "MemberExpression") {
				const name = staticKeyName({ key: callee.property, computed: callee.computed });
				// Why any receiver for `getBuiltinModule`: `process` can be imported under another name.
				if (
					(callee.object.type === "Identifier" &&
						callee.object.name === "module" &&
						name === "require") ||
					name === "getBuiltinModule"
				) {
					loaderCalls.add(callee);
					loader = name;
				}
			}
			if (loader == null) {
				return;
			}
			const [source] = node.arguments;
			const specifier = source == null ? undefined : staticString(source);
			if (
				specifier == null ||
				(loader === "require" && specifier === "react") ||
				NODE_MODULE_SPECIFIERS.has(specifier)
			) {
				found.push(`${loader}(${specifier == null ? "…" : JSON.stringify(specifier)})`);
			}
		},
		TSImportEqualsDeclaration: (node) => {
			if (node.importKind === "type") {
				return;
			}
			let reference = node.moduleReference;
			if (reference.type === "TSExternalModuleReference") {
				const specifier = reference.expression.value;
				if (specifier === "react" || NODE_MODULE_SPECIFIERS.has(specifier)) {
					found.push(`import = require(${JSON.stringify(specifier)})`);
				}
				return;
			}
			// Why: `import load = process.getBuiltinModule` passes the loader on under another name.
			if (
				reference.type === "TSQualifiedName" &&
				(reference.right.name === "getBuiltinModule" ||
					(reference.right.name === "require" &&
						reference.left.type === "Identifier" &&
						reference.left.name === "module"))
			) {
				found.push(`${reference.right.name} as a value`);
			}
			// Why: `import make = React.createContext` reads a value, so check the member after `React`.
			while (reference.type === "TSQualifiedName" && reference.left.type === "TSQualifiedName") {
				reference = reference.left;
			}
			if (
				reference.type === "TSQualifiedName" &&
				reference.left.type === "Identifier" &&
				namespaces.has(reference.left.name)
			) {
				check(reference.right.name, reference.right.name);
			}
		},
		MemberExpression: (node) => {
			if (!node.computed) {
				checked.add(node.property);
			}
			// Why: a loader read that is not a call passes the loader on under another name.
			const key = staticKeyName({ key: node.property, computed: node.computed });
			if (
				!loaderCalls.has(node) &&
				(key === "getBuiltinModule" ||
					(key === "require" && node.object.type === "Identifier" && node.object.name === "module"))
			) {
				found.push(`${key} as a value`);
			}
			if (node.object.type === "Identifier" && namespaces.has(node.object.name)) {
				checked.add(node.object);
				check(
					staticKeyName({ key: node.property, computed: node.computed }),
					`${node.object.name}[…]`,
				);
			}
		},
		VariableDeclarator: (node) => {
			if (
				node.init?.type === "Identifier" &&
				namespaces.has(node.init.name) &&
				node.id.type === "ObjectPattern"
			) {
				checked.add(node.init);
				for (const property of node.id.properties) {
					check(
						property.type === "Property" ? staticKeyName(property) : undefined,
						`a computed or rest element of ${node.init.name}`,
					);
				}
			}
		},
		JSXMemberExpression: (node) => {
			if (node.object.type === "JSXIdentifier" && namespaces.has(node.object.name)) {
				check(node.property.name, node.property.name);
			}
		},
		// Why: these identifiers share a namespace's name, but they do not read it.
		Property: (node) => {
			if (!node.shorthand) {
				skipKey(node);
			}
		},
		MethodDefinition: skipKey,
		PropertyDefinition: skipKey,
		TSPropertySignature: skipKey,
		ImportSpecifier: (node) => {
			checked.add(node.local).add(node.imported);
		},
		ImportDefaultSpecifier: (node) => {
			checked.add(node.local);
		},
		ImportNamespaceSpecifier: (node) => {
			checked.add(node.local);
		},
		ExportSpecifier: (node) => {
			checked.add(node.exported);
		},
		// Why: a type annotation is gone after the transform, but `.mts` and `.cts` modules skip it.
		TSQualifiedName: (node) => {
			checked.add(node.left).add(node.right);
		},
		TSTypeQuery: (node) => {
			checked.add(node.exprName);
		},
		TSFunctionType: skipParams,
		TSConstructorType: skipParams,
		TSCallSignatureDeclaration: skipParams,
		TSConstructSignatureDeclaration: skipParams,
		TSMethodSignature: (node) => {
			skipKey(node);
			skipParams(node);
		},
		TSDeclareFunction: (node) => {
			erased.push(node);
		},
		ObjectPattern: (node) => {
			if (isErased(node)) {
				return;
			}
			for (const property of node.properties) {
				if (property.type === "Property" && staticKeyName(property) === "getBuiltinModule") {
					found.push("getBuiltinModule as a value");
				}
			}
		},
		VariableDeclaration: (node) => {
			if (node.declare) {
				erased.push(node);
			}
		},
		// Why `require`: an alias of it loads React under a name the check cannot follow.
		Identifier: (node) => {
			if (namespaces.has(node.name) || node.name === "require") {
				references.push(node);
			}
		},
	}).visit(program);
	for (const name of new Set(
		references.filter((node) => !checked.has(node) && !isErased(node)).map((node) => node.name),
	)) {
		found.push(`${name} as a value`);
	}
	return found;
}

/** The specifiers of Node's `module` package, whose `createRequire` makes a loader for any package. */
const NODE_MODULE_SPECIFIERS: ReadonlySet<string> = new Set(["module", "node:module"]);
/** The specifiers of Node's `process` package, whose `getBuiltinModule` returns Node's `module`. */
const NODE_PROCESS_SPECIFIERS: ReadonlySet<string> = new Set(["process", "node:process"]);

/**
 * Whether an import or export declaration loads only types, such as
 * `import type { X } from "m"` or `export { type X } from "m"`.
 *
 * @example
 * isTypeOnly(parseSync("m.ts", 'export { type X } from "m";').program.body[0]); // => true
 */
const isTypeOnly = (
	node: ImportDeclaration | ExportNamedDeclaration | ExportAllDeclaration,
): boolean => {
	if (node.type === "ImportDeclaration") {
		return (
			node.importKind === "type" ||
			(node.specifiers.length > 0 &&
				node.specifiers.every(
					(specifier) => specifier.type === "ImportSpecifier" && specifier.importKind === "type",
				))
		);
	}
	return (
		node.exportKind === "type" ||
		(node.type === "ExportNamedDeclaration" &&
			node.specifiers.length > 0 &&
			node.specifiers.every((specifier) => specifier.exportKind === "type"))
	);
};

/** Returns the value of a string literal or a template literal with no substitutions, such as `"react"` or `` `react` ``. */
const staticString = (node: Argument): string | undefined => {
	if (node.type === "Literal") {
		return typeof node.value === "string" ? node.value : undefined;
	}
	if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
		return node.quasis[0]?.value.cooked ?? undefined;
	}
	return undefined;
};

/**
 * Returns the name that a property key reads when it is static: `a` in
 * `x.a`, `x["a"]`, or `{ a } = x`. Returns `undefined` for a computed key
 * such as `x[name]`.
 */
const staticKeyName = ({
	key,
	computed,
}: {
	key: PropertyKey;
	computed: boolean;
}): string | undefined => {
	if (!computed && key.type === "Identifier") {
		return key.name;
	}
	if (key.type === "TemplateLiteral" && key.expressions.length === 0) {
		return key.quasis[0]?.value.cooked ?? undefined;
	}
	return key.type === "Literal" && typeof key.value === "string" ? key.value : undefined;
};

/**
 * Returns the chunk group name for a module: the directory that owns it, so
 * each group chunk holds one component's code (see `owningComponentDir` in
 * `tsdown.config.ts`).
 *
 * @example
 * chunkGroupName("/m/src/components/theme/theme-provider.tsx"); // => "theme"
 */
function chunkGroupName(moduleId: string): string {
	return OWNER_DIR_RE.exec(moduleId)?.[1] ?? "shared";
}

/** Returns the name of an import or export specifier, which is an identifier or a string literal. */
const specifierName = (node: { type: string; name?: string; value?: unknown }) =>
	node.type === "Identifier" ? (node.name ?? "") : String(node.value);

/** The name an import specifier reads: `default`, a named export, or `*` for a namespace. */
const importedName = (specifier: ImportDeclarationSpecifier): string => {
	if (specifier.type === "ImportSpecifier") {
		return specifierName(specifier.imported);
	}
	return specifier.type === "ImportDefaultSpecifier" ? "default" : "*";
};

/** Where an export of a chunk gets its value: an import from another file, or `undefined` for this chunk. */
type ExportBinding = { source: string; imported: string } | undefined;

/**
 * Maps each export of an output chunk to the file and name it re-exports, or
 * to `undefined` when the chunk declares the value itself.
 *
 * @example
 * exportBindings('import{t as e}from"./a.js";export{e as cx};'); // => Map { "cx" => { source: "./a.js", imported: "t" } }
 */
function exportBindings(code: string): Map<string, ExportBinding> {
	const { program } = parseSync("chunk.js", code);
	const imports = new Map<string, ExportBinding>();
	const bindings = new Map<string, ExportBinding>();
	for (const node of program.body) {
		if (node.type === "ImportDeclaration") {
			for (const specifier of node.specifiers) {
				imports.set(specifier.local.name, {
					source: node.source.value,
					imported: importedName(specifier),
				});
			}
		} else if (node.type === "VariableDeclaration" && node.kind === "const") {
			// Why: rolldown keeps `const Part = ClientPart` and `const Part = Parts.Root` as local aliases of an import.
			for (const declarator of node.declarations) {
				if (declarator.id.type !== "Identifier") {
					continue;
				}
				const init = declarator.init;
				if (init?.type === "Identifier") {
					const aliased = imports.get(init.name);
					if (aliased != null) {
						imports.set(declarator.id.name, aliased);
					}
				} else if (
					init?.type === "MemberExpression" &&
					!init.computed &&
					init.object.type === "Identifier" &&
					init.property.type === "Identifier"
				) {
					const namespace = imports.get(init.object.name);
					if (namespace?.imported === "*") {
						imports.set(declarator.id.name, {
							source: namespace.source,
							imported: init.property.name,
						});
					}
				}
			}
		} else if (node.type === "ExportAllDeclaration" && node.exported != null) {
			bindings.set(specifierName(node.exported), { source: node.source.value, imported: "*" });
		} else if (node.type === "ExportNamedDeclaration" && node.declaration == null) {
			for (const specifier of node.specifiers) {
				const local = specifierName(specifier.local);
				bindings.set(
					specifierName(specifier.exported),
					node.source == null ? imports.get(local) : { source: node.source.value, imported: local },
				);
			}
		}
	}
	return bindings;
}

/**
 * Returns a function that names the `"use client"` chunk an export of a chunk
 * comes from, through re-exports, or `undefined` when the export is server code.
 *
 * @example
 * clientOriginIn({ "a.js": { type: "chunk", code: '"use client";\nexport{t};' } })("a.js", "t"); // => "a.js"
 */
function clientOriginIn(
	bundle: Readonly<Record<string, OutputChunkLike>>,
): (fileName: string, name: string) => string | undefined {
	const bindingsByFile = new Map<string, Map<string, ExportBinding>>();
	const clientOrigin = (fileName: string, name: string): string | undefined => {
		const chunk = bundle[fileName];
		if (chunk == null || chunk.type !== "chunk") {
			return undefined;
		}
		const code = chunk.code ?? "";
		if (hasUseClientDirective(code)) {
			return fileName;
		}
		let bindings = bindingsByFile.get(fileName);
		if (bindings == null) {
			bindings = exportBindings(code);
			bindingsByFile.set(fileName, bindings);
		}
		const binding = bindings.get(name);
		if (binding == null || !binding.source.startsWith("./")) {
			return undefined;
		}
		// A namespace import (`*`) names no export, so only the directive of its chunk decides.
		return clientOrigin(binding.source.slice(2), binding.imported === "*" ? "" : binding.imported);
	};
	return clientOrigin;
}

/** The JavaScript entry chunks of a bundle, without the declaration chunks. */
const jsEntries = (bundle: Readonly<Record<string, OutputChunkLike>>) =>
	Object.entries(bundle).filter(
		([fileName, chunk]) =>
			chunk.type === "chunk" && chunk.isEntry === true && fileName.endsWith(".js"),
	);

/**
 * Lists each plain helper that an entry exports from a client chunk, as
 * `"<entry>: <name> comes from <chunk>"`. A React Server Components host turns
 * each export of a `"use client"` chunk into a client reference that throws
 * when server code calls it, even when a server chunk re-exports it.
 * Components, part namespaces, hooks, and the names in `browserOnlyExports`
 * may come from a client chunk.
 *
 * @example
 * findClientHelperExports({
 *   bundle: {
 *     "theme.js": { type: "chunk", isEntry: true, code: 'import{t}from"./a.js";export{t as isTheme};', imports: ["a.js"] },
 *     "a.js": { type: "chunk", code: '"use client";\nconst t=()=>1;export{t};', imports: [] },
 *   },
 *   browserOnlyExports: [],
 * }); // => ["theme.js: isTheme comes from a.js"]
 */
function findClientHelperExports({
	bundle,
	browserOnlyExports,
}: {
	bundle: Readonly<Record<string, OutputChunkLike>>;
	browserOnlyExports: readonly string[];
}): string[] {
	const clientOrigin = clientOriginIn(bundle);
	const found: string[] = [];
	for (const [fileName, chunk] of jsEntries(bundle)) {
		for (const name of chunk.exports ?? []) {
			if (COMPONENT_OR_HOOK_NAME_RE.test(name) || browserOnlyExports.includes(name)) {
				continue;
			}
			const origin = clientOrigin(fileName, name);
			if (origin != null) {
				found.push(`${fileName}: ${name} comes from ${origin}`);
			}
		}
	}
	return found;
}

/**
 * Lists the modules that server code loads: the modules of each entry chunk,
 * and of each chunk it imports, up to a chunk that holds a client module. A
 * React Server Components host loads that chunk only on the client.
 *
 * Why a client module, not the directive: the plugin also marks a chunk that
 * only imports `react/compiler-runtime`, and that chunk can hold server code.
 *
 * @example
 * findServerModuleIds({
 *   bundle: {
 *     "index.js": { type: "chunk", isEntry: true, imports: ["menu.js"], moduleIds: ["/r/index.ts"] },
 *     "menu.js": { type: "chunk", moduleIds: ["/r/menu.tsx"] },
 *   },
 *   clientModuleIds: new Set(["/r/menu.tsx"]),
 * }); // => Set { "/r/index.ts" }
 */
function findServerModuleIds({
	bundle,
	clientModuleIds,
}: {
	bundle: Readonly<Record<string, OutputChunkLike>>;
	clientModuleIds: ReadonlySet<string>;
}): Set<string> {
	const found = new Set<string>();
	const seen = new Set<string>();
	const pending = jsEntries(bundle).map(([fileName]) => fileName);
	for (let fileName = pending.pop(); fileName != null; fileName = pending.pop()) {
		const chunk = bundle[fileName];
		if (
			chunk == null ||
			chunk.type !== "chunk" ||
			seen.has(fileName) ||
			(chunk.moduleIds ?? []).some((moduleId) => clientModuleIds.has(moduleId))
		) {
			continue;
		}
		seen.add(fileName);
		for (const moduleId of chunk.moduleIds ?? []) {
			found.add(moduleId);
		}
		pending.push(...(chunk.imports ?? []), ...(chunk.dynamicImports ?? []));
	}
	return found;
}

/** The server exports of each entry, sorted, as `server-exports.json` stores them. */
type ServerExports = Record<string, string[]>;

/** Whether `value` maps each entry to a list of export names. */
function isServerExports(value: unknown): value is ServerExports {
	return (
		isRecord(value) &&
		Object.values(value).every(
			(names) => Array.isArray(names) && names.every((name) => typeof name === "string"),
		)
	);
}

/**
 * Lists the exports of each entry that are server code: no `"use client"`
 * chunk holds them. A compound component's parts entry, such as
 * `card-parts.js`, lists each part. Entries with no server export are left out.
 *
 * @example
 * findServerExports({
 *   "card-parts.js": { type: "chunk", isEntry: true, code: "const t=1,n=2;export{t as Root,n as Body};", exports: ["Root", "Body"] },
 * }); // => { "card-parts.js": ["Body", "Root"] }
 */
function findServerExports(bundle: Readonly<Record<string, OutputChunkLike>>): ServerExports {
	const clientOrigin = clientOriginIn(bundle);
	const found: ServerExports = {};
	// Why not `localeCompare`: its order follows the locale, so the file would differ between machines.
	for (const [fileName, chunk] of jsEntries(bundle).toSorted(([left], [right]) =>
		left < right ? -1 : 1,
	)) {
		const names = (chunk.exports ?? [])
			.filter((name) => clientOrigin(fileName, name) == null)
			.toSorted();
		if (names.length > 0) {
			found[fileName] = names;
		}
	}
	return found;
}

/**
 * Compares the server exports of a build with the committed list. Lists each
 * export that the list names but the build no longer ships as server code, and
 * each server export that the list omits.
 *
 * Why both ways: a client import that pulls a server part into a client chunk
 * fails the build, and a part that becomes server code joins the list in the
 * same change, so it stays server code after that.
 *
 * @example
 * diffServerExports({ actual: { "card-parts.js": ["Body"] }, expected: { "card-parts.js": ["Body", "Root"] } });
 * // => ["card-parts.js: Root is no longer a server export"]
 */
function diffServerExports({
	actual,
	expected,
}: {
	actual: Readonly<ServerExports>;
	expected: Readonly<ServerExports>;
}): string[] {
	const found: string[] = [];
	for (const [fileName, names] of Object.entries(expected)) {
		for (const name of names) {
			if (!actual[fileName]?.includes(name)) {
				found.push(`${fileName}: ${name} is no longer a server export`);
			}
		}
	}
	for (const [fileName, names] of Object.entries(actual)) {
		for (const name of names) {
			if (!expected[fileName]?.includes(name)) {
				found.push(`${fileName}: ${name} is server code but server-exports.json omits it`);
			}
		}
	}
	return found;
}

/**
 * A rolldown plugin that puts `"use client"` back on each output chunk that
 * needs it (see {@link chunkNeedsUseClient}), and keeps plain helpers out of
 * those chunks.
 *
 * Why: rolldown drops module-level directives when it bundles modules into a
 * chunk, so a React Server Components host would treat every mantle part as a
 * server component. A chunk with no client code, such as `cx`, stays free of
 * the directive, so server code can still call it.
 *
 * Why the chunk group: rolldown puts modules that the same entries import into
 * one chunk, so a pure helper module would share a chunk, and the directive,
 * with the client module next to it. The group moves each client module
 * ({@link isClientModule}) into a chunk of client modules. `entriesAware`
 * keeps the split for each set of entries that rolldown would make anyway, so
 * no entry loads more code. The build fails when an entry exports a plain
 * helper from a client chunk ({@link findClientHelperExports}), and when its
 * server exports differ from `serverExportsFile` ({@link diffServerExports}).
 * With `MANTLE_WRITE_SERVER_EXPORTS=1`, the build writes that file instead.
 *
 * @example
 * defineConfig({ plugins: [preserveUseClient({ serverEntries: ["cx.js"], browserOnlyExports: [], serverExportsFile: "server-exports.json" })] });
 */
function preserveUseClient({
	serverEntries,
	browserOnlyExports,
	serverExportsFile,
}: {
	/** The entries that server code calls. The build fails when one imports a client chunk. */
	serverEntries: readonly string[];
	/** The helper exports that read a browser-only API, such as `document`, so they stay client code. */
	browserOnlyExports: readonly string[];
	/** The JSON file that lists the server exports of each entry (see {@link diffServerExports}). */
	serverExportsFile: string;
}) {
	const clientModuleIds = new Set<string>();
	const importedIdsById = new Map<string, readonly string[]>();
	const entryModuleIds = new Set<string>();
	/** The inline handlers of each server module, which fail the build. */
	const serverHandlersById = new Map<string, string[]>();
	/** The client-only React values that each server module imports, which fail the build. */
	const serverReactImportsById = new Map<string, string[]>();
	/** The modules marked `"use client"` that cannot be a client boundary, which fail the build on the server. */
	const lostDirectivesById = new Map<string, string[]>();
	let clientDependencyIds: Set<string> | undefined;
	/** The modules that a client module imports, directly or through other modules. */
	const isClientDependency = (moduleId: string) => {
		if (clientDependencyIds == null) {
			clientDependencyIds = new Set();
			const pending = [...clientModuleIds];
			for (let id = pending.pop(); id != null; id = pending.pop()) {
				for (const importedId of importedIdsById.get(id) ?? []) {
					if (!clientDependencyIds.has(importedId)) {
						clientDependencyIds.add(importedId);
						pending.push(importedId);
					}
				}
			}
		}
		return clientDependencyIds.has(moduleId);
	};
	return {
		name: "preserve-use-client",
		// After the transforms, so it sees the React Compiler output and only the imports that run.
		moduleParsed: (info: {
			id: string;
			code: string | null;
			importedIds: readonly string[];
			isEntry: boolean;
			inputFormat: InputFormat;
		}) => {
			importedIdsById.set(info.id, info.importedIds);
			if (info.isEntry) {
				entryModuleIds.add(info.id);
			}
			if (
				canBeClientBoundary(info.id, info.inputFormat) &&
				isClientModule({ code: info.code ?? "", importedIds: info.importedIds, fileName: info.id })
			) {
				clientModuleIds.add(info.id);
				serverHandlersById.delete(info.id);
				serverReactImportsById.delete(info.id);
				lostDirectivesById.delete(info.id);
			} else {
				clientModuleIds.delete(info.id);
				if (hasUseClientDirective(info.code ?? "", info.id, info.inputFormat)) {
					lostDirectivesById.set(info.id, ['"use client"']);
				} else {
					lostDirectivesById.delete(info.id);
				}
				// Why only `.tsx`: a `.ts` helper, such as a slider's behavior, builds props for client callers.
				const handlers = info.id.endsWith(".tsx") ? findInlineHandlers(info.code ?? "") : [];
				if (handlers.length > 0) {
					serverHandlersById.set(info.id, handlers);
				} else {
					serverHandlersById.delete(info.id);
				}
				// Why a dependency's JavaScript too: rolldown can put a private module of a client entry in a server chunk.
				const reactImports =
					isSourceModule(info.id) || DEPENDENCY_JS_RE.test(info.id)
						? findClientOnlyReactImports(info.code ?? "", info.id, info.inputFormat)
						: [];
				if (reactImports.length > 0) {
					serverReactImportsById.set(info.id, reactImports);
				} else {
					serverReactImportsById.delete(info.id);
				}
			}
			// Why: a watch rebuild parses a module again when its directive or its imports change.
			clientDependencyIds = undefined;
		},
		outputOptions: <T extends object>(options: T) => ({
			...options,
			codeSplitting: {
				groups: [
					{
						debugName: "client modules",
						name: chunkGroupName,
						test: (moduleId: string) => clientModuleIds.has(moduleId),
						entriesAware: true,
						// Why: a client module's pure dependencies stay out of its chunk.
						includeDependenciesRecursively: false,
					},
					{
						// Why: a client chunk that imports a pure module left in an entry chunk imports the entry back.
						debugName: "pure modules that client modules import",
						name: chunkGroupName,
						test: (moduleId: string) =>
							SOURCE_RE.test(moduleId) &&
							!clientModuleIds.has(moduleId) &&
							// An entry module cannot leave its entry chunk, so a group with it would pull its pure dependencies in.
							!entryModuleIds.has(moduleId) &&
							isClientDependency(moduleId),
						entriesAware: true,
						includeDependenciesRecursively: false,
					},
				],
			},
		}),
		renderChunk: (code: string, chunk: { fileName: string; moduleIds: readonly string[] }) => {
			if (!chunk.fileName.endsWith(".js")) {
				return null;
			}
			if (!chunkNeedsUseClient({ code, moduleIds: chunk.moduleIds, clientModuleIds })) {
				return null;
			}
			return `"use client";\n${code}`;
		},
		generateBundle(
			this: { getModuleIds: () => Iterable<string> },
			_options: unknown,
			bundle: Record<string, OutputChunkLike>,
		) {
			// Why the current graph: a watch rebuild does not parse a module that left it, so its finding stays in the map.
			const moduleIds = new Set(this.getModuleIds());
			const inGraph = (findings: Map<string, string[]>) =>
				Array.from(findings)
					.filter(([id]) => moduleIds.has(id))
					.map(([id, names]) => `${id}: ${names.join(", ")}`);
			// Why only a dependency's modules: its private module may sit behind its own client
			// entry, and a contributor cannot add "use client" to it. Mantle's own modules stay strict.
			const serverModuleIds = findServerModuleIds({ bundle, clientModuleIds });
			// Why the module graph too: rolldown leaves a re-export module out of every chunk, so only the graph shows that server code loads it.
			const reached = new Set<string>();
			const pending = [...entryModuleIds];
			for (let id = pending.pop(); id != null; id = pending.pop()) {
				if (!clientModuleIds.has(id) && !reached.has(id)) {
					reached.add(id);
					serverModuleIds.add(id);
					pending.push(...(importedIdsById.get(id) ?? []));
				}
			}
			const onServer = (findings: Map<string, string[]>) =>
				inGraph(
					new Map(
						Array.from(findings).filter(
							([id]) => !DEPENDENCY_RE.test(id) || serverModuleIds.has(id),
						),
					),
				);
			const lostDirectives = onServer(lostDirectivesById);
			if (lostDirectives.length > 0) {
				throw new Error(
					`Server code loads a module marked "use client" whose client boundary the build cannot keep, so it runs on the server:\n${lostDirectives.join("\n")}\nOnly an ES module under a src directory keeps its boundary. Import the component from a "use client" module in mantle instead.`,
				);
			}
			const handlers = onServer(serverHandlersById);
			if (handlers.length > 0) {
				throw new Error(
					`A server module cannot write an event handler, because React Flight cannot send a function:\n${handlers.join("\n")}\nPass a handler from a "use client" module by reference, as Button does with blockClick. To compose handlers, use a client leaf, as Label does with LabelElement.`,
				);
			}
			const reactImports = onServer(serverReactImportsById);
			if (reactImports.length > 0) {
				throw new Error(
					`A server module imports a React value that React's server build does not export, so it throws in an RSC app:\n${reactImports.join("\n")}\nAdd "use client" to the module, or move the value into a "use client" module, as Toast does with ToastIdContext.`,
				);
			}
			for (const entry of serverEntries) {
				const path = findClientImport(entry, bundle);
				if (path != null) {
					throw new Error(
						`${entry} must stay server-callable, but it imports a client chunk: ${path.join(" -> ")}. Move the pure code out of the "use client" module.`,
					);
				}
			}
			const clientHelpers = findClientHelperExports({
				bundle,
				browserOnlyExports,
			});
			if (clientHelpers.length > 0) {
				throw new Error(
					`Each plain helper must stay server-callable, but these come from a "use client" chunk:\n${clientHelpers.join("\n")}\nMove each helper to a module with no "use client" or hooks. If it reads a browser-only API, add it to browserOnlyExports.`,
				);
			}
			const actual = findServerExports(bundle);
			if (process.env.MANTLE_WRITE_SERVER_EXPORTS === "1") {
				fs.writeFileSync(serverExportsFile, `${JSON.stringify(actual, null, "\t")}\n`);
				return;
			}
			const expected: unknown = JSON.parse(fs.readFileSync(serverExportsFile, "utf8"));
			if (!isServerExports(expected)) {
				throw new Error(`${serverExportsFile} is not a JSON object of export name lists.`);
			}
			const changes = diffServerExports({ actual, expected });
			if (changes.length > 0) {
				throw new Error(
					`The server exports differ from ${serverExportsFile}:\n${changes.join("\n")}\nAn export that is no longer a server export comes from a "use client" chunk now, or it was renamed or removed. Move client code into a leaf module. When the change is on purpose, run \`MANTLE_WRITE_SERVER_EXPORTS=1 pnpm -F @ngrok/mantle run build\` and commit the file.`,
				);
			}
		},
	};
}

export {
	//,
	chunkNeedsUseClient,
	diffServerExports,
	findClientHelperExports,
	findClientImport,
	findClientOnlyReactImports,
	findInlineHandlers,
	findServerExports,
	hasUseClientDirective,
	isSourceModule,
	isClientModule,
	preserveUseClient,
};
