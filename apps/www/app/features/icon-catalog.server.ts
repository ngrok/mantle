import { createMantleServerSyntaxHighlighter } from "@ngrok/mantle-server-syntax-highlighter";
import { createHash } from "node:crypto";
import bold from "../../../../packages/mantle-icons/vendor/bold.json";
import catalog from "../../../../packages/mantle-icons/vendor/catalog.json";
import duotone from "../../../../packages/mantle-icons/vendor/duotone.json";
import fill from "../../../../packages/mantle-icons/vendor/fill.json";
import light from "../../../../packages/mantle-icons/vendor/light.json";
import regular from "../../../../packages/mantle-icons/vendor/regular.json";
import thin from "../../../../packages/mantle-icons/vendor/thin.json";
import upstream from "../../../../packages/mantle-icons/vendor/upstream.json";
import { type IconWeight, iconSlug } from "~/features/icon-names";
import type { IconSearchEntry } from "~/features/icon-search";

/** One `<path>` of an icon weight. */
export type IconPath = {
	d: string;
	opacity?: string;
};

/** What the detail panel shows for one icon. */
export type IconDetail = {
	name: string;
	categories: string[];
	tags: string[];
	alias?: string;
	paths: Record<IconWeight, IconPath[]>;
};

const pathsByWeight: Record<IconWeight, Record<string, string>> = {
	regular,
	thin,
	light,
	bold,
	fill,
	duotone,
};

type CatalogEntry = { categories: string[]; tags: string[]; alias?: string };
const catalogEntries: Record<string, CatalogEntry> = catalog;

/** Captures the `d` and the optional `opacity` of each `<path>`, as `scripts/generate.ts` in mantle-icons does. */
const PATH_RE = /<path d="([^"]*)"(?: opacity="([^"]*)")?\/>/g;

const parsePaths = (svg: string): IconPath[] =>
	[...svg.matchAll(PATH_RE)].map(([, d = "", opacity]) =>
		opacity == null ? { d } : { d, opacity },
	);

/** The version of `@phosphor-icons/core` that the paths come from. */
export const upstreamVersion = upstream.version;

/** The categories, sorted, with the number of icons in each. */
export const iconCategories: Array<{ name: string; count: number }> = [
	...Object.values(catalogEntries)
		.flatMap((entry) => entry.categories)
		.reduce(
			(counts, category) => counts.set(category, (counts.get(category) ?? 0) + 1),
			new Map<string, number>(),
		)
		.entries(),
]
	.map(([name, count]) => ({ name, count }))
	.toSorted((a, b) => a.name.localeCompare(b.name, "en"));

/** The search entry of each icon, in the order of the vendored files. */
export const iconSearchEntries: IconSearchEntry[] = Object.entries(catalogEntries).map(
	([name, entry]) => ({
		name,
		// Why a set: a tag often repeats a category or a word of the name.
		keywords: [
			...new Set(
				// Why the alias twice: `archive-box` finds its words, and `ArchiveBox` finds the whole name.
				[
					...entry.tags,
					...entry.categories,
					entry.alias == null ? [] : [iconSlug(entry.alias), entry.alias],
				]
					.flat()
					.join(" ")
					.toLowerCase()
					.split(/[\s&-]+/)
					.filter(Boolean),
			),
		].join(" "),
		categories: entry.categories,
	}),
);

/** The export name of each icon, in the order of the vendored files. */
export const iconNames = iconSearchEntries.map((entry) => entry.name);

/** The body of `/icons/search-index.txt`. `parseIconSearchIndex` reads it. */
export const iconSearchIndex = iconSearchEntries
	.map((entry) => `${entry.name}\t${entry.categories.join(",")}\t${entry.keywords}`)
	.join("\n");

/**
 * The regular weight of each icon as one SVG sprite. A tile draws its icon
 * with `<use href="…#Name">`, so the page HTML holds no path data and the
 * browser caches the paths once.
 */
export const regularSprite = `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(regular)
	.map(([name, svg]) => `<symbol id="${name}" viewBox="0 0 256 256">${svg}</symbol>`)
	.join("")}</svg>`;

const shortHash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 10);

/** The URL of the sprite. Its hash changes when the paths change, so a browser can keep it. */
export const regularSpriteHref = `/icons/sprite.svg?v=${shortHash(regularSprite)}`;

/** The URL of the search index, with a hash of its content. */
export const iconSearchIndexHref = `/icons/search-index.txt?v=${shortHash(iconSearchIndex)}`;

const nameBySlug = new Map(Object.keys(catalogEntries).map((name) => [iconSlug(name), name]));

/**
 * The detail of the icon at a URL slug, such as `arrow-left`, or `undefined`
 * for a slug that names no icon.
 *
 * @example
 * iconDetail("acorn")?.paths.bold; // [{ d: "M232,104a56…" }]
 */
export function iconDetail(slug: string): IconDetail | undefined {
	const name = nameBySlug.get(slug);
	const entry = name == null ? undefined : catalogEntries[name];
	if (name == null || entry == null) {
		return undefined;
	}
	const pathsOf = (weight: IconWeight) => parsePaths(pathsByWeight[weight][name] ?? "");
	return {
		name,
		categories: entry.categories,
		tags: entry.tags,
		alias: entry.alias,
		paths: {
			regular: pathsOf("regular"),
			thin: pathsOf("thin"),
			light: pathsOf("light"),
			bold: pathsOf("bold"),
			fill: pathsOf("fill"),
			duotone: pathsOf("duotone"),
		},
	};
}

const highlighter = createMantleServerSyntaxHighlighter();

/** Highlights TSX for a `CodeBlock`, with no line numbers. */
export function highlightTsx(code: string) {
	return highlighter.highlight({ code, language: "tsx", showLineNumbers: false });
}
