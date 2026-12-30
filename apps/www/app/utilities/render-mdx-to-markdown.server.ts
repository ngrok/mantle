import { mantleAudienceRemarkPlugin } from "@ngrok/mantle-vite-plugins/audience";
import type { Root, RootContent } from "mdast";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";

/**
 * Transform a raw MDX source string into markdown-only output for `.md`
 * requests. JSX elements are routed through a small handler registry so
 * that each component produces sensible markdown (or is dropped) rather
 * than being blindly rendered to a wall of HTML. Content inside fenced
 * code blocks is always preserved because it parses as `code` nodes.
 *
 * Handlers that need to render a component to HTML can lazily import the
 * `virtual:mdx-doc-component-imports` module on demand. We intentionally
 * do not import it here so the server bundle does not pull in the entire
 * set of doc-only React components for every `.md` request.
 */
export function renderMdxToMarkdown(rawMdx: string): string {
	const tree = unified()
		.use(remarkParse)
		.use(remarkFrontmatter, ["yaml", "toml"])
		.use(remarkGfm)
		.use(remarkMdx)
		.parse(rawMdx);

	// Why before `transform`: it keeps the `for="agents"` blocks, which the default handler would drop.
	mantleAudienceRemarkPlugin({ target: "markdown" })(tree, { value: rawMdx });
	literalCodeBodies(tree, rawMdx);
	// Why before `transform`: a handler such as `Example` keeps children that `walk` then skips.
	normalizeExpressions(tree);
	transform(tree);

	const output = unified()
		.use(remarkStringify, {
			bullet: "-",
			fences: true,
			listItemIndent: "one",
			rule: "-",
		})
		.use(remarkFrontmatter, ["yaml", "toml"])
		.use(remarkGfm)
		.stringify(tree);

	return output;
}

type MdxJsxAttribute = {
	type: "mdxJsxAttribute";
	name: string;
	value: string | null | { type: "mdxJsxAttributeValueExpression"; value: string };
};

type MdxJsxAttributeLike = MdxJsxAttribute | { type: "mdxJsxExpressionAttribute" };

type MdxJsxElement = {
	type: "mdxJsxFlowElement" | "mdxJsxTextElement";
	name: string | null;
	attributes: MdxJsxAttributeLike[];
	children: RootContent[];
};

type HandlerResult =
	| { kind: "drop" }
	| { kind: "unwrap" }
	| { kind: "replace"; nodes: RootContent[] }
	| { kind: "html"; html: string };

type Handler = (node: MdxJsxElement) => HandlerResult;

/**
 * Per-component handlers. Each handler decides how a JSX element should be
 * represented in the plain markdown output. Anything not listed here falls
 * through to {@link defaultHandler}.
 */
/** A JSX string attribute's value, or `undefined` when it is absent or an expression. */
function stringAttribute(node: MdxJsxElement, name: string): string | undefined {
	for (const attribute of node.attributes) {
		if (attribute.type === "mdxJsxAttribute" && attribute.name === name) {
			return typeof attribute.value === "string" ? attribute.value : undefined;
		}
	}
	return undefined;
}

/** A `**Do**` or `**Don't**` paragraph, then the rule list the element wraps. */
function labeledRules(label: string): Handler {
	return (node) => ({
		kind: "replace",
		nodes: [
			{
				type: "paragraph",
				children: [{ type: "strong", children: [{ type: "text", value: label }] }],
			},
			...node.children,
		],
	});
}

const handlers: Record<string, Handler> = {
	// The docs build writes the rules from the JSDoc, so the lists are the content.
	DosAndDonts: () => ({ kind: "unwrap" }),
	DoList: labeledRules("Do"),
	DontList: labeledRules("Don't"),
	// `<Example>` runs a live example in a sandboxed frame, and its children are
	// the example's code fence. Keep the fence: it carries the example's code.
	Example: (node) => {
		const name = stringAttribute(node, "name");
		// A page example key (`<page>/<name>`) is the page's own demo, and the
		// fence is its code, so the frame adds nothing to the markdown.
		if (name?.includes("/")) {
			return { kind: "unwrap" };
		}
		// A shell demo runs a registered module whose whole source ships in
		// /llms-full.txt, while the fence here is a shorter hand-written excerpt.
		// Leave the pointer: a reader of the `.md` twin has no other way to learn
		// the fuller source exists (issue #1399).
		const preview = name == null ? "framed preview" : `framed preview /preview/${name}`;
		return {
			kind: "replace",
			nodes: [
				{
					type: "html",
					value: `<!-- ${preview}: full source in /llms-full.txt under "# Framed preview sources" -->`,
				},
				...node.children,
			],
		};
	},
};

