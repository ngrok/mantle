import { describe, expect, it } from "vitest";

import { guardInvariantMessages } from "./invariant-dev-messages.ts";

const guard = (source: string) => guardInvariantMessages(source, "a.tsx")?.code ?? null;

const GUARD = 'globalThis.process.env.NODE_ENV !== "production"';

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

	it("guards a module with a same-named property key, type query, or local `process`", () => {
		const source = [
			'import invariant from "tiny-invariant";',
			"export const flags = { invariant: true };",
			"type Check = typeof invariant;",
			'export const run = (process: () => void) => { invariant(true, "ok"); process(); };',
		].join("\n");

		expect(guard(source)).toContain(`invariant(true, ${GUARD} ? ("ok") : void 0)`);
	});

	it("keeps a production message that a hand-written condition chooses", () => {
		const source = [
			'import invariant from "tiny-invariant";',
			'invariant(ok, process.env.NODE_ENV !== "production" ? "dev" : "prod");',
		].join("\n");

		expect(guard(source)).toContain(`${GUARD} ? (process.env.NODE_ENV`);
	});

	it("leaves a module whose import a parameter shadows, a spread call, and another library", () => {
		const shadowed = [
			'import invariant from "tiny-invariant";',
			'invariant(ok, "kept");',
			'const check = (invariant: (ok: boolean, why: string) => void) => invariant(ok, "argument");',
		].join("\n");
		const spread = ['import invariant from "tiny-invariant";', "invariant(...args);"].join("\n");
		const other = ['import invariant from "other-invariant";', 'invariant(ok, "m");'].join("\n");

		expect([guard(shadowed), guard(spread), guard(other)]).toEqual([null, null, null]);
	});
});
