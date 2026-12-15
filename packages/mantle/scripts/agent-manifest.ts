/**
 * The agent manifest: one structured record per component, hook, and utility
 * that `@ngrok/mantle` ships, built from the docs pages and the source JSDoc.
 *
 * Two callers build it from the same inputs. The package build reads the
 * filesystem and writes `dist/agent.json` and `dist/llms.txt`, so an agent
 * with no network reads the manifest from `node_modules`. The docs site feeds
 * its bundled raw sources and serves the same records at `/api/*.json`. The
 * module is pure: it never touches the filesystem, so both callers share it.
 */

import { createHash } from "node:crypto";

/**
 * Where mantle differs from other UI libraries (Bootstrap, MUI, shadcn/ui,
 * Radix, Chakra, Ant Design) for every component. Each rule names the habit
 * that those libraries teach, then what mantle wants instead. A rule for one
 * component goes in that component's `@dont` JSDoc tag, not here.
 *
 * `dist/llms.txt`, `dist/agent.json`, the site's `llms.txt`, the agent skill,
 * and the "For AI agents" docs page all render this list.
 */
const houseDonts = [
	'Import from `@ngrok/mantle`: it has no root entry. Import each part from its own subpath, such as `import { Button } from "@ngrok/mantle/button";`.',
	'Look for a `primary` or `secondary` color, or a `variant` or `color` prop on an action, as Bootstrap and MUI teach. `appearance` sets the visual weight and `intent` sets the tone. The primary action is `appearance="filled" intent="neutral"`, and `intent="accent"` is for deliberate brand emphasis only.',
	"Look for a prop bag that reaches an inner element, such as MUI's `slotProps` or a `contentProps` object. Render that part of the compound, such as `Dialog.Content`, and pass it props.",
	"Change the rendered element with an `as`, `component`, or `render` prop. Pass `asChild` and one element child, such as a router `Link`.",
	"Style with `sx`, style props, or a theme object. Pass Tailwind classes in `className`, composed with `cx` from `@ngrok/mantle/cx`. The consumer's `className` wins.",
	"Use `isOpen`, `onClose`, or `visible` for open state, or expect `onChange` to receive a chosen value. A part with open, chosen, or checked state takes `open`, `defaultOpen`, and `onOpenChange`; `value`, `defaultValue`, and `onValueChange`; or `checked`, `defaultChecked`, and `onCheckedChange`, and each callback receives the new value. `onChange` stays the native DOM event, as on `Input`.",
	"Skip the root part of a compound, or nest its parts in a shape of your own. Follow the tree in the compound's composition example. When the compound has a root part, start from it: `X.Root`, or a variant root such as `Command.DialogRoot`.",
	"Pass the icon of a part that takes an `icon` prop, such as `Button` or `Badge`, as a child, or set a `weight` prop on an icon. Pass it through `icon`, and import one weight per module, such as `@ngrok/mantle-icons/FireFill`. A second icon, such as a trailing caret, is the one icon that goes in `children`.",
	"Use a `1`–`12` color scale (Radix Colors) or palette keys such as `primary.main` (MUI). Colors use Tailwind's `50`–`950` steps, such as `text-accent-600`, and text tokens such as `text-strong`, `text-body`, and `text-muted`.",
] as const;

/** The docs sidebar categories, in the order the site lists them. */
const componentCategories = [
	"Actions",
	"AI",
	"Charts",
	"Data Display",
	"Feedback",
	"Forms",
	"Navigation",
	"Overlays",
	"Primitives",
	"Structure",
] as const;

/** One of the docs sidebar component categories. */
type ComponentCategory = (typeof componentCategories)[number];

/**
 * A sibling component that answers an adjacent intent, read from a
 * `@siblings` JSDoc list item.
 */
type AgentManifestSibling = {
	/** The sibling's display name or part name, as written in the backticks. */
	name: string;
	/** When a consumer reaches for the sibling instead. */
	boundary: string;
};

/**
 * One row of a "Data attributes" table in a docs page's API reference: an
 * attribute that a part renders, which a consumer can style or select against.
 */
type AgentManifestDataAttribute = {
	/** The part the row documents, from the `###` heading above its table (e.g. "Tabs.List"). */
	part: string;
	/** The attribute name (e.g. "data-orientation"). */
	name: string;
	/** The values it takes, as the docs write them (e.g. `"horizontal"` \| `"vertical"`). */
	value: string;
	/** What the attribute means and when it is present. */
	description: string;
};

/**
 * One component or layout entry. The fields are stable and self-describing,
 * because LLMs, code-generation agents, and external tooling read them.
 */
type AgentManifestComponent = {
	/** Display name as used in the docs sidebar (e.g. "Data Table"). */
	name: string;
	/** URL slug under the docs site (e.g. "components/data-display/data-table"). */
	slug: string;
	/**
	 * What the export is. `component` owns an interaction or widget and is
	 * documented under `/components/<category>/`; `layout` owns page or viewport
	 * structure and is documented under `/layouts/`.
	 */
	kind: "component" | "layout";
	/**
	 * Docs sidebar category (e.g. "Data Display"). Present on every
	 * `kind: "component"` entry; layouts are a flat family and carry none.
	 */
	category?: ComponentCategory;
	/** Lifecycle status. `preview` components have unstable APIs. */
	status: "stable" | "preview";
	/** ESM import path for the component (e.g. "@ngrok/mantle/data-table"). */
	importPath: string;
	/** Absolute docs URL (HTML rendering). */
	docsUrl: string;
	/** Absolute docs URL serving plain markdown. */
	markdownUrl: string;
	/** One-line summary from the docs page frontmatter, when the page has one. */
	summary?: string;
	/**
	 * First sentence of the JSDoc block on the component's primary exported
	 * identifier: the text hovering the import shows.
	 */
	jsdoc?: string;
	/**
	 * Body of each `@example` block on the primary exported identifier, in
	 * declaration order. For a compound component the first is the full part
	 * tree. Omitted when the source has none.
	 */
	examples?: string[];
	/**
	 * Search words that name the same thing in other libraries, from the docs
	 * page's `aliases` frontmatter (`modal` for Dialog, `drawer` for Sheet).
	 * Omitted when the page lists none.
	 */
	aliases?: string[];
	/**
	 * The sibling components that answer an adjacent intent, from the
	 * `@siblings` JSDoc tag. Omitted when the JSDoc carries no tag.
	 */
	siblings?: AgentManifestSibling[];
	/** The situation this component is for, from the `@useWhen` JSDoc tag. */
	useWhen?: string;
	/**
	 * What a consumer does to use the component as mantle intends, one rule
	 * per `@do` JSDoc tag. Omitted when the JSDoc carries no tag.
	 */
	dos?: string[];
	/**
	 * What a consumer must not do, one rule per `@dont` JSDoc tag. Each names
	 * the habit that other UI libraries teach and what mantle wants instead.
	 * Omitted when the JSDoc carries no tag.
	 */
	donts?: string[];
	/**
	 * Every attribute the parts render for styling or coordination, from the
	 * "Data attributes" tables in the docs page's API reference, in page order.
	 * Omitted when the page has none.
	 */
	dataAttributes?: AgentManifestDataAttribute[];
};

