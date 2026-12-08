import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
	buildAgentManifest,
	dataAttributesFromMdx,
	examplesFromJsDoc,
	firstSentenceFromJsDoc,
	importableSubpaths,
	parseFrontmatter,
	houseDonts,
	renderLlmsTxt,
	rulesFromJsDoc,
	siblingsFromJsDoc,
	sourceHash,
	whenToUseFromJsDoc,
	type AgentManifestInputs,
} from "./agent-manifest.ts";
import { buildAgentManifestFromFilesystem } from "./write-agent-artifacts.ts";

describe("firstSentenceFromJsDoc", () => {
	it("stops at the paragraph break when the summary is followed by a markdown block", () => {
		// Regression: `Badge` published a 393-character "summary" carrying two
		// bulleted lists. Its first sentence ends in front of `**When to use**`,
		// which is not an uppercase letter, so the sentence search ran to the end
		// of the description.
		const jsdoc = `/**
 * A non-interactive label used to highlight short, scannable information.
 *
 * **When to use**
 *
 * - Status indicators: \`Succeeded\`, \`Failed\`.
 */`;

		expect(firstSentenceFromJsDoc(jsdoc)).toBe(
			"A non-interactive label used to highlight short, scannable information.",
		);
	});

	it("takes one sentence when the first paragraph holds several", () => {
		const jsdoc = `/**
 * The band below the body. Unless it is the first child, it draws a top border.
 */`;

		expect(firstSentenceFromJsDoc(jsdoc)).toBe("The band below the body.");
	});

	it("keeps an abbreviation that a period-plus-space rule would split", () => {
		const jsdoc = `/**
 * Renders a count, e.g. \`12 new\`, beside its label.
 */`;

		expect(firstSentenceFromJsDoc(jsdoc)).toBe("Renders a count, e.g. `12 new`, beside its label.");
	});

	it("ignores text after the first block tag", () => {
		const jsdoc = `/**
 * The palette's query field.
 *
 * @see https://mantle.ngrok.com/components/navigation/command
 */`;

		expect(firstSentenceFromJsDoc(jsdoc)).toBe("The palette's query field.");
	});

	it("renders an inline link tag as its label", () => {
		const jsdoc = `/**
 * See {@link Trigger} for the click target.
 */`;

		expect(firstSentenceFromJsDoc(jsdoc)).toBe("See Trigger for the click target.");
	});

	it("returns undefined when the block carries only tags", () => {
		expect(firstSentenceFromJsDoc("/**\n * @internal\n */")).toBeUndefined();
	});
});

describe("examplesFromJsDoc", () => {
	it("returns each @example block and stops at the next real tag", () => {
		const jsdoc = [
			"/**",
			" * Summary.",
			" * @example",
			" * ```tsx",
			" * <Foo />",
			" * ```",
			" * @param x the thing",
			" */",
		].join("\n");

		expect(examplesFromJsDoc(jsdoc)).toEqual(["```tsx\n<Foo />\n```"]);
	});

	it("does not terminate on an @-prefixed line inside a fenced code block", () => {
		const jsdoc = [
			"/**",
			" * @example",
			" * ```tsx",
			" * @Component()",
			" * class Widget {}",
			" * ```",
			" */",
		].join("\n");

		const [example] = examplesFromJsDoc(jsdoc);
		// Without fence tracking, the parser mistakes `@Component()` for a tag, so
		// it truncates the example at the opening fence.
		expect(example).toContain("@Component()");
		expect(example).toContain("class Widget {}");
	});

	it("returns an empty array when there are no @example blocks", () => {
		expect(examplesFromJsDoc("/**\n * Just a summary.\n */")).toEqual([]);
	});
});

describe("siblingsFromJsDoc", () => {
	it("reads one sibling per list item with its boundary", () => {
		const jsdoc = [
			"/**",
			" * Summary.",
			" *",
			" * @siblings",
			" * - `Well`: the content is secondary.",
			" * - `Separator`: adjacent content needs a divider and no box.",
			" *",
			" * @see https://mantle.ngrok.com/components/structure/card",
			" */",
		].join("\n");

		expect(siblingsFromJsDoc(jsdoc)).toEqual([
			{ name: "Well", boundary: "the content is secondary." },
			{ name: "Separator", boundary: "adjacent content needs a divider and no box." },
		]);
	});

	it("throws on an item without a backticked name and a colon", () => {
		const jsdoc = "/**\n * @siblings\n * - Well for secondary content.\n */";

		expect(() => siblingsFromJsDoc(jsdoc)).toThrow(/Cannot parse the @siblings item/);
	});

	it("returns an empty array when the block carries no @siblings tag", () => {
		expect(siblingsFromJsDoc("/**\n * Summary.\n * @see x\n */")).toEqual([]);
	});
});

