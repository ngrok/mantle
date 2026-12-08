import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Nodes, Parent } from "mdast";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import { fillDosAndDonts } from "../../vite-plugins/mdx-dos-and-donts";

/**
 * Every live example on a docs page is one `<Example>` that holds its code
 * (COMPONENT_SPEC.md §7.3). The reader toggles between the preview and the
 * code, and the preview runs in a sandboxed frame with the viewport switch and
 * the reload button.
 *
 * If this fails, put the code block inside the `<Example>`, or move an inline
 * demo into the page's examples module and render it with `<Example>`.
 */
const DOCS_ROOT = new URL("../docs/", import.meta.url);

/** Every `.mdx` page under `app/docs`, as a path relative to that folder. */
function docsPages(): ReadonlyArray<string> {
	return readdirSync(fileURLToPath(DOCS_ROOT), { recursive: true, encoding: "utf8" })
		.filter((path) => path.endsWith(".mdx"))
		.toSorted();
}

const parser = unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm).use(remarkMdx);

function isParent(node: Nodes): node is Nodes & Parent {
	return "children" in node;
}

/** Whether a node is the JSX element of that name. */
function isElement(node: Nodes | undefined, name: string): boolean {
	return node?.type === "mdxJsxFlowElement" && node.name === name;
}

/** Whether an `<Example>` runs a page example, `<page>/<name>`, not a shell demo. */
function isPageExample(node: Nodes): boolean {
	return (
		node.type === "mdxJsxFlowElement" &&
		node.attributes.some(
			(attr) =>
				attr.type === "mdxJsxAttribute" &&
				attr.name === "name" &&
				typeof attr.value === "string" &&
				attr.value.includes("/"),
		)
	);
}

/**
 * The line of each example that is not framed and paired with its code: a
 * page `<Example>` without a code block inside it, and a JSX demo that sits
 * right above a bare code block. Nested elements count too.
 */
function unframedExamples(source: string): ReadonlyArray<number> {
	const lines: Array<number> = [];
	const visit = (node: Nodes) => {
		if (!isParent(node)) {
			return;
		}
		node.children.forEach((child, index) => {
			const line = child.position?.start.line ?? 0;
			if (isElement(child, "Example") && isParent(child)) {
				// Why only page examples need code: a shell demo publishes its whole
				// source in /llms-full.txt, and its page can explain it in parts.
				const hasFence = child.children.some((part) => part.type === "code");
				if (isPageExample(child) && !hasFence) {
					lines.push(line);
				}
			} else if (child.type === "mdxJsxFlowElement" && node.children[index + 1]?.type === "code") {
				lines.push(line);
			}
			visit(child);
		});
	};
	visit(parser.parse(source));
	return lines;
}

describe("docs examples", () => {
	it.for(docsPages())("%s puts each example's code inside its <Example>", (page) => {
		const source = readFileSync(fileURLToPath(new URL(page, DOCS_ROOT)), "utf8");
		expect(unframedExamples(source)).toEqual([]);
	});
});

/** Each component page: one `.mdx` directly under `components/<category>/`. */
function componentPages(): ReadonlyArray<string> {
	return docsPages().filter((page) => /^components\/[^/]+\/[^/]+\.mdx$/.test(page));
}

/** A `# Title`, or a `<PageHeader>` (on one line, MDX parses it inside a paragraph). */
function isPageTitle(node: Nodes): boolean {
	if (node.type === "heading") {
		return node.depth === 1;
	}
	const [only, ...rest] = node.type === "paragraph" ? node.children : [node];
	return rest.length === 0 && "name" in only && only.name === "PageHeader";
}

/**
 * The pages under the server-render exception (COMPONENT_SPEC.md §7.3): a live
 * example cannot render, so a code block is the primary example.
 */
const CODE_PRIMARY_PAGES: ReadonlySet<string> = new Set(["components/primitives/main.mdx"]);

/**
 * What is wrong with the top of a component page (COMPONENT_SPEC.md §7.2
 * items 3–6), or `undefined` when it is correct. The title comes first, then a
 * lead paragraph, then the primary example and its code block, then
 * `## When to use`.
 */