/** The markdown node type for each native prose tag that keeps its content. */
const proseTypes: Partial<Record<string, "paragraph" | "strong" | "emphasis">> = {
	b: "strong",
	em: "emphasis",
	i: "emphasis",
	p: "paragraph",
	strong: "strong",
};

/**
 * The markdown node for a native prose tag, a `<code>`, or an `<a>` with a literal `href`, or
 * `undefined` for any other element. Why: an agent block often holds native tags, and the default
 * handler would drop their text from the markdown.
 */
function convertProseTag(node: MdxJsxElement): Record<string, unknown> | undefined {
	const isFlow = node.type === "mdxJsxFlowElement";
	// Why flatten: a tag on its own lines holds paragraphs, and a paragraph can't nest in a phrase.
	const inline = isFlow ? inlineChildren(node.children) : node.children;
	if (node.name === "code" || node.name === "pre") {
		const value = codeText(node);
		// Why a fence for several lines: an inline code span joins separate commands into one.
		return value.includes("\n") || node.name === "pre"
			? { type: "code", value }
			: { type: "inlineCode", value };
	}
	const href = node.name === "a" ? stringAttribute(node, "href") : undefined;
	if (href != null) {
		return { type: "link", url: href, children: inline };
	}
	const proseType = proseTypes[node.name ?? ""];
	return proseType == null ? undefined : { type: proseType, children: inline };
}

/** The text of a native `<code>` or `<pre>`, with one line for each paragraph or line break. */
function codeText(node: MdxJsxElement): string {
	const lines = node.type === "mdxJsxFlowElement" ? node.children.map(textOf) : [textOf(node)];
	return lines.join("\n").replace(/^\n+|\n+$/g, "");
}

/**
 * Whether `node` is a native tag that renders a block: a `<p>`, a `<pre>`, or a `<code>` of
 * several lines. Why: inside a paragraph, it must split the paragraph to stand on its own lines.
 */
function isBlockTag(node: unknown): node is MdxJsxElement {
	return (
		isMdxJsxElement(node) &&
		(node.name === "p" ||
			node.name === "pre" ||
			(node.name === "code" && codeText(node).includes("\n")))
	);
}

/** The phrasing node types, which need a paragraph around them at block level. */
const phrasingTypes: ReadonlySet<string> = new Set([
	"break",
	"delete",
	"emphasis",
	"inlineCode",
	"link",
	"strong",
	"text",
]);

/** The node types that hold phrasing content, where a block can't stand. */
const phrasingParents: ReadonlySet<string> = new Set([
	"delete",
	"emphasis",
	"heading",
	"link",
	"linkReference",
	"paragraph",
	"strong",
	"tableCell",
]);

/**
 * A paragraph that holds `<p>` tags, split into one paragraph for each tag and
 * for each run of text between them, or `undefined` when it holds none. Why:
 * converted in place, the paragraphs nest, and the stringifier joins their text.
 */
function splitParagraph(node: unknown): unknown[] | undefined {
	if (!isRecord(node) || node.type !== "paragraph" || !Array.isArray(node.children)) {
		return undefined;
	}
	// Why look through fragments: a fragment `<>…</>` only groups its children, so a `<p>` in it
	// still splits the paragraph.
	const children = node.children.flatMap((child: unknown) =>
		isMdxJsxElement(child) && child.name == null ? child.children : [child],
	);
	if (!children.some(isBlockTag)) {
		return undefined;
	}
	const result: unknown[] = [];
	let run: unknown[] = [];
	const flush = () => {
		if (
			run.some(
				(child) => textOf(child).trim() !== "" || !(isRecord(child) && child.type === "text"),
			)
		) {
			// Why trim: the space beside a split-out `<p>` would start or end the paragraph, and
			// markdown escapes it as `&#x20;`.
			const trimmed = run.map((child, index) => {
				if (!isRecord(child) || child.type !== "text" || typeof child.value !== "string") {
					return child;
				}
				const start = index === 0 ? child.value.trimStart() : child.value;
				return { ...child, value: index === run.length - 1 ? start.trimEnd() : start };
			});
			result.push({ type: "paragraph", children: trimmed });
		}
		run = [];
	};
	for (const child of children) {
		if (isBlockTag(child)) {
			flush();
			result.push(
				child.name === "p"
					? { type: "paragraph", children: child.children }
					: { type: "code", value: codeText(child) },
			);
		} else {
			run.push(child);
		}
	}
	flush();
	return result;
}