/** One hook entry. Every hook imports from `@ngrok/mantle/hooks`. */
type AgentManifestHook = {
	/** Exported identifier, e.g. "useBreakpoint". */
	name: string;
	/** ESM import path. Always "@ngrok/mantle/hooks". */
	importPath: string;
	/** Absolute docs URL for the hooks page. */
	docsUrl: string;
	/** Absolute markdown URL for the hooks page. */
	markdownUrl: string;
	/** One-line summary from the hook's JSDoc, when it has one. */
	summary?: string;
	/** Body of each `@example` block on the hook, in declaration order. */
	examples?: string[];
};

/** One utility entry. */
type AgentManifestUtility = {
	/** Display name (e.g. "cx", "composeRefs"). */
	name: string;
	/** ESM import path (e.g. "@ngrok/mantle/cx"). */
	importPath: string;
	/** Absolute docs URL. */
	docsUrl: string;
	/** Absolute markdown URL. */
	markdownUrl: string;
	/** One-line summary from the utility's JSDoc, when it has one. */
	summary?: string;
	/** Body of each `@example` block on the primary export, in declaration order. */
	examples?: string[];
};

/**
 * One recipe entry: a docs page under `recipes/` that composes mantle parts
 * with state, data, or routing. The MCP `find` and `get` tools read the same records.
 */
type AgentManifestRecipe = {
	/** The page title (e.g. "Query from the URL"). */
	name: string;
	/** URL slug under the docs site (e.g. "recipes/query-from-the-url"). */
	slug: string;
	/** Absolute docs URL (HTML rendering). */
	docsUrl: string;
	/** Absolute docs URL serving plain markdown, with the full recipe code. */
	markdownUrl: string;
	/** One-line summary from the page's `description` frontmatter. */
	summary?: string;
	/** The situation the recipe is for, from the `useWhen` frontmatter. */
	useWhen?: string;
	/** Other names for the recipe, such as a designer's words, from the `aliases` frontmatter. */
	aliases?: string[];
	/**
	 * The `name` of each component, layout, hook, or utility entry the recipe
	 * composes, from the `parts` frontmatter. Matching ignores case, spaces, and
	 * dashes, so `DataTable` names the "Data Table" entry.
	 */
	parts: string[];
};

/** The live endpoints that serve the same records, keyed by purpose. */
type AgentManifestEndpoints = {
	docs: string;
	forAiAgents: string;
	/** The hosted, read-only MCP server (streamable HTTP transport). */
	mcp: string;
	llmsTxt: string;
	llmsFullTxt: string;
	components: string;
	hooks: string;
	utilities: string;
	package: string;
	changelog: string;
	searchIndex: string;
	schema: string;
};

/** The whole manifest, the shape of `dist/agent.json`. */
type AgentManifest = {
	/** The package name, `@ngrok/mantle`. */
	name: string;
	/** The published package version the records describe. */
	version: string;
	/** Canonical docs origin. */
	origin: string;
	/** The live endpoints that serve the same records. */
	endpoints: AgentManifestEndpoints;
	/** Every importable `@ngrok/mantle/*` specifier, sorted. */
	subpaths: string[];
	/** Stable and preview components plus layouts, sorted by display name. */
	components: AgentManifestComponent[];
	/** Public hooks, sorted by name. */
	hooks: AgentManifestHook[];
	/** Public utilities, sorted by name. */
	utilities: AgentManifestUtility[];
	/** Recipes, sorted by name. Older versions do not ship them. */
	recipes?: AgentManifestRecipe[];
	/**
	 * The {@link houseDonts}: where mantle differs from other UI libraries for
	 * every component. Older versions do not ship them.
	 */
	donts?: string[];
	/**
	 * The {@link sourceHash} of the package source the records come from.
	 * Older versions do not ship it.
	 */
	sourceHash?: string;
};

/** A docs page as the builder reads it: its URL slug, its parsed frontmatter, and its source. */
type DocPage = {
	/** The slug without a leading slash, e.g. `components/actions/button`. */
	slug: string;
	/** The page's parsed YAML frontmatter. */
	frontmatter: Record<string, unknown>;
	/** The page's raw MDX. The builder reads its data-attribute tables. */
	mdx?: string;
};

/** What a caller passes to {@link buildAgentManifest}. */
type AgentManifestInputs = {
	/** The package name. */
	name: string;
	/** The package version. */
	version: string;
	/** The docs origin every `docsUrl` and `markdownUrl` is built on, with no trailing slash. */
	origin: string;
	/** Every importable `@ngrok/mantle/*` specifier; see {@link importableSubpaths}. */
	subpaths: string[];
	/** Every docs page. The builder picks the component and layout pages itself. */
	docs: DocPage[];
	/**
	 * Reads one package source file. `basePath` is relative to `packages/mantle/src`
	 * and may omit its `.ts` or `.tsx` extension. Returns `undefined` when the
	 * file does not exist.
	 */
	readSource: (basePath: string) => string | undefined;
	/** The {@link sourceHash} of the same source that `readSource` reads. */
	sourceHash: string;
};

/**
 * Hash the package source, keyed by its `packages/mantle/src`-relative path,
 * and the dependency ranges of `package.json`. Only `.ts` and `.tsx` files
 * count, and test files do not. A docs build and a published version
 * with the same hash have the same API, even when the docs build carries
 * unreleased changes under the same version number.
 *
 * @example
 * sourceHash({ "components/button/button.tsx": "export function Button() {}" }, packageJson);
 * // => "3f1c…" (64 hex characters)
 */
