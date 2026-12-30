import { expect, test } from "vitest";
import { fillPropsTables } from "./props-tables";

/** The table row of `prop` in a filled page. */
const rowOf = (page: string, prop: string) =>
	page.split("\n").find((line) => line.startsWith(`| \`${prop}`));

test("writes a part's props from its types, with the page note at the end of the row", async () => {
	const page = await fillPropsTables(
		[
			"### Dialog.Root",
			"",
			'<PropsTable of="Dialog.Root">',
			"",
			"- `modal`: See [Third-party popups](#third-party-popups).",
			"",
			"</PropsTable>",
			"",
			"## Next",
		].join("\n"),
	);

	expect(page).toContain("| Prop | Type | Default | Description |");
	expect(rowOf(page, "open?")).toBe(
		"| `open?` | `boolean` |  | The controlled open state. Pair it with `onOpenChange`. |",
	);
	expect(rowOf(page, "modal?")).toMatch(
		/^\| `modal\?` \| `boolean` \| `true` \| Whether the dialog is modal: .+ See \[Third-party popups\]\(#third-party-popups\)\. \|$/,
	);
	expect(page).not.toContain("<PropsTable");
	expect(page).toMatch(/\|\n\n## Next$/);
});

test("lists a union of literals in source order, and takes a part's own default over a shared tag", async () => {
	const page = await fillPropsTables('<PropsTable of="Field.HelpTrigger" />');

	// Why this part: it shares `size` and its `@default "md"` with `IconButton`, and sets `size = "xs"`.
	expect(rowOf(page, "size?")).toMatch(
		/^\| `size\?` \| `"2xs"` \\\| `"xs"` \\\| `"sm"` \\\| `"md"` \\\| `"lg"` \\\| `"xl"` \| `"xs"` \|/,
	);
});

test("adds a row for a DOM prop that a note names, with the note as its description", async () => {
	const page = await fillPropsTables(
		[
			'<PropsTable of="Dialog.Header">',
			"",
			"- `children`: The content to render inside the dialog header.",
			"",
			"</PropsTable>",
		].join("\n"),
	);

	expect(rowOf(page, "children?")).toBe(
		"| `children?` | `ReactNode` |  | The content to render inside the dialog header. |",
	);
	expect(page).not.toContain("data-slot");
});

test("fails on a part that mantle does not export, and on a note for a prop the part does not take", async () => {
	await expect(fillPropsTables('<PropsTable of="Dialog.Nope" />')).rejects.toThrow("names no part");
	await expect(
		fillPropsTables(
			'<PropsTable of="Dialog.Root">\n\n- `onDismiss`: Runs on dismiss.\n\n</PropsTable>',
		),
	).rejects.toThrow("does not have");
});

test("fails on a hand-written props table for a part, but keeps another table in a section with a marker", async () => {
	const table = "| Prop | Type |\n| --- | --- |\n| `open?` | `boolean` |";

	await expect(
		fillPropsTables(`## API Reference\n\n### Dialog.Root\n\n${table}\n`),
	).rejects.toThrow("is hand-written");
	await expect(
		fillPropsTables(
			`### Dialog.Root\n\n<PropsTable of="Dialog.Root" />\n\nRender props:\n\n${table}\n`,
		),
	).resolves.toContain(table);
});

test("leaves a marker inside a code fence alone", async () => {
	const source = '# Docs\n\n```mdx\n<PropsTable of="Dialog.Root" />\n```\n';

	await expect(fillPropsTables(source)).resolves.toBe(source);
});
