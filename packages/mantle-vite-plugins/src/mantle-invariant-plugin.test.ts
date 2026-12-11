import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { describe, expect, it, vi } from "vitest";

import {
	guardInvariantMessages,
	mantleInvariantPlugin,
	mantleSourceInvariantPlugin,
} from "./mantle-invariant-plugin.js";

const guard = (source: string) => guardInvariantMessages(source, "a.tsx")?.code ?? null;

const GUARD = 'process.env.NODE_ENV !== "production"';

describe("guardInvariantMessages", () => {
	it("guards a message, a message function, and both spellings of the default import", () => {
		const source = [
			'import assert from "tiny-invariant";',
			'import { default as check } from "tiny-invariant";',
			'assert(ok, "Needs a Root.");',
			"assert(ok, () => `Got ${n}.`);",
			'check(ok, "named");',
			"assert(ok);",
		].join("\n");

		expect(guard(source)).toBe(
			[
				'import assert from "tiny-invariant";',
				'import { default as check } from "tiny-invariant";',
				`assert(ok, ${GUARD} ? ("Needs a Root.") : void 0);`,
				`assert(ok, ${GUARD} ? (() => \`Got \${n}.\`) : void 0);`,
				`check(ok, ${GUARD} ? ("named") : void 0);`,
				"assert(ok);",
			].join("\n"),
		);
	});

	it("guards a module with a same-named property key or type query", () => {
		const source = [
			'import invariant from "tiny-invariant";',
			"export const flags = { invariant: true };",
			"type Check = typeof invariant;",
			'invariant(ok, "ok");',
		].join("\n");

		expect(guard(source)).toContain(`invariant(ok, ${GUARD} ? ("ok") : void 0)`);
	});

	it("wraps only a string, a plain template, or a function, and leaves any other message", () => {
		const kept = [
			"invariant(ok, useFieldError());",
			"invariant(ok, error.message);",
			"invariant(ok, `Got ${n}.`);",
			"invariant(ok, String(query));",
			"invariant(ok, (function () { return describe(n); })());",
			'invariant(ok, (delete cache.key, "cleared"));',
			"invariant(ok, message);",
			'invariant(ok, process.env.NODE_ENV !== "production" ? "dev" : "prod");',
		];
		const source = [
			'import invariant from "tiny-invariant";',
			...kept,
			"invariant(ok, `plain`);",
			"invariant(ok, () => describe(n));",
			"invariant(ok, function () { return describe(n); });",
		].join("\n");

		expect(guard(source)).toBe(
			[
				'import invariant from "tiny-invariant";',
				...kept,
				`invariant(ok, ${GUARD} ? (\`plain\`) : void 0);`,
				`invariant(ok, ${GUARD} ? (() => describe(n)) : void 0);`,
				`invariant(ok, ${GUARD} ? (function () { return describe(n); }) : void 0);`,
			].join("\n"),
		);
	});

	it("also wraps a template with substitutions and an identifier when told the source is trusted", () => {
		const source = [
			'import invariant from "tiny-invariant";',
			"invariant(ok, `${part} must be rendered inside Tabs.Root.`);",
			"invariant(ok, message);",
			"invariant(ok, describe(n));",
		].join("\n");

		expect(guardInvariantMessages(source, "a.tsx", { trustSubstitutions: true })?.code).toBe(
			[
				'import invariant from "tiny-invariant";',
				`invariant(ok, ${GUARD} ? (\`\${part} must be rendered inside Tabs.Root.\`) : void 0);`,
				`invariant(ok, ${GUARD} ? (message) : void 0);`,
				"invariant(ok, describe(n));",
			].join("\n"),
		);
	});

	it("keeps a leading JSX pragma first, and only reads names in trusted templates", () => {
		const source = [
			"/** @jsxImportSource preact */",
			'import invariant from "tiny-invariant";',
			'invariant(ok, "a");',
		].join("\n");

		expect(guard(source)).toBe(
			[
				"/** @jsxImportSource preact */",
				'import invariant from "tiny-invariant";',
				`invariant(ok, ${GUARD} ? ("a") : void 0);`,
			].join("\n"),
		);

		const trusted = [
			'import invariant from "tiny-invariant";',
			"invariant(ok, `Got ${String(value)}.`);",
		].join("\n");
		expect(guardInvariantMessages(trusted, "a.tsx", { trustSubstitutions: true })).toBeNull();
	});

	it("leaves a module that shadows the import or `process`, a spread call, and another library", () => {
		const shadowed = [
			'import invariant from "tiny-invariant";',
			'invariant(ok, "kept");',
			'const check = (invariant: (ok: boolean, why: string) => void) => invariant(ok, "argument");',
		].join("\n");
		const localProcess = [
			'import invariant from "tiny-invariant";',
			'export const run = (process: () => void) => { invariant(true, "ok"); process(); };',
		].join("\n");
		const importEquals = [
			'import check from "tiny-invariant";',
			'check(true, "outer");',
			'export namespace Local { import check = Values.field; export const value = check(true, "wanted"); }',
		].join("\n");
		const importedProcess = ['import process from "tiny-invariant";', 'process(true, "ok");'].join(
			"\n",
		);
		const enumProcess = [
			'import inv from "tiny-invariant";',
			'export enum E { process = 0, value = (inv(true, "ok"), 1) }',
		].join("\n");
		const quotedEnumProcess = [
			'import inv from "tiny-invariant";',
			'export enum Job { "process" = 0, done = (inv(true, "step"), 1) }',
		].join("\n");
		const templateEnumProcess = [
			'import inv from "tiny-invariant";',
			'export enum Job { [`process`] = 0, done = (inv(true, "step"), 1) }',
		].join("\n");
		const namespaceProcess = [
			'import inv from "tiny-invariant";',
			'export namespace A.process { export const value = (inv(true, "ok"), 1); }',
		].join("\n");
		const ambient = [
			'import assert from "tiny-invariant";',
			"export type Check = typeof assert;",
			'export namespace Host { declare function assert(ok: boolean, message: string): string; export const read = () => assert(true, "wanted"); }',
		].join("\n");
		const spread = ['import invariant from "tiny-invariant";', "invariant(...args);"].join("\n");
		const other = ['import invariant from "other-invariant";', 'invariant(ok, "m");'].join("\n");

		expect(
			[
				shadowed,
				localProcess,
				importedProcess,
				enumProcess,
				quotedEnumProcess,
				templateEnumProcess,
				namespaceProcess,
				importEquals,
				ambient,
				spread,
				other,
			].map((source) => guard(source)),
		).toEqual([null, null, null, null, null, null, null, null, null, null, null]);
	});
});