describe("dataAttributesFromMdx", () => {
	it("reads the data rows of each part's table in the API reference, and keeps an escaped pipe in its cell", () => {
		const mdx = [
			"## Accessibility",
			"",
			"| Data Attribute | Value | Description |",
			"| --- | --- | --- |",
			"| `data-overview` | present | An overview row, not the contract. |",
			"",
			"## API Reference",
			"",
			"| Data Attribute | Value | Description |",
			"| --- | --- | --- |",
			'| `data-slot` | `"tabs"` | Above the first part, so the whole component. |',
			"",
			"### Tabs.Root",
			"",
			"| Prop | Type | Default | Description |",
			"| --- | --- | --- | --- |",
			"| `data-not-an-attribute` | `string` | | A props table. |",
			"",
			"#### Data attributes",
			"",
			"| Data Attribute | Value | Description |",
			"| :-- | :-- | :-- |",
			'| `data-orientation` | `"horizontal"` \\| `"vertical"` | The `orientation` prop. |',
			"",
			"```md",
			"| Data Attribute | Value | Description |",
			"| `data-in-a-fence` | present | Example text. |",
			"```",
			"",
			"### Tabs.List",
			"",
			"| Data Attribute | Value | Description |",
			"| --- | --- | --- |",
			"| `data-dragging` | present during a drag | Presence-only. |",
			'| `aria-selected` | `"true"` | An ARIA row, not a data attribute. |',
			"",
			"## Accessibility notes",
			"",
			"| Data Attribute | Value | Description |",
			"| --- | --- | --- |",
			"| `data-after-reference` | present | Past the API reference. |",
		].join("\n");

		expect(dataAttributesFromMdx(mdx, "Tabs")).toEqual([
			{
				part: "Tabs",
				name: "data-slot",
				value: '`"tabs"`',
				description: "Above the first part, so the whole component.",
			},
			{
				part: "Tabs.Root",
				name: "data-orientation",
				value: '`"horizontal"` \\| `"vertical"`',
				description: "The `orientation` prop.",
			},
			{
				part: "Tabs.List",
				name: "data-dragging",
				value: "present during a drag",
				description: "Presence-only.",
			},
		]);
	});
});

describe("whenToUseFromJsDoc", () => {
	it("joins a wrapped @useWhen into one line", () => {
		const jsdoc = "/**\n * @useWhen A region has\n *   no data to show.\n * @see x\n */";

		expect(whenToUseFromJsDoc(jsdoc)).toBe("A region has no data to show.");
	});

	it("returns undefined when the block carries no @useWhen tag", () => {
		expect(whenToUseFromJsDoc("/**\n * Summary.\n */")).toBeUndefined();
	});
});

describe("rulesFromJsDoc", () => {
	it("ignores a tag shown in an example fence and keeps spaces in a code span", () => {
		const jsdoc = [
			"/**",
			" * @example",
			" * ```text",
			" * @do A sample tag.",
			" * ```",
			' * @dont Match `"a  b"`',
			" * exactly.",
			" */",
		].join("\n");

		expect(rulesFromJsDoc(jsdoc, "do")).toEqual([]);
		expect(rulesFromJsDoc(jsdoc, "dont")).toEqual(['Match `"a  b"` exactly.']);
	});
});

