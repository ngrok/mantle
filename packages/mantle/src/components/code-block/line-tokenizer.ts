import {
	createCssVariablesTheme,
	createHighlighterCore,
	type GrammarState,
	type HighlighterCore,
	type LanguageRegistration,
} from "@shikijs/core";
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript";
import { computeFoldRanges, foldStrategyFor, type FoldLine } from "./compute-fold-ranges.js";
import { computeJsonFoldRanges } from "./compute-json-fold-ranges.js";
import type { FoldableRange } from "./fold-range-utils.js";
import { mantleShikiThemeName, mantleShikiTokenColors } from "./shiki-theme.js";
import { readPrecompiledRegexes, translatePattern } from "./grammar-regexes.js";
import type { GrammarId } from "./grammars.js";
import type { SupportedLanguage } from "./supported-languages.js";

/**
 * One token of a highlighted line: its text, its color as a CSS value (a
 * `var(--shiki-token-*)` expression), and Shiki's font-style bit flags
 * (1 italic, 2 bold, 4 underline, 8 strikethrough).
 */
type CodeToken = {
	content: string;
	color?: string | undefined;
	fontStyle?: number | undefined;
};

/** One highlighted line: its tokens, in order. */
type CodeLine = readonly CodeToken[];

/**
 * What a tokenizer keeps for one code block between updates: each line's
 * text, and the grammar state at the end of each line.
 */
type LineTokenizerState = {
	lines: string[];
	endStates: (GrammarState | undefined)[];
};

/** The lines that changed since the last update of one block. */
type LineTokenizerResult = {
	/** The index of the first changed line. */
	start: number;
	/** The tokens of each line from `start` to the end. */
	lines: CodeLine[];
	/** The line count of the whole block. */
	lineCount: number;
	/** The fold ranges of the whole block, when the request asked for them. */
	foldableRanges?: FoldableRange[] | undefined;
};

let highlighterPromise: Promise<HighlighterCore> | undefined;

/**
 * The source and flags of each pattern that a grammar's precompiled table holds.
 * Why only text: a `RegExp` compiles when the tokenizer first meets its pattern, as before.
 */
const precompiled = new Map<string, readonly [source: string, flags: string]>();

function getHighlighter(): Promise<HighlighterCore> {
	if (highlighterPromise == null) {
		const theme = createCssVariablesTheme({ name: mantleShikiThemeName });
		// Why after Shiki's own scopes: a more specific scope wins over its group.
		theme.tokenColors = [...(theme.tokenColors ?? []), ...mantleShikiTokenColors];
		// Why the regex engine: it runs a grammar's Oniguruma patterns as JavaScript, with no WebAssembly and no CSP change.
		highlighterPromise = createHighlighterCore({
			themes: [theme],
			engine: createJavaScriptRegexEngine({
				// Why a table first: the build translated these patterns, so the worker skips that work.
				// Why delete the entry: the engine keeps each regex it builds, so the text is no longer needed.
				regexConstructor: (pattern) => {
					const entry = precompiled.get(pattern);
					if (entry == null) {
						return translatePattern(pattern);
					}
					precompiled.delete(pattern);
					return new RegExp(entry[0], entry[1]);
				},
			}),
		});
	}
	return highlighterPromise;
}

/**
 * Adds a grammar and each grammar it embeds, from `loadGrammar`. Highlight a
 * block of the grammar only after this resolves.
 *
 * @example
 * await registerGrammar(await loadGrammar("yaml"));
 */
async function registerGrammar(registrations: LanguageRegistration[]): Promise<void> {
	const highlighter = await getHighlighter();
	await highlighter.loadLanguage(...registrations);
}

/**
 * Highlights the lines of `code` that changed since `state` saw it last, and
 * updates `state`. A finished line keeps its tokens, and the next line starts
 * from the grammar state at its end, so an appended line costs one line of
 * work, not the whole block.
 *
 * The grammar must be registered first, with `registerGrammar`.
 *
 * @example
 * const state = { lines: [], endStates: [] };
 * await tokenizeChangedLines({ state, code: "const a = 1;\nconst b", grammar: "typescript" });
 * // { start: 0, lines: [[…], […]], lineCount: 2 }
 * await tokenizeChangedLines({ state, code: "const a = 1;\nconst b = 2;", grammar: "typescript" });
 * // { start: 1, lines: [[…]], lineCount: 2 }
 */