function isParagraph(node: unknown): boolean {
	return isRecord(node) && node.type === "paragraph";
}

/** The inline content of `nodes`, with each paragraph's children lifted out and joined by a space. */
function inlineChildren(nodes: readonly unknown[]): unknown[] {
	return nodes.flatMap((child, index) => {
		const lifted =
			isParagraph(child) && isRecord(child) && Array.isArray(child.children)
				? child.children
				: [child];
		return index > 0 && isParagraph(child) && isParagraph(nodes[index - 1])
			? [{ type: "text", value: " " }, ...lifted]
			: lifted;
	});
}

/** The text of a node and its descendants, joined. */
function textOf(node: unknown): string {
	if (typeof node !== "object" || node == null) {
		return "";
	}
	if ("value" in node && typeof node.value === "string") {
		return node.value;
	}
	// Why a newline: a line break separates two commands in a code block.
	if (("type" in node && node.type === "break") || (isMdxJsxElement(node) && node.name === "br")) {
		return "\n";
	}
	return "children" in node && Array.isArray(node.children)
		? node.children.map(textOf).join("")
		: "";
}

/**
 * Fallback for JSX tags without a registered handler. We drop the element
 * silently but leave a trail comment so readers (especially LLMs) know
 * something was intentionally omitted rather than missing.
 */
function defaultHandler(node: MdxJsxElement): HandlerResult {
	// Why: a fragment `<>…</>` only groups its children, so its content is the markdown.
	if (node.name == null) {
		return { kind: "unwrap" };
	}
	const name = node.name;
	return {
		kind: "replace",
		nodes: [{ type: "html", value: `<!-- <${name} /> omitted in markdown output -->` }],
	};
}

function isMdxJsxElement(node: unknown): node is MdxJsxElement {
	if (!node || typeof node !== "object") {
		return false;
	}
	const type = (node as { type?: unknown }).type;
	return type === "mdxJsxFlowElement" || type === "mdxJsxTextElement";
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value != null;
}

/** The ESTree statements of an MDX expression node, or `undefined` for any other node. */
function expressionBody(node: unknown): unknown[] | undefined {
	if (!isRecord(node) || (node.type !== "mdxFlowExpression" && node.type !== "mdxTextExpression")) {
		return undefined;
	}
	const estree = isRecord(node.data) ? node.data.estree : undefined;
	const body: unknown = isRecord(estree) ? estree.body : undefined;
	return Array.isArray(body) ? body : undefined;
}

/** The text of an expression that is one string or number literal, such as `{" "}` or `{3}`. */
function stringLiteral(body: unknown[]): string | undefined {
	const [statement] = body;
	const expression = isRecord(statement) ? statement.expression : undefined;
	return body.length === 1 &&
		isRecord(expression) &&
		expression.type === "Literal" &&
		(typeof expression.value === "string" || typeof expression.value === "number")
		? String(expression.value)
		: undefined;
}

/** The source offset where `node` starts or ends, or `undefined` when it has no position. */
function offsetOf(node: unknown, edge: "start" | "end"): number | undefined {
	const position = isRecord(node) && isRecord(node.position) ? node.position : undefined;
	const point = position?.[edge];
	return isRecord(point) && typeof point.offset === "number" ? point.offset : undefined;
}

/**
 * Writes the source text of each `<code>` on its own lines as its only child. Why: markdown parses
 * the body, so a shell comment such as `# Install` turns into a heading and loses its `#`.
 */
function literalCodeBodies(parent: { children?: unknown }, source: string): void {
	const children = parent.children;
	if (!Array.isArray(children)) {
		return;
	}
	for (const node of children) {
		const isFlowCode =
			isMdxJsxElement(node) && node.type === "mdxJsxFlowElement" && node.name === "code";
		const start = isFlowCode ? offsetOf(node.children[0], "start") : undefined;
		const end = isFlowCode ? offsetOf(node.children.at(-1), "end") : undefined;
		const body = start != null && end != null ? source.slice(start, end) : undefined;
		// Why skip markup and entities: the filter already removed one audience's text from the
		// children, and markdown decodes `&lt;` and turns `<br />` into a line break there.
		if (isMdxJsxElement(node) && start != null && body != null && !/[<&]/.test(body)) {
			// Why the first line's column: a code block inside a list item carries the item's indent
			// on each line, but indentation past it belongs to the code.
			const lineStart = source.lastIndexOf("\n", start - 1) + 1;
			const indent = start - lineStart;
			const value = body
				.split("\n")
				.map((line, index) =>
					index === 0 ? line : line.replace(new RegExp(`^[ \\t]{0,${indent}}`), ""),
				)
				.join("\n");
			node.children = [{ type: "text", value }];
		} else {
			literalCodeBodies(isRecord(node) ? node : {}, source);
		}
	}
}