function pageTopProblem(page: string, source: string): string | undefined {
	const nodes = parser
		.parse(source)
		.children.filter(
			(node) =>
				node.type !== "yaml" && node.type !== "mdxjsEsm" && node.type !== "mdxFlowExpression",
		);
	const [title] = nodes;
	if (title === undefined || !isPageTitle(title)) {
		return `a ${title?.type ?? "page end"} before the page title`;
	}
	let index = 1;
	let paragraphs = 0;
	while (nodes[index]?.type === "paragraph") {
		paragraphs += 1;
		index += 1;
	}
	if (paragraphs === 0) {
		return "no lead between the title and the primary example";
	}
	const primary = nodes[index];
	if (primary?.type === "code") {
		if (!CODE_PRIMARY_PAGES.has(page)) {
			return "a code block as the primary example; show a live example above its code";
		}
		// A second paragraph says why nothing renders the fence.
		if (paragraphs > 2) {
			return `${paragraphs} paragraphs before the primary code block; keep the lead and the reason`;
		}
	} else if (primary?.type === "mdxJsxFlowElement") {
		if (paragraphs > 1) {
			return `${paragraphs} paragraphs before the primary example; keep a lead of one or two sentences`;
		}
		if (primary.name !== "Example") {
			return "a primary example outside an <Example>; frame it and put its code inside";
		}
	} else {
		return `a ${primary?.type ?? "page end"} before the primary example`;
	}
	const next = nodes[index + 1];
	const isWhenToUse =
		next?.type === "heading" &&
		next.depth === 2 &&
		next.children[0]?.type === "text" &&
		next.children[0].value === "When to use";
	return isWhenToUse ? undefined : "no `## When to use` directly after the primary example";
}

describe("component docs pages", () => {
	it.for(componentPages())(
		"%s opens with the title, a lead, the example, and When to use",
		(page) => {
			const source = readFileSync(fileURLToPath(new URL(page, DOCS_ROOT)), "utf8");
			expect(pageTopProblem(page, source)).toBeUndefined();
		},
	);

	// A primary example in the shape COMPONENT_SPEC.md §7.3 asks for.
	const codeExample =
		'<Example name="components/forms/button/overview" title="Button example">\n\n```tsx\nx\n```\n\n</Example>';

	it.each([
		["content before the title", `Intro.\n\n# Button\n\nLead.\n\n${codeExample}\n\n## When to use`],
		["no lead", `# Button\n\n${codeExample}\n\n## When to use`],
		[
			"an unframed demo as the primary",
			"# Button\n\nLead.\n\n<ButtonDemo />\n\n```tsx\nx\n```\n\n## When to use",
		],
		["no primary code block", "# Button\n\nLead.\n\n<ButtonDemo />\n\n## When to use"],
		["a code block as the primary", "# Button\n\nLead.\n\n```tsx\nx\n```\n\n## When to use"],
	])("rejects a page with %s", (_, source) => {
		expect(pageTopProblem("components/forms/button.mdx", source)).toBeDefined();
	});

	it("accepts a page in the expected shape", () => {
		const source = `---\ntitle: Button\n---\n\n# Button\n\nLead.\n\n${codeExample}\n\n## When to use`;
		expect(pageTopProblem("components/forms/button.mdx", source)).toBeUndefined();
	});
});

/** Each component and layout page that documents one export: what `<DosAndDonts />` reads. */
function apiPages(): ReadonlyArray<string> {
	return docsPages().filter((page) => /^(components\/[^/]+|layouts)\/[^/]+\.mdx$/.test(page));
}

/**
 * The pages that do not open with a "Do and don't" section yet. Remove a page
 * when its component gets `@do` and `@dont` tags; remove the set when it is empty.
 */
