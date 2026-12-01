import { parse } from "@babel/parser";
import { describe, expect, test } from "vitest";
import { computeJsxFoldRanges } from "./compute-jsx-fold-ranges.js";

describe("computeJsxFoldRanges", () => {
	test("returns no ranges for empty input", () => {
		expect(computeJsxFoldRanges({ code: "", language: "tsx" })).toEqual([]);
	});

	test("folds a multi-line object literal", () => {
		const code = ["const x = {", "  a: 1,", "  b: 2,", "};"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 4 },
		]);
	});

	test("folds a multi-line array literal", () => {
		const code = ["const xs = [", "  1,", "  2,", "];"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 4 },
		]);
	});

	test("folds a function body BlockStatement", () => {
		const code = ["function greet(name) {", "  return name;", "}"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 3 },
		]);
	});

	test("emits nested ranges for nested objects", () => {
		const code = ["const x = {", "  a: {", "    b: 1", "  },", "};"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 5 },
			{ id: "2", startLine: 2, endLine: 4 },
		]);
	});

	test("only keeps the outermost fold when several open on the same line", () => {
		// `{ [` both open on line 1; only the outermost (largest) fold survives.
		const code = ["[{", "  a: 1", "}]"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 3 },
		]);
	});

	test("folds an awaited array in a snippet with no import or export", () => {
		// Why this fixture: as a script, `await [` reads as an index into a variable named `await`.
		const code = [
			"await using resource = null;",
			"await [",
			"  Promise.resolve(42),",
			"][0];",
		].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "2", startLine: 2, endLine: 4 },
		]);
	});

	test("does not fold parenthesized argument lists", () => {
		const code = ["fn(", "  a,", "  b,", ");"].join("\n");
		// Parenthesized expressions aren't in our foldable set, matching VS Code.
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([]);
	});

	test("ignores braces inside string literals", () => {
		const code = ["const x = {", '  s: "{ braces in string }",', "};"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 3 },
		]);
	});

	test("ignores braces inside line comments", () => {
		const code = ["const x = {", "  // { not a real opener", "};"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 3 },
		]);
	});

	describe("JSX elements", () => {
		test("folds a multi-line element", () => {
			const code = ["<Foo>", "  <Bar />", "</Foo>"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("folds a JSX fragment", () => {
			const code = ["<>", "  <Foo />", "</>"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("folds a multi-line self-closing element on its attribute list", () => {
			// Self-closing tags with multi-line attribute lists fold even though
			// VS Code's stock TS folder leaves them alone. This matches what
			// JSX authors expect for long prop lists.
			const code = ["<Foo", "  a={1}", "  b={2}", "/>"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 4 },
			]);
		});

		test("does not fold a single-line self-closing element", () => {
			const code = "<Foo a={1} />";
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([]);
		});

		test("folds a multi-line opening tag for an element with children", () => {
			const code = ["<Foo", '  a="x"', '  b="y"', ">", "  hi", "</Foo>"].join("\n");
			// Both the element body (1→6) and the open tag (1→4) share opener
			// line 1; finalizeFoldRanges keeps the larger span.
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 6 },
			]);
		});

		test("folds member-expression element names", () => {
			const code = ["<Foo.Bar>", "  hello", "</Foo.Bar>"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("emits nested ranges for nested elements", () => {
			const code = ["<Outer>", "  <Inner>", "    text", "  </Inner>", "</Outer>"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
				{ id: "1", startLine: 1, endLine: 5 },
				{ id: "2", startLine: 2, endLine: 4 },
			]);
		});

		test("does not fold an inline element", () => {
			const code = "<p>hello <span>world</span></p>";
			expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([]);
		});

		test("folds JSX inside a function body without duplicating the body fold", () => {
			const code = [
				"function Card() {",
				"  return (",
				"    <div>",
				"      hi",
				"    </div>",
				"  );",
				"}",
			].join("\n");
			const ranges = computeJsxFoldRanges({ code, language: "tsx" });
			expect(ranges).toEqual([
				{ id: "1", startLine: 1, endLine: 7 },
				{ id: "3", startLine: 3, endLine: 5 },
			]);
		});
	});

	describe("template literals", () => {
		test("folds a multi-line template literal", () => {
			const code = ["const x = `hello", "world", "foo`;"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("folds a tagged template literal", () => {
			const code = ["const x = tag`a", "b", "c`;"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("does not fold a single-line template", () => {
			const code = "const x = `hello world`;";
			expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([]);
		});
	});

	describe("TypeScript constructs", () => {
		test("folds a generic arrow function in plain TypeScript mode", () => {
			const code = ["const identity = <T>(value: T) => {", "  return value;", "};"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "typescript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 3 },
			]);
		});

		test("folds an interface body", () => {
			const code = ["interface User {", "  id: string;", "  email: string;", "}"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "typescript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 4 },
			]);
		});

		test("folds a type literal", () => {
			const code = ["type User = {", "  id: string;", "  email: string;", "};"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "typescript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 4 },
			]);
		});

		test("folds a decorated class with a parameter decorator", () => {
			const code = [
				"@Injectable()",
				"class Service {",
				"  constructor(@Inject(TOKEN) private readonly token: string) {",
				"    this.token = token;",
				"  }",
				"}",
			].join("\n");
			expect(computeJsxFoldRanges({ code, language: "typescript" })).toEqual([
				{ id: "2", startLine: 2, endLine: 6 },
				{ id: "3", startLine: 3, endLine: 5 },
			]);
		});

		test("folds an enum declaration", () => {
			const code = ["enum Status {", "  Open,", "  Closed,", "}"].join("\n");
			expect(computeJsxFoldRanges({ code, language: "typescript" })).toEqual([
				{ id: "1", startLine: 1, endLine: 4 },
			]);
		});
	});

	test("folds a class body and method bodies inside it", () => {
		const code = ["class Greeter {", "  greet(name) {", "    return name;", "  }", "}"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([
			{ id: "1", startLine: 1, endLine: 5 },
			{ id: "2", startLine: 2, endLine: 4 },
		]);
	});

	test("returns no ranges when the source does not parse", () => {
		// Why this fixture: Babel cannot recover from a source that ends inside an object.
		const code = ["const x = {", "  a: 1,"].join("\n");
		expect(computeJsxFoldRanges({ code, language: "javascript" })).toEqual([]);
	});

	test("emits folds for the parts that parse when the source has a syntax error", () => {
		// Why this fixture: Babel reports the mismatched closing tag and still
		// returns the element, so the fold survives the error.
		const code = ["<Foo>", "  <Bar />", "</Baz>"].join("\n");
		const parsed = parse(code, { plugins: ["typescript", "jsx"], errorRecovery: true });
		expect(parsed.errors?.length).toBeGreaterThan(0);
		expect(computeJsxFoldRanges({ code, language: "tsx" })).toEqual([
			{ id: "1", startLine: 1, endLine: 3 },
		]);
	});
});
