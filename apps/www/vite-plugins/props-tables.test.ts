import { beforeAll, expect, test } from "vitest";
import { fillPropsTables, loadPropsData } from "./props-tables";

// Why a long timeout: with a cold cache, the TypeScript checker reads the whole mantle source.
beforeAll(() => loadPropsData(), 60_000);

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
	await expect(fillPropsTables('<PropsTable of="Dialog.Nope"/>')).rejects.toThrow("names no part");
	await expect(fillPropsTables('<PropsTable of="Dialog.Root" size="lg" />')).rejects.toThrow(
		"Cannot read this marker",
	);
	await expect(fillPropsTables('<div>\n  <PropsTable of="Dialog.Root" />\n</div>')).rejects.toThrow(
		"Cannot read this marker",
	);
	await expect(
		fillPropsTables(
			'<PropsTable of="Dialog.Root">\n\n- `onDismiss`: Runs on dismiss.\n\n</PropsTable>',
		),
	).rejects.toThrow("does not have");
	// Why `IconButton`: it types `aria-label` as `never`, so a note must not bring it back.
	await expect(
		fillPropsTables('<PropsTable of="IconButton">\n\n- `aria-label`: The name.\n\n</PropsTable>'),
	).rejects.toThrow("does not have");
});

test("reads a marker and its notes with CRLF line endings", async () => {
	const page = await fillPropsTables(
		'<PropsTable of="Dialog.Root">\r\n\r\n- `modal`: See [Popups](#popups).\r\n\r\n</PropsTable>\r\n',
	);

	expect(page).not.toContain("<PropsTable");
	expect(rowOf(page, "modal?")).toMatch(/See \[Popups\]\(#popups\)\. \|$/);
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
	await expect(
		fillPropsTables(
			`### Dialog.Root\n\n<PropsTable of="Dialog.Root" />\n\n| Prop | Type | Default | Description |\n| --- | --- | --- | --- |\n`,
		),
	).rejects.toThrow("is hand-written");
});

test("leaves a marker inside a code fence alone, also after an inner fence in a longer one", async () => {
	const source = '# Docs\n\n```mdx\n<PropsTable of="Dialog.Root" />\n```\n';
	const nested = '````md\n```mdx\nExample\n```\n<PropsTable of="Dialog.Root" />\n````\n';

	await expect(fillPropsTables(source)).resolves.toBe(source);
	await expect(fillPropsTables(nested)).resolves.toBe(nested);
});

test("reads a prop from its mantle declaration, not a comment above it, a DOM type, or a member that forbids it", async () => {
	// Why these parts: a lint comment ends the line above `onComplete`, `BarChart.Bar` forbids `children` in its one-color member, and two `Chip` members declare `onPressedChange`.
	const otp = await fillPropsTables('<PropsTable of="OtpInput.Root" />');
	const bar = await fillPropsTables('<PropsTable of="BarChart.Bar" />');
	const chip = await fillPropsTables('<PropsTable of="Chip" />');
	const badge = await fillPropsTables('<PropsTable of="Badge" />');

	expect(rowOf(otp, "onComplete?")).toMatch(/\| The full value, when .+ \|$/);
	expect(rowOf(otp, "onComplete?")).not.toContain("oxlint");
	expect(rowOf(bar, "children?")).toMatch(/\| The `BarChart\.Level` parts .+ \|$/);
	expect(rowOf(chip, "onPressedChange?")).toBe(
		"| `onPressedChange?` | `(pressed: boolean) => void` |  | Receives the next selected state. |",
	);
	// Why: only a selectable chip declares `aria-pressed`, as `never`, so the DOM attribute is not a Chip prop.
	expect(rowOf(chip, "aria-pressed")).toBeUndefined();
	// Why: `Color` has over 20 members and narrows the span's `color: string`.
	expect(rowOf(badge, "color?")).toMatch(/^\| `color\?` \| `Color` \|/);
});
