import { describe, expect, test } from "vitest";
import { precompileRegexes, readPrecompiledRegexes, translatePattern } from "./grammar-regexes.js";
import { loadGrammar } from "./grammars.js";

describe("precompileRegexes", () => {
	test.each(["typescript", "yaml", "bash"] as const)(
		"each %s entry is the regex that the pattern translates to at runtime",
		async (grammar) => {
			const { registrations } = await loadGrammar(grammar);
			const read = new Map<string, readonly [string, string]>();
			readPrecompiledRegexes(registrations, precompileRegexes(registrations), read);
			// Why a floor: an empty table also passes the loop below.
			expect(read.size).toBeGreaterThan(30);
			const translated = [...read.keys()].map((pattern) => {
				const regex = translatePattern(pattern);
				return [pattern, [regex.source, regex.flags]];
			});
			expect([...read]).toEqual(translated);
		},
	);

	test("reads nothing from a table of other patterns", async () => {
		const { registrations: yaml } = await loadGrammar("yaml");
		const { registrations: json } = await loadGrammar("json");
		const read = new Map<string, readonly [string, string]>();
		readPrecompiledRegexes(json, precompileRegexes(yaml), read);
		expect(read.size).toBe(0);
	});
});
