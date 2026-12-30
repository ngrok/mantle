import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import {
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
} from "./preserve-use-client.ts";

describe("hasUseClientDirective", () => {
	it("finds the directive after leading comments", () => {
		expect(hasUseClientDirective('// Why: a note.\n/** Doc. */\n"use client";\nexport {};')).toBe(
			true,
		);
	});

	it("ignores the words after the first statement", () => {
		expect(hasUseClientDirective('import { cx } from "./cx.js";\n"use client";')).toBe(false);
	});

	it("ignores a directive in a function body after a later comment", () => {
		expect(
			hasUseClientDirective('/*! a */\nconst x = 1;\nfunction f() { /*! b */ "use client"; }'),
		).toBe(false);
	});

	it('finds the directive after "use strict", but not a string that starts an expression', () => {
		expect(hasUseClientDirective('"use strict"; "use client";')).toBe(true);
		expect(hasUseClientDirective('"use client".trim();')).toBe(false);
		expect(hasUseClientDirective('"use client" // entry\nexport {};')).toBe(true);
		expect(hasUseClientDirective('"use client"\n  .trim();')).toBe(false);
		expect(hasUseClientDirective('"use strict"; "use client" /* note */.trim();')).toBe(false);
		expect(hasUseClientDirective('"use client"\rexport {};')).toBe(true);
		expect(hasUseClientDirective('"use no memo"; "use client";')).toBe(true);
		expect(hasUseClientDirective('"use client" // note\n.trim();')).toBe(false);
	});
});

describe("chunkNeedsUseClient", () => {
	const clientModuleIds = new Set(["/m/src/components/dialog/dialog.tsx"]);

	it("marks a chunk that holds a client module", () => {
		expect(
			chunkNeedsUseClient({
				code: "export const a = 1;",
				moduleIds: ["/m/src/components/dialog/dialog.tsx"],
				clientModuleIds,
			}),
		).toBe(true);
	});

	it("marks a chunk that imports the React Compiler runtime", () => {
		expect(
			chunkNeedsUseClient({
				code: 'import{c as e}from"react/compiler-runtime";',
				moduleIds: ["/m/src/components/badge/badge.tsx"],
				clientModuleIds,
			}),
		).toBe(true);
	});

	it("leaves a pure utility chunk server-callable", () => {
		expect(
			chunkNeedsUseClient({
				code: "export function cx() {}",
				moduleIds: ["/m/src/utils/cx/cx.ts"],
				clientModuleIds,
			}),
		).toBe(false);
	});
});

describe("findClientImport", () => {
	it("finds a client chunk that an entry imports through another chunk", () => {
		expect(
			findClientImport("utils.js", {
				"utils.js": { type: "chunk", code: 'import"./copy.js";', imports: ["copy.js"] },
				"copy.js": { type: "chunk", code: 'import"./dom.js";', imports: ["dom.js"] },
				"dom.js": { type: "chunk", code: '"use client";\nexport {};', imports: [] },
			}),
		).toEqual(["utils.js", "copy.js", "dom.js"]);
	});

	it("passes an entry that reaches only server chunks", () => {
		expect(
			findClientImport("cx.js", {
				"cx.js": { type: "chunk", code: 'import"./clsx.js";', imports: ["clsx.js"] },
				"clsx.js": { type: "chunk", code: "export {};", imports: [] },
			}),
		).toBeUndefined();
	});
});

describe("isClientModule", () => {
	it("marks a module that imports the React Compiler runtime", () => {
		expect(isClientModule({ code: "", importedIds: ["react/compiler-runtime"] })).toBe(true);
	});

	it("leaves a module that only imports icons as server code", () => {
		expect(
			isClientModule({
				code: "export {};",
				importedIds: [
					"@ngrok/mantle-icons/CircleNotch",
					"/m/node_modules/@ngrok/mantle-icons/dist/icons/Check.js",
				],
			}),
		).toBe(false);
	});

	it("ignores a directive that only a comment shows", () => {
		expect(
			isClientModule({
				code: '/** "use client" */\nexport {};',
				importedIds: ["tiny-invariant"],
			}),
		).toBe(false);
	});
});

