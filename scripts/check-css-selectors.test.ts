import { describe, expect, it } from "vitest";

import { customDataVariants, rootPseudoHint, selectorProblems } from "./check-css-selectors.ts";
import {
	fixHint,
	hasHint,
	rootStateHint,
	universalHint,
	wrappedHint,
} from "./oxlint-rules/no-structural-combinator.js";

describe("selectorProblems", () => {
	it("flags a structural pseudo-class before a combinator, with its line", () => {
		const css = ".a { color: red; }\n\n.table > tr:last-child > *,\n.b {\n\tborder: 0;\n}\n";

		expect(selectorProblems(css)).toEqual([
			{ line: 3, selector: ".table > tr:last-child > *, .b", hint: fixHint },
		]);
	});

	it("checks nested rules and custom variants", () => {
		const css =
			"@custom-variant odd-row (&:nth-child(odd) > *);\n.a {\n\t&:first-child .b { color: red; }\n}\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([1, 3]);
	});

	it("checks a nested rule as the selector it resolves to", () => {
		const css =
			".a:first-child {\n\t& > b { color: red; }\n\t.c { color: red; }\n\t&:hover { color: red; }\n}\n.d > e:last-child {\n\t& f { color: red; }\n}\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([2, 3, 7]);
	});

	it("flags a view transition pseudo-element with no element before it", () => {
		const css =
			"::view-transition-group(*.a),\n:where(:root)::view-transition-old(*.a) { color: red; }\n@media (prefers-reduced-motion: no-preference) {\n\t*::view-transition-new(b) { color: red; }\n}\n:where(:root)::view-transition-new(*.a) { color: red; }\n:root[data-x]::view-transition-old(root) { color: red; }\n";

		expect(selectorProblems(css)).toEqual([
			{
				line: 1,
				selector: "::view-transition-group(*.a), :where(:root)::view-transition-old(*.a)",
				hint: rootPseudoHint,
			},
			{ line: 4, selector: "*::view-transition-new(b)", hint: rootPseudoHint },
		]);
	});

	it("flags a view transition pseudo-element under a universal parent, in any spelling", () => {
		const css =
			"* {\n\t&::view-transition-new(root) { color: red; }\n}\n::VIEW-TRANSITION-OLD(root) { color: red; }\n::view\\-transition-old(root) { color: red; }\n:root {\n\t&::view-transition-new(root) { color: red; }\n}\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([2, 4, 5]);
	});

	it("flags a universal subject after a sibling combinator or only attribute anchors", () => {
		const css =
			".a + * { color: red; }\n.b > tr ~ tr > * { color: red; }\n[data-state] > * { color: red; }\n.c > * { color: red; }\n.d + [data-slot=x] { color: red; }\n[data-x] .e > * { color: red; }\n@utility u {\n\t:root[data-theme] &::after { color: red; }\n}\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([1, 2, 3]);
	});

	it("names each fix a selector needs, and reads a nested rule and a tag anchor", () => {
		const css =
			".a { & + * { color: red; } }\n.b > tr:last-child + * { color: red; }\nbutton[data-x] > * { color: red; }\n.c + .d { & > * { color: red; } }\n[data-y] > * > * { color: red; }\n.e\\+f > * { color: red; }\n.g + *:not(.h) { color: red; }\n";

		expect(selectorProblems(css)).toEqual([
			{ line: 1, selector: "& + *", hint: universalHint },
			{ line: 2, selector: ".b > tr:last-child + *", hint: `${fixHint} ${universalHint}` },
			{ line: 4, selector: "& > *", hint: universalHint },
			{ line: 5, selector: "[data-y] > * > *", hint: universalHint },
			{ line: 7, selector: ".g + *:not(.h)", hint: universalHint },
		]);
	});

	it("flags a :has() that tests a sibling or reaches past the anchor's children before a combinator", () => {
		const css =
			'pre:has(.toggle) .line { color: red; }\n.a:has(> b c) .d { color: red; }\n.p:not(:has(+ *))::after { color: red; }\n.e:has(> f > g) .h { color: red; }\n.i:has(.j) { color: red; }\n.k:has(> .l[aria-expanded="false"]) > .m::after { color: red; }\n';

		expect(selectorProblems(css)).toEqual([
			{ line: 1, selector: "pre:has(.toggle) .line", hint: hasHint },
			{ line: 2, selector: ".a:has(> b c) .d", hint: hasHint },
			{ line: 3, selector: ".p:not(:has(+ *))::after", hint: hasHint },
		]);
	});

	it("flags a nested rule's own :has() under a parent that holds an exempted one", () => {
		const css =
			"/* structural-selector-ok: one panel. */\n.p:has(.d) .q {\n\t& .label { color: red; }\n\t& .item:has(+ .d) .label { color: red; }\n}\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([4]);
	});

	it("nests each alternative of a selector list under its parent", () => {
		expect(
			selectorProblems(".feed:has(.toggle) {\n\t&:hover, .line { color: red; }\n}\n").length,
		).toBe(1);
	});

	it("reads an escaped character as text and a pseudo-class in any case", () => {
		const css =
			"article:has(.mark\\() .line { color: red; }\narticle:has(>.foo\\+bar) .line { color: red; }\narticle:HAS(.line) .line { color: red; }\n";

		expect(selectorProblems(css).map((problem) => problem.line)).toEqual([1, 3]);
	});

	it("reads past an escaped quote", () => {
		expect(
			selectorProblems('.x { content: "\\""; }\n.a:first-child > b { color: red; }').length,
		).toBe(1);
	});

	it("allows a structural pseudo-class in the last compound or inside :has()", () => {
		const css =
			".a > :last-child { color: red; }\n.b:has(> tr:last-child > td) { color: red; }\n@media (width > 1px) { .c { color: red; } }\n@keyframes k { from { opacity: 0; } }\n";

		expect(selectorProblems(css)).toEqual([]);
	});

	it("flags a rule under a root state, and passes a theme state or a root subject", () => {
		const css =
			':root:not([data-swap]) [data-slot~="a"] { color: red; }\nhtml:has(dialog[open]) body { color: red; }\n:root:is(.dark, [data-theme="dark"]) .b { color: red; }\n:root[data-swap] { color: red; }\n:root:active-view-transition [data-slot~="c"]:not([data-swap]) { color: red; }\n:root[data-swap]::view-transition-old(root) { color: red; }\n:root.locked .d { color: red; }\nhtml body[data-locked] .e { color: red; }\n:where(:root:not([data-swap])) .f { color: red; }\n:root[data-theme = "dark"] .g { color: red; }\n:root { &[data-swap] .h { color: red; } }\n.i:not(html[data-swap] *) { color: red; }\n[data-swap]:root .j { color: red; }\nhtml, body { &[data-swap] .k { color: red; } }\n.l:not(html[data-swap] *) .m { color: red; }\n.html[data-x] .n { color: red; }\n.locked:root .o { color: red; }\n:root:where([data-swap]) .p { color: red; }\n.q:not(body) > svg { color: red; }\n';

		expect(selectorProblems(css)).toEqual([
			{ line: 1, selector: ':root:not([data-swap]) [data-slot~="a"]', hint: rootStateHint },
			{ line: 2, selector: "html:has(dialog[open]) body", hint: `${hasHint} ${rootStateHint}` },
			{ line: 7, selector: ":root.locked .d", hint: rootStateHint },
			{ line: 8, selector: "html body[data-locked] .e", hint: rootStateHint },
			{ line: 9, selector: ":where(:root:not([data-swap])) .f", hint: rootStateHint },
			{ line: 11, selector: "&[data-swap] .h", hint: rootStateHint },
			{ line: 12, selector: ".i:not(html[data-swap] *)", hint: rootStateHint },
			{ line: 13, selector: "[data-swap]:root .j", hint: rootStateHint },
			{ line: 14, selector: "&[data-swap] .k", hint: rootStateHint },
			{ line: 15, selector: ".l:not(html[data-swap] *) .m", hint: rootStateHint },
			{ line: 17, selector: ".locked:root .o", hint: rootStateHint },
			{ line: 18, selector: ":root:where([data-swap]) .p", hint: rootStateHint },
		]);
	});

	it("flags a whole selector with a universal subject inside the subject's :is() or :where()", () => {
		const css =
			":where(.space-y-2 > :not(:last-child)) { color: red; }\n:is(.a > *):first-child { color: red; }\n:where(.between) > :where(:not(:last-child)) { color: red; }\n:is(.b > *)[data-slot=c] { color: red; }\n.d:is(:where(.g)[data-x] *) { color: red; }\n:IS(.e > *) { color: red; }\n";

		expect(selectorProblems(css)).toEqual([
			{ line: 1, selector: ":where(.space-y-2 > :not(:last-child))", hint: wrappedHint },
			{ line: 2, selector: ":is(.a > *):first-child", hint: wrappedHint },
			{ line: 6, selector: ":IS(.e > *)", hint: wrappedHint },
		]);
	});

	it("allows a rule after a structural-selector-ok comment with a reason", () => {
		const css =
			"/* structural-selector-ok: the subtree is one icon. */\n.a:first-child > svg { color: red; }\n/* structural-selector-ok: */\n.b:first-child > svg { color: red; }\n";

		expect(selectorProblems(css)).toEqual([
			{ line: 4, selector: ".b:first-child > svg", hint: fixHint },
		]);
	});
});

describe("customDataVariants", () => {
	it("flags a data-* custom variant and leaves other custom variants alone", () => {
		const css =
			"@custom-variant dark (&:where(.dark, .dark *));\n@custom-variant data-side-start (&[data-side=start]);\n";

		expect(customDataVariants(css)).toEqual([2]);
	});

	it("skips a commented-out variant and finds one split across lines", () => {
		const css =
			"/*\n@custom-variant data-open (&[data-open]);\n*/\n@custom-variant\n  data-side-start (&[data-side=start]);\n";

		expect(customDataVariants(css)).toEqual([4]);
	});
});
