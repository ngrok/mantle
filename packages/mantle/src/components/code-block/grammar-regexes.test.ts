import { describe, expect, test } from "vitest";
import { precompileRegexes, readPrecompiledRegexes, translatePattern } from "./grammar-regexes.js";
import { loadGrammar } from "./grammars.js";
import { loadPrecompiledRegexes } from "./precompiled-regexes.js";

describe("precompileRegexes", () => {
	test.each(["typescript", "yaml", "bash"] as const)(
		"each %s entry of the built table is the regex that the pattern translates to at runtime",
		async (grammar) => {
			// Why `loadPrecompiledRegexes`: Vitest runs the build plugin, so this is the table that the dist ships.
			const [registrations, regexes] = await Promise.all([
				loadGrammar(grammar),
				loadPrecompiledRegexes(grammar),
			]);
			expect(regexes).toBeTypeOf("string");
			const read = new Map<string, readonly [string, string]>();
			readPrecompiledRegexes(registrations, regexes ?? "", read);
			// Why a floor: an empty table also passes the comparison below.
			expect(read.size).toBeGreaterThan(30);
			const translated = [...read.keys()].map((pattern) => {
				const regex = translatePattern(pattern);
				return [pattern, [regex.source, regex.flags]];
			});
			expect([...read]).toEqual(translated);
		},
	);

	test("reads nothing from a table of other patterns", async () => {
		const yaml = await loadGrammar("yaml");
		const json = await loadGrammar("json");
		const read = new Map<string, readonly [string, string]>();
		readPrecompiledRegexes(json, precompileRegexes(yaml), read);
		expect(read.size).toBe(0);
	});
});
