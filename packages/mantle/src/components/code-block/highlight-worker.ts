/**
 * The module worker that highlights streamed code off the main thread.
 * `use-code-block-stream.tsx` starts it and sends each grammar before the
 * first block of that grammar. Each highlight message carries the text that
 * changed after the block's last request, and the reply carries only the
 * lines that changed.
 */

import type { LanguageRegistration } from "@shikijs/core";
import type { GrammarId } from "./grammars.js";
import type { HighlightRequest, HighlightResponse } from "./highlight-protocol.js";
import { withHtmlLines, type HtmlLineResult } from "./line-html.js";
import {
	addPrecompiledRegexes,
	registerGrammar,
	tokenizeChangedLines,
	type LineTokenizerState,
} from "./line-tokenizer.js";

const states = new Map<number, LineTokenizerState>();
/** The code of each block's last request. */
const codes = new Map<number, string>();
const grammars = new Map<GrammarId, Promise<void>>();
/** Each grammar's registrations until its table comes. Why: the table maps patterns in the order of a walk of them. */
const waitingForTable = new Map<GrammarId, LanguageRegistration[]>();

// Why no `self`: the global `addEventListener` and `postMessage` are the worker scope's.
addEventListener("message", (event: MessageEvent<HighlightRequest>) => {
	const request = event.data;
	if (request.type === "grammar") {
		waitingForTable.set(request.grammar, request.registrations);
		grammars.set(request.grammar, registerGrammar(request.registrations));
		return;
	}
	if (request.type === "regexes") {
		const registrations = waitingForTable.get(request.grammar);
		waitingForTable.delete(request.grammar);
		if (registrations !== undefined && request.table !== undefined) {
			addPrecompiledRegexes(registrations, request.table);
		}
		return;
	}
	if (request.type === "dispose") {
		states.delete(request.id);
		codes.delete(request.id);
		return;
	}
	const code = (codes.get(request.id) ?? "").slice(0, request.keep) + request.code;
	codes.set(request.id, code);
	let state = states.get(request.id);
	if (state == null) {
		state = { lines: [], endStates: [] };
		states.set(request.id, state);
	}
	const blockState = state;
	void highlight(request.id, async () => {
		await (grammars.get(request.grammar) ??
			Promise.reject(new Error(`No grammar for ${request.grammar}.`)));
		// Why a first screen: the first pass of a grammar compiles each pattern that it meets, and
		// that compile is most of a long block's time. The lines that a reader sees first must not wait for it.
		const screenEnd = blockState.lines.length === 0 ? nthLineEnd(code, firstScreenLines) : -1;
		if (screenEnd !== -1) {
			postMessage({
				type: "lines",
				id: request.id,
				partial: true,
				// Why no line that grows: the first screen ends at a line break of a longer code.
				...withHtmlLines(
					await tokenizeChangedLines({
						state: blockState,
						code: code.slice(0, screenEnd),
						grammar: request.grammar,
					}),
					{ lastLineGrows: false },
				),
			} satisfies HighlightResponse);
		}
		return withHtmlLines(
			await tokenizeChangedLines({
				state: blockState,
				code,
				grammar: request.grammar,
				foldLanguage: request.foldLanguage,
				// Why not after a first screen: its last line is already finished.
				resendFinishedLine: screenEnd === -1,
			}),
			{ lastLineGrows: true },
		);
	});
});

/**
 * The lines of a long block's first reply: about one screen. Why 64: it is
 * `LINE_GROUP_SIZE` in `code-block.tsx`, so the full reply keeps the first
 * group's lines, and that group does not render again.
 */
const firstScreenLines = 64;

/**
 * The index of the line break that ends line `count` of `code`, or -1 when
 * the code has no more than twice that many lines. Why twice: a short block
 * colors in one reply as fast as in two.
 */
function nthLineEnd(code: string, count: number): number {
	const ends: number[] = [];
	let end = -1;
	while (ends.length < count * 2) {
		end = code.indexOf("\n", end + 1);
		if (end === -1) {
			return -1;
		}
		ends.push(end);
	}
	return ends[count - 1] ?? -1;
}

/** Posts the changed lines of one block, or the error that stopped them. */
async function highlight(id: number, tokenize: () => Promise<HtmlLineResult>) {
	try {
		postMessage({ type: "lines", id, ...(await tokenize()) } satisfies HighlightResponse);
	} catch (error) {
		postMessage({
			type: "error",
			id,
			message: error instanceof Error ? error.message : String(error),
		} satisfies HighlightResponse);
	}
}
