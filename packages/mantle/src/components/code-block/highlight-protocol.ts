import type { LanguageRegistration } from "@shikijs/core";
import type { GrammarId } from "./grammars.js";
import type { HtmlLineResult } from "./line-html.js";
import type { SupportedLanguage } from "./supported-languages.js";

/**
 * A message to the highlight worker. `id` names one block's stream for one grammar. A `grammar`
 * message comes before the first `highlight` message of its grammar. A `regexes` message comes after its
 * `grammar` message, with no table when the build made none, and no highlight waits for it.
 */
type HighlightRequest =
	| { type: "grammar"; grammar: GrammarId; registrations: LanguageRegistration[] }
	| { type: "regexes"; grammar: GrammarId; table: string | undefined }
	| {
			type: "highlight";
			id: number;
			/**
			 * The first characters of the code that the last request of `id` sent.
			 * The code is those characters, then `code`. Why: a streamed block only
			 * grows, so each request sends only its new text.
			 */
			keep: number;
			code: string;
			grammar: GrammarId;
			/** Set when the code is final: the reply carries its fold ranges, as this language. */
			foldLanguage?: SupportedLanguage | undefined;
	  }
	| { type: "dispose"; id: number };

/**
 * A message from the highlight worker. A `partial` reply holds only the
 * first lines of a long block, and the reply for the whole request follows.
 */
type HighlightResponse =
	| ({ type: "lines"; id: number; partial?: true | undefined } & HtmlLineResult)
	| { type: "error"; id: number; message: string };

export type {
	//,
	HighlightRequest,
	HighlightResponse,
};