async function tokenizeChangedLines({
	state,
	code,
	grammar,
	foldLanguage,
	resendFinishedLine = false,
}: {
	state: LineTokenizerState;
	code: string;
	grammar: GrammarId;
	/** When set, the code is final: also compute its fold ranges as this language. */
	foldLanguage?: SupportedLanguage | undefined;
	/**
	 * Whether to send the last line of the previous code again when new lines
	 * follow it. Set it when the previous result left that line growing, so the
	 * caller gets it again as a finished line.
	 */
	resendFinishedLine?: boolean | undefined;
}): Promise<LineTokenizerResult> {
	const highlighter = await getHighlighter();
	const lines = code.split("\n");
	let start = 0;
	while (
		start < lines.length &&
		start < state.lines.length &&
		lines[start] === state.lines[start]
	) {
		start += 1;
	}
	// Why one back at the end: a block that only shrank still reports its last line, so the caller sees the new count.
	start = Math.min(start, Math.max(lines.length - 1, 0));
	// Why: an update that starts with a line break leaves the old last line's text the same, but finishes it.
	if (resendFinishedLine && start === state.lines.length && start > 0 && lines.length > start) {
		start -= 1;
	}
	const changed: CodeLine[] = [];
	for (let index = start; index < lines.length; index += 1) {
		const tokens = highlighter.codeToTokensBase(lines[index] ?? "", {
			lang: grammar,
			theme: mantleShikiThemeName,
			grammarState: index > 0 ? state.endStates[index - 1] : undefined,
		});
		state.endStates[index] = highlighter.getLastGrammarState(tokens);
		changed.push(
			(tokens[0] ?? []).map((token) => ({
				content: token.content,
				color: token.color,
				// Why the floor: Shiki's `NotSet` is -1, which reads as every style bit.
				fontStyle: Math.max(token.fontStyle ?? 0, 0) || undefined,
			})),
		);
	}
	state.lines = lines;
	state.endStates.length = lines.length;
	return {
		start,
		lines: changed,
		lineCount: lines.length,
		foldableRanges:
			foldLanguage == null
				? undefined
				: foldRangesOf(highlighter, { state, grammar, language: foldLanguage }),
	};
}

/** A line with a character that the bracket fold strategy reads. */
const BRACKET = /[{}[\]]/;

/**
 * The fold ranges of a block whose lines `state` holds. Why once and apart
 * from the streamed lines: the fold strategies need each token's scopes,
 * which cost more than its color, so only the final code pays for them.
 * Each line starts from the end state that the color pass kept for the line
 * before, so the pass can skip a line.
 */
function foldRangesOf(
	highlighter: HighlighterCore,
	{
		state,
		grammar,
		language,
	}: { state: LineTokenizerState; grammar: GrammarId; language: SupportedLanguage },
): FoldableRange[] {
	// Why no scope pass for these: JSON keys and indentation need only the text.
	if (language === "json") {
		return computeJsonFoldRanges(state.lines.join("\n"));
	}
	const strategy = foldStrategyFor(language);
	if (strategy === "indentation") {
		return computeFoldRanges({ language, tokens: state.lines.map((content) => [{ content }]) });
	}
	const tokens: FoldLine[] = state.lines.map((line, index) =>
		// Why only the lines with a bracket: the bracket strategy reads nothing else, and each line starts from the
		// end state of the line before, which the color pass kept. Shiki tokenizes a line twice for its scopes, so a
		// 665-line TypeScript block took 196 ms for all its lines and 13 ms for its 190 bracket lines in Node.
		strategy === "bracket" && !BRACKET.test(line)
			? []
			: (highlighter.codeToTokensBase(line, {
					lang: grammar,
					theme: mantleShikiThemeName,
					grammarState: index > 0 ? state.endStates[index - 1] : undefined,
					includeExplanation: "scopeName",
				})[0] ?? []),
	);
	return computeFoldRanges({ language, tokens });
}

/**
 * Adds a grammar's table from `loadPrecompiledRegexes`. Why apart from `registerGrammar`: a grammar must
 * not wait for its table, and a pattern that the tokenizer has not met yet still uses a table that comes later.
 *
 * @example
 * addPrecompiledRegexes(registrations, await loadPrecompiledRegexes("yaml"));
 */
function addPrecompiledRegexes(
	registrations: readonly LanguageRegistration[],
	table: string,
): void {
	readPrecompiledRegexes(registrations, table, precompiled);
}

export {
	//,
	addPrecompiledRegexes,
	registerGrammar,
	tokenizeChangedLines,
};

export type {
	//,
	CodeLine,
	CodeToken,
	LineTokenizerResult,
	LineTokenizerState,
};
