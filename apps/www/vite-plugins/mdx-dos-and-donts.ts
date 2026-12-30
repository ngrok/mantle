import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
	houseDonts,
	parseFrontmatter,
	primaryJsDocFields,
} from "../../../packages/mantle/scripts/agent-manifest.ts";

/** The mantle package source that the `@do` and `@dont` JSDoc tags live in. */
const mantleSourceDir = path.resolve(import.meta.dirname, "../../../packages/mantle/src");

/** Matches the one marker line a docs page writes: `<DosAndDonts />`, or `<DosAndDonts house />`. */
const markerPattern = /^<DosAndDonts( house)? \/>[ \t]*$/gm;

/** The first marker outside a code fence, so a page can show the marker in a code sample. */
function findMarker(source: string): RegExpExecArray | undefined {
	for (const match of source.matchAll(markerPattern)) {
		const fences = source.slice(0, match.index).match(/^[ \t]*(```|~~~)/gm)?.length ?? 0;
		if (fences % 2 === 0) {
			return match;
		}
	}
	return undefined;
}

/**
 * Reads one mantle source file from disk, the way the manifest builder asks
 * for it: a `packages/mantle/src`-relative path with or without its extension.
 */
function readMantleSource(
	basePath: string,
	onRead?: (filePath: string) => void,
): string | undefined {
	for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
		const filePath = path.join(mantleSourceDir, candidate);
		if (existsSync(filePath)) {
			onRead?.(filePath);
			return readFileSync(filePath, "utf8");
		}
	}
	return undefined;
}

/**
 * Escapes the characters that MDX reads as JSX or an expression, outside the
 * code spans of a rule. A rule writes code in backticks, so a brace or an
 * angle bracket in prose is text. A code span of any backtick run and a
 * character that the author escaped already stay as written.
 */
function escapeMdx(rule: string): string {
	return rule.replace(/(`+)[\s\S]*?\1|\\.|[{}<>]/g, (match) =>
		match.startsWith("`") || match.startsWith("\\") ? match : `\\${match}`,
	);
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
 * `@dont` tag, or more than five of either, so a page never ships an empty
 * or overlong section. `onRead` gets each
 * source file that the rules come from, so a dev server can watch it.
 *
 * @example
 * fillDosAndDonts("---\ntitle: Button\n---\n\n<DosAndDonts />\n", "components/actions/button");
 * // => "---\ntitle: Button\n---\n\n<DosAndDonts>\n<DoList>\n\n- Use …\n\n</DoList>\n…"
 */
function fillDosAndDonts(
	source: string,
	slug: string,
	{
		readSource = readMantleSource,
		onRead,
	}: {
		readSource?: (basePath: string, onRead?: (filePath: string) => void) => string | undefined;
		onRead?: (filePath: string) => void;
	} = {},
): string {
	const match = findMarker(source);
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
				readSource: (basePath) => readSource(basePath, onRead),
			});
	const dos = fields.dos ?? [];
	const donts = fields.donts ?? [];
	if (!isHouse && (dos.length === 0 || donts.length === 0)) {
		throw new Error(
			`The docs page ${slug} renders <DosAndDonts />, but the JSDoc on its primary export needs at least one @do and one @dont tag.`,
		);
	}
	// Why a cap: a long list hides the rule that matters (COMPONENT_SPEC.md §4.1).
	if (!isHouse && (dos.length > 5 || donts.length > 5)) {
		throw new Error(
			`The JSDoc for ${slug} has ${dos.length} @do and ${donts.length} @dont tags. Keep at most five of each.`,
		);
	}
	const lists = [ruleList("DoList", dos), ruleList("DontList", donts)].filter(Boolean);
	const block = [
		isHouse ? "<DosAndDonts house>" : "<DosAndDonts>",
		...lists,
		"</DosAndDonts>",
	].join("\n");
	return `${source.slice(0, match.index)}${block}${source.slice(match.index + match[0].length)}`;
}

export {
	//,
	escapeMdx,
	fillDosAndDonts,
	mantleSourceDir,
};