function sourceHash(
	files: Readonly<Record<string, string>>,
	packageJson: { dependencies?: object; peerDependencies?: object },
): string {
	const hash = createHash("sha256");
	// Why the dependencies: a part such as `Calendar` inherits the props of a dependency.
	hash.update(`${JSON.stringify([packageJson.dependencies, packageJson.peerDependencies])}\0`);
	const paths = Object.keys(files).filter(
		(filePath) => /\.tsx?$/.test(filePath) && !/\.test\.tsx?$/.test(filePath),
	);
	for (const filePath of paths.toSorted()) {
		hash.update(`${filePath}\0${files[filePath]}\0`);
	}
	return hash.digest("hex");
}

/**
 * Docs pages whose import subpath differs from their slug leaf, because the
 * component ships from a sibling's module.
 */
const importPathOverrides: Record<string, string> = {
	"components/actions/icon-button": "@ngrok/mantle/button",
	"components/forms/number-input": "@ngrok/mantle/input",
	"components/forms/password-input": "@ngrok/mantle/input",
	"components/forms/search-input": "@ngrok/mantle/input",
	"components/feedback/progress-bar": "@ngrok/mantle/progress",
	"components/feedback/progress-donut": "@ngrok/mantle/progress",
};

/** Matches an export key that names a file, such as `./mantle.css`. */
const FILE_EXTENSION_RE = /\.[a-z]+$/;

/**
 * Sorted list of importable `@ngrok/mantle/*` specifiers, derived from
 * `package.json#exports`. A key with a file extension is a file, such as
 * `./mantle.css`, `./agent.json`, or `./tokens.json`, not a module, so the
 * list skips it.
 *
 * @example
 * importableSubpaths({ "./button": {}, "./mantle.css": "./dist/mantle.css" });
 * // => ["@ngrok/mantle/button"]
 */
function importableSubpaths(exports: Record<string, unknown>): string[] {
	return Object.keys(exports)
		.filter((key) => key.startsWith("./") && !FILE_EXTENSION_RE.test(key))
		.map((key) => `@ngrok/mantle/${key.slice(2)}`)
		.toSorted((a, b) => a.localeCompare(b));
}

/**
 * Parse the YAML subset mantle's docs frontmatter uses: `key: value` scalars,
 * plain or quoted, and string lists, inline (`[a, b]`) or as `- item` lines.
 * Throws on a line it cannot read, so a build never ships a half-read page.
 *
 * @example
 * parseFrontmatter("---\ntitle: Dialog\naliases: [modal]\n---\n# Dialog");
 * // => { title: "Dialog", aliases: ["modal"] }
 */
function parseFrontmatter(source: string): Record<string, unknown> {
	const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
	if (match == null) {
		return {};
	}
	const block = match[1] ?? "";
	const result: Record<string, unknown> = {};
	const lines = block.split(/\r?\n/);
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index] ?? "";
		if (line.trim() === "" || line.trimStart().startsWith("#")) {
			continue;
		}
		const keyMatch = line.match(/^([A-Za-z_][\w-]*):(?:[ \t]+(.*))?$/);
		if (keyMatch == null) {
			throw new Error(`Cannot parse the frontmatter line "${line}".`);
		}
		const key = keyMatch[1] ?? "";
		const rawValue = stripComment(keyMatch[2] ?? "");
		if (rawValue === "") {
			const items: string[] = [];
			while (index + 1 < lines.length && /^\s+-\s+/.test(lines[index + 1] ?? "")) {
				index += 1;
				items.push(parseScalar(stripComment((lines[index] ?? "").replace(/^\s+-\s+/, ""))));
			}
			result[key] = items;
			continue;
		}
		if (rawValue.startsWith("[")) {
			if (!rawValue.endsWith("]")) {
				throw new Error(`Cannot parse the frontmatter list "${line}".`);
			}
			const inner = rawValue.slice(1, -1).trim();
			result[key] =
				inner === "" ? [] : splitInlineList(inner).map((item) => parseScalar(item.trim()));
			continue;
		}
		result[key] = parseScalar(rawValue);
	}
	return result;
}

/**
 * Walk a YAML value and report whether each index sits inside a quoted span,
 * so a comment marker or a list comma inside quotes is not read as syntax.
 * A double-quoted span honors a backslash escape; a single-quoted span honors
 * a doubled quote.
 */
function quotedSpans(value: string): boolean[] {
	const inside: boolean[] = [];
	let quote: '"' | "'" | null = null;
	for (let index = 0; index < value.length; index += 1) {
		const character = value[index];
		inside.push(quote != null);
		if (quote == null) {
			if (character === '"' || character === "'") {
				quote = character;
				inside[index] = true;
			}
			continue;
		}
		if (quote === '"' && character === "\\") {
			index += 1;
			inside.push(true);
			continue;
		}
		if (character === quote) {
			if (quote === "'" && value[index + 1] === "'") {
				index += 1;
				inside.push(true);
				continue;
			}
			quote = null;
		}
	}
	return inside;
}

/**
 * Cut a YAML inline comment: a `#` at the start of the value or after
 * whitespace, outside a quoted span. Returns the value trimmed.
 *
 * @example
 * stripComment('"a # b" # c'); // '"a # b"'
 */
function stripComment(value: string): string {
	const inside = quotedSpans(value);
	for (let index = 0; index < value.length; index += 1) {
		if (
			value[index] === "#" &&
			!inside[index] &&
			(index === 0 || /\s/.test(value[index - 1] ?? ""))
		) {
			return value.slice(0, index).trim();
		}
	}
	return value.trim();
}

/**
 * Split the inside of a YAML inline list on the commas outside quoted spans,
 * so `"a, b", c` reads as two items.
 */
function splitInlineList(inner: string): string[] {
	const inside = quotedSpans(inner);
	const items: string[] = [];
	let start = 0;
	for (let index = 0; index < inner.length; index += 1) {
		if (inner[index] === "," && !inside[index]) {
			items.push(inner.slice(start, index));
			start = index + 1;
		}
	}
	items.push(inner.slice(start));
	return items;
}