const PAGES_WITHOUT_DOS_AND_DONTS: ReadonlySet<string> = new Set([
	//,
	"components/ai/attachment.mdx",
	"components/ai/conversation-outline.mdx",
	"components/ai/conversation.mdx",
	"components/ai/message.mdx",
	"components/ai/prompt-input.mdx",
	"components/ai/reasoning.mdx",
	"components/ai/tool-call.mdx",
	"components/ai/work.mdx",
	"components/charts/area-chart.mdx",
	"components/charts/bar-chart.mdx",
	"components/charts/line-chart.mdx",
	"components/charts/scatter-plot.mdx",
	"components/data-display/accordion.mdx",
	"components/data-display/avatar.mdx",
	"components/data-display/badge.mdx",
	"components/data-display/code-block.mdx",
	"components/data-display/code.mdx",
	"components/data-display/data-table.mdx",
	"components/data-display/description-list.mdx",
	"components/data-display/flag.mdx",
	"components/data-display/icon.mdx",
	"components/data-display/icons.mdx",
	"components/data-display/kbd.mdx",
	"components/data-display/list.mdx",
	"components/data-display/markdown.mdx",
	"components/data-display/qr-code.mdx",
	"components/data-display/selectable-list.mdx",
	"components/data-display/status-strip.mdx",
	"components/data-display/table.mdx",
	"components/data-display/truncated-text.mdx",
	"components/data-display/typography.mdx",
	"components/feedback/alert-center.mdx",
	"components/feedback/alert.mdx",
	"components/feedback/empty.mdx",
	"components/feedback/progress-bar.mdx",
	"components/feedback/progress-donut.mdx",
	"components/feedback/sandbar.mdx",
	"components/feedback/skeleton.mdx",
	"components/feedback/toast.mdx",
	"components/forms/checkbox.mdx",
	"components/forms/chip.mdx",
	"components/forms/choice.mdx",
	"components/forms/combobox.mdx",
	"components/forms/field.mdx",
	"components/forms/focus-shortcut.mdx",
	"components/forms/input.mdx",
	"components/forms/label.mdx",
	"components/forms/multi-select.mdx",
	"components/forms/otp-input.mdx",
	"components/forms/password-input.mdx",
	"components/forms/query.mdx",
	"components/forms/radio-group.mdx",
	"components/forms/segmented-control.mdx",
	"components/forms/select.mdx",
	"components/forms/slider.mdx",
	"components/forms/switch.mdx",
	"components/forms/text-area.mdx",
	"components/forms/theme-switcher.mdx",
	"components/navigation/anchor.mdx",
	"components/navigation/breadcrumb.mdx",
	"components/navigation/command.mdx",
	"components/navigation/disclosure-nav.mdx",
	"components/navigation/pagination.mdx",
	"components/navigation/sidebar.mdx",
	"components/navigation/tabs.mdx",
	"components/overlays/alert-dialog.mdx",
	"components/overlays/dialog.mdx",
	"components/overlays/drawer.mdx",
	"components/overlays/dropdown-menu.mdx",
	"components/overlays/hover-card.mdx",
	"components/overlays/popover.mdx",
	"components/overlays/sheet.mdx",
	"components/overlays/tooltip.mdx",
	"components/preview/calendar.mdx",
	"components/preview/time-zone.mdx",
	"components/preview/world-map.mdx",
	"components/primitives/browser-only.mdx",
	"components/primitives/live-region.mdx",
	"components/primitives/main.mdx",
	"components/primitives/overlay-prompt.mdx",
	"components/primitives/sandboxed-on-click.mdx",
	"components/primitives/skip-to-main-link.mdx",
	"components/primitives/slot.mdx",
	"components/primitives/theme.mdx",
	"components/primitives/visually-hidden.mdx",
	"components/structure/card.mdx",
	"components/structure/media-object.mdx",
	"components/structure/panel.mdx",
	"components/structure/separator.mdx",
	"components/structure/strata.mdx",
	"components/structure/well.mdx",
	"layouts/app-layout.mdx",
	"layouts/centered-layout.mdx",
]);

/** The text of a heading node. */
function headingText(node: Nodes): string {
	return node.type === "heading"
		? node.children.map((child) => ("value" in child ? child.value : "")).join("")
		: "";
}

/**
 * What is wrong with the "Do and don't" section of a page (COMPONENT_SPEC.md
 * §7.2 item 6), or `undefined` when it is correct: the next `##` heading after
 * `## When to use` is `## Do and don't`, and it holds only `<DosAndDonts />`.
 */
