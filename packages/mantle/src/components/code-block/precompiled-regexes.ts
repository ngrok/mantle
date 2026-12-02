import type { GrammarId } from "./grammars.js";

/**
 * Loads the table of precompiled regexes for `grammar`, as JSON text from
 * `precompileRegexes`, or `undefined` when there is no table.
 *
 * In source there is no table: the tokenizer translates each pattern when it
 * first meets one. The build replaces this module (see
 * `scripts/precompile-grammar-regexes.ts`) with one lazy chunk for each
 * grammar's table, so the browser skips most of that translation.
 *
 * @example
 * await loadPrecompiledRegexes("yaml"); // undefined in source, a JSON array after the build
 */
async function loadPrecompiledRegexes(_grammar: GrammarId): Promise<string | undefined> {
	return undefined;
}

export {
	//,
	loadPrecompiledRegexes,
};