/** Read one YAML scalar: a double-quoted, single-quoted, or plain string. */
function parseScalar(value: string): string {
	if (value.startsWith('"')) {
		if (!value.endsWith('"') || value.length < 2) {
			throw new Error(`Cannot parse the frontmatter scalar ${value}.`);
		}
		return value.slice(1, -1).replace(/\\(["\\])/g, "$1");
	}
	if (value.startsWith("'")) {
		if (!value.endsWith("'") || value.length < 2) {
			throw new Error(`Cannot parse the frontmatter scalar ${value}.`);
		}
		return value.slice(1, -1).replace(/''/g, "'");
	}
	return value;
}

/**
 * Locate a JSDoc block (`/** ... *\/`) immediately preceding the given
 * declaration index. Tolerates whitespace and `//` line comments between the
 * JSDoc close and the declaration, as TypeScript does. Returns `undefined`
 * when any other content intervenes, so a JSDoc from an unrelated earlier
 * declaration never lifts.
 */
function findPrecedingJsDoc(source: string, declarationIndex: number): string | undefined {
	const before = source
		.slice(0, declarationIndex)
		.trimEnd()
		.replace(/(?:\n\s*\/\/[^\n]*)+$/, "")
		.trimEnd();
	if (!before.endsWith("*/")) {
		return undefined;
	}
	const closeIndex = before.lastIndexOf("*/");
	const openIndex = before.lastIndexOf("/**", closeIndex);
	if (openIndex < 0 || openIndex >= closeIndex) {
		return undefined;
	}
	return before.slice(openIndex, closeIndex + 2);
}

/** Strip the `/** … *\/` wrapper and the per-line `*` markers. */
function jsDocLines(jsdoc: string): string[] {
	return jsdoc
		.replace(/^\/\*\*/, "")
		.replace(/\*\/$/, "")
		.split("\n")
		.map((line) => line.replace(/^\s*\*\s?/, ""));
}

/**
 * Extract the first sentence of a JSDoc block's description, ignoring
 * `@tag` lines.
 *
 * "First sentence" means the text up to the first `.` followed by whitespace
 * and an uppercase letter, or up to the first `@<tag>` line, whichever comes
 * first. The uppercase requirement keeps an abbreviation such as `e.g.`
 * whole. The search runs over the first paragraph only, so a summary that
 * ends in front of a markdown block stops there. Returns `undefined` when the
 * block has no description text.
 *
 * @example
 * firstSentenceFromJsDoc("/**\n * The palette's query field. It filters.\n *\/");
 * // => "The palette's query field."
 */
function firstSentenceFromJsDoc(jsdoc: string): string | undefined {
	const stripped = jsDocLines(jsdoc).join("\n").trim();
	if (!stripped) {
		return undefined;
	}

	const tagMatch = stripped.match(/^[ \t]*@\w+/m);
	const description = (tagMatch ? stripped.slice(0, tagMatch.index ?? 0) : stripped).trim();
	if (!description) {
		return undefined;
	}

	// Why the paragraph cut: a summary that ends in front of a markdown block (a
	// bold lead-in, a bullet list, a table row) has no uppercase letter after its
	// period, so the sentence search reaches `\.$` and swallows the whole block.
	const [firstParagraph] = description.split(/\n[ \t]*\n/);

	// An inline `{@link Target}` tag reads as raw JSDoc syntax in a plain-text
	// summary, so it renders as its label, else its target.
	const flattened = (firstParagraph ?? description)
		.replace(/\s+/g, " ")
		.replace(
			/\{@link\s+([^}|\s]+)(?:[|\s]+([^}]+))?\}/g,
			(_match, target: string, label?: string) => (label ?? target).trim(),
		)
		.trim();
	const sentenceEnd = flattened.search(/\.\s+(?=[A-Z])|\.$/);
	if (sentenceEnd === -1) {
		return flattened;
	}
	return flattened.slice(0, sentenceEnd + 1);
}

/**
 * Collect the body of every `@<tag>` block in a JSDoc comment: the text on
 * the tag line plus every line after it, up to the next block tag or the end
 * of the comment. A leading `@word` inside a fenced code block is example
 * content, not a tag, so the fence state gates tag detection.
 *
 * Returns one trimmed string per block, in source order, and an empty array
 * when the comment has no such tag.
 *
 * @example
 * blocksForTag("/**\n * @example\n * <Foo />\n * @see x\n *\/", "example");
 * // => ["<Foo />"]
 */
function blocksForTag(jsdoc: string, tag: string): string[] {
	const blocks: string[] = [];
	let current: string[] | null = null;
	let inFence = false;

	const flush = () => {
		if (current == null) {
			return;
		}
		const text = current.join("\n").trim();
		if (text) {
			blocks.push(text);
		}
		current = null;
	};

	for (const line of jsDocLines(jsdoc)) {
		// Why track fences outside a block too: a fence in another tag can show a literal `@do`.
		if (/^[ \t]*```/.test(line)) {
			inFence = !inFence;
			current?.push(line);
			continue;
		}
		const tagMatch = inFence ? null : line.match(/^[ \t]*@(\w+)/);
		if (tagMatch) {
			flush();
			if (tagMatch[1] === tag) {
				current = [];
				const inline = line.replace(/^[ \t]*@\w+[ \t]?/, "");
				if (inline.trim()) {
					current.push(inline);
				}
			}
			continue;
		}
		if (current != null) {
			current.push(line);
		}
	}
	flush();

	return blocks;
}

/**
 * Extract the body of each `@example` block from a JSDoc comment. Fenced code
 * blocks are preserved as authored.
 *
 * @example
 * examplesFromJsDoc("/**\n * @example\n * ```tsx\n * <Foo />\n * ```\n *\/");
 * // => ["```tsx\n<Foo />\n```"]
 */
function examplesFromJsDoc(jsdoc: string): string[] {
	return blocksForTag(jsdoc, "example");
}

/**
 * Read the `@siblings` list from a JSDoc comment. Each item is
 * `- \`Name\`: when to reach for it instead.` Throws on an item in any other
 * shape, so a malformed boundary fails the build instead of shipping as prose.
 *
 * @example
 * siblingsFromJsDoc("/**\n * @siblings\n * - `Well`: recessed content.\n *\/");
 * // => [{ name: "Well", boundary: "recessed content." }]
 */
function siblingsFromJsDoc(jsdoc: string): AgentManifestSibling[] {
	const siblings: AgentManifestSibling[] = [];
	for (const block of blocksForTag(jsdoc, "siblings")) {
		for (const line of block.split("\n")) {
			if (line.trim() === "") {
				continue;
			}
			const match = line.match(/^\s*-\s+`([^`]+)`:\s*(\S.*)$/);
			if (match == null) {
				throw new Error(
					`Cannot parse the @siblings item "${line.trim()}". Write it as "- \`Name\`: when to use it instead."`,
				);
			}
			siblings.push({ name: match[1] ?? "", boundary: (match[2] ?? "").trim() });
		}
	}
	return siblings;
}

/**
 * Read the `@useWhen` text from a JSDoc comment, whitespace collapsed.
 * Returns `undefined` when the comment carries no tag.
 *
 * @example
 * whenToUseFromJsDoc("/**\n * @useWhen A region has\n * no data.\n *\/");
 * // => "A region has no data."
 */
function whenToUseFromJsDoc(jsdoc: string): string | undefined {
	const [first] = blocksForTag(jsdoc, "useWhen");
	if (first == null) {
		return undefined;
	}
	return first.replace(/\s+/g, " ").trim();
}

/**
 * Read each `@do` or `@dont` rule from a JSDoc comment, in source order.
 * Whitespace in prose collapses to one space. A code span keeps its inner
 * spaces, and a line break in it becomes one space, as Markdown reads it.
 * Returns an empty array when the comment carries no such tag.
 *
 * @example
 * rulesFromJsDoc("/**\n * @dont Look for a `primary`\n * intent.\n *\/", "dont");
 * // => ["Look for a `primary` intent."]
 */
function rulesFromJsDoc(jsdoc: string, tag: "do" | "dont"): string[] {
	return blocksForTag(jsdoc, tag).map((block) =>
		block
			.replace(/(`+)[\s\S]*?\1|\s+/g, (match, ticks?: string) =>
				ticks == null ? " " : match.replace(/\n/g, " "),
			)
			.trim(),
	);
}

/** Escape a string for use inside a `RegExp`. */
function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The JSDoc block immediately preceding the named declaration
 * (`function <name>` or `const <name>`, with or without `export`) in a source
 * file. Returns `undefined` when the declaration or its JSDoc is absent.
 */
function jsDocForDeclaration(source: string, name: string): string | undefined {
	const declarations = [
		new RegExp(`(?:export\\s+)?function\\s+${escapeRegex(name)}\\b`),
		new RegExp(`(?:export\\s+)?const\\s+${escapeRegex(name)}\\b`),
	];
	for (const declRegex of declarations) {
		const match = declRegex.exec(source);
		if (!match) {
			continue;
		}
		const jsdoc = findPrecedingJsDoc(source, match.index);
		if (jsdoc != null) {
			return jsdoc;
		}
	}
	return undefined;
}

/**
 * The JSDoc block a module opens with, before any declaration. A barrel
 * such as `highlight-utils.ts` documents itself this way.
 */
function leadingJsDoc(source: string): string | undefined {
	const match = source.match(/^\s*\/\*\*[\s\S]*?\*\//);
	return match?.[0];
}

/**
 * Read the `data-*` rows of every "Data attributes" table in a docs page's
 * `## API Reference` section. Each row takes its part from the nearest `###`
 * heading above it in that section, else `defaultPart`: a table above the first
 * part, or under a `### Data attributes` heading, covers the whole component.
 * Tables elsewhere on the page, such as an overview under Accessibility, are
 * not read: the API reference is the contract. An ARIA or HTML row in a table
 * is not a data attribute, so it is skipped.
 *
 * @example
 * dataAttributesFromMdx("## API Reference\n\n### Tabs.List\n\n| Data Attribute | Value | Description |\n| - | - | - |\n| `data-overflowing` | `\"true\"` \\| `\"false\"` | Set once measured. |");
 * // => [{ part: "Tabs.List", name: "data-overflowing", value: '`"true"` \\| `"false"`', description: "Set once measured." }]
 */
function dataAttributesFromMdx(mdx: string, defaultPart = ""): AgentManifestDataAttribute[] {
	const rows: AgentManifestDataAttribute[] = [];
	let inReference = false;
	let inTable = false;
	let inFence = false;
	let part = defaultPart;
	for (const line of mdx.split("\n")) {
		if (line.startsWith("```")) {
			inFence = !inFence;
		}
		if (inFence) {
			continue;
		}
		if (line.startsWith("## ")) {
			inReference = line.trim() === "## API Reference";
			part = defaultPart;
		} else if (line.startsWith("### ")) {
			const heading = line.slice(4).trim();
			part = /^data attributes$/i.test(heading) ? defaultPart : heading;
		}
		// Why the split on an unescaped pipe: a value cell such as `"a"` \| `"b"` escapes its own.
		const cells = line.startsWith("|")
			? line
					.trim()
					.slice(1, -1)
					.split(/(?<!\\)\|/)
					.map((cell) => cell.trim())
			: undefined;
		if (!inReference || cells == null) {
			inTable = false;
			continue;
		}
		if (cells[0] === "Data Attribute") {
			inTable = true;
			continue;
		}
		const [name, value = "", description = ""] = cells;
		const attribute = name?.replace(/^`|`$/g, "");
		if (!inTable || attribute == null || !attribute.startsWith("data-")) {
			continue;
		}
		rows.push({ part, name: attribute, value, description });
	}
	return rows;
}

/** The summary, examples, and boundary tags one JSDoc block carries. */
type JsDocFields = {
	jsdoc?: string;
	examples?: string[];
	siblings?: AgentManifestSibling[];
	useWhen?: string;
	dos?: string[];
	donts?: string[];
};

/** Read every manifest field from one JSDoc block. Empty fields are omitted. */
function fieldsFromJsDoc(jsdoc: string): JsDocFields {
	const examples = examplesFromJsDoc(jsdoc);
	const siblings = siblingsFromJsDoc(jsdoc);
	const useWhen = whenToUseFromJsDoc(jsdoc);
	const dos = rulesFromJsDoc(jsdoc, "do");
	const donts = rulesFromJsDoc(jsdoc, "dont");
	return {
		jsdoc: firstSentenceFromJsDoc(jsdoc),
		...(examples.length > 0 ? { examples } : {}),
		...(siblings.length > 0 ? { siblings } : {}),
		...(useWhen == null ? {} : { useWhen }),
		...(dos.length > 0 ? { dos } : {}),
		...(donts.length > 0 ? { donts } : {}),
	};
}

/**
 * Walk a source file for the JSDoc on the named declaration, else the
 * module-level JSDoc, and return the manifest fields it carries. Returns an
 * empty object when the file or both blocks are absent.
 */
function fieldsForName(
	readSource: AgentManifestInputs["readSource"],
	basePath: string,
	name: string,
): JsDocFields {
	const source = readSource(basePath);
	if (source == null) {
		return {};
	}
	const jsdoc = jsDocForDeclaration(source, name) ?? leadingJsDoc(source);
	if (jsdoc == null) {
		return {};
	}
	return fieldsFromJsDoc(jsdoc);
}

/** Join path parts with `/` and drop `.` and `..` segments the way POSIX would. */
function joinPath(...parts: string[]): string {
	const segments: string[] = [];
	for (const part of parts.join("/").split("/")) {
		if (part === "" || part === ".") {
			continue;
		}
		if (part === "..") {
			segments.pop();
			continue;
		}
		segments.push(part);
	}
	return segments.join("/");
}

/**
 * Convert a kebab-case slug leaf (`data-table`) into the PascalCase
 * identifier the component is most often exported as (`DataTable`).
 */
function leafToPascal(leaf: string): string {
	return leaf
		.split("-")
		.map((part) => {
			const first = part.charAt(0);
			if (first === "") {
				return part;
			}
			return first.toUpperCase() + part.slice(1);
		})
		.join("");
}

/** Convert a kebab-case category segment (`data-display`, `ai`) into its sidebar label. */
function categoryFromSegment(segment: string): ComponentCategory {
	// Why the slug compare: an acronym such as "AI" does not title-case back from "ai".
	const category = componentCategories.find(
		(candidate) => candidate.toLowerCase().replaceAll(" ", "-") === segment,
	);
	if (category == null) {
		throw new Error(`The docs category "${segment}" is not a sidebar category.`);
	}
	return category;
}

/** Read an optional string field off a frontmatter object. */
function stringField(frontmatter: Record<string, unknown>, key: string): string | undefined {
	const value = frontmatter[key];
	return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Read an optional list of strings off a frontmatter object. */
function stringListField(
	frontmatter: Record<string, unknown>,
	key: string,
	slug: string,
): string[] | undefined {
	const value = frontmatter[key];
	if (value == null) {
		return undefined;
	}
	if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
		throw new Error(`The frontmatter "${key}" on ${slug} must be a list of strings.`);
	}
	return value.length > 0 ? value.map(String) : undefined;
}

/**
 * The docs pages that describe an importable module: `components/<category>/<leaf>`
 * and `layouts/<leaf>`. A deeper path is a supplementary sub-page and is skipped.
 */
function componentPages(docs: DocPage[]): DocPage[] {
	return docs.filter((doc) => {
		const parts = doc.slug.split("/");
		return (
			(parts[0] === "components" && parts.length === 3) ||
			(parts[0] === "layouts" && parts.length === 2)
		);
	});
}

/**
 * Read the manifest fields from the JSDoc on the primary export of a
 * component or layout docs page: the compound namespace, else the component.
 * The docs build calls it too, so a page's "Do and don't" section and the
 * manifest read one JSDoc block.
 *
 * @example
 * primaryJsDocFields({ slug: "components/actions/button", name: "Button", readSource }).donts;
 * // => ["Look for a `primary` intent: …"]
 */
function primaryJsDocFields({
	slug,
	name,
	readSource,
}: {
	/** The docs page slug, such as `components/actions/button`. */
	slug: string;
	/** The page's frontmatter title, such as "Data Table". */
	name: string;
	readSource: AgentManifestInputs["readSource"];
}): JsDocFields {
	const leaf = slug.split("/").at(-1) ?? "";
	const importPath = importPathOverrides[slug] ?? `@ngrok/mantle/${leaf}`;
	const dir = importPath.replace(/^@ngrok\/mantle\//, "");
	const candidates = new Set([leafToPascal(leaf), name.replace(/\s+/g, "")]);
	// Why a fallback: a tag-only block has no summary sentence, but its tags still count.
	let tagOnly: JsDocFields | undefined;
	for (const basePath of [
		joinPath("components", dir, leaf),
		joinPath("components", dir, "index"),
	]) {
		for (const candidate of candidates) {
			const fields = fieldsForName(readSource, basePath, candidate);
			if (fields.jsdoc != null) {
				return fields;
			}
			if (tagOnly == null && Object.keys(fields).length > 0) {
				tagOnly = fields;
			}
		}
	}
	return tagOnly ?? {};
}

/** Build one component or layout entry from its docs page and source JSDoc. */
function componentEntry(
	doc: DocPage,
	inputs: AgentManifestInputs,
	subpaths: Set<string>,
): AgentManifestComponent {
	const { slug, frontmatter } = doc;
	const parts = slug.split("/");
	const leaf = parts[parts.length - 1] ?? "";
	const name = stringField(frontmatter, "title");
	if (name == null) {
		throw new Error(`The docs page ${slug} has no frontmatter title.`);
	}

	const kind = parts[0] === "layouts" ? "layout" : "component";
	const segment = parts[1] ?? "";
	const status = segment === "preview" ? "preview" : "stable";
	let category: ComponentCategory | undefined;
	if (kind === "component") {
		if (status === "preview") {
			const declared = stringField(frontmatter, "category");
			if (declared == null) {
				throw new Error(`The preview page ${slug} must declare a frontmatter category.`);
			}
			category = categoryFromSegment(declared.toLowerCase().replace(/\s+/g, "-"));
		} else {
			category = categoryFromSegment(segment);
		}
	}

	const importPath = importPathOverrides[slug] ?? `@ngrok/mantle/${leaf}`;
	if (!subpaths.has(importPath)) {
		throw new Error(
			`The docs page ${slug} names ${importPath}, which package.json does not export.`,
		);
	}

	const fields = primaryJsDocFields({ slug, name, readSource: inputs.readSource });
	const summary = stringField(frontmatter, "description");
	const aliases = stringListField(frontmatter, "aliases", slug);
	const dataAttributes = dataAttributesFromMdx(doc.mdx ?? "", leafToPascal(leaf));
	return {
		name,
		slug,
		kind,
		...(category == null ? {} : { category }),
		status,
		importPath,
		docsUrl: `${inputs.origin}/${slug}`,
		markdownUrl: `${inputs.origin}/${slug}.md`,
		...(summary == null ? {} : { summary }),
		...fields,
		...(aliases == null ? {} : { aliases }),
		...(dataAttributes.length > 0 ? { dataAttributes } : {}),
	};
}

/** Strip every `export type { ... } from "..."` block from a barrel's source. */
function removeExportTypeBlocks(source: string): string {
	return source.replace(/export\s+type\s*\{[\s\S]*?\}\s*from\s*"[^"]+"\s*;?/g, "");
}

/**
 * Parse a barrel file and return one entry per exported value, skipping
 * `export type` declarations. `sourcePath` is relative to `packages/mantle/src`
 * with no extension.
 */
function valueExports(barrelSource: string, dir: string): { name: string; sourcePath: string }[] {
	const exportFromRegex = /export\s*\{([\s\S]*?)\}\s*from\s*"([^"]+)"/g;
	const entries: { name: string; sourcePath: string }[] = [];
	for (const match of removeExportTypeBlocks(barrelSource).matchAll(exportFromRegex)) {
		const namesBlob = match[1] ?? "";
		const fromPath = match[2] ?? "";
		const names = namesBlob
			.split(",")
			.map((piece) => piece.replace(/\/\/.*$/g, "").trim())
			.filter((piece) => piece.length > 0);
		const sourcePath = joinPath(dir, fromPath.replace(/\.js$/, ""));
		for (const name of names) {
			entries.push({ name, sourcePath });
		}
	}
	return entries;
}

/** Build the hook entries from the `hooks/index` barrel. */
function hookEntries(inputs: AgentManifestInputs): AgentManifestHook[] {
	const barrel = inputs.readSource("hooks/index");
	if (barrel == null) {
		throw new Error("The hooks barrel hooks/index is missing.");
	}
	const docsUrl = `${inputs.origin}/hooks`;
	const markdownUrl = `${inputs.origin}/hooks.md`;
	const hooks: AgentManifestHook[] = [];
	const seen = new Set<string>();
	for (const { name, sourcePath } of valueExports(barrel, "hooks")) {
		// A plain constant such as `breakpoints` sits in the barrel for proximity.
		// A hook starts with `use`; an imperative read that mirrors one starts with `get`.
		if (seen.has(name) || (!/^use[A-Z]/.test(name) && !/^get[A-Z]/.test(name))) {
			continue;
		}
		seen.add(name);
		const fields = fieldsForName(inputs.readSource, sourcePath, name);
		hooks.push({
			name,
			importPath: "@ngrok/mantle/hooks",
			docsUrl,
			markdownUrl,
			...(fields.jsdoc == null ? {} : { summary: fields.jsdoc }),
			...(fields.examples == null ? {} : { examples: fields.examples }),
		});
	}
	return hooks.toSorted((a, b) => a.name.localeCompare(b.name));
}

/**
 * The curated utilities. `cx`, `color`, `query-filter`, and `highlight-utils` are subpath
 * exports of their own; `composeRefs`, `inView`, and `sorting` ship through
 * the `@ngrok/mantle/utils` barrel and have their own docs pages. `./hooks`
 * is the hooks manifest and `./types` has no runtime entry, so neither is here.
 */
const utilityDescriptors = [
	{
		name: "cx",
		docsSlug: "utils/cx",
		importPath: "@ngrok/mantle/cx",
		sourcePath: "utils/cx/cx",
		primaryExport: "cx",
	},
	{
		name: "color",
		docsSlug: "utils/color",
		importPath: "@ngrok/mantle/color",
		sourcePath: "utils/color/colors",
		primaryExport: "namedColors",
	},
	{
		name: "composeRefs",
		docsSlug: "utils/compose-refs",
		importPath: "@ngrok/mantle/utils",
		sourcePath: "utils/compose-refs/compose-refs",
		primaryExport: "composeRefs",
	},
	{
		name: "inView",
		docsSlug: "utils/in-view",
		importPath: "@ngrok/mantle/utils",
		sourcePath: "utils/in-view",
		primaryExport: "inView",
	},
	{
		name: "query-filter",
		docsSlug: "utils/query-filter",
		importPath: "@ngrok/mantle/query-filter",
		sourcePath: "utils/query-filter/parse",
		primaryExport: "parseFilterQuery",
	},
	{
		name: "sorting",
		docsSlug: "utils/sorting",
		importPath: "@ngrok/mantle/utils",
		sourcePath: "utils/sorting/compare",
		primaryExport: "compareDatesNewestToOldest",
	},
	// `highlight-utils.ts` is a barrel, so the module-level JSDoc is its summary.
	{
		name: "highlight-utils",
		docsSlug: "utils/highlight-utils",
		importPath: "@ngrok/mantle/highlight-utils",
		sourcePath: "components/code-block/highlight-utils",
		primaryExport: "decorateHighlightedHtml",
	},
] as const;

/** Build the utility entries from the curated list. */
function utilityEntries(inputs: AgentManifestInputs): AgentManifestUtility[] {
	return utilityDescriptors
		.map((descriptor): AgentManifestUtility => {
			const fields = fieldsForName(
				inputs.readSource,
				descriptor.sourcePath,
				descriptor.primaryExport,
			);
			return {
				name: descriptor.name,
				importPath: descriptor.importPath,
				docsUrl: `${inputs.origin}/${descriptor.docsSlug}`,
				markdownUrl: `${inputs.origin}/${descriptor.docsSlug}.md`,
				...(fields.jsdoc == null ? {} : { summary: fields.jsdoc }),
				...(fields.examples == null ? {} : { examples: fields.examples }),
			};
		})
		.toSorted((a, b) => a.name.localeCompare(b.name));
}

/** A name with case, spaces, and dashes removed, so "Data Table" equals `DataTable`. */
function compactName(name: string): string {
	return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Build the recipe entries from the pages under `recipes/`. Throws when a
 * recipe lists no parts or names a part that no entry in `partNames` has.
 */
function recipeEntries(
	inputs: AgentManifestInputs,
	partNames: readonly string[],
): AgentManifestRecipe[] {
	const known = new Set(partNames.map(compactName));
	return inputs.docs
		.filter((doc) => doc.slug.startsWith("recipes/"))
		.map(({ slug, frontmatter }): AgentManifestRecipe => {
			const name = stringField(frontmatter, "title");
			if (name == null) {
				throw new Error(`The docs page ${slug} has no frontmatter title.`);
			}
			const parts = stringListField(frontmatter, "parts", slug);
			if (parts == null) {
				throw new Error(`The recipe ${slug} must list the mantle parts it composes in "parts".`);
			}
			const unknown = parts.filter((part) => !known.has(compactName(part)));
			if (unknown.length > 0) {
				throw new Error(`The recipe ${slug} names parts that mantle lacks: ${unknown.join(", ")}.`);
			}
			const summary = stringField(frontmatter, "description");
			const useWhen = stringField(frontmatter, "useWhen");
			const aliases = stringListField(frontmatter, "aliases", slug);
			return {
				name,
				slug,
				docsUrl: `${inputs.origin}/${slug}`,
				markdownUrl: `${inputs.origin}/${slug}.md`,
				...(summary == null ? {} : { summary }),
				...(useWhen == null ? {} : { useWhen }),
				...(aliases == null ? {} : { aliases }),
				parts,
			};
		})
		.toSorted((a, b) => a.name.localeCompare(b.name));
}

/** The live endpoints on `origin` that serve the same records. */
function endpointsFor(origin: string): AgentManifestEndpoints {
	return {
		docs: `${origin}/`,
		forAiAgents: `${origin}/for-ai-agents`,
		mcp: `${origin}/mcp`,
		llmsTxt: `${origin}/llms.txt`,
		llmsFullTxt: `${origin}/llms-full.txt`,
		components: `${origin}/api/components.json`,
		hooks: `${origin}/api/hooks.json`,
		utilities: `${origin}/api/utils.json`,
		package: `${origin}/api/package.json`,
		changelog: `${origin}/api/changelog.json`,
		searchIndex: `${origin}/api/search-index.json`,
		schema: `${origin}/api/schema.json`,
	};
}

/**
 * Build the agent manifest from the docs pages and the package source. Throws
 * when a page names no importable module, a preview page declares no category,
 * a `@siblings` item is malformed, or a recipe names a part that mantle lacks,
 * so the build fails before a bad record ships.
 *
 * @example
 * const manifest = buildAgentManifest({
 *   name: "@ngrok/mantle",
 *   version: "0.89.0",
 *   origin: "https://mantle.ngrok.com",
 *   subpaths: importableSubpaths(packageJson.exports),
 *   docs: [{ slug: "components/actions/button", frontmatter: { title: "Button" } }],
 *   readSource: (basePath) => sources[basePath],
 *   sourceHash: sourceHash(sources, packageJson),
 * });
 * manifest.components[0]?.importPath; // => "@ngrok/mantle/button"
 */
function buildAgentManifest(inputs: AgentManifestInputs): AgentManifest {
	const subpaths = new Set(inputs.subpaths);
	const components = componentPages(inputs.docs)
		.map((doc) => componentEntry(doc, inputs, subpaths))
		.toSorted((a, b) => a.name.localeCompare(b.name));
	const hooks = hookEntries(inputs);
	const utilities = utilityEntries(inputs);
	const partNames = [components, hooks, utilities].flatMap((entries) =>
		entries.map((entry) => entry.name),
	);
	return {
		name: inputs.name,
		version: inputs.version,
		origin: inputs.origin,
		endpoints: endpointsFor(inputs.origin),
		subpaths: [...inputs.subpaths].toSorted((a, b) => a.localeCompare(b)),
		components,
		hooks,
		utilities,
		recipes: recipeEntries(inputs, partNames),
		donts: [...houseDonts],
		sourceHash: inputs.sourceHash,
	};
}

/** One index line for a component, hook, or utility. */
function indexLine(entry: {
	name: string;
	importPath: string;
	summary?: string;
	jsdoc?: string;
	status?: string;
	aliases?: string[];
}): string {
	const status = entry.status === "preview" ? ", preview" : "";
	const summary = entry.summary ?? entry.jsdoc;
	const aliases = entry.aliases == null ? "" : ` Also called: ${entry.aliases.join(", ")}.`;
	return `- **${entry.name}** (\`${entry.importPath}\`${status})${summary == null ? "" : `: ${summary}`}${aliases}`;
}

/**
 * Render the manifest as the `dist/llms.txt` index: every component, layout,
 * hook, and utility on one line each, with its import path and summary, so an
 * agent with no network can pick a module and then read its `.d.ts`. Each
 * recipe line names its parts and its markdown URL.
 *
 * @example
 * renderLlmsTxt(manifest).startsWith("# @ngrok/mantle (0.89.0)"); // => true
 */
function renderLlmsTxt(manifest: AgentManifest): string {
	const { endpoints } = manifest;
	const components = manifest.components.filter((entry) => entry.kind === "component");
	const layouts = manifest.components.filter((entry) => entry.kind === "layout");
	return [
		`# ${manifest.name} (${manifest.version})`,
		"",
		`> Offline index shipped inside the ${manifest.name} npm package. The full records, with examples and sibling boundaries, are in agent.json beside this file. Neither file lists props: read the type declarations that \`package.json#exports\` names for each subpath (for example \`button.d.ts\` beside this file), and follow their imports, for every prop and its JSDoc. Live docs: ${endpoints.forAiAgents}.`,
		"",
		"## Where mantle differs from other UI libraries",
		"",
		"Do not carry these habits over from other UI libraries. Each component's `donts` in agent.json, and the `@dont` tags in its type declarations, add the rules for that component.",
		"",
		...(manifest.donts ?? []).map((rule) => `- ${rule}`),
		"",
		`Docs: ${endpoints.docs}`,
		`Agent guide: ${endpoints.forAiAgents}`,
		`MCP server: ${endpoints.mcp}`,
		`Index: ${endpoints.llmsTxt}`,
		`Full text: ${endpoints.llmsFullTxt}`,
		"",
		"## Endpoints",
		"",
		`- Components: ${endpoints.components}`,
		`- Hooks: ${endpoints.hooks}`,
		`- Utilities: ${endpoints.utilities}`,
		`- Package info: ${endpoints.package}`,
		`- Changelog: ${endpoints.changelog}`,
		`- Search index: ${endpoints.searchIndex}`,
		`- Schemas: ${endpoints.schema}`,
		"",
		"## Components",
		"",
		...components.map(indexLine),
		"",
		"## Layouts",
		"",
		...layouts.map(indexLine),
		"",
		"## Hooks",
		"",
		...manifest.hooks.map(indexLine),
		"",
		"## Utilities",
		"",
		...manifest.utilities.map(indexLine),
		"",
		"## Recipes",
		"",
		...(manifest.recipes ?? []).map(
			(recipe) =>
				`- **${recipe.name}** (${recipe.markdownUrl}): ${[recipe.useWhen ?? recipe.summary, `Parts: ${recipe.parts.join(", ")}.`].filter(Boolean).join(" ")}`,
		),
		"",
		"## Importable subpaths",
		"",
		...manifest.subpaths.map((subpath) => `- \`${subpath}\``),
		"",
	].join("\n");
}

export {
	blocksForTag,
	buildAgentManifest,
	componentCategories,
	dataAttributesFromMdx,
	examplesFromJsDoc,
	firstSentenceFromJsDoc,
	houseDonts,
	importableSubpaths,
	parseFrontmatter,
	primaryJsDocFields,
	renderLlmsTxt,
	rulesFromJsDoc,
	siblingsFromJsDoc,
	sourceHash,
	whenToUseFromJsDoc,
};

export type {
	AgentManifest,
	AgentManifestComponent,
	AgentManifestDataAttribute,
	AgentManifestHook,
	AgentManifestInputs,
	AgentManifestRecipe,
	AgentManifestSibling,
	AgentManifestUtility,
	ComponentCategory,
	DocPage,
};