describe("parseFrontmatter", () => {
	it("reads plain, quoted, inline-list, and block-list values", () => {
		const source = [
			"---",
			"title: Sheet",
			'description: "A container: it overlays the view, \\"edge\\" first."',
			"aliases: [drawer, side panel]",
			"tags:",
			"  - one",
			"  - 'two'",
			"---",
			"# Sheet",
		].join("\n");

		expect(parseFrontmatter(source)).toEqual({
			title: "Sheet",
			description: 'A container: it overlays the view, "edge" first.',
			aliases: ["drawer", "side panel"],
			tags: ["one", "two"],
		});
	});

	// Catches: a comment cut that reads a `#` inside quotes, or none at all.
	it("cuts an inline comment outside a quoted span", () => {
		const source = [
			"---",
			"title: Sheet # the drawer",
			'description: "A # inside" # outside',
			"aliases: [drawer, panel] # two",
			"tags:",
			"  - one # first",
			"---",
		].join("\n");

		expect(parseFrontmatter(source)).toEqual({
			title: "Sheet",
			description: "A # inside",
			aliases: ["drawer", "panel"],
			tags: ["one"],
		});
	});

	// Catches: an inline list split on every comma.
	it("keeps a comma inside a quoted inline list item", () => {
		const source = "---\naliases: [\"side, panel\", 'a, b', drawer]\n---\n";

		expect(parseFrontmatter(source)).toEqual({ aliases: ["side, panel", "a, b", "drawer"] });
	});

	it("returns an empty object when the file has no frontmatter", () => {
		expect(parseFrontmatter("# Title\n")).toEqual({});
	});

	it("throws on a line it cannot read", () => {
		expect(() => parseFrontmatter("---\ntitle Sheet\n---\n")).toThrow(
			/Cannot parse the frontmatter line/,
		);
	});
});

describe("importableSubpaths", () => {
	it("lists the module exports and skips css, package.json, and the agent artifacts", () => {
		const subpaths = importableSubpaths({
			"./package.json": "./package.json",
			"./agent.json": "./dist/agent.json",
			"./llms.txt": "./dist/llms.txt",
			"./mantle.css": "./dist/mantle.css",
			"./hooks": {},
			"./button": {},
		});

		expect(subpaths).toEqual(["@ngrok/mantle/button", "@ngrok/mantle/hooks"]);
	});
});

/** A small package: a button module with a sibling icon button file, one hook barrel, one utility. */
const sources: Record<string, string> = {
	"components/button/button.tsx": [
		"/**",
		" * Renders a button.",
		" *",
		" * @useWhen The user triggers an action.",
		" *",
		" * @siblings",
		" * - `Anchor`: the control navigates.",
		" *",
		' * @do Use `appearance="filled" intent="neutral"` for the',
		" * primary action.",
		" * @dont Look for a `primary` intent.",
		" * @dont Pass an icon as a child.",
		" *",
		" * @example",
		" * ```tsx",
		' * <Button appearance="filled" intent="neutral">Save</Button>',
		" * ```",
		" */",
		"const Button = () => null;",
	].join("\n"),
	"components/button/icon-button.tsx":
		"/**\n * Renders an icon button.\n */\nconst IconButton = () => null;",
	"components/calendar/calendar.tsx": "/**\n * Picks a date.\n */\nconst Calendar = () => null;",
	"components/app-layout/index.ts":
		'/**\n * The app shell.\n */\nexport { AppLayout } from "./app-layout.js";',
	"hooks/index.ts": [
		'export { breakpoints, useBreakpoint } from "./use-breakpoint.js";',
		'export type { Breakpoint } from "./use-breakpoint.js";',
		'export { useComposedRefs } from "../utils/compose-refs/compose-refs.js";',
	].join("\n"),
	"hooks/use-breakpoint.ts": [
		"/** The current breakpoint. */",
		"export const breakpoints = [];",
		"/**",
		" * Reads the breakpoint.",
		" *",
		" * @example",
		" * const breakpoint = useBreakpoint();",
		" */",
		"export function useBreakpoint() {}",
	].join("\n"),
	"utils/compose-refs/compose-refs.ts": "/** Composes refs. */\nfunction useComposedRefs() {}",
	"utils/cx/cx.ts": "/** Composes class names. */\nexport function cx() {}",
};

