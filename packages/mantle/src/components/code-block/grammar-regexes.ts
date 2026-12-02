import type { LanguageRegistration } from "@shikijs/core";
import { defaultJavaScriptRegexConstructor } from "@shikijs/engine-javascript";

/**
 * An Oniguruma construct that the ES2018 regex target matches differently: a `print` or `graph` class, which it
 * matches as ASCII only, or a case flag, such as `(?i:script)\b`, which it applies to the whole regex.
 */
const CHANGES_IN_ES2018 = /\\[pP]\{\^?\s*(?:print|graph)|\[:\^?(?:print|graph):\]|\(\?[a-z-]*i/i;

/**
 * Translates one Oniguruma pattern of a grammar to a JavaScript regex.
 *
 * Why ES2018: its regexes use the `u` flag, not `v`. WebKit compiles the large `v` regexes of a grammar
 * slowly: the first 64 lines of a TypeScript block took 1,287 ms in WebKit with `v` and 153 ms with `u`.
 * Why not for each pattern: ES2018 matches some patterns differently. A YAML comment with `…` was not a
 * comment, and `\b` after `(?i:script)` took the Kelvin sign `K` as a letter. These keep the default.
 *
 * @example
 * translatePattern("\\b(?:const|let)\\b"); // a RegExp with the flags "dgu"
 */
function translatePattern(pattern: string): RegExp {
	return defaultJavaScriptRegexConstructor(pattern, {
		target: CHANGES_IN_ES2018.test(pattern) ? "auto" : "ES2018",
	});
}

/**
 * Whether the build can translate `pattern` for each browser. Why not an `"auto"` pattern: that target
 * reads the regex features of the runtime that translates, and the build's Node can have features that
 * a browser does not, such as scoped modifiers.
 */
function canPrecompile(pattern: string): boolean {
	return !CHANGES_IN_ES2018.test(pattern);
}

/** The flags of most translated patterns. A table entry with these flags is the source alone. */
const COMMON_FLAGS = "dgu";

/**
 * One entry of a precompiled table: the source of the regex when its flags are
 * `COMMON_FLAGS`, its source and flags, or 0 when the pattern must translate at
 * runtime (an emulated regex, or a pattern that does not translate).
 */
type TableEntry = string | readonly [source: string, flags: string] | 0;

/** The keys of a TextMate rule that hold a pattern. */
const PATTERN_KEYS = new Set(["match", "begin", "end", "while"]);

/**
 * Each distinct pattern of `registrations`, in the order of a depth-first walk.
 * The build and the runtime walk the same registrations, so a table entry needs no copy of its pattern.
 */
function grammarPatterns(registrations: readonly LanguageRegistration[]): string[] {
	const patterns = new Set<string>();
	// Why: a registration list can hold one grammar object more than once, such as Ruby's embedded grammars.
	const seen = new WeakSet<object>();
	const visit = (value: unknown) => {
		if (typeof value !== "object" || value == null || seen.has(value)) {
			return;
		}
		seen.add(value);
		for (const [key, child] of Object.entries(value)) {
			if (typeof child === "string") {
				if (PATTERN_KEYS.has(key)) {
					patterns.add(child);
				}
			} else {
				visit(child);
			}
		}
	};
	visit(registrations);
	return [...patterns];
}

/**
 * The 32-bit FNV-1a hash of `patterns`. A table holds the hash of the patterns
 * it was built from, so a grammar of another Shiki version gets no wrong regex.
 */
function hashPatterns(patterns: readonly string[]): number {
	let hash = 0x81_1c_9d_c5;
	for (const pattern of patterns) {
		// Why the length first: `["ab", "c"]` and `["a", "bc"]` must not hash the same, and any character can be in a pattern.
		hash = Math.imul(hash ^ pattern.length, 0x01_00_01_93);
		for (let index = 0; index < pattern.length; index += 1) {
			hash = Math.imul(hash ^ pattern.charCodeAt(index), 0x01_00_01_93);
		}
	}
	return hash >>> 0;
}

/**
 * Translates each pattern of `registrations` and returns the table as JSON: the
 * hash of the patterns, then one `TableEntry` for each pattern. The build runs
 * it, so the browser skips the translation of each pattern that the table holds.
 *
 * @example
 * precompileRegexes(await loadGrammar("json")); // a JSON array: a hash, then one entry for each pattern
 */
function precompileRegexes(registrations: readonly LanguageRegistration[]): string {
	const patterns = grammarPatterns(registrations);
	const entries = patterns.map((pattern): TableEntry => {
		if (!canPrecompile(pattern)) {
			return 0;
		}
		let regex: RegExp;
		try {
			regex = translatePattern(pattern);
		} catch {
			return 0;
		}
		if (regex.constructor !== RegExp) {
			return 0;
		}
		return regex.flags === COMMON_FLAGS ? regex.source : [regex.source, regex.flags];
	});
	return JSON.stringify([hashPatterns(patterns), ...entries]);
}

/**
 * Reads a table from `precompileRegexes` into `into`: the source and flags of
 * each pattern that the table holds. Reads nothing when the table was built
 * from other patterns.
 *
 * @example
 * const regexes = new Map();
 * readPrecompiledRegexes(registrations, table, regexes);
 * regexes.get("\\b(?:const|let)\\b"); // ["\\b(?:const|let)\\b", "dgu"]
 */
function readPrecompiledRegexes(
	registrations: readonly LanguageRegistration[],
	table: string,
	into: Map<string, readonly [source: string, flags: string]>,
): void {
	const patterns = grammarPatterns(registrations);
	const parsed: unknown = JSON.parse(table);
	if (
		!Array.isArray(parsed) ||
		parsed.length !== patterns.length + 1 ||
		parsed[0] !== hashPatterns(patterns)
	) {
		return;
	}
	for (const [index, pattern] of patterns.entries()) {
		const entry: unknown = parsed[index + 1];
		if (typeof entry === "string") {
			into.set(pattern, [entry, COMMON_FLAGS]);
		} else if (Array.isArray(entry)) {
			const [source, flags]: unknown[] = entry;
			if (typeof source === "string" && typeof flags === "string") {
				into.set(pattern, [source, flags]);
			}
		}
	}
}

export {
	//,
	precompileRegexes,
	readPrecompiledRegexes,
	translatePattern,
};
