import { describe, expect, test } from "vitest";
import { escapeHtml, escapeHtmlAsReact } from "./escape-html.js";

describe("escapeHtml", () => {
	test("given empty string, returns empty string", () => {
		expect(escapeHtml("")).toBe("");
	});

	test("given a string with all special characters, returns the escaped string", () => {
		expect(escapeHtml("& < > \" '")).toBe("&amp; &lt; &gt; &quot; &#39;");
	});

	test("given a string with no special characters, returns the string", () => {
		expect(escapeHtml("Hello World")).toBe("Hello World");
	});

	test("given a string with special characters, returns the escaped string", () => {
		expect(escapeHtml('<div>Hello & "world"</div>')).toBe(
			"&lt;div&gt;Hello &amp; &quot;world&quot;&lt;/div&gt;",
		);
	});

	test("given plain text before the first special character, keeps the prefix", () => {
		expect(escapeHtml("Hello <b>world</b> & more")).toBe(
			"Hello &lt;b&gt;world&lt;/b&gt; &amp; more",
		);
	});

	test("given plain text before the first special character, preserves that prefix", () => {
		expect(escapeHtml('const a = "x"')).toBe("const a = &quot;x&quot;");
		expect(escapeHtml("a&b")).toBe("a&amp;b");
		expect(escapeHtml("trailing &")).toBe("trailing &amp;");
	});

	test("given an existing entity, escapes its ampersand (double escaping is intentional)", () => {
		expect(escapeHtml("&amp;")).toBe("&amp;amp;");
	});
});

describe("escapeHtmlAsReact", () => {
	test("escapes as React's server HTML does, with `&#x27;` for an apostrophe", () => {
		expect(escapeHtmlAsReact(`a&b<c>d"e'f`)).toBe("a&amp;b&lt;c&gt;d&quot;e&#x27;f");
	});
});