function inputs(overrides: Partial<AgentManifestInputs> = {}): AgentManifestInputs {
	return {
		name: "@ngrok/mantle",
		version: "1.2.3",
		origin: "https://docs.test",
		subpaths: [
			"@ngrok/mantle/app-layout",
			"@ngrok/mantle/button",
			"@ngrok/mantle/calendar",
			"@ngrok/mantle/cx",
			"@ngrok/mantle/hooks",
		],
		docs: [
			{
				slug: "components/actions/button",
				frontmatter: { title: "Button", description: "A button." },
			},
			{
				slug: "components/actions/icon-button",
				frontmatter: { title: "Icon Button", aliases: ["icon only"] },
			},
			{
				slug: "components/preview/calendar",
				frontmatter: { title: "Calendar", category: "Forms" },
			},
			{ slug: "components/actions/button/variants", frontmatter: { title: "Button variants" } },
			{ slug: "layouts/app-layout", frontmatter: { title: "App Layout" } },
			{ slug: "base/colors", frontmatter: { title: "Colors" } },
			{
				slug: "recipes/responsive-toolbar",
				frontmatter: {
					title: "Responsive Toolbar",
					description: "A toolbar that folds its buttons into icons.",
					useWhen: "Fold toolbar buttons into icon buttons on a narrow screen.",
					aliases: ["adaptive toolbar"],
					parts: ["IconButton", "useBreakpoint", "cx"],
				},
			},
		],
		readSource: (basePath) => sources[`${basePath}.tsx`] ?? sources[`${basePath}.ts`],
		sourceHash: sourceHash(sources, {}),
		...overrides,
	};
}

