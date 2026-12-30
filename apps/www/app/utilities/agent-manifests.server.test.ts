import { readFileSync, readdirSync } from "node:fs";
import mantlePackageJson from "@ngrok/mantle/package.json" with { type: "json" };
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

import {
	layoutPages,
	previewComponentCategoryLookup,
	previewComponents,
	prodReadyComponents,
} from "~/components/navigation-data";
import { canonicalHref } from "~/utilities/canonical-origin";
import { sourceHash } from "../../../../packages/mantle/scripts/agent-manifest";
import { buildSiteAgentManifest } from "./agent-manifest.server";
import { findRecords, recordsOf } from "./mcp/tools";
import { buildSearchEntries } from "./search-index.server";

describe("the site's agent manifest", () => {
	// Why one build for the file: a build reads every component's source. One build for each test
	// ran past the test timeout on a loaded CPU. No test changes the manifest.
	let manifest: Awaited<ReturnType<typeof buildSiteAgentManifest>>;
	beforeAll(async () => {
		manifest = await buildSiteAgentManifest();
	});

	// The shared builder takes the origin as an input. Wiring the package's
	// public origin in by mistake would point a preview deploy's URLs at prod.
	it("builds every URL on the canonical origin", () => {
		const button = manifest.components.find((component) => component.name === "Button");
		const useBreakpoint = manifest.hooks.find((hook) => hook.name === "useBreakpoint");
		const cx = manifest.utilities.find((utility) => utility.name === "cx");

		expect(button).toMatchObject({
			docsUrl: canonicalHref("/components/actions/button"),
			markdownUrl: canonicalHref("/components/actions/button.md"),
		});
		expect(useBreakpoint?.docsUrl).toBe(canonicalHref("/hooks"));
		expect(cx?.markdownUrl).toBe(canonicalHref("/utils/cx.md"));
	});

	// The MCP serves the docs as a version's contract only when the hashes
	// match, so the site's bundled source must hash the same as the files under
	// `src` that the package build reads from disk.
	it("hashes the same source as the package build", () => {
		const srcDir = path.resolve(import.meta.dirname, "../../../../packages/mantle/src");
		const files: Record<string, string> = {};
		for (const filePath of readdirSync(srcDir, { recursive: true, encoding: "utf8" })) {
			if (/\.tsx?$/.test(filePath)) {
				files[filePath.split(path.sep).join("/")] = readFileSync(
					path.join(srcDir, filePath),
					"utf8",
				);
			}
		}

		expect(manifest.sourceHash).toBe(sourceHash(files, mantlePackageJson));
	});

	// The manifest reads the docs tree; the sidebar lists pages by hand. A page
	// with no sidebar entry, a sidebar entry with no page, or a frontmatter
	// title that drifts from its sidebar label shows up here.
	it("lists the same components as the docs sidebar, under the same names", () => {
		const sidebar = [...prodReadyComponents, ...previewComponents, ...layoutPages].toSorted();
		const listed = manifest.components.map((component) => component.name).toSorted();

		expect(listed).toEqual(sidebar);
	});

	// A preview page's URL carries no category, so the page declares one in its
	// frontmatter. The sidebar declares it a second time; the two must agree.
	it("gives a preview component the category the sidebar declares", () => {
		for (const name of previewComponents) {
			const entry = manifest.components.find((component) => component.name === name);
			expect(entry?.status).toBe("preview");
			expect(entry?.category).toBe(previewComponentCategoryLookup[name]);
		}
	});

	// The site feeds the builder its bundled raw source. A glob that stops
	// matching a directory leaves components with no JSDoc and no examples.
	it("reads every component's JSDoc through the bundled source", () => {
		const componentsMissingJsdoc = manifest.components
			.filter((component) => component.jsdoc == null)
			.map((component) => component.name);

		expect(componentsMissingJsdoc).toEqual([]);
	});

	it("puts a page's aliases into its search keywords", () => {
		const entries = buildSearchEntries({
			components: { components: manifest.components },
			hooks: { hooks: manifest.hooks },
			utilities: { utilities: manifest.utilities },
		});
		const dialog = entries.find((entry) => entry.name === "Dialog");

		expect(dialog?.keywords).toContain("modal");
	});
	// The MCP `find` tool ranks the site manifest. A gap report asked for a divider with a
	// label in the middle and got no strong match, though Separator builds one.
	it("finds Separator for a divider with a text label", () => {
		const records = recordsOf({ manifest });

		const [top] = findRecords(records, {
			query: "horizontal separator divider text label middle",
		});

		expect(top).toEqual(
			expect.objectContaining<{ record: unknown; strong: boolean }>({
				record: expect.objectContaining({ name: "Separator" }),
				strong: true,
			}),
		);
	});
	// An alias word scores high, so an alias that names a different part sends agents to the wrong page.
	it("ranks a page that lists an alias first for that alias", () => {
		const records = recordsOf({ manifest });

		const misses = manifest.components.flatMap((component) =>
			(component.aliases ?? [])
				.map((alias) => ({ alias, top: findRecords(records, { query: alias })[0]?.record }))
				.filter(({ alias, top }) => !top?.aliases?.includes(alias))
				.map(({ alias, top }) => `${alias} -> ${top?.name}`),
		);

		expect(misses).toEqual([]);
	});
	// The Separator search words must not rank a divider above Label for a plain label query.
	it("ranks Label above Separator for a text label", () => {
		const records = recordsOf({ manifest });

		const names = findRecords(records, { query: "text label" }).map(({ record }) => record.name);

		const rank = (name: string) => (names.includes(name) ? names.indexOf(name) : names.length);

		expect(rank("Label")).toBeLessThan(rank("Separator"));
	});
	// Each query is a recent `find` with no strong match in the MCP feed.
	it.each([
		["monospace inline code bytes display", "Code"],
		["pick one value few fixed numeric", "Radio Group"],
		["horizontal bar chart scores small label", "Bar Chart"],
		["removable badge tag dismiss button", "Badge"],
		["segmented control pick one three none", "Segmented Control"],
	])("finds a strong match for %s", (query, name) => {
		const records = recordsOf({ manifest });

		expect(findRecords(records, { query })[0]).toEqual(
			expect.objectContaining<{ record: unknown; strong: boolean }>({
				record: expect.objectContaining({ name }),
				strong: true,
			}),
		);
	});
	// Mantle has no part for these queries. A part name in the query must not hide the gap.
	it.each([
		"rich text editor with code completion",
		"card carousel slider",
		"dialog wizard with steps",
	])("finds no strong match for %s", (query) => {
		const records = recordsOf({ manifest });

		expect(findRecords(records, { query })[0]?.strong).toBe(false);
	});
	// A part of a qualified alias must not win: "text field" of "multiline text field" is not Text Area.
	it.each([
		["label a text field", "Field"],
		["labeled text input", "Input"],
	])("ranks the plain part first for %s", (query, name) => {
		const records = recordsOf({ manifest });

		expect(findRecords(records, { query })[0]?.record.name).toBe(name);
	});
});
