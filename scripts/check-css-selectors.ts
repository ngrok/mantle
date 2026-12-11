#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import process from "node:process";
import {
	fixHint,
	hasCostlyHas,
	hasHint,
	hasRootStateAnchor,
	hasStructuralCombinator,
	hasUniversalSubjectTrap,
	hasWrappedUniversalSubject,
	rootStateHint,
	splitTopLevel,
	universalHint,
	wrappedHint,
} from "./oxlint-rules/no-structural-combinator.js";

/** The stylesheets this check reads: mantle's own CSS. Class strings are the `mantle/no-structural-combinator` lint rule's job. */
const checkedFile = /^packages\/mantle\/src\/.+\.css$/;

/** The comment that allows one rule. It must give a reason after the colon. */
const allowComment = /structural-selector-ok:\s*(?!\*\/)\S/;

type Problem = { line: number; selector: string; hint: string };

/** The message for a view transition pseudo-element with no element before it. */
export const rootPseudoHint =
	"A `::view-transition-*` selector with no element before it has the universal subject, so Chromium tests it on each element in each style recalculation. A document transition has these pseudo-elements only on the root: start the selector with `:where(:root)`, which adds no specificity. An element-scoped transition needs its host element in place of `:root`.";

/**
 * Whether one alternative of a selector starts with a view transition
 * pseudo-element, after nothing or a universal selector. It reads the name
 * in any case and with escapes, as the browser does.
 *
 * @example
 * hasBareRootPseudo("::view-transition-group(*.card)"); // => true
 * hasBareRootPseudo(":is(*)::view-transition-new(root)"); // => true
 * hasBareRootPseudo(":where(:root)::view-transition-group(*.card)"); // => false
 */
export function hasBareRootPseudo(selector: string): boolean {
	return splitTopLevel(selector).some((alternative) =>
		/^(?:\*|:is\(\s*\*\s*\))?::view-transition/i.test(alternative.trim().replaceAll("\\", "")),
	);
}

/** A nested selector resolved against its parent rule's selector, as CSS nesting reads it. */
function resolveNested(parent: string | null, selector: string): string {
	if (parent == null) {
		return selector;
	}
	// Why each alternative: in `&:hover, .line`, the `.line` still nests under the parent.
	return splitTopLevel(selector)
		.map((alternative) =>
			alternative.includes("&")
				? alternative.replaceAll("&", `:is(${parent})`)
				: `:is(${parent}) ${alternative.trim()}`,
		)
		.join(", ");
}

/**
 * The selectors in a stylesheet that the two selector checks flag, with their
 * 1-based lines and fixes. A `structural-selector-ok: <reason>` comment allows one.
 *
 * @example
 * selectorProblems(".a > tr:last-child > * { color: red }"); // => [{ line: 1, selector: ".a > tr:last-child > *", hint: fixHint }]
 */