describe("findClientHelperExports", () => {
	const clientChunk = {
		type: "chunk",
		code: '"use client";\nconst t=()=>1;export{t};',
		imports: [],
	};

	it("follows re-exports through server chunks to the client chunk", () => {
		expect(
			findClientHelperExports({
				bundle: {
					"theme.js": {
						type: "chunk",
						isEntry: true,
						code: 'import{t as e}from"./shared.js";export{e as extractThemeCookie};',
						exports: ["extractThemeCookie"],
					},
					"shared.js": { type: "chunk", code: 'export{t}from"./client.js";' },
					"client.js": clientChunk,
				},
				browserOnlyExports: [],
			}),
		).toEqual(["theme.js: extractThemeCookie comes from client.js"]);
	});

	it("checks constants but not components, hooks, or browser-only helpers", () => {
		expect(
			findClientHelperExports({
				bundle: {
					"otp.js": {
						type: "chunk",
						isEntry: true,
						code: '"use client";\nconst a=1,b=()=>{},c=()=>{},d=()=>{};export{a as REGEXP_ONLY_DIGITS,b as OtpInput,c as useOtp,d as readOtp};',
						exports: ["REGEXP_ONLY_DIGITS", "OtpInput", "useOtp", "readOtp"],
					},
				},
				browserOnlyExports: ["readOtp"],
			}),
		).toEqual(["otp.js: REGEXP_ONLY_DIGITS comes from otp.js"]);
	});

	it("passes a helper that a server chunk declares", () => {
		expect(
			findClientHelperExports({
				bundle: {
					"pagination.js": {
						type: "chunk",
						isEntry: true,
						code: 'import{t as e}from"./slice.js";import{t as n}from"./client.js";export{n as Pagination,e as getOffsetPaginatedSlice};',
						exports: ["Pagination", "getOffsetPaginatedSlice"],
					},
					"slice.js": { type: "chunk", code: "const t=()=>[];export{t};" },
					"client.js": clientChunk,
				},
				browserOnlyExports: [],
			}),
		).toEqual([]);
	});
});

describe("findServerExports", () => {
	it("lists a part as client code when a server chunk re-exports it from a client chunk", () => {
		expect(
			findServerExports({
				"table-parts.js": {
					type: "chunk",
					isEntry: true,
					code: 'import{t as e}from"./table-shell.js";export{e as Root,n as Cell};const n=()=>null;',
					exports: ["Root", "Cell"],
				},
				"table-shell.js": { type: "chunk", code: 'export{t}from"./table-client.js";' },
				"table-client.js": { type: "chunk", code: '"use client";\nconst t=()=>null;export{t};' },
				"table-parts.d.ts": { type: "chunk", isEntry: true, code: "", exports: ["Root"] },
			}),
		).toEqual({ "table-parts.js": ["Cell"] });
	});
});

describe("findServerExports aliases", () => {
	const client = { type: "chunk", code: '"use client";\nconst C=()=>null;export{C,C as default};' };

	it("lists a local alias of a client part as client code", () => {
		expect(
			findServerExports({
				"p.js": {
					type: "chunk",
					isEntry: true,
					code: 'import{C}from"./c.js";const P=C;export{P as Part};',
					exports: ["Part"],
				},
				"c.js": client,
			}),
		).toEqual({});
	});

	it("lists a member of a client namespace as client code", () => {
		expect(
			findServerExports({
				"p.js": {
					type: "chunk",
					isEntry: true,
					code: 'import*as N from"./c.js";const Root=N.C;export{Root};',
					exports: ["Root"],
				},
				"c.js": client,
			}),
		).toEqual({});
	});

	it("keeps a reassigned binding as server code", () => {
		expect(
			findServerExports({
				"v.js": {
					type: "chunk",
					isEntry: true,
					code: 'import{C}from"./c.js";let Root=C;Root=()=>17;export{Root};',
					exports: ["Root"],
				},
				"c.js": client,
			}),
		).toEqual({ "v.js": ["Root"] });
	});

	it("follows a default import through a server chunk", () => {
		expect(
			findServerExports({
				"p.js": {
					type: "chunk",
					isEntry: true,
					code: 'import D from"./bridge.js";export{D as Root};',
					exports: ["Root"],
				},
				"bridge.js": { type: "chunk", code: 'export{default}from"./c.js";' },
				"c.js": client,
			}),
		).toEqual({});
	});

	it("lists a namespace as client code when its parts chunk is client code", () => {
		expect(
			findServerExports({
				"card.js": {
					type: "chunk",
					isEntry: true,
					code: 'export*as Card from"./card-parts.js";',
					exports: ["Card"],
				},
				"card-parts.js": { type: "chunk", code: '"use client";\nexport{}' },
			}),
		).toEqual({});
	});
});

