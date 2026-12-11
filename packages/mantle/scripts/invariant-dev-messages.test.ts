import { describe, expect, it } from "vitest";

import { guardInvariantMessages } from "./invariant-dev-messages.ts";

const guard = (source: string) => guardInvariantMessages(source, "a.tsx")?.code ?? null;

describe("guardInvariantMessages", () => {
	it("guards a message, a message function, and a renamed import, and leaves a call with no message", () => {
		const source = [
			'import assert from "tiny-invariant";',
			'assert(ok, "Needs a Root.");',
			"assert(ok, () => `Got ${n}.`);",
			"assert(ok);",
		].join("\n");

		expect(guard(source)).toBe(
			[
				'import assert from "tiny-invariant";',
				'assert(ok, process.env.NODE_ENV !== "production" ? ("Needs a Root.") : undefined);',
				'assert(ok, process.env.NODE_ENV !== "production" ? (() => `Got ${n}.`) : undefined);',
				"assert(ok);",
			].join("\n"),
		);
	});

	it("keeps a message that is already guarded", () => {
		const source = [
			'import invariant from "tiny-invariant";',
			'invariant(ok, process.env.NODE_ENV !== "production" ? ("m") : undefined);',
		].join("\n");

		expect(guard(source)).toBeNull();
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
