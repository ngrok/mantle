import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
	houseDonts,
	parseFrontmatter,
	primaryJsDocFields,
	type AgentManifestInputs,
} from "../../../packages/mantle/scripts/agent-manifest.ts";

/** The mantle package source that the `@do` and `@dont` JSDoc tags live in. */
const mantleSourceDir = path.resolve(import.meta.dirname, "../../../packages/mantle/src");

/** Matches the one marker line a docs page writes: `<DosAndDonts />`, or `<DosAndDonts house />`. */
const markerPattern = /^<DosAndDonts( house)? \/>[ \t]*$/m;

/**
 * Reads one mantle source file from disk, the way the manifest builder asks
 * for it: a `packages/mantle/src`-relative path with or without its extension.
 */
const readMantleSource: AgentManifestInputs["readSource"] = (basePath) => {
	for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
		const filePath = path.join(mantleSourceDir, candidate);
		if (existsSync(filePath)) {
			return readFileSync(filePath, "utf8");
		}
	}
	return undefined;
};

/**
 * Escapes the characters that MDX reads as JSX or an expression, outside the
 * backtick code spans of a rule. A rule writes code in backticks, so a brace
 * or an angle bracket in prose is text.
 */
function escapeMdx(rule: string): string {
	return rule
		.split(/(`[^`]*`)/)
		.map((part) => (part.startsWith("`") ? part : part.replace(/([{}<>])/g, "\\$1")))
		.join("");
}

/** One list of rules as the children of a `DoList` or `DontList` element. */
function ruleList(tag: "DoList" | "DontList", rules: readonly string[]): string {
	if (rules.length === 0) {
		return "";
	}
	return [`<${tag}>`, "", ...rules.map((rule) => `- ${escapeMdx(rule)}`), "", `</${tag}>`].join(
		"\n",
	);
}

/**
 * Replaces the `<DosAndDonts />` line of a docs page with the rules of the
 * component the page documents: the `@do` and `@dont` JSDoc tags on its
 * primary export. `<DosAndDonts house />` renders the house rules that hold
 * for every component. The `.mdx` page, its `.md` twin, and `llms-full.txt`
 * all read the result, so the page and the JSDoc never drift.
 *
 * Throws when the marker is on a page whose component has no `@do` or no
 * `@dont` tag, so a page never ships an empty section.
 *
 * @example
 * fillDosAndDonts("---\ntitle: Button\n---\n\n<DosAndDonts />\n", "components/actions/button");
 * // => "---\ntitle: Button\n---\n\n<DosAndDonts>\n<DoList>\n\n- Use …\n\n</DoList>\n…"
 */
function fillDosAndDonts(
	source: string,
	slug: string,
	readSource: AgentManifestInputs["readSource"] = readMantleSource,
): string {
	const match = markerPattern.exec(source);
	if (match == null) {
		return source;
	}
	const isHouse = match[1] != null;
	const title = parseFrontmatter(source).title;
	const fields = isHouse
		? { dos: [], donts: [...houseDonts] }
		: primaryJsDocFields({
				slug,
				name: typeof title === "string" ? title : "",
				readSource,
			});
	const dos = fields.dos ?? [];
	const donts = fields.donts ?? [];
	if (!isHouse && (dos.length === 0 || donts.length === 0)) {
		throw new Error(
			`The docs page ${slug} renders <DosAndDonts />, but the JSDoc on its primary export needs at least one @do and one @dont tag.`,
		);
	}
	const lists = [ruleList("DoList", dos), ruleList("DontList", donts)].filter(Boolean);
	return source.replace(markerPattern, () =>
		["<DosAndDonts>", ...lists, "</DosAndDonts>"].join("\n"),
	);
}

export { fillDosAndDonts };
