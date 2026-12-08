import { expect, test } from "vitest";
import { fillDosAndDonts } from "./mdx-dos-and-donts";

/** A docs page for `Widget` that renders its rules. */
const page = "---\ntitle: Widget\n---\n\n## Do and don't\n\n<DosAndDonts />\n\n## Size\n";

/** Reads a `Widget` module whose JSDoc carries `jsdoc`. */
function readWidget(jsdoc: string) {
	return (basePath: string) =>
		basePath === "components/widget/widget" ? `${jsdoc}\nconst Widget = () => null;` : undefined;
}

test("writes the JSDoc rules into the page, with MDX syntax escaped outside code spans", () => {
	const result = fillDosAndDonts(page, "components/forms/widget", {
		readSource: readWidget(
			"/**\n * A widget.\n * @do Pass `classNames={{ root }}` to {nothing}, keep \\{foo\\}, and type ``Array<`T`>``.\n * @dont Use <Widget> as a child.\n */",
		),
	});

	expect(result).toContain(
		[
			"<DosAndDonts>",
			"<DoList>",
			"",
			"- Pass `classNames={{ root }}` to \\{nothing\\}, keep \\{foo\\}, and type ``Array<`T`>``.",
			"",
			"</DoList>",
			"<DontList>",
			"",
			"- Use \\<Widget\\> as a child.",
			"",
			"</DontList>",
			"</DosAndDonts>",
		].join("\n"),
	);
	expect(result).toContain("\n\n## Size\n");
});

test("fails when the component has no @dont tag", () => {
	expect(() =>
		fillDosAndDonts(page, "components/forms/widget", {
			readSource: readWidget("/**\n * A widget.\n * @do Use it.\n */"),
		}),
	).toThrow("needs at least one @do and one @dont tag");
});

test("returns a page without the marker unchanged", () => {
	expect(
		fillDosAndDonts("# Widget\n", "components/forms/widget", { readSource: () => undefined }),
	).toBe("# Widget\n");
});

test("leaves a marker inside a code fence alone", () => {
	const source = "# Widget\n\n```mdx\n<DosAndDonts />\n```\n";

	expect(fillDosAndDonts(source, "components/forms/widget", { readSource: () => undefined })).toBe(
		source,
	);
});