describe("mantleInvariantPlugin", () => {
	const bundle = async (nodeEnv: string, { library = false } = {}) => {
		// Why stub: Vite reads `NODE_ENV` before the mode, and Vitest sets it to `test`.
		vi.stubEnv("NODE_ENV", nodeEnv);
		const root = await realpath(await mkdtemp(path.join(tmpdir(), "mantle-invariant-")));
		await writeFile(
			path.join(root, "entry.ts"),
			'import invariant from "tiny-invariant";\nexport const check = (ok: boolean) => invariant(ok, "app-sentinel");\n',
		);
		try {
			const result = await build({
				root,
				configFile: false,
				envDir: false,
				logLevel: "silent",
				plugins: [mantleInvariantPlugin()],
				build: {
					write: false,
					lib: library ? { entry: path.join(root, "entry.ts"), formats: ["es"] } : false,
					rolldownOptions: {
						input: path.join(root, "entry.ts"),
						external: ["tiny-invariant"],
						preserveEntrySignatures: "strict",
					},
				},
			});
			const outputs = Array.isArray(result) ? result : [result];
			return outputs
				.flatMap((output) => ("output" in output ? output.output : []))
				.map((file) => (file.type === "chunk" ? file.code : ""))
				.join("");
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	};

	it("drops an app's message from a production build and keeps it in a development build", async () => {
		expect(await bundle("production")).not.toContain("app-sentinel");
		expect(await bundle("development")).toContain("app-sentinel");
	});

	it("trusts substitutions only in mantle source, whatever the query", () => {
		const { transform } = mantleSourceInvariantPlugin() as unknown as {
			transform: { handler: (code: string, id: string) => { code: string } | null };
		};
		const source = 'import inv from "tiny-invariant";\ninv(ok, `read ${state.title}`);';

		expect(transform.handler(source, "/repo/packages/mantle/src/a.tsx")).not.toBeNull();
		expect(
			transform.handler(source, "/repo/apps/www/app/route.ts?from=/repo/packages/mantle/src/a.ts"),
		).toBeNull();
	});

	it("leaves a library build as written, since it can run with no `process`", async () => {
		const code = await bundle("production", { library: true });

		expect(code).toContain("app-sentinel");
		expect(code).not.toContain("process.env");
	});
});