/**
 * Drops each comment-only expression and writes each string literal as text.
 * Why: plain markdown has no node for an expression, so the stringifier throws
 * and the page's `.md` and `llms-full.txt` fail.
 */
function normalizeExpressions(parent: { children?: unknown }): void {
	const children = parent.children;
	if (!Array.isArray(children)) {
		return;
	}
	for (let i = 0; i < children.length; i++) {
		const node = children[i];
		const body = expressionBody(node);
		const literal = body == null ? undefined : stringLiteral(body);
		if (body?.length === 0) {
			children.splice(i, 1);
			i--;
		} else if (literal != null) {
			const text = { type: "text", value: literal };
			const isFlow = isRecord(node) && node.type === "mdxFlowExpression";
			children[i] = isFlow ? { type: "paragraph", children: [text] } : text;
		} else if (body != null) {
			// Why a comment: the value is known only at run time, and the stringifier throws on the node.
			children[i] = { type: "html", value: "<!-- expression omitted in markdown output -->" };
		} else if (node != null && typeof node === "object") {
			normalizeExpressions(node);
		}
	}
}

function transform(root: Root): void {
	walk(root);
}

function walk(parent: { type?: unknown; children?: unknown }): void {
	const children = parent.children;
	if (!Array.isArray(children)) {
		return;
	}
	const isInPhrase = phrasingParents.has(String(parent.type));

	for (let i = 0; i < children.length; i++) {
		const node = children[i];
		if (!node || typeof node !== "object") {
			continue;
		}

		const type = (node as { type?: string }).type;

		if (type === "mdxjsEsm") {
			children.splice(i, 1);
			i--;
			continue;
		}

		// Why: an agent block often holds native prose tags, and the default handler would drop
		// their text from the markdown.
		const split = splitParagraph(node);
		if (split != null) {
			children.splice(i, 1, ...split);
			i--;
			continue;
		}
		const tagNode = isMdxJsxElement(node) ? convertProseTag(node) : undefined;
		// Why inline in a phrase: a fence inside a paragraph turns the rest of the page into code.
		const converted =
			tagNode?.type === "code" && isInPhrase ? { ...tagNode, type: "inlineCode" } : tagNode;
		if (converted != null) {
			// Why wrap: a tag on its own lines stands at block level. An inline node there makes the
			// stringifier join the whole page onto one line.
			const isFlow = isMdxJsxElement(node) && node.type === "mdxJsxFlowElement";
			const isBlock = converted.type === "paragraph" || converted.type === "code";
			const replacement =
				isFlow && !isBlock ? { type: "paragraph", children: [converted] } : converted;
			children[i] = replacement;
			walk(replacement);
			continue;
		}

		if (isMdxJsxElement(node)) {
			const handler = (node.name && handlers[node.name.split(".")[0] ?? ""]) || defaultHandler;
			const result = handler(node);

			switch (result.kind) {
				case "drop": {
					children.splice(i, 1);
					i--;
					continue;
				}
				case "unwrap": {
					// Why group: inline content at block level makes the stringifier join the whole
					// page onto one line.
					const isLoose =
						!isInPhrase &&
						node.children.some(
							(child) => child.type === "mdxJsxTextElement" || phrasingTypes.has(child.type),
						);
					const loose = { type: "paragraph", children: node.children };
					const nodes = isLoose ? (splitParagraph(loose) ?? [loose]) : node.children;
					children.splice(i, 1, ...nodes);
					i--;
					continue;
				}
				case "replace": {
					// Why walk: a handler such as `Example` keeps children, which can hold native tags.
					walk({ children: result.nodes });
					children.splice(i, 1, ...result.nodes);
					i += result.nodes.length - 1;
					continue;
				}
				case "html": {
					children.splice(i, 1, { type: "html", value: result.html });
					continue;
				}
			}
		}

		walk(node);
	}
}