describe("diffServerExports", () => {
	it("reports a listed export that is now client code and a server export the list omits", () => {
		expect(
			diffServerExports({
				actual: { "card-parts.js": ["Body"], "badge.js": ["Badge"] },
				expected: { "card-parts.js": ["Body", "Root"] },
			}),
		).toEqual([
			"card-parts.js: Root is no longer a server export",
			"badge.js: Badge is server code but server-exports.json omits it",
		]);
	});
});

describe("isSourceModule", () => {
	it("sorts own source and a bundled dependency's TypeScript source, but not declarations or bundled JavaScript", () => {
		expect(
			[
				"/r/packages/mantle/src/toast/toast.tsx",
				"/r/packages/mantle/src/toast/context.js",
				"/r/packages/mantle/src/toast/context.mts",
				"/r/packages/mantle/src/toast/context.cts",
				"/r/node_modules/leaf/src/leaf.tsx",
				"/r/node_modules/leaf/index.mts",
				"/r/node_modules/d3-array/src/max.js",
				"/r/packages/mantle/src/toast/toast.d.ts",
				"/r/packages/mantle/src/toast/context.d.mts",
			].map(isSourceModule),
		).toEqual([true, true, true, true, true, true, false, false, false]);
	});
});

describe("findClientOnlyReactImports", () => {
	it("finds a React value that the server build lacks, and keeps the ones it has", () => {
		expect(
			findClientOnlyReactImports(
				'import { createContext, memo, useId, useState } from "react"; import { cx } from "./cx.js";',
				"module.ts",
			),
		).toEqual(["createContext", "useState"]);
	});

	it("finds a value that the oldest React of the peer range lacks on the server", () => {
		expect(
			findClientOnlyReactImports(
				'import React, { Activity } from "react"; export const A = () => <React.ViewTransition />;',
				"module.tsx",
			),
		).toEqual(["Activity", "ViewTransition"]);
	});

	it("pins react-server-floor to the oldest React of the peer range", () => {
		const manifest: unknown = JSON.parse(
			readFileSync(path.resolve(import.meta.dirname, "../package.json"), "utf8"),
		);
		const field = (key: string, name: string): unknown => {
			const dependencies: unknown =
				typeof manifest === "object" && manifest != null ? Reflect.get(manifest, key) : null;
			return typeof dependencies === "object" && dependencies != null
				? Reflect.get(dependencies, name)
				: undefined;
		};
		const peerReact = field("peerDependencies", "react");
		const major = /^\^(\d+)$/.exec(typeof peerReact === "string" ? peerReact : "")?.[1];
		expect(field("devDependencies", "react-server-floor")).toBe(`npm:react@${major}.0.0`);
	});

	it("finds each way to read a member of a default or namespace import", () => {
		expect(
			findClientOnlyReactImports(
				'import * as React from "react"; import R from "react"; import { default as D } from "react"; React.createContext(null); React.memo(f); R["useState"](0); const { useRef, version } = D;',
				"module.ts",
			),
		).toEqual(["createContext", "useState", "useRef"]);
	});

	it("finds a value that a module re-exports from React", () => {
		expect(
			findClientOnlyReactImports(
				'export { createContext as makeContext, memo } from "react";',
				"module.ts",
			),
		).toEqual(["createContext"]);
	});

	it("finds each use of React whose reads it cannot see", () => {
		expect(
			findClientOnlyReactImports(
				'export * from "react"; export { default as R } from "react"; export const load = () => import("react"); export const tick = () => import(`react`);',
				"module.ts",
			),
		).toEqual([
			'export * from "react"',
			'export { default } from "react"',
			'import("react")',
			'import("react")',
		]);
		expect(
			findClientOnlyReactImports(
				'import * as React from "react"; const key = "createContext"; React[key](null); const { version, ...rest } = React; const R = React; f(React);',
				"module.ts",
			),
		).toEqual(["React[…]", "a computed or rest element of React", "React as a value"]);
	});

	it("finds a dynamic import or require it cannot resolve, and a require of React", () => {
		expect(
			findClientOnlyReactImports(
				'const pkg = "react"; export const load = () => import(pkg); export const C = require("react").createContext(null); export const D = require(pkg);',
				"module.ts",
			),
		).toEqual(["import(…)", 'require("react")', "require(…)"]);
		expect(findClientOnlyReactImports('import React = require("react");', "module.ts")).toEqual([
			'import = require("react")',
		]);
		expect(
			findClientOnlyReactImports(
				'import React from "react"; import makeContext = React.createContext; import make = React.memo;',
				"context.mts",
			),
		).toEqual(["createContext"]);
		expect(
			findClientOnlyReactImports(
				'import { createRequire } from "node:module"; const load = createRequire(import.meta.url); export const C = load("react").createContext(null);',
				"context.mjs",
			),
		).toEqual(['import from "node:module"']);
		expect(
			findClientOnlyReactImports(
				'import { Module } from "module"; export const load = () => import("node:module");',
				"context.mjs",
			),
		).toEqual(['import from "module"', 'import("node:module")']);
		expect(
			findClientOnlyReactImports(
				'export { createRequire } from "node:module"; export * as m from "module"; export type { Module } from "node:module"; export { type Module as M } from "node:module"; import { type Module as N } from "module";',
				"loader.mts",
			),
		).toEqual(['export from "node:module"', 'export from "module"']);
		expect(
			findClientOnlyReactImports(
				'const { createRequire } = require("node:module"); module.exports = createRequire(__filename)("react").createContext(null);',
				"context.cjs",
			),
		).toEqual(['require("node:module")']);
		expect(
			findClientOnlyReactImports(
				'import nodeModule = require("module"); export const C = nodeModule.createRequire(__filename)("react").createContext(null);',
				"context.cts",
			),
		).toEqual(['import = require("module")']);
		expect(
			findClientOnlyReactImports(
				'const { createRequire } = process["getBuiltinModule"]("module"); export const C = module.require("node:module"); export const D = module.require("react"); export const fs = process.getBuiltinModule("node:fs");',
				"context.mts",
			),
		).toEqual(['getBuiltinModule("module")', 'require("node:module")', 'require("react")']);
		expect(
			findClientOnlyReactImports(
				"export interface Loader { require(id: string): unknown } export type T = { require: 1 }; export type Load = typeof module.require; const rules = { require(ok) { return !!ok; } }; export const check = (ok) => rules.require(ok);",
				"loader.mts",
			),
		).toEqual([]);
		expect(
			findClientOnlyReactImports(
				'import { getBuiltinModule as builtin } from "node:process"; import p from "process"; export const m = builtin("module"); export const n = p.getBuiltinModule("node:module");',
				"loader.mts",
			),
		).toEqual(['import getBuiltinModule from "node:process"', 'getBuiltinModule("node:module")']);
		expect(
			findClientOnlyReactImports(
				'import load = process.getBuiltinModule; export const m = process[`getBuiltinModule`]("module"); export const r = module.require.bind(module);',
				"loader.cts",
			),
		).toEqual(["getBuiltinModule as a value", 'getBuiltinModule("module")', "require as a value"]);
		expect(
			findClientOnlyReactImports(
				"export type Inspect = ({ getBuiltinModule }: typeof process) => void; declare function f(...require: unknown[]): void; export const version = 1;",
				"loader.mts",
			),
		).toEqual([]);
		expect(
			findClientOnlyReactImports(
				'if (process.platform === "win32") { module.exports = () => 1; return; } module.exports = () => 2;',
				"feature.js",
				"cjs",
			),
		).toEqual([]);
		expect(
			findClientOnlyReactImports(
				'export { getBuiltinModule as builtin } from "node:process"; const { getBuiltinModule } = process; export const m = globalThis.process.getBuiltinModule("module"); export const g = process.getBuiltinModule;',
				"loader.mts",
			),
		).toEqual([
			'export getBuiltinModule from "node:process"',
			"getBuiltinModule as a value",
			'getBuiltinModule("module")',
			"getBuiltinModule as a value",
		]);
		expect(
			findClientOnlyReactImports(
				'import type { getBuiltinModule } from "node:process"; export type Get = typeof getBuiltinModule; declare function require(id: string): unknown; export const version = 1;',
				"loader.mts",
			),
		).toEqual([]);
		expect(
			findClientOnlyReactImports(
				"export type Load = (require: unknown) => void; declare const require: unknown; declare function f(require: unknown): void; export interface I { new (require: unknown): I; (require: unknown): void; m(require: unknown): void } export const version = 1;",
				"loader.mts",
			),
		).toEqual([]);
		expect(
			findClientOnlyReactImports(
				'const req = require; module.exports = req("react");',
				"context.cjs",
			),
		).toEqual(["require as a value"]);
	});

	it("keeps a type annotation and a type-only star re-export in a module the transform skips", () => {
		expect(
			findClientOnlyReactImports(
				'import React from "react"; export type * from "react"; export const wrap = (x: React.ReactNode, y: typeof React) => React.createElement(React.Fragment, null, x);',
				"wrap.mts",
			),
		).toEqual([]);
	});

	it("keeps a name that only looks like the namespace, and a JSX member that the server build has", () => {
		expect(
			findClientOnlyReactImports(
				'import * as React from "react"; const o = { React: 1 }; o.React; class C { React() {} } export const A = () => <React.Fragment />;',
				"module.tsx",
			),
		).toEqual([]);
	});

	it("checks a server component that renders JSX", () => {
		expect(
			findClientOnlyReactImports(
				'import { createContext } from "react"; export const C = createContext(null); export const Heading = () => <h1 />;',
				"heading.tsx",
			),
		).toEqual(["createContext"]);
	});

	it("fails on a module that does not parse, so the check never skips it", () => {
		expect(() =>
			findClientOnlyReactImports('import { createContext } from "react"; <h1 />;', "module.ts"),
		).toThrow("module.ts does not parse");
	});

	it("ignores a type import and another package", () => {
		expect(
			findClientOnlyReactImports(
				'import { type Context } from "react"; import type { Ref } from "react"; import { createPortal } from "react-dom";',
				"module.ts",
			),
		).toEqual([]);
	});
});

