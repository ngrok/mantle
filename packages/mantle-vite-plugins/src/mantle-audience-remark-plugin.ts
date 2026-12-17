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

/** The part of an mdast node, MDX JSX nodes included, that this plugin reads. */
type MdastNode = {
	type: string;
	name?: string | null;
	attributes?: ReadonlyArray<{ type: string; name?: string; value?: unknown }>;
	children?: MdastNode[];
	position?: { start: { line: number; column: number } };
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
	const attribute = node.attributes?.find(
		(candidate) => candidate.type === "mdxJsxAttribute" && candidate.name === "for",
	);
	const value = attribute?.value;
	if (value === "humans" || value === "agents") {
		return value;
	}
	const where = node.position ? ` at line ${node.position.start.line}` : "";
	throw new Error(
		`<Audience>${where} needs for="humans" or for="agents", written as a string literal.`,
	);
}

/** Whether `node` is an `<Audience>` element in flow or in text. */
function isAudienceElement(node: MdastNode): boolean {
	return (
		(node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
		node.name === "Audience"
	);
}

/** Keeps or deletes each `<Audience>` below `parent`, and unwraps the kept ones. */
function filterAudience(parent: MdastNode, kept: AudienceValue): void {
	const children = parent.children;
	if (children == null) {
		return;
	}
	for (let index = 0; index < children.length; index++) {
		const node = children[index];
		if (node == null) {
			continue;
		}
		if (!isAudienceElement(node)) {
			filterAudience(node, kept);
			continue;
		}
		const replacement = readAudience(node) === kept ? (node.children ?? []) : [];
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
	return (tree: MdastNode): void => {
		filterAudience(tree, kept);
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