describe("buildAgentManifest", () => {
	it("reads a component's import path, JSDoc, examples, and boundary tags from its page and source", () => {
		const manifest = buildAgentManifest(inputs());
		const button = manifest.components.find((entry) => entry.name === "Button");

		expect(button).toEqual({
			name: "Button",
			slug: "components/actions/button",
			kind: "component",
			category: "Actions",
			status: "stable",
			importPath: "@ngrok/mantle/button",
			docsUrl: "https://docs.test/components/actions/button",
			markdownUrl: "https://docs.test/components/actions/button.md",
			summary: "A button.",
			jsdoc: "Renders a button.",
			examples: ['```tsx\n<Button appearance="filled" intent="neutral">Save</Button>\n```'],
			siblings: [{ name: "Anchor", boundary: "the control navigates." }],
			useWhen: "The user triggers an action.",
			dos: ['Use `appearance="filled" intent="neutral"` for the primary action.'],
			donts: ["Look for a `primary` intent.", "Pass an icon as a child."],
		});
	});

	// Icon Button ships from the button module, so the override decides both
	// the import path and which source file holds its JSDoc.
	it("resolves a component that ships from a sibling's module", () => {
		const manifest = buildAgentManifest(inputs());
		const iconButton = manifest.components.find((entry) => entry.name === "Icon Button");

		expect(iconButton).toMatchObject({
			importPath: "@ngrok/mantle/button",
			jsdoc: "Renders an icon button.",
			aliases: ["icon only"],
		});
	});

	it("marks a preview page preview with the category its frontmatter declares", () => {
		const manifest = buildAgentManifest(inputs());
		const calendar = manifest.components.find((entry) => entry.name === "Calendar");

		expect(calendar).toMatchObject({ status: "preview", category: "Forms" });
	});

	it("keeps the tags of a JSDoc block that has no summary sentence", () => {
		const tagOnly =
			"/**\n * @useWhen Pick a date.\n * @do Pass a `Date`.\n */\nconst Calendar = () => null;";
		const manifest = buildAgentManifest(
			inputs({
				readSource: (basePath) =>
					basePath === "components/calendar/calendar"
						? tagOnly
						: (sources[`${basePath}.tsx`] ?? sources[`${basePath}.ts`]),
			}),
		);
		const calendar = manifest.components.find((entry) => entry.name === "Calendar");

		expect(calendar).toMatchObject({ useWhen: "Pick a date.", dos: ["Pass a `Date`."] });
	});

	it("reads a layout from the module's index barrel JSDoc and gives it no category", () => {
		const manifest = buildAgentManifest(inputs());
		const appLayout = manifest.components.find((entry) => entry.name === "App Layout");

		expect(appLayout).toMatchObject({ kind: "layout", jsdoc: "The app shell." });
		expect(appLayout).not.toHaveProperty("category");
	});

	it("skips supplementary sub-pages and pages that describe no module", () => {
		const manifest = buildAgentManifest(inputs());

		expect(manifest.components.map((entry) => entry.name)).toEqual([
			"App Layout",
			"Button",
			"Calendar",
			"Icon Button",
		]);
	});

	it("throws when a preview page declares no category", () => {
		const docs = [{ slug: "components/preview/calendar", frontmatter: { title: "Calendar" } }];

		expect(() => buildAgentManifest(inputs({ docs }))).toThrow(
			/must declare a frontmatter category/,
		);
	});

	it("throws when a page names a subpath the package does not export", () => {
		const docs = [{ slug: "components/forms/date-picker", frontmatter: { title: "Date Picker" } }];

		expect(() => buildAgentManifest(inputs({ docs }))).toThrow(/does not export/);
	});

	it("throws when the aliases frontmatter is not a list of strings", () => {
		const docs = [
			{ slug: "components/actions/button", frontmatter: { title: "Button", aliases: "cta" } },
		];

		expect(() => buildAgentManifest(inputs({ docs }))).toThrow(/must be a list of strings/);
	});

	// `breakpoints` sits in the barrel beside the hooks; a hook starts with `use`.
	it("lists the hooks the barrel exports, with their summaries and examples", () => {
		const manifest = buildAgentManifest(inputs());

		expect(manifest.hooks).toEqual([
			{
				name: "useBreakpoint",
				importPath: "@ngrok/mantle/hooks",
				docsUrl: "https://docs.test/hooks",
				markdownUrl: "https://docs.test/hooks.md",
				summary: "Reads the breakpoint.",
				examples: ["const breakpoint = useBreakpoint();"],
			},
			{
				name: "useComposedRefs",
				importPath: "@ngrok/mantle/hooks",
				docsUrl: "https://docs.test/hooks",
				markdownUrl: "https://docs.test/hooks.md",
				summary: "Composes refs.",
			},
		]);
	});

	it("reads a hook's JSDoc across a line comment above the declaration", () => {
		const manifest = buildAgentManifest(
			inputs({
				readSource: (basePath) =>
					basePath === "utils/compose-refs/compose-refs"
						? "/** Composes refs. */\n// Why: a note for the reader.\nfunction useComposedRefs() {}"
						: (sources[`${basePath}.tsx`] ?? sources[`${basePath}.ts`]),
			}),
		);
		const hook = manifest.hooks.find((entry) => entry.name === "useComposedRefs");

		expect(hook?.summary).toBe("Composes refs.");
	});

	// A recipe names its parts as code does (`IconButton`), and the entry is "Icon Button".
	it("reads a recipe's summary, intent, aliases, and parts from its page", () => {
		const manifest = buildAgentManifest(inputs());

		expect(manifest.recipes).toEqual([
			{
				name: "Responsive Toolbar",
				slug: "recipes/responsive-toolbar",
				docsUrl: "https://docs.test/recipes/responsive-toolbar",
				markdownUrl: "https://docs.test/recipes/responsive-toolbar.md",
				summary: "A toolbar that folds its buttons into icons.",
				useWhen: "Fold toolbar buttons into icon buttons on a narrow screen.",
				aliases: ["adaptive toolbar"],
				parts: ["IconButton", "useBreakpoint", "cx"],
			},
		]);
	});

	it("throws when a recipe names a part that mantle lacks", () => {
		const docs = [
			{ slug: "components/actions/button", frontmatter: { title: "Button" } },
			{ slug: "recipes/stepper", frontmatter: { title: "Stepper", parts: ["Button", "Stepper"] } },
		];

		expect(() => buildAgentManifest(inputs({ docs }))).toThrow(
			/names parts that mantle lacks: Stepper\.$/,
		);
	});

	it("reads a recipe from a nested page under recipes/", () => {
		const docs = [
			{ slug: "recipes/tables/loading", frontmatter: { title: "Loading", parts: ["cx"] } },
		];

		expect(buildAgentManifest(inputs({ docs })).recipes?.map(({ slug }) => slug)).toEqual([
			"recipes/tables/loading",
		]);
	});

	it("throws when a recipe lists no parts", () => {
		const docs = [{ slug: "recipes/stepper", frontmatter: { title: "Stepper", parts: [] } }];

		expect(() => buildAgentManifest(inputs({ docs }))).toThrow(/must list the mantle parts/);
	});

	it("reads a utility's summary from its primary export", () => {
		const manifest = buildAgentManifest(inputs());
		const cx = manifest.utilities.find((entry) => entry.name === "cx");

		expect(cx).toMatchObject({ importPath: "@ngrok/mantle/cx", summary: "Composes class names." });
	});
});

