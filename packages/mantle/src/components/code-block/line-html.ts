/**
 * The HTML of a finished highlighted line. The highlight worker writes it, so
 * the main thread gets one string for each finished line, not an object for
 * each token, and `CodeBlock.Code` sets it as the line's HTML.
 */

import { escapeHtmlAsReact } from "./escape-html.js";
import type { CodeLine, LineTokenizerResult } from "./line-tokenizer.js";
import { tokenClassForColor } from "./token-classes.js";

/**
 * A finished highlighted line: its HTML, which holds only escaped text and
 * token classes, and its text, to compare with the code.
 */
type HtmlLine = {
	readonly html: string;
	readonly text: string;
};

/** A line of a highlight result: tokens for the line that can still grow, HTML for a finished line. */
type ResultLine = CodeLine | HtmlLine;

/** A highlight result whose finished lines are HTML. */
type HtmlLineResult = Omit<LineTokenizerResult, "lines"> & { lines: ResultLine[] };

/**
 * The HTML of one highlighted line, or `undefined` when React must render it.
 * Why only text and token classes: an inline style is an attribute that a
 * strict `style-src-attr` blocks, and React sets it through the CSSOM. Why not
 * NUL or CR: the HTML parser drops NUL and reads CR as LF, and a text node
 * keeps both.
 */
function lineHtml(line: CodeLine): string | undefined {
	// Why parts and `join`: a string built with `+=` stays a chain of pieces, and the line keeps it.
	const parts: string[] = [];
	let afterText = false;
	for (let index = 0; index < line.length; index += 1) {
		const token = line[index];
		// Why: `map` skips a hole, and the elements path renders nothing for it.
		if (token === undefined) {
			continue;
		}
		const { content } = token;
		if (
			typeof content !== "string" ||
			(token.fontStyle ?? 0) !== 0 ||
			content.includes("\0") ||
			content.includes("\r")
		) {
			return undefined;
		}
		const tokenClass = token.color == null ? "" : tokenClassForColor(token.color);
		if (tokenClass == null) {
			return undefined;
		}
		if (tokenClass === "") {
			if (content === "") {
				// Why: React renders no node and no comment for empty text.
				continue;
			}
			// Why the comment: React's server HTML splits two text children with it, and hydration expects it.
			if (afterText) {
				parts.push("<!-- -->");
			}
			parts.push(escapeHtmlAsReact(content));
			afterText = true;
		} else {
			parts.push('<span class="', tokenClass, '">', escapeHtmlAsReact(content), "</span>");
			afterText = false;
		}
	}
	return parts.join("");
}

/**
 * Writes each finished line of `result` as HTML. Why not the last line when
 * `lastLineGrows`: a selection in the line that streams keeps its text nodes
 * only while the line renders as elements. A line with no HTML, such as an
 * empty line or one with a font style, keeps its tokens.
 */
function withHtmlLines(
	result: LineTokenizerResult,
	{ lastLineGrows }: { lastLineGrows: boolean },
): HtmlLineResult {
	const { lines } = result;
	const last = result.start + lines.length - 1 === result.lineCount - 1 && lastLineGrows;
	return {
		...result,
		lines: lines.map((line, index) => {
			const html = last && index === lines.length - 1 ? undefined : lineHtml(line);
			return html == null || html === ""
				? line
				: { html, text: line.map((token) => token.content).join("") };
		}),
	};
}

export {
	//,
	lineHtml,
	withHtmlLines,
};

export type {
	//,
	HtmlLine,
	HtmlLineResult,
	ResultLine,
};
