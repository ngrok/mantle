/** The two audiences an `<Audience>` block names. */
type AudienceValue = "humans" | "agents";

/**
 * The output a remark pipeline builds: the HTML page that people read, or the
 * markdown version that agents read (a `.md` URL, an `Accept: text/markdown`
 * response, or `llms-full.txt`).
 *
 * @example
 * ```ts
 * const target: MantleAudienceTarget = import.meta.env.SSR ? "markdown" : "html";
 * ```
 */
type MantleAudienceTarget = "html" | "markdown";

/**
 * Options for {@link mantleAudienceRemarkPlugin}.
 *
 * @example
 * ```ts
 * const options: MantleAudienceRemarkPluginOptions = { target: "markdown" };
 * ```
 */
type MantleAudienceRemarkPluginOptions = {
	/**
	 * The output this pipeline builds. `"html"` keeps `for="humans"` and deletes
	 * `for="agents"`. `"markdown"` does the reverse.
	 */
	target: MantleAudienceTarget;
};

/** The part of an mdast node, MDX JSX and expression nodes included, that this plugin reads. */
type MdastNode = {
	type: string;
	name?: string | null;
	attributes?: ReadonlyArray<{ type: string; name?: string; value?: unknown }>;
	children?: MdastNode[];
	data?: object;
	label?: string | null;
	title?: string | null;
	value?: unknown;
	position?: { start: { line: number; offset?: number }; end?: { offset?: number } };
};

/** The audience each target keeps. */
const keptAudience = {
	html: "humans",
	markdown: "agents",
} as const satisfies Record<MantleAudienceTarget, AudienceValue>;

/**
 * The `for` value of an `<Audience>` element. Why it throws: a computed value
 * cannot be read at build time, and a typo would put the block in the wrong
 * output, so the build stops at the file and line.
 */
function readAudience(node: MdastNode): AudienceValue {
	const where = lineOf(node);
	// Why exactly one: React reads the last of two `for`s, a spread can set `for` at run time, and a
	// `children` prop is content this plugin does not move. Each one can put text in the wrong output.
	const [attribute, ...rest] = node.attributes ?? [];
	if (rest.length > 0 || (attribute != null && attribute.name !== "for")) {
		throw new Error(
			`<Audience>${where} takes only one attribute, for="humans" or for="agents". Put its content between the tags.`,
		);
	}
	const value = attribute?.type === "mdxJsxAttribute" ? attribute.value : undefined;
	if (value === "humans" || value === "agents") {
		return value;
	}
	throw new Error(
		`<Audience>${where} needs for="humans" or for="agents", written as a string literal.`,
	);
}

/** ` at line N` for an error message, or `""` when the node has no position. */
function lineOf(node: MdastNode): string {
	return node.position ? ` at line ${node.position.start.line}` : "";
}

/** Whether an ESTree string literal names the Audience module, with or without a `?` query. */
function isAudienceSource(source: unknown): boolean {
	if (source == null || typeof source !== "object" || !("value" in source)) {
		return false;
	}
	const { value } = source;
	return typeof value === "string" && value.split("?")[0] === "@ngrok/mantle/audience";
}

/**
 * Whether an ESTree program or expression names `Audience` at any depth: as a JSX element, or as a
 * value such as `const Readers = Audience`. Why a value too: the plugin filters only `<Audience>`
 * tags, so any other use reaches the page with its agent text. The import itself is allowed.
 */
function estreeHasAudience(value: unknown): boolean {
	if (value == null || typeof value !== "object") {
		return false;
	}
	if (Array.isArray(value)) {
		return value.some(estreeHasAudience);
	}
	const record: Record<string, unknown> = { ...value };
	if (record.type === "ImportDeclaration") {
		return false;
	}
	// Why: a dynamic import yields the component under any name, such as `<UI.Audience>`.
	if (record.type === "ImportExpression" && isAudienceSource(record.source)) {
		return true;
	}
	// Why: a plain key or member name, such as `{ Audience: "Developers" }`, is data, not the component.
	if (record.type === "Property" && record.computed !== true && record.shorthand !== true) {
		return estreeHasAudience(record.value);
	}
	if (record.type === "MemberExpression" && record.computed !== true) {
		return estreeHasAudience(record.object);
	}
	if (
		(record.type === "Identifier" || record.type === "JSXIdentifier") &&
		record.name === "Audience"
	) {
		return true;
	}
	return Object.entries(record).some(
		([key, child]) => key !== "loc" && key !== "range" && estreeHasAudience(child),
	);
}