export function selectorProblems(text: string): Problem[] {
	const problems: Problem[] = [];
	let prelude = "";
	let preludeStart = 0;
	let allowed = false;
	let index = 0;
	// The resolved selector of each open block; an at-rule block keeps its parent's.
	const parents: (string | null)[] = [];
	const lineAt = (offset: number) => text.slice(0, offset).split("\n").length;
	const check = (selector: string, offset: number) => {
		const parent = parents.at(-1) ?? null;
		// Why the parent test: a parent that fails is already reported once.
		const parentFails = parent != null && hasStructuralCombinator(parent);
		const resolved = resolveNested(parent, selector);
		const hints = [
			!parentFails && hasStructuralCombinator(resolved) && fixHint,
			hasUniversalSubjectTrap(resolved) && universalHint,
			// Why the selector alone too: a parent's exemption covers only the `:has()` it holds.
			(parent == null || !hasCostlyHas(parent) || hasCostlyHas(selector.replaceAll("&", ".x"))) &&
				hasCostlyHas(resolved) &&
				hasHint,
			hasBareRootPseudo(resolved) && rootPseudoHint,
			// Why `.x`: a custom variant's `&` is the utility's class.
			hasWrappedUniversalSubject(resolved.replaceAll("&", ".x")) && wrappedHint,
			// Why the parent test: a parent that fails is already reported once.
			(parent == null || !hasRootStateAnchor(parent)) &&
				hasRootStateAnchor(resolved) &&
				rootStateHint,
		].filter((hint) => hint !== false);
		if (!allowed && hints.length > 0) {
			problems.push({
				line: lineAt(offset),
				selector: selector.trim().replace(/\s+/g, " "),
				hint: hints.join(" "),
			});
		}
	};
	while (index < text.length) {
		if (text.startsWith("/*", index)) {
			const end = text.indexOf("*/", index + 2);
			const comment = text.slice(index, end < 0 ? text.length : end + 2);
			if (prelude.trim() === "" && allowComment.test(comment)) {
				allowed = true;
			}
			index += comment.length;
			continue;
		}
		const char = text[index] ?? "";
		if (char === '"' || char === "'") {
			let end = index + 1;
			while (end < text.length && text[end] !== char) {
				end += text[end] === "\\" ? 2 : 1;
			}
			prelude += text.slice(index, end + 1);
			index = end + 1;
			continue;
		}
		if (char === "{" || char === ";" || char === "}") {
			const trimmed = prelude.trim();
			const variant = /^@custom-variant\s+[\w-]+\s*\(([\s\S]*)\)$/.exec(trimmed);
			if (variant != null) {
				check(variant[1] ?? "", preludeStart);
			} else if (char === "{" && trimmed !== "" && !trimmed.startsWith("@")) {
				check(trimmed, preludeStart);
			}
			if (char === "{") {
				const parent = parents.at(-1) ?? null;
				const isRule = trimmed !== "" && !trimmed.startsWith("@");
				parents.push(isRule ? resolveNested(parent, trimmed) : parent);
			} else if (char === "}") {
				parents.pop();
			}
			prelude = "";
			allowed = false;
			index++;
			continue;
		}
		if (prelude.trim() === "" && !/\s/.test(char)) {
			preludeStart = index;
		}
		prelude += char;
		index++;
	}
	return problems;
}

/**
 * The 1-based lines that define a `data-*` custom variant. Tailwind's own
 * `data-*:` variants cover each state, and a misspelled custom one compiles
 * with no error and never matches (COMPONENT_SPEC.md §6).
 *
 * @example
 * customDataVariants("@custom-variant data-side-start (&[data-side=start]);"); // => [1]
 */
export function customDataVariants(text: string): number[] {
	// Why blank the comments, not drop them: a commented-out variant registers nothing, and the line numbers must hold.
	const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
	return [...code.matchAll(/@custom-variant\s+data-/g)].map(
		(match) => code.slice(0, match.index).split("\n").length,
	);
}

function cli(): void {
	const tracked = execFileSync("git", ["ls-files", "-z", "--cached"], { encoding: "utf8" }).split(
		"\0",
	);
	const files = (process.argv.length > 2 ? process.argv.slice(2) : tracked).filter(
		(file) => checkedFile.test(file) && tracked.includes(file) && fs.existsSync(file),
	);
	const problems = files.flatMap((file) => {
		const text = fs.readFileSync(file, "utf8");
		return [
			...selectorProblems(text).map(
				({ line, selector, hint }) => `${file}:${line}: \`${selector}\`: ${hint}`,
			),
			...customDataVariants(text).map(
				(line) =>
					`${file}:${line}: a \`data-*\` custom variant. Use Tailwind's built-in \`data-*:\` variant (COMPONENT_SPEC.md §6).`,
			),
		];
	});
	if (problems.length > 0) {
		console.log(problems.join("\n"));
		console.log(
			`check:css-selectors: ${problems.length} problems. A flagged selector may take a \`/* structural-selector-ok: <reason> */\` comment when the cost is justified; a \`data-*\` custom variant may not.`,
		);
		process.exitCode = 1;
		return;
	}
	console.log(`check:css-selectors: ${files.length} stylesheets clean.`);
}

if (import.meta.main) {
	cli();
}