function dosAndDontsProblem(source: string): string | undefined {
	const nodes = parser.parse(source).children;
	const whenToUse = nodes.findIndex(
		(node) => node.type === "heading" && node.depth === 2 && headingText(node) === "When to use",
	);
	const offset = nodes
		.slice(whenToUse + 1)
		.findIndex((node) => node.type === "heading" && node.depth <= 2);
	const heading = offset === -1 ? undefined : nodes[whenToUse + 1 + offset];
	if (
		whenToUse === -1 ||
		heading?.type !== "heading" ||
		heading.depth !== 2 ||
		headingText(heading) !== "Do and don't"
	) {
		return "no `## Do and don't` directly after `## When to use`";
	}
	const body = nodes[whenToUse + 2 + offset];
	const after = nodes[whenToUse + 3 + offset];
	// Why no attributes: `<DosAndDonts house />` would print the house rules, not the component's.
	const isComponentMarker =
		body?.type === "mdxJsxFlowElement" &&
		body.name === "DosAndDonts" &&
		body.attributes.length === 0;
	if (
		!isComponentMarker ||
		(after !== undefined && !(after.type === "heading" && after.depth <= 2))
	) {
		return "`## Do and don't` holds something other than `<DosAndDonts />`";
	}
	return undefined;
}

describe("Do and don't sections", () => {
	it.for(apiPages().filter((page) => !PAGES_WITHOUT_DOS_AND_DONTS.has(page)))(
		"%s opens its guidance with Do and don't, filled from the JSDoc",
		(page) => {
			const source = readFileSync(fileURLToPath(new URL(page, DOCS_ROOT)), "utf8");
			expect(dosAndDontsProblem(source)).toBeUndefined();
			// Why: the fill throws when the component's JSDoc has no `@do` or no `@dont` tag.
			expect(fillDosAndDonts(source, page.replace(/\.mdx$/, ""))).toContain("<DontList>");
		},
	);

	// Why: an entry for a page that has its section would hide a later regression on that page.
	it.for([...PAGES_WITHOUT_DOS_AND_DONTS])(
		"%s still waits for its Do and don't section",
		(page) => {
			const source = readFileSync(fileURLToPath(new URL(page, DOCS_ROOT)), "utf8");
			expect(dosAndDontsProblem(source)).toBeDefined();
		},
	);

	it.each([
		["no section", "## When to use\n\n- A.\n\n## Size"],
		[
			"a section later on the page",
			"## When to use\n\n- A.\n\n## Size\n\n## Do and don't\n\n<DosAndDonts />",
		],
		["hand-written rules", "## When to use\n\n- A.\n\n## Do and don't\n\n- Do this."],
		["extra content", "## When to use\n\n- A.\n\n## Do and don't\n\n<DosAndDonts />\n\nMore."],
		["the house rules", "## When to use\n\n- A.\n\n## Do and don't\n\n<DosAndDonts house />"],
		["a level-one heading", "## When to use\n\n- A.\n\n# Do and don't\n\n<DosAndDonts />"],
		[
			"a subsection",
			"## When to use\n\n- A.\n\n## Do and don't\n\n<DosAndDonts />\n\n### More\n\n## Size",
		],
	])("rejects a page with %s", (_, source) => {
		expect(dosAndDontsProblem(source)).toBeDefined();
	});

	it("accepts the section after When to use", () => {
		expect(
			dosAndDontsProblem("## When to use\n\n- A.\n\n## Do and don't\n\n<DosAndDonts />\n\n## Size"),
		).toBeUndefined();
	});
});

/** A root-level node that renders a live example: an `<Example>`. */
function isLiveExample(node: Nodes): boolean {
	return isElement(node, "Example");
}

/**
 * The heading text of each section that holds two or more live examples
 * (COMPONENT_SPEC.md §7.2 item 7). A section runs from a heading of any depth
 * to the next heading; the page title starts the first one.
 */
function sectionsWithManyExamples(source: string): ReadonlyArray<string> {
	const nodes = parser.parse(source).children;
	const crowded = new Set<string>();
	let section = "(page title)";
	let examples = 0;
	nodes.forEach((node) => {
		if (node.type === "heading") {
			section = node.children.map((child) => ("value" in child ? child.value : "")).join("");
			examples = 0;
		} else if (isLiveExample(node)) {
			examples += 1;
			if (examples > 1) {
				crowded.add(section);
			}
		}
	});
	return [...crowded];
}

describe("component docs sections", () => {
	it.for(componentPages())("%s holds one live example in each section", (page) => {
		const source = readFileSync(fileURLToPath(new URL(page, DOCS_ROOT)), "utf8");
		expect(sectionsWithManyExamples(source)).toEqual([]);
	});
});