/**
 * Throws when an expression, an ESM block, or an attribute expression of `node`
 * holds an `<Audience>`. Why reject: the plugin filters the markdown tree only,
 * so an `<Audience>` inside JavaScript would reach the page with its agent text.
 */
function rejectAudienceInExpressions(node: MdastNode): void {
	// Why the whole `data` and attribute list: an expression keeps its ESTree in `data.estree`, and an
	// attribute expression keeps it in `value.data.estree`.
	if (estreeHasAudience(node.data) || estreeHasAudience(node.attributes)) {
		throw new Error(
			`<Audience>${lineOf(node)} is inside a JavaScript expression. Write it as a plain MDX element.`,
		);
	}
}

/** Whether `node` is an `<Audience>` element in flow or in text. */
function isAudienceElement(node: MdastNode): boolean {
	if (node.name?.endsWith(".Audience") === true) {
		throw new Error(
			`<${node.name}>${lineOf(node)} reaches Audience through an object. Import it as { Audience }, so the build can filter it.`,
		);
	}
	return (
		(node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
		node.name === "Audience"
	);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value != null && !Array.isArray(value);
}

/**
 * Throws when an ESM block imports `Audience` under another name, from mantle or from a module
 * that re-exports it. Why: the plugin matches the element name `Audience`, so an alias such as
 * `<Readers>` would reach the page with its agent text.
 */
function rejectAudienceAlias(node: MdastNode): void {
	if (node.type !== "mdxjsEsm") {
		return;
	}
	const program = node.data != null && "estree" in node.data ? node.data.estree : undefined;
	const body: unknown[] =
		program != null &&
		typeof program === "object" &&
		"body" in program &&
		Array.isArray(program.body)
			? program.body
			: [];
	for (const statement of body) {
		if (!isRecord(statement) || statement.type !== "ImportDeclaration") {
			continue;
		}
		const fromMantle = isAudienceSource(statement.source);
		const specifiers: unknown[] = Array.isArray(statement.specifiers) ? statement.specifiers : [];
		for (const specifier of specifiers) {
			if (!isRecord(specifier)) {
				continue;
			}
			const imported: Record<string, unknown> = isRecord(specifier.imported)
				? specifier.imported
				: {};
			const local: Record<string, unknown> = isRecord(specifier.local) ? specifier.local : {};
			const renames =
				(fromMantle && specifier.type === "ImportNamespaceSpecifier") ||
				(specifier.type === "ImportSpecifier" &&
					// Why `value`: an import such as `{ "Audience" as For }` names it with a string.
					(imported.name ?? imported.value) === "Audience" &&
					local.name !== "Audience");
			if (renames) {
				throw new Error(
					`The import${lineOf(node)} renames Audience. Import it as { Audience }, so the build can filter it.`,
				);
			}
		}
	}
}

/** An `<Audience>` tag in source text, also with a space after `<`, but not a file such as `<Audience.png>`. */
const audienceTag = /<\s*Audience(?![\w.$-])/;

/**
 * The description of an inline image, `alt` in `![alt](src)`, from its source:
 * everything before the last `](`. Why not count brackets: a code span such as
 * `Cmd+]` holds a bracket. Why not the whole image: a destination such as
 * `<Audience Guide.png>` is a file. A reference image holds no destination.
 */
function imageDescription(image: string, type: string): string {
	const end = image.lastIndexOf("](");
	const description = type === "image" && end > 0 ? image.slice(0, end) : image;
	return withoutCodeSpans(description);
}

/**
 * `text` without its code spans and backslash escapes, read left to right as markdown does. Why
 * drop code spans: a literal such as `<Audience>` in backticks is text, not an element. Why one
 * pass: an escaped backtick such as `Ctrl+\`` opens no code span, but a backslash inside a code
 * span, such as `C:\`, is literal and does not hide the closing backtick.
 */
function withoutCodeSpans(text: string): string {
	let result = "";
	let index = 0;
	while (index < text.length) {
		const char = text[index] ?? "";
		if (char === "\\") {
			index += 2;
			continue;
		}
		if (char !== "`") {
			result += char;
			index++;
			continue;
		}
		const run = /^`+/.exec(text.slice(index))?.[0] ?? "`";
		const closing = new RegExp(`(?<!\`)${run}(?!\`)`, "g");
		closing.lastIndex = index + run.length;
		const close = closing.exec(text);
		// Why: a backtick run without a closing run of the same length is literal text.
		index = close == null ? index + run.length : close.index + run.length;
	}
	return result;
}

/**
 * Throws when an image's alt text or a link label holds an `<Audience>`. Why:
 * markdown flattens alt text to one string before the plugin runs, and keeps a
 * reference label as raw text, so the tags vanish and both audiences' text
 * stays in both outputs.
 */
function rejectAudienceInLabels(node: MdastNode, source: string | undefined): void {
	const where = lineOf(node);
	const hasLabel =
		node.type === "linkReference" || node.type === "imageReference" || node.type === "definition";
	if (hasLabel && audienceTag.test(node.label ?? "")) {
		throw new Error(
			`<Audience>${where} is inside a link label. Wrap the whole link or image in it instead.`,
		);
	}
	// Why: markdown keeps a link or image tooltip as raw text, so the filter never sees its tags.
	if (audienceTag.test(node.title ?? "")) {
		throw new Error(
			`<Audience>${where} is inside a link or image title. Wrap the whole link or image in it instead.`,
		);
	}
	if (node.type !== "image" && node.type !== "imageReference") {
		return;
	}
	// Why throw: without the source, the alt text check cannot run, and a skipped check leaks.
	if (source == null) {
		throw new Error(
			`mantleAudienceRemarkPlugin needs the MDX source to check the image${where}. Run it with the file, as process() does.`,
		);
	}
	const start = node.position?.start.offset;
	const end = node.position?.end?.offset;
	// Why throw: an earlier plugin can strip or corrupt positions, and a skipped check leaks.
	if (start == null || end == null || start < 0 || start >= end || end > source.length) {
		throw new Error(
			`mantleAudienceRemarkPlugin needs source positions to check an image. Run it before plugins that drop them.`,
		);
	}
	if (audienceTag.test(imageDescription(source.slice(start, end), node.type))) {
		throw new Error(
			`<Audience>${lineOf(node)} is inside an image's alt text. Wrap the whole image in it instead.`,
		);
	}
}

/** Checks each `<Audience>` below `node` that the filter deletes, so a typo there still stops the build. */
function validateDiscarded(node: MdastNode, source: string | undefined): void {
	for (const child of node.children ?? []) {
		checkNode(child, source);
		if (isAudienceElement(child)) {
			readAudience(child);
		}
		validateDiscarded(child, source);
	}
}

/** The checks that hold for every node, kept or deleted. */
function checkNode(node: MdastNode, source: string | undefined): void {
	rejectAudienceInExpressions(node);
	rejectAudienceAlias(node);
	rejectAudienceInLabels(node, source);
}

/** The node types that stand as a block, as opposed to inline text. */
const blockTypes: ReadonlySet<string> = new Set([
	"blockquote",
	"code",
	"definition",
	"heading",
	"html",
	"list",
	"mdxFlowExpression",
	"mdxJsxFlowElement",
	"mdxjsEsm",
	"paragraph",
	"table",
	"thematicBreak",
]);

/** HTML tags that stay inside a paragraph. */
const inlineTags: ReadonlySet<string> = new Set([
	"a",
	"abbr",
	"b",
	"br",
	"code",
	"em",
	"i",
	"img",
	"kbd",
	"mark",
	"s",
	"small",
	"span",
	"strong",
	"sub",
	"sup",
	"u",
]);

/** HTML tags that the browser moves out of a paragraph. */
const blockTags: ReadonlySet<string> = new Set([
	"address",
	"article",
	"aside",
	"blockquote",
	"details",
	"div",
	"dl",
	"fieldset",
	"figure",
	"footer",
	"form",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"header",
	"hr",
	"main",
	"nav",
	"ol",
	"p",
	"pre",
	"section",
	"table",
	"ul",
]);

/** The node types whose content the filter can empty. */
const prunableTypes: ReadonlySet<string> = new Set([
	"blockquote",
	"emphasis",
	"heading",
	"link",
	"linkReference",
	"list",
	"listItem",
	"paragraph",
	"strong",
]);

/**
 * Nodes that `unwrap` put inside an existing paragraph but that render a block, such as a `<p>`.
 * Why: the parent loop lifts them out, so a block never nests in a paragraph.
 */
const liftedBlocks = new WeakSet<MdastNode>();

/** A paragraph split around its lifted blocks, so each block stands at block level. */
function splitAroundLifted(paragraph: MdastNode): MdastNode[] {
	const result: MdastNode[] = [];
	let run: MdastNode[] = [];
	const flush = () => {
		if (!run.every(isBlank)) {
			result.push({ type: "paragraph", children: run });
		}
		run = [];
	};
	for (const child of paragraph.children ?? []) {
		if (liftedBlocks.has(child)) {
			flush();
			result.push(
				child.type === "mdxJsxTextElement" ? { ...child, type: "mdxJsxFlowElement" } : child,
			);
		} else {
			run.push(child);
		}
	}
	flush();
	return result;
}

/** Whether `node` renders nothing: blank text, or an MDX expression that holds only a comment. */
function isBlank(node: MdastNode): boolean {
	if (node.type === "text") {
		return typeof node.value === "string" && node.value.trim() === "";
	}
	if (node.type !== "mdxFlowExpression" && node.type !== "mdxTextExpression") {
		return false;
	}
	const estree = node.data != null && "estree" in node.data ? node.data.estree : undefined;
	return (
		estree != null &&
		typeof estree === "object" &&
		"body" in estree &&
		Array.isArray(estree.body) &&
		estree.body.length === 0
	);
}

/**
 * Trims the space a deleted block leaves in a heading or paragraph. Why: `rehypeSlug` turns an edge
 * space into a trailing hyphen and a doubled space into `--`, which breaks links to the heading, and
 * markdown escapes a paragraph's leading space as `&#x20;`.
 */
function trimEdgeSpace(node: MdastNode): void {
	const children = node.children ?? [];
	for (let index = 1; index < children.length; index++) {
		const previous = children[index - 1];
		const next = children[index];
		const isDoubled =
			previous?.type === "text" &&
			next?.type === "text" &&
			typeof previous.value === "string" &&
			/\s$/.test(previous.value);
		if (isDoubled && typeof next.value === "string") {
			next.value = next.value.trimStart();
		}
	}
	const first = children[0];
	const last = children.at(-1);
	if (first?.type === "text" && typeof first.value === "string") {
		first.value = first.value.trimStart();
	}
	if (last?.type === "text" && typeof last.value === "string") {
		last.value = last.value.trimEnd();
	}
}

/**
 * Whether `node` holds a block that the browser moves out of a paragraph, such as a `<p>` or a
 * `<div>` inside an `<a>`. Why a list of block tags: a phrasing tag such as `<wbr>` or `<var>`
 * stays in the paragraph. Why not a component: it may render inline, such as `Kbd`.
 */
function breaksParagraph(node: MdastNode): boolean {
	const isHtmlBlock = node.type === "mdxJsxTextElement" && blockTags.has(node.name ?? "");
	return blockTypes.has(node.type) || isHtmlBlock || (node.children ?? []).some(breaksParagraph);
}

/** Whether `node` is a component such as `Well` or `Kbd`, which can render a block or a phrase. */
function isComponent(node: MdastNode): boolean {
	return (
		(node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
		/^[A-Z]/.test(node.name ?? "")
	);
}

/**
 * The children of a kept `<Audience>`. Why the paragraph: MDX parses a one-line
 * block element's content as inline nodes, and spliced into a block parent each
 * inline node becomes its own block, which splits the sentence.
 */
function unwrap(node: MdastNode, parent: MdastNode): MdastNode[] {
	const children = node.children ?? [];
	// Why the parent: a paragraph or an HTML tag such as `<p>` already holds the text, and a second
	// `<p>` inside it breaks the HTML.
	const parentHoldsText =
		parent.type === "paragraph" ||
		((parent.type === "mdxJsxFlowElement" || parent.type === "mdxJsxTextElement") &&
			/^[a-z]/.test(parent.name ?? ""));
	if (parent.type === "paragraph") {
		for (const child of children) {
			if (breaksParagraph(child)) {
				liftedBlocks.add(child);
			}
		}
	}
	const isInlineOnly =
		node.type === "mdxJsxFlowElement" &&
		!parentHoldsText &&
		// Why prose: a component beside text, such as `Press <Kbd>K</Kbd>.`, is a phrase, but a
		// component alone, such as `<Well>`, can render a block.
		children.some((child) => !isComponent(child) && !isBlank(child)) &&
		!children.some(breaksParagraph);
	return isInlineOnly ? [{ type: "paragraph", children }] : children;
}

/**
 * Keeps or deletes each `<Audience>` below `parent`, and unwraps the kept ones. Returns whether it
 * found one, so the caller cleans up only the nodes it changed.
 */
function filterAudience(
	parent: MdastNode,
	{ kept, source }: { kept: AudienceValue; source: string | undefined },
): boolean {
	const children = parent.children;
	if (children == null) {
		return false;
	}
	let found = false;
	for (let index = 0; index < children.length; index++) {
		const node = children[index];
		if (node == null) {
			continue;
		}
		checkNode(node, source);
		if (!isAudienceElement(node)) {
			// Why only a filtered node: an author's own whitespace, such as `<span>&nbsp;</span>`, stays.
			const filtered = filterAudience(node, { kept, source });
			found ||= filtered;
			if (filtered && (node.type === "heading" || node.type === "paragraph")) {
				trimEdgeSpace(node);
			}
			// Why: a list item or paragraph that held only the other audience's block would
			// render as an empty step and shift the numbers of the steps after it.
			// Why the native tags and fragments: an emptied `<strong>`, `<p>`, or `<>` would keep its
			// step alive too.
			const isPrunable =
				prunableTypes.has(node.type) ||
				((node.type === "mdxJsxTextElement" || node.type === "mdxJsxFlowElement") &&
					(node.name == null || node.name === "p" || inlineTags.has(node.name)));
			const isEmptied = filtered && isPrunable && (node.children ?? []).every(isBlank);
			if (isEmptied) {
				children.splice(index, 1);
				index--;
			} else if (node.type === "paragraph" && node.children?.some((c) => liftedBlocks.has(c))) {
				const split = splitAroundLifted(node);
				children.splice(index, 1, ...split);
				index += split.length - 1;
			}
			continue;
		}
		found = true;
		const isKept = readAudience(node) === kept;
		if (!isKept) {
			validateDiscarded(node, source);
		}
		const replacement = isKept ? unwrap(node, parent) : [];
		children.splice(index, 1, ...replacement);
		// Why step back: the loop visits the unwrapped children next, so a nested
		// `<Audience>` is filtered too.
		index--;
	}
	return found;
}

/**
 * A remark plugin that builds each `<Audience>` block of an MDX file into one
 * output only. In the HTML build it unwraps `for="humans"` and deletes
 * `for="agents"`, so the page and its JavaScript carry no agent text. In the
 * markdown build it does the reverse. Use it in both pipelines, so one MDX
 * source gives each reader its version.
 *
 * It reads only an element named `Audience` with a string literal `for`. Any
 * other `for` value stops the build with the line number.
 *
 * @see https://mantle.ngrok.com/components/primitives/audience
 *
 * @example
 * ```ts
 * // vite.config.ts: the HTML page
 * mdx({
 * 	remarkPlugins: [[mantleAudienceRemarkPlugin, { target: "html" }]],
 * });
 *
 * // the markdown version
 * unified()
 * 	.use(remarkParse)
 * 	.use(remarkMdx)
 * 	.use(mantleAudienceRemarkPlugin, { target: "markdown" })
 * 	.use(remarkStringify);
 * ```
 */
function mantleAudienceRemarkPlugin(options: MantleAudienceRemarkPluginOptions) {
	// Why check: a typo in a JavaScript config would delete both audiences' blocks with no error.
	if (!Object.hasOwn(keptAudience, options.target)) {
		throw new Error(
			`mantleAudienceRemarkPlugin needs target "html" or "markdown", not ${JSON.stringify(options.target)}.`,
		);
	}
	const kept = keptAudience[options.target];
	// Why `file`: the alt-text check reads the source, which the tree no longer holds. MDX and
	// unified also take the source as bytes.
	return (tree: MdastNode, file?: { value?: unknown }): void => {
		const value = file?.value;
		let source = typeof value === "string" ? value : undefined;
		if (value instanceof Uint8Array) {
			source = new TextDecoder().decode(value);
		}
		filterAudience(tree, { kept, source });
	};
}

export {
	//,
	mantleAudienceRemarkPlugin,
};

export type {
	//,
	MantleAudienceRemarkPluginOptions,
	MantleAudienceTarget,
};