describe("renderLlmsTxt", () => {
	it("prints one line per module with its import path, status, summary, and aliases", () => {
		const text = renderLlmsTxt(buildAgentManifest(inputs()));

		expect(text).toContain("- **Button** (`@ngrok/mantle/button`): A button.");
		expect(text).toContain("- **Calendar** (`@ngrok/mantle/calendar`, preview): Picks a date.");
		expect(text).toContain(
			"- **Icon Button** (`@ngrok/mantle/button`): Renders an icon button. Also called: icon only.",
		);
		expect(text).toContain("- **useBreakpoint** (`@ngrok/mantle/hooks`): Reads the breakpoint.");
		expect(text).toContain(
			"- **Responsive Toolbar** (https://docs.test/recipes/responsive-toolbar.md): Fold toolbar buttons into icon buttons on a narrow screen. Parts: IconButton, useBreakpoint, cx.",
		);
	});

	it("lists the house rules above the index", () => {
		const text = renderLlmsTxt(buildAgentManifest(inputs()));
		const section = text.indexOf("## Where mantle differs from other UI libraries");

		expect(section).toBeGreaterThan(-1);
		expect(section).toBeLessThan(text.indexOf("## Components"));
		expect(text).toContain(`- ${houseDonts[1]}`);
	});

	it("points agents at the bundled type declarations for props", () => {
		const text = renderLlmsTxt(buildAgentManifest(inputs()));

		expect(text).toContain("Neither file lists props");
		expect(text).toContain("the type declarations that `package.json#exports` names");
	});
});

describe("buildAgentManifestFromFilesystem", () => {
	// Cross-file contract: the docs site snapshots the same projection from its
	// own bundled inputs (apps/www/app/utilities/agent-surface-drift.test.ts).
	// The tarball and the site must ship the same records.
	it("writes the component records the docs site snapshots", () => {
		const snapshotPath = path.resolve(
			import.meta.dirname,
			"../../../apps/www/app/utilities/__snapshots__/components-surface.json",
		);
		const snapshot: unknown = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
		const manifest = buildAgentManifestFromFilesystem();
		const surface = manifest.components.map((component) => ({
			name: component.name,
			slug: component.slug,
			kind: component.kind,
			category: component.category,
			status: component.status,
			importPath: component.importPath,
			summary: component.summary,
			jsdoc: component.jsdoc,
			examples: component.examples,
			aliases: component.aliases,
			siblings: component.siblings,
			useWhen: component.useWhen,
			dos: component.dos,
			donts: component.donts,
			dataAttributes: component.dataAttributes,
		}));

		expect(JSON.parse(JSON.stringify(surface))).toEqual(snapshot);
	});

	it("writes the recipe records the docs site snapshots", () => {
		const snapshotPath = path.resolve(
			import.meta.dirname,
			"../../../apps/www/app/utilities/__snapshots__/recipes-surface.json",
		);
		const snapshot: unknown = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
		const surface = (buildAgentManifestFromFilesystem().recipes ?? []).map(
			({ name, slug, summary, useWhen, aliases, parts }) => ({
				name,
				slug,
				summary,
				useWhen,
				aliases,
				parts,
			}),
		);

		expect(JSON.parse(JSON.stringify(surface))).toEqual(snapshot);
	});

	// Why: the docs site's `find` tool answers an intent query from `useWhen`,
	// so a component without it is out of reach for a query that does not name it.
	it("names the intent of every component and layout in @useWhen", () => {
		const { components } = buildAgentManifestFromFilesystem();

		expect(
			components.filter((component) => component.useWhen == null).map(({ name }) => name),
		).toEqual([]);
	});

	it("names a component or layout in every @siblings item", () => {
		const { components } = buildAgentManifestFromFilesystem();
		const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
		const names = new Set(components.map((component) => key(component.name)));

		const unknown = components.flatMap((component) =>
			(component.siblings ?? [])
				.filter((sibling) => !names.has(key(sibling.name)))
				.map((sibling) => `${component.name}: ${sibling.name}`),
		);

		expect(unknown).toEqual([]);
	});
});