describe("preserveUseClient", () => {
	const menu = "/r/packages/mantle/src/menu/index.ts";
	const contextCode =
		'import { createContext } from "react";\nexport const C = createContext(false);';
	const handlerCode = "export const Close = () => <button onClick={() => {}} />;";

	/** Parses the menu, the client entry of its bundled `leaf` dependency, and leaf's private module. */
	const parse = ({
		entry = "/r/node_modules/leaf/src/index.ts",
		entryFormat = "es",
		context,
		code,
	}: {
		entry?: string;
		entryFormat?: "es" | "cjs";
		context: string;
		code: string;
	}) => {
		const dir = mkdtempSync(path.join(os.tmpdir(), "preserve-use-client-"));
		onTestFinished(() => rmSync(dir, { recursive: true }));
		const serverExportsFile = path.join(dir, "server-exports.json");
		writeFileSync(serverExportsFile, "{}\n");
		const plugin = preserveUseClient({
			serverEntries: [],
			browserOnlyExports: [],
			serverExportsFile,
		});
		const modules = [
			{ id: menu, code: 'export { Menu } from "leaf";', importedIds: [entry] },
			{
				id: entry,
				code: '"use client";\nimport { C } from "./context";\nexport const Menu = () => C;',
				importedIds: [context],
			},
			{ id: context, code, importedIds: [] },
		];
		for (const module of modules) {
			plugin.moduleParsed({
				...module,
				isEntry: module.id === menu,
				inputFormat: module.id === entry ? entryFormat : "es",
			});
		}
		return { plugin, entry, moduleIds: modules.map(({ id }) => id) };
	};

	/** Checks a bundle in which the entry chunk loads leaf's client chunk, plus the given edges to leaf's private chunk. */
	const generate = (
		module: { context: string; code: string; entry?: string; entryFormat?: "es" | "cjs" },
		edges: { imports?: string[]; dynamicImports?: string[]; entryModuleIds?: string[] } = {},
	) => {
		const { plugin, entry, moduleIds } = parse(module);
		plugin.generateBundle.call({ getModuleIds: () => moduleIds }, undefined, {
			"menu.js": {
				type: "chunk",
				isEntry: true,
				code: 'export{Menu}from"./leaf.js";',
				imports: ["leaf.js", ...(edges.imports ?? [])],
				dynamicImports: edges.dynamicImports ?? [],
				exports: ["Menu"],
				moduleIds: [menu, ...(edges.entryModuleIds ?? [])],
			},
			"leaf.js": {
				type: "chunk",
				code: '"use client";\nimport"./context.js";',
				imports: ["context.js"],
				moduleIds: edges.entryModuleIds == null ? [entry] : [],
			},
			"context.js": { type: "chunk", code: "", imports: [], moduleIds: [module.context] },
		});
	};

	const tsContext = { context: "/r/node_modules/leaf/src/context.ts", code: contextCode };
	const jsContext = { context: "/r/node_modules/leaf/src/context.js", code: contextCode };
	const handler = { context: "/r/node_modules/leaf/src/close.tsx", code: handlerCode };

	it("passes a dependency's private context and handler that only its client entry loads", () => {
		for (const module of [tsContext, jsContext, handler]) {
			expect(() => generate(module)).not.toThrow();
		}
	});

	it("fails on a dependency's private context that a server chunk imports or loads lazily", () => {
		expect(() => generate(tsContext, { imports: ["context.js"] })).toThrow(
			`${tsContext.context}: createContext`,
		);
		expect(() => generate(tsContext, { dynamicImports: ["context.js"] })).toThrow(
			`${tsContext.context}: createContext`,
		);
		expect(() => generate(jsContext, { imports: ["context.js"] })).toThrow(
			`${jsContext.context}: createContext`,
		);
	});

	it("fails on a dependency's private handler that a server chunk imports", () => {
		expect(() => generate(handler, { imports: ["context.js"] })).toThrow(
			`${handler.context}: onClick`,
		);
	});

	it("fails when server code loads a dependency's client entry that cannot keep its boundary", () => {
		for (const entry of [
			"/r/node_modules/leaf/index.mts",
			"/r/node_modules/leaf/src/index.cts",
			"/home/dev/src/project/node_modules/leaf/dist/button.ts",
		]) {
			expect(() => generate({ ...tsContext, entry })).toThrow(`${entry}: "use client"`);
		}
		expect(() => generate({ ...tsContext, entryFormat: "cjs" })).toThrow(
			'/r/node_modules/leaf/src/index.ts: "use client"',
		);
	});

	it("fails when rolldown leaves a server-loaded client entry out of every chunk", () => {
		const entry = "/r/node_modules/leaf/index.js";
		// Why: the entry only re-exports the component, so rolldown puts the component's module in the server chunk.
		expect(() =>
			generate({ ...tsContext, entry }, { entryModuleIds: [tsContext.context] }),
		).toThrow(`${entry}: "use client"`);
	});
});

describe("findInlineHandlers", () => {
	it("finds a handler written in place as a JSX attribute or an object key", () => {
		expect(
			findInlineHandlers(
				'<label onMouseDown={(event) => {}} onFocus={async () => {}} />; jsx("a", { onClick: function () {} });',
			),
		).toEqual(["onMouseDown", "onFocus", "onClick"]);
	});

	it("finds a handler with a nested parameter default or a method body", () => {
		expect(
			findInlineHandlers(
				'const a = "/*"; <b onClick={(event = getEvent()) => {}} />; const z = "*/"; jsx("a", { onKeyDown(event) {} });',
			),
		).toEqual(["onClick", "onKeyDown"]);
	});

	it("passes handler text inside a string or a trailing comment", () => {
		expect(
			findInlineHandlers(
				'<p title="onClick={() => {}}">{"onClick: () => {}"}</p>; const x = 1; // onClick: () => {}',
			),
		).toEqual([]);
	});

	it("passes a forwarded handler and a handler in a JSDoc example", () => {
		expect(
			findInlineHandlers(
				"/**\n * <Sheet.Root onOpenChange={() => onClose()}>\n */\n<label {...props} onMouseDown={onMouseDown} />",
			),
		).toEqual([]);
	});
});
