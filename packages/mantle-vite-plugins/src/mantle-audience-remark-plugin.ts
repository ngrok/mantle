/** The two audiences an `<Audience>` block names. */
type AudienceValue = "humans" | "agents";

/**
 * The output a remark pipeline builds: the HTML page that people read, or the
 * markdown version that agents read (a `.md` URL, an `Accept: text/markdown`
 * response, or `llms-full.txt`).
 */
type MantleAudienceTarget = "html" | "markdown";

/** Options for {@link mantleAudienceRemarkPlugin}. */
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

/** Whether an ESTree program or expression holds a JSX `<Audience>` element at any depth. */
function estreeHasAudience(value: unknown): boolean {
	if (value == null || typeof value !== "object") {
		return false;
	}
	if (Array.isArray(value)) {
		return value.some(estreeHasAudience);
	}
	const record: Record<string, unknown> = { ...value };
	const name = record.name;
	if (
		record.type === "JSXOpeningElement" &&
		name != null &&
		typeof name === "object" &&
		"name" in name &&
		name.name === "Audience"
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
	return (
		(node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
		node.name === "Audience"
	);
}

/**
 * Throws when an ESM block imports `Audience` from mantle under another name.
 * Why: the plugin matches the element name `Audience`, so an alias such as
 * `<Readers>` would reach the page with its agent text.
 */
function rejectAudienceAlias(node: MdastNode): void {
	if (node.type !== "mdxjsEsm") {
		return;
	}
	const program = node.data != null && "estree" in node.data ? node.data.estree : undefined;
	const body =
		program != null &&
		typeof program === "object" &&
		"body" in program &&
		Array.isArray(program.body)
			? program.body
			: [];
	for (const statement of body) {
		if (
			statement?.type !== "ImportDeclaration" ||
			statement.source?.value !== "@ngrok/mantle/audience"
		) {
			continue;
		}
		for (const specifier of statement.specifiers ?? []) {
			const renames =
				specifier.type === "ImportNamespaceSpecifier" ||
				(specifier.type === "ImportSpecifier" &&
					specifier.imported?.name === "Audience" &&
					specifier.local?.name !== "Audience");
			if (renames) {
				throw new Error(
					`The import${lineOf(node)} renames Audience. Import it as { Audience }, so the build can filter it.`,
				);
			}
		}
	}
}

/**
 * Throws when an image's alt text holds an `<Audience>`. Why: markdown flattens
 * alt text to one string before the plugin runs, so the tags vanish and both
 * audiences' text stays in both outputs.
 */
function rejectAudienceInAlt(node: MdastNode, source: string | undefined): void {
	if ((node.type !== "image" && node.type !== "imageReference") || source == null) {
		return;
	}
	const start = node.position?.start.offset;
	const end = node.position?.end?.offset;
	if (start != null && end != null && source.slice(start, end).includes("<Audience")) {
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
	rejectAudienceInAlt(node, source);
}

/** Keeps or deletes each `<Audience>` below `parent`, and unwraps the kept ones. */
function filterAudience(parent: MdastNode, kept: AudienceValue, source: string | undefined): void {
	const children = parent.children;
	if (children == null) {
		return;
	}
	for (let index = 0; index < children.length; index++) {
		const node = children[index];
		if (node == null) {
			continue;
		}
		checkNode(node, source);
		if (!isAudienceElement(node)) {
			filterAudience(node, kept, source);
			continue;
		}
		const isKept = readAudience(node) === kept;
		if (!isKept) {
			validateDiscarded(node, source);
		}
		const replacement = isKept ? (node.children ?? []) : [];
		children.splice(index, 1, ...replacement);
		// Why step back: the loop visits the unwrapped children next, so a nested
		// `<Audience>` is filtered too.
		index--;
	}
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
	const kept = keptAudience[options.target];
	// Why `file`: the alt-text check reads the source, which the tree no longer holds.
	return (tree: MdastNode, file?: { value?: unknown }): void => {
		filterAudience(tree, kept, typeof file?.value === "string" ? file.value : undefined);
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
