/**
 * Escapes special HTML characters in a string to their corresponding
 * HTML entities, preventing issues like unintended HTML rendering or
 * cross-site scripting (XSS) when injecting raw strings into the DOM
 * using `dangerouslySetInnerHTML`.
 *
 * Characters escaped:
 * - \& => `&amp;`;
 * - \< => `&lt;`;
 * - \> => `&gt;`;
 * - \" => `&quot;`;
 * - \' => `&#39;`;
 *
 * @example
 * ```ts
 * escapeHtml(`<a href="x">Tom & Jerry's</a>`);
 * // => "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;"
 * ```
 */
function escapeHtml(value: string): string {
	return escapeWith(value, "&#39;");
}

/**
 * Escapes text as `escapeHtml` does, with React's entity for `'`. Why: a
 * line of HTML that `CodeBlock` writes must match the bytes of React's
 * server HTML for the same tokens.
 */
function escapeHtmlAsReact(value: string): string {
	return escapeWith(value, "&#x27;");
}

function escapeWith(value: string, apostrophe: string): string {
	// Why parts and `join`: `+=` builds a chain of pieces, and a long token or a line that keeps the result keeps
	// each piece. `join` returns one flat string.
	let parts: string[] | undefined;
	let from = 0;
	for (let i = 0; i < value.length; i++) {
		let entity: string;
		switch (value.charCodeAt(i)) {
			case 38:
				entity = "&amp;";
				break;
			case 60:
				entity = "&lt;";
				break;
			case 62:
				entity = "&gt;";
				break;
			case 34:
				entity = "&quot;";
				break;
			case 39:
				entity = apostrophe;
				break;
			default:
				continue;
		}
		parts ??= [];
		parts.push(value.slice(from, i), entity);
		from = i + 1;
	}
	if (parts == null) {
		return value;
	}
	parts.push(value.slice(from));
	return parts.join("");
}

export {
	//,
	escapeHtml,
	escapeHtmlAsReact,
};
