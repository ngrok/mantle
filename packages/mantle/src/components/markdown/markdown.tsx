"use client";

import {
	createContext,
	Fragment,
	createElement,
	memo,
	use,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	type ComponentProps,
	type ReactNode,
} from "react";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import { useCallbackRef } from "../../hooks/use-callback-ref.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot, type WithDataSlot } from "../../utils/data-slot.js";
import { Anchor } from "../anchor/anchor.js";
import * as CodeBlock from "../code-block/code-block-parts.js";
import { defaultShowLineNumbers } from "../code-block/mantle-code.js";
import { parseLanguage } from "../code-block/supported-languages.js";
import { useCodeBlockStream } from "../code-block/use-code-block-stream.js";
import * as Table from "../table/table-parts.js";
import { INLINE_TAGS } from "./close-markdown.js";
import { decodeEntities } from "./decode-entities.js";
import { createTable } from "./markdown-lexer.js";
import type { MarkdownMathToken } from "./markdown-math.js";
import {
	createMarkdownParser,
	type MarkdownExtension,
	type MarkdownLinks,
} from "./markdown-parser.js";
import type {
	BlockquoteToken,
	BrToken,
	CodeToken,
	CodespanToken,
	DelToken,
	EmToken,
	EscapeToken,
	FootnoteRefToken,
	FootnoteToken,
	HeadingToken,
	HrToken,
	HtmlToken,
	ImageToken,
	LinkToken,
	ListItemToken,
	ListToken,
	MarkdownExtensionToken,
	MarkdownFootnotes,
	ParagraphToken,
	StrongToken,
	TableToken,
	TextToken,
	MarkdownToken as Token,
} from "./markdown-tokens.js";
import { safeUrl } from "./safe-url.js";
import { type Fade, FadingText, useRevealedText } from "./use-reveal.js";

/** The token that each built-in component renders, by component name. */
type MarkdownTokens = {
	blockquote: BlockquoteToken;
	br: BrToken;
	code: CodeToken;
	codespan: CodespanToken;
	del: DelToken;
	em: EmToken;
	heading: HeadingToken;
	hr: HrToken;
	html: HtmlToken;
	image: ImageToken;
	link: LinkToken;
	list: ListToken;
	list_item: ListItemToken;
	math: MarkdownMathToken;
	paragraph: ParagraphToken;
	strong: StrongToken;
	table: TableToken;
};

/**
 * The props of one Markdown component: its token, and its content as mantle
 * renders it. `children` is empty for a token with no inline content, such as
 * `code`, `hr`, or `math`.
 */
type MarkdownComponentProps<T> = { token: T; children: ReactNode };

/**
 * The components that render each kind of token. A component you set
 * replaces the built-in one for its token. `extension` renders each token of
 * an extension that has no component of its own. Keep the object stable,
 * such as at module scope: a new object renders each block again.
 */
type MarkdownComponents = {
	[Name in keyof MarkdownTokens]?: (
		props: MarkdownComponentProps<MarkdownTokens[Name]>,
	) => ReactNode;
} & {
	extension?: (props: MarkdownComponentProps<MarkdownExtensionToken>) => ReactNode;
};

const OPEN_TAG = /^<([a-z]+)\s*>$/i;
const CLOSE_TAG = /^<\/([a-z]+)\s*>$/i;
const BREAK_TAG = /^<br\s*\/?>$/i;
/** The inline HTML tags of code, keys, output, and variables. */
const CODE_TAGS = new Set(["kbd", "samp", "tt", "var"]);

/** Narrows a token to one kind. Why a guard: the token union holds an extension token whose `type` is any string, so a `switch` cannot narrow it. */
function isTokenOf<Name extends keyof MarkdownTokens | "escape" | "footnoteRef" | "text">(
	token: Token,
	type: Name,
): token is (MarkdownTokens & {
	escape: EscapeToken;
	footnoteRef: FootnoteRefToken;
	text: TextToken;
})[Name] {
	return token.type === type;
}

function hasTokens(token: Token): token is Token & { tokens: Token[] } {
	return "tokens" in token && Array.isArray(token.tokens) && token.tokens.length > 0;
}

/**
 * Pairs each allowed inline opening tag in `tokens` with the tag that closes
 * it, by index. Why one pass: a scan for each opening tag is quadratic in an
 * answer with many unclosed tags.
 */
function pairInlineTags(tokens: readonly Token[]): Map<number, number> {
	const pairs = new Map<number, number>();
	const open = new Map<string, number[]>();
	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];
		if (token?.type !== "html") {
			continue;
		}
		const opening = OPEN_TAG.exec(token.raw)?.[1]?.toLowerCase();
		if (opening != null && INLINE_TAGS.has(opening)) {
			const stack = open.get(opening) ?? [];
			stack.push(index);
			open.set(opening, stack);
			continue;
		}
		const closing = CLOSE_TAG.exec(token.raw)?.[1]?.toLowerCase();
		const start = closing == null ? undefined : open.get(closing)?.pop();
		if (start !== undefined) {
			pairs.set(start, index);
		}
	}
	return pairs;
}

/**
 * Returns a run of nodes that a browser translation engine cannot break. A
 * lone node stays as it is, so React writes lone text through `textContent`.
 * In a run, each text is wrapped in a `span`. Why: the engine reparents a text
 * node, and React then throws when it removes the text or inserts before it.
 */
function translationSafeRun(nodes: ReactNode[]): ReactNode {
	// Why without `null`: a blank line or a definition renders nothing, and must not cost lone text its fast path.
	const rendered = nodes.filter((node) => node != null);
	if (rendered.length === 1) {
		return rendered[0];
	}
	// Why a `text-` key: an element's key is its token index, and a text must not take the same key.
	return nodes.map((node, index) =>
		// oxlint-disable-next-line react/no-array-index-key -- Why: a text has no identity but its position, as each token's key is.
		typeof node === "string" ? <span key={`text-${index}`}>{node}</span> : node,
	);
}

/** The deepest inline HTML tag that renders as an element. Why: each level recurses, and deep nesting overflows the stack. */
const MAX_TAG_DEPTH = 32;

/**
 * Renders a run of inline tokens, with the inline HTML tags that an answer
 * may use as elements. `depth` counts the tags around the run.
 */
function renderInline(
	tokens: readonly Token[],
	components: MarkdownComponents,
	depth = 0,
): ReactNode {
	const nodes: ReactNode[] = [];
	let pairs: Map<number, number> | undefined;
	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];
		if (token == null) {
			continue;
		}
		// Why only without an `html` component: a component replaces the built-in tags too.
		if (token.type === "html" && !token.block && components.html == null) {
			const tag = OPEN_TAG.exec(token.raw)?.[1]?.toLowerCase();
			const close =
				tag != null && INLINE_TAGS.has(tag) && depth < MAX_TAG_DEPTH
					? (pairs ??= pairInlineTags(tokens)).get(index)
					: undefined;
			if (tag != null && close !== undefined) {
				nodes.push(
					createElement(
						tag === "tt" ? "code" : tag,
						// Why: a browser translation must not change a key name, code, output, or a variable.
						{ key: index, translate: CODE_TAGS.has(tag) ? "no" : undefined },
						renderInline(tokens.slice(index + 1, close), components, depth + 1),
					),
				);
				index = close;
				continue;
			}
			nodes.push(BREAK_TAG.test(token.raw) ? <br key={index} /> : token.raw);
			continue;
		}
		nodes.push(renderToken(token, index, components));
	}
	return translationSafeRun(nodes);
}

/**
 * The plain text of inline tokens, as the text renders: formatting markers
 * and inline HTML tags drop, and character references decode.
 */
function plainText(tokens: readonly Token[]): string {
	let text = "";
	for (const token of tokens) {
		if (hasTokens(token)) {
			text += plainText(token.tokens);
		} else if (isTokenOf(token, "text") || isTokenOf(token, "escape")) {
			text += decodeEntities(token.text);
		} else if (token.type === "codespan") {
			text += token.text;
		}
	}
	return text;
}

/** Renders the block tokens inside a blockquote or a list item. */
function renderBlocks(tokens: readonly Token[], components: MarkdownComponents): ReactNode {
	return translationSafeRun(tokens.map((token, index) => renderToken(token, index, components)));
}

/** Renders the content of a token: blocks for a blockquote or a list item, else inline tokens. */
function renderChildren(token: Token, components: MarkdownComponents): ReactNode {
	if (!hasTokens(token)) {
		return null;
	}
	return token.type === "blockquote" || token.type === "list_item"
		? renderBlocks(token.tokens, components)
		: renderInline(token.tokens, components);
}

function cellClassName(align: "center" | "left" | "right" | null | undefined): string {
	// Why inherit: a `Table` cell sets its own font and size, and a cell of an answer takes the answer's type.
	return cx(
		"font-[inherit] text-[length:inherit] leading-[inherit]",
		align === "center" && "text-center",
		align === "right" && "text-right",
	);
}

/**
 * Whether the answer streams. Why a context: a finished block never renders
 * again, and its code block must still learn that the answer ended, to fold.
 */
const StreamingContext = /* @__PURE__ */ createContext(false);

/** The key of the ref that fades each new word in, in the components that render an answer. */
const fadeKey: unique symbol = Symbol("fade");

/** The components that render an answer, and the ref that fades each new word in. */
type RenderComponents = MarkdownComponents & { [fadeKey]?: Fade };

/** The fence of a code token, rendered as a mantle `CodeBlock` that highlights as the code streams. */
function MarkdownCodeBlock({ token }: { token: CodeToken }) {
	const label = token.lang?.trim().split(/\s/, 1)[0] ?? "";
	return (
		<CodeBlock.Root>
			{label !== "" && (
				<CodeBlock.Header>
					<CodeBlock.Title>{label}</CodeBlock.Title>
				</CodeBlock.Header>
			)}
			<CodeBlock.Body>
				<CodeBlock.CopyButton />
				<MarkdownCode code={token.text} label={label} />
			</CodeBlock.Body>
		</CodeBlock.Root>
	);
}

/**
 * The code of a fence. Why apart from the block: each highlight result renders
 * this part again, and the header and the copy button do not change with it.
 */
function MarkdownCode({ code, label }: { code: string; label: string }) {
	const language = parseLanguage(label);
	const value = useCodeBlockStream({
		code,
		language,
		showLineNumbers: defaultShowLineNumbers(language, code),
		complete: !use(StreamingContext),
	});
	return <CodeBlock.Code value={value} />;
}

/** A list item. A task item labels its checkbox with the item's text. */
function MarkdownListItemContent({ token, children }: MarkdownComponentProps<ListItemToken>) {
	const labelId = useId();
	if (!token.task) {
		return <li>{children}</li>;
	}
	return (
		<li data-task="">
			<input
				type="checkbox"
				checked={token.checked === true}
				disabled
				readOnly
				aria-labelledby={labelId}
			/>
			{/* Why a wrapper: it names the checkbox, and it keeps the item's text off the checkbox's side. */}
			<span id={labelId}>{children}</span>
		</li>
	);
}

const defaultComponents: Required<Omit<MarkdownComponents, "extension" | "table">> = {
	blockquote: ({ children }) => <blockquote>{children}</blockquote>,
	br: () => <br />,
	code: ({ token }) => <MarkdownCodeBlock token={token} />,
	codespan: ({ token }) => <code translate="no">{token.text}</code>,
	del: ({ children }) => <del>{children}</del>,
	em: ({ children }) => <em>{children}</em>,
	heading: ({ token, children }) => createElement(`h${token.depth}`, null, children),
	hr: () => <hr />,
	// Why text: an answer's raw HTML never reaches the DOM as markup.
	html: ({ token }) => <p>{token.text}</p>,
	image: ({ token }) => {
		// Why no decode here: the lexer decodes character references, so a `&#106;avascript:` meets the check.
		const src = safeUrl(token.href, "image");
		// Why the tokens: `text` is the label's Markdown source, with its markers.
		const alt = plainText(token.tokens ?? []);
		if (src == null) {
			return alt === "" ? null : <span>{alt}</span>;
		}
		// Why no referrer: a model answer picks the image host, which must not learn the page URL.
		return (
			// oxlint-disable-next-line mantle/img-dimensions -- Why: Markdown carries no image size. A `components.image` that knows the size can set it.
			<img
				src={src}
				alt={alt}
				title={token.title ?? undefined}
				loading="lazy"
				decoding="async"
				referrerPolicy="no-referrer"
			/>
		);
	},
	link: ({ token, children }) => {
		const href = safeUrl(token.href, "link");
		if (href == null) {
			return <span>{children}</span>;
		}
		// Why a new tab for an absolute or protocol-relative URL: an answer lives in a panel or a chat, and a full page load loses it.
		const isAbsolute = /^(?:[a-z][a-z\d+.-]*:|[/\\]{2})/i.test(href);
		return (
			<Anchor
				href={href}
				title={token.title ?? undefined}
				target={isAbsolute ? "_blank" : undefined}
			>
				{children}
			</Anchor>
		);
	},
	list: ({ token, children }) =>
		token.ordered ? (
			<ol start={token.start === "" || token.start === 1 ? undefined : token.start}>{children}</ol>
		) : (
			<ul>{children}</ul>
		),
	list_item: ({ token, children }) => (
		<MarkdownListItemContent token={token}>{children}</MarkdownListItemContent>
	),
	// Why a block `code` and not a `pre`: `$$…$$` can sit inside a paragraph, and a `pre` there breaks hydration.
	math: ({ token }) => (
		<code translate="no" className={cx(token.display && "block overflow-x-auto whitespace-pre")}>
			{token.text}
		</code>
	),
	paragraph: ({ children }) => <p>{children}</p>,
	strong: ({ children }) => <strong>{children}</strong>,
};

/** Renders a GitHub table as mantle's `Table`, with each column's alignment. */
function renderTable(token: TableToken, components: MarkdownComponents) {
	return (
		<Table.Root>
			<Table.Element>
				<Table.Head>
					<Table.Row>
						{token.header.map((cell, column) => (
							<Table.Header
								// oxlint-disable-next-line react/no-array-index-key -- Why: a column has no identity but its position.
								key={column}
								className={cellClassName(cell.align)}
								width="wrap"
							>
								{renderInline(cell.tokens, components)}
							</Table.Header>
						))}
					</Table.Row>
				</Table.Head>
				<Table.Body>
					{token.rows.map((row, rowIndex) => (
						// oxlint-disable-next-line react/no-array-index-key -- Why: a row has no identity but its position, and streamed rows only append.
						<Table.Row key={rowIndex}>
							{row.map((cell, column) => (
								<Table.Cell
									// oxlint-disable-next-line react/no-array-index-key -- Why: a column has no identity but its position.
									key={column}
									className={cellClassName(cell.align)}
									width="wrap"
								>
									{renderInline(cell.tokens, components)}
								</Table.Cell>
							))}
						</Table.Row>
					))}
				</Table.Body>
			</Table.Element>
		</Table.Root>
	);
}

/** The id prefix of the footnotes of one answer. Why a context: two answers on one page must not share ids. */
const FootnoteIdContext = /* @__PURE__ */ createContext("");

/** The classes of a footnote link: the look of mantle's `Anchor`. */
const footnoteLinkClassName =
	"rounded text-accent-600 hover:underline focus-visible:ring-3 focus-visible:focus-ring";

/** A footnote reference: a superscript link to its note. */
function FootnoteRef({ token }: { token: FootnoteRefToken }) {
	const id = use(FootnoteIdContext);
	// Why no link without its note: the list, and its heading, render only the notes that have arrived.
	if (!(token.label in use(NotesContext).definitions)) {
		return <sup data-footnote-ref="">{token.number}</sup>;
	}
	return (
		<sup data-footnote-ref="">
			<a
				href={`#${id}fn-${token.number}`}
				id={`${id}fnref-${token.number}-${token.occurrence}`}
				aria-describedby={`${id}fn-label`}
				className={footnoteLinkClassName}
			>
				{token.number}
			</a>
		</sup>
	);
}

/**
 * The footnote list at the end of an answer: each note that has a reference,
 * in the order of its first reference, with a link back to each reference.
 */
const MarkdownFootnoteList = /* @__PURE__ */ memo(function MarkdownFootnoteList({
	notes,
	components,
}: {
	notes: MarkdownFootnotes;
	components: MarkdownComponents;
}) {
	const id = use(FootnoteIdContext);
	const items = Object.entries(notes.references)
		.flatMap(([label, reference]) => {
			const note = notes.definitions[label];
			return note == null ? [] : [{ label, note, ...reference }];
		})
		.toSorted((a, b) => a.number - b.number);
	if (items.length === 0) {
		return null;
	}
	return (
		<section data-footnotes="" aria-labelledby={`${id}fn-label`}>
			<h2 id={`${id}fn-label`} className="sr-only">
				Footnotes
			</h2>
			<ol>
				{items.map(({ label, note, number, count }, index) => (
					<MarkdownFootnote
						// Why the label: a note keeps its element, and focus, when its number changes.
						key={label}
						note={note}
						number={number}
						count={count}
						// Why: while the answer streams, a reference to a note that has not arrived holds its number.
						value={number === index + 1 ? undefined : number}
						components={components}
					/>
				))}
			</ol>
		</section>
	);
});

/** One note. Why `memo`: a finished note keeps its token, so it does not render again while a later note streams. */
const MarkdownFootnote = /* @__PURE__ */ memo(function MarkdownFootnote({
	note,
	number,
	count,
	value,
	components,
}: {
	note: FootnoteToken;
	number: number;
	count: number;
	value: number | undefined;
	components: MarkdownComponents;
}) {
	const id = use(FootnoteIdContext);
	return (
		<li id={`${id}fn-${number}`} value={value}>
			{renderNote(
				note,
				Array.from({ length: count }, (_, at) => (
					<a
						key={`backref-${at}`}
						href={`#${id}fnref-${number}-${at + 1}`}
						aria-label={`Back to reference ${number}${count > 1 ? `-${at + 1}` : ""}`}
						data-footnote-backref=""
						// Why: an arrow and a digit need no translation, and the engine must not split the arrow from its `sup`.
						translate="no"
						className={footnoteLinkClassName}
					>
						{/* Why U+FE0E: it shows the arrow as text, not as an emoji. */}
						{"\u21a9\ufe0e"}
						{at > 0 && <sup>{at + 1}</sup>}
					</a>
				)),
				components,
			)}
		</li>
	);
});

/** Renders the blocks of a note, with its back links at the end of its last paragraph, as GFM does. */
function renderNote(
	note: FootnoteToken,
	backrefs: ReactNode[],
	components: MarkdownComponents,
): ReactNode {
	const last = note.tokens.at(-1);
	if (last == null || !isTokenOf(last, "paragraph")) {
		return (
			<>
				{renderBlocks(note.tokens, components)}
				{backrefs}
			</>
		);
	}
	return (
		<>
			{renderBlocks(note.tokens.slice(0, -1), components)}
			{renderComponent(components.paragraph ?? defaultComponents.paragraph, {
				key: note.tokens.length,
				token: last,
				children: translationSafeRun([renderInline(last.tokens, components), ...backrefs]),
			})}
		</>
	);
}

/** Renders one token with its component, and its content as children. */
function renderToken(token: Token, key: number, components: RenderComponents): ReactNode {
	if (
		token.type === "space" ||
		token.type === "def" ||
		token.type === "checkbox" ||
		// Why: a note renders in the footnote list at the end.
		token.type === "footnote"
	) {
		return null;
	}
	if (isTokenOf(token, "footnoteRef")) {
		return <FootnoteRef key={key} token={token} />;
	}
	if (token.type === "text" || token.type === "escape") {
		if (hasTokens(token)) {
			const inline = renderInline(token.tokens, components);
			// Why a keyed fragment: the keys of the inline nodes start over in each block, and two
			// blocks of a tight list item are siblings. A text stays bare, so the run can wrap it.
			return typeof inline === "string" ? inline : <Fragment key={key}>{inline}</Fragment>;
		}
		// Why `text`: an escape token's `text` drops its backslash.
		const text = decodeEntities(
			"text" in token && typeof token.text === "string" ? token.text : token.raw,
		);
		const fade = components[fadeKey];
		return fade == null ? text : <FadingText key={key} text={text} fade={fade} />;
	}
	if (isTokenOf(token, "table")) {
		return <TableBlock key={key} token={token} components={components} />;
	}
	if (isTokenOf(token, "list")) {
		return <MarkdownList key={key} token={token} components={components} />;
	}
	if (isComponentName(token.type)) {
		const component: (props: MarkdownComponentProps<never>) => ReactNode =
			components[token.type] ?? defaultComponents[token.type];
		return renderComponent(component, { key, token, children: renderChildren(token, components) });
	}
	if (components.extension != null) {
		return renderComponent(components.extension, { key, token, children: null });
	}
	return token.raw;
}

const componentNames = new Set<string>([
	"blockquote",
	"br",
	"code",
	"codespan",
	"del",
	"em",
	"heading",
	"hr",
	"html",
	"image",
	"link",
	"list_item",
	"math",
	"paragraph",
	"strong",
]);

function isComponentName(type: string): type is Exclude<keyof MarkdownTokens, "list" | "table"> {
	return componentNames.has(type);
}

/**
 * Renders `component` as an element, so a component with hooks, such as the
 * code block, keeps its state. Why the loose type: each caller pairs a
 * component with the token type it renders.
 */
function renderComponent(
	component: (props: MarkdownComponentProps<never>) => ReactNode,
	{ key, token, children }: { key: number; token: Token; children: ReactNode },
): ReactNode {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: `renderToken` picks the component by `token.type`, which the token union cannot narrow through a lookup.
	return createElement(component as (props: MarkdownComponentProps<Token>) => ReactNode, {
		key,
		token,
		// oxlint-disable-next-line react/no-children-prop -- Why: `MarkdownComponentProps` requires `children`, and `createElement` checks the props object.
		children,
	});
}

/** A table block. Why a component: it renders `components.table` when set, and mantle's `Table` when not. */
function TableBlock({ token, components }: { token: TableToken; components: MarkdownComponents }) {
	if (components.table != null) {
		return renderComponent(components.table, { key: 0, token, children: null });
	}
	return renderTable(token, components);
}

const noComponents: MarkdownComponents = {};

/** Props of a memoized block. `links` changes only when a reference definition can change what the block reads. */
type BlockProps = { token: Token; components: MarkdownComponents; links: MarkdownLinks };

/**
 * Two renders of a block with the same source and context render the same
 * thing. Why compare `raw`: each update lexes the unfinished block again, so
 * its tokens are new objects even where its text did not change.
 */
function isSameBlock(previous: BlockProps, next: BlockProps): boolean {
	return (
		previous.components === next.components &&
		previous.links === next.links &&
		(previous.token === next.token ||
			(previous.token.raw === next.token.raw &&
				looseness(previous.token) === looseness(next.token) &&
				// Why: a reference's number, or whether it is one, can change with no change to its source.
				!next.token.raw.includes("[^")))
	);
}

/** Whether a list item is loose. Why: a blank line later in the list makes each item loose, with no change to its source. */
function looseness(token: Token): boolean | undefined {
	return isTokenOf(token, "list_item") ? token.loose : undefined;
}

/**
 * One top-level block. Why `memo`: a finished block keeps its token, so it
 * never renders again while the answer streams. Why a `<p>` for text: the
 * blocks of a group have no parent element of their own. Why `@__PURE__` on
 * this file's module-level calls: an import of `useMarkdownStream` alone drops
 * the renderer and the `CodeBlock` highlighter.
 */
const MarkdownBlock = /* @__PURE__ */ memo(function MarkdownBlock({
	token,
	components,
}: BlockProps) {
	const node = renderToken(token, 0, components);
	return typeof node === "string" ? <p>{node}</p> : node;
}, isSameBlock);

/** How many blocks render in one group. */
const GROUP_SIZE = 16;

/** Props of a group of blocks. `start` is the index of its first block in the answer. */
type GroupProps = {
	blocks: readonly Token[];
	start: number;
	components: MarkdownComponents;
	links: MarkdownLinks;
};

/**
 * Two renders of a group show the same blocks. Why the ends only: a block
 * in a full group has finished, and a finished block keeps its token object.
 */
function isSameGroup(previous: GroupProps, next: GroupProps): boolean {
	return (
		previous.components === next.components &&
		previous.links === next.links &&
		previous.blocks.length === next.blocks.length &&
		previous.blocks[0] === next.blocks[0] &&
		previous.blocks.at(-1) === next.blocks.at(-1)
	);
}

/**
 * A run of blocks, with no element of its own. Why groups: each update then
 * compares one group for each 16 blocks, and renders only the last group,
 * which holds the unfinished block. That block stays in its group when it
 * finishes, so it keeps its parent and its key, and never remounts.
 */
const MarkdownGroup = /* @__PURE__ */ memo(function MarkdownGroup({
	blocks,
	start,
	components,
	links,
}: GroupProps) {
	return blocks.map((token, index) => (
		<MarkdownBlock
			// oxlint-disable-next-line react/no-array-index-key -- Why: a block keeps its index from when it starts to stream to when it finishes, so it never remounts.
			key={start + index}
			token={token}
			components={components}
			links={links}
		/>
	));
}, isSameGroup);

/**
 * The reference definitions of the answer. Why a context: a list can sit
 * deep in a block, and its items compare `links` to render again when a
 * definition resolves one of their reference links.
 */
const LinksContext = /* @__PURE__ */ createContext<MarkdownLinks>(createTable(null));

/** The footnotes of the answer. Why a context: a reference links to its note only once the note arrives. */
const NotesContext = /* @__PURE__ */ createContext<MarkdownFootnotes>({
	definitions: {},
	references: {},
});

/** One list item. Why `memo`: a long list streams one item at a time, and the items above it keep their source. */
const MarkdownListItem = /* @__PURE__ */ memo(function MarkdownListItem({
	token,
	components,
}: BlockProps) {
	return renderToken(token, 0, components);
}, isSameBlock);

/** A list, with each item memoized. */
function MarkdownList({ token, components }: { token: ListToken; components: MarkdownComponents }) {
	const links = use(LinksContext);
	return renderComponent(components.list ?? defaultComponents.list, {
		key: 0,
		token,
		children: token.items.map((item, index) => (
			<MarkdownListItem
				// oxlint-disable-next-line react/no-array-index-key -- Why: an item has no identity but its position, and streamed items only append.
				key={index}
				token={item}
				components={components}
				links={links}
			/>
		)),
	});
}

/** One block that finished, for `onBlockComplete`. */
type MarkdownBlockEvent = {
	/** The block's index in the answer. */
	index: number;
	/** The block's token, such as `{ type: "paragraph", raw, tokens }`. */
	token: Token;
};

/** Props for {@link Markdown}. Other props go to the root `div`. */
type MarkdownProps = Omit<ComponentProps<"div">, "children"> &
	WithDataSlot & {
		/** The Markdown so far. While it streams, each update appends to it. */
		children: string;
		/**
		 * Whether more Markdown can arrive. While `true`, unfinished syntax at the
		 * end renders closed, and updates render at most once per frame. Text that arrives faster than a steady pace, such as a
		 * whole answer at once, shows a word at a time, and the answer streams on
		 * after `streaming` turns `false`, until all of its text shows, at most 3 s
		 * later. Then the whole answer parses once more, so a reference link that
		 * comes before its definition resolves.
		 *
		 * @default false
		 */
		streaming?: boolean;
		/**
		 * Whether the answer ended before it finished, such as when the reader
		 * stopped it or the stream failed. Its unfinished syntax at the end stays
		 * closed, as it rendered while streaming, so `**bol` stays bold. Set it
		 * from the answer's stored status, so the answer renders the same after a
		 * reload. It changes nothing while `streaming`. A truncated answer shows
		 * all of its text at once.
		 *
		 * @default false
		 */
		truncated?: boolean;
		/** The components that replace the built-in one for a token. Keep the object stable. */
		components?: MarkdownComponents;
		/**
		 * Extensions that read more kinds of tokens, such as `markdownMath()`. Keep the array stable: a new
		 * array parses the whole answer again.
		 */
		extensions?: readonly MarkdownExtension[];
		/** Called once for each block that finishes after mount, in order, after the render that shows it. */
		onBlockComplete?: (block: MarkdownBlockEvent) => void;
		/** Called once when the answer stops streaming, after the render that shows all of its text. */
		onStreamEnd?: () => void;
	};

/**
 * Renders Markdown from a model, as it streams. Mantle parts render it out
 * of the box: `CodeBlock` for a fence, highlighted as the code arrives,
 * `Table` for a table, and `Anchor` for a link.
 *
 * Each update lexes only the unfinished block at the end, so a long answer
 * costs the same for each update as a short one. A finished block never
 * renders again. Unfinished syntax, such as `**bol` or an open fence, renders
 * closed. Updates render at most once per animation frame. Text that arrives
 * in bursts shows a word at a time, at a steady 350 characters a second, or
 * faster so that a backlog shows within 2.5 s. Each word of a streamed answer
 * fades in over 550 ms, a phrase at a time. With `prefers-reduced-motion`, text shows as it
 * arrives. An answer that mounts while `streaming` reveals from the start.
 *
 * The output is React elements, never `innerHTML`. Raw HTML shows as text,
 * except inline tags such as `<sub>`, `<kbd>`, and `<br>`. A link or an image
 * with a scheme other than `http:`, `https:`, `mailto:`, or `tel:` renders as
 * text, so `javascript:` URLs never reach the DOM. An absolute link opens in a
 * new tab.
 *
 * A GFM footnote reference, `[^1]`, renders as a superscript link to its
 * note. The notes render at the end, in a `section` with a hidden
 * "Footnotes" heading, in the order of their first reference, and each note
 * links back to each of its references. Footnote ids take a prefix from
 * `useId`, so two answers in one React root never share one.
 *
 * While the answer streams, the root is `aria-busy`. The answer is not a live region:
 * a screen reader does not read it as it streams. Announce the start and the
 * end of an answer from one status region that the chat owns.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"markdown"` | The root. The prose styles in `mantle.css` match it. |
 * | `data-streaming` | `""` | Present while the answer streams: while `streaming`, and until all of its text shows. |
 * | `data-streamed` | `""` | Present once the answer has streamed on this page. A new block fades in. |
 * | `data-reveal-phrase` | `""` | On the text of each reveal of an answer that streamed on this page. It fades in. |
 * | `data-task` | `""` | On a task-list item, which holds a checkbox. |
 * | `data-footnote-ref` | `""` | On the `<sup>` of a footnote reference, `[^1]`. |
 * | `data-footnotes` | `""` | On the `<section>` of the footnote list at the end. |
 * | `data-footnote-backref` | `""` | On a note's link back to its reference. |
 *
 * @useWhen Render Markdown that arrives at runtime, such as a model's answer, as it streams or after.
 *
 * @siblings
 * - `CodeBlock`: the content is one block of code.
 * - `Typography`: you write the prose in the source.
 *
 * @do Pass the Markdown so far as the `children` string, and set `streaming` while more can arrive.
 * Read a `fetch` body with `useMarkdownStream`.
 * @do Set `truncated` from the stored status of an answer that the reader stopped or whose stream
 * failed, so it renders the same after a reload.
 * @do Define `components` and `extensions`, such as `[markdownMath()]`, at module scope. A new
 * array parses the whole answer again, and a new object renders each block again.
 * @dont Reach for `react-markdown` with `remarkPlugins` and `rehypePlugins`, or for `marked` with
 * `dangerouslySetInnerHTML`. `Markdown` reads GitHub Markdown and footnotes with no setup, and
 * `extensions` adds the rest.
 * @dont Expect raw HTML to render, as `rehype-raw` does. Raw HTML shows as text, except inline tags
 * such as `<sub>`, `<kbd>`, and `<br>`.
 * @dont Leave `streaming` on after the answer ends, or turn it on for an answer from a chat history.
 * A complete answer renders with `streaming` off.
 * @dont Load an answer's remote images from any host when a model writes the answer. A URL can
 * carry data out. Pass a `components.image` that checks the host.
 * @dont Make the answer a live region with `aria-live`. Announce the start and the end of an answer
 * from one status region that the chat owns.
 *
 * @see https://mantle.ngrok.com/components/data-display/markdown
 *
 * @example
 * ```tsx
 * import { Markdown } from "@ngrok/mantle/markdown";
 *
 * function Answer({ text, isStreaming }: { text: string; isStreaming: boolean }) {
 *   return <Markdown streaming={isStreaming}>{text}</Markdown>;
 * }
 * ```
 */
function Markdown({
	children,
	streaming: isStreaming = false,
	truncated = false,
	components,
	extensions,
	onBlockComplete,
	onStreamEnd,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: MarkdownProps) {
	// Why `streaming` from the reveal: the answer streams until all of its text shows.
	const {
		shown: source,
		revealing: streaming,
		stream,
		fade,
		rootRef,
	} = useRevealedText(children, { streaming: isStreaming, truncated });
	const composedRef = useComposedRefs(rootRef, ref);
	const baseComponents = components ?? noComponents;
	// Why in the components: each part already takes them, and the object stays the same while `fade` does.
	// Why a proxy, not a spread: a spread drops the renderers that the object inherits, and a getter
	// must read the object it was given.
	const renderComponents = useMemo<RenderComponents>(() => {
		if (fade == null) {
			return baseComponents;
		}
		return new Proxy<RenderComponents>(baseComponents, {
			get: (target, key): unknown => (key === fadeKey ? fade : Reflect.get(target, key)),
		});
	}, [baseComponents, fade]);
	const parser = useMemo(() => createMarkdownParser({ extensions }), [extensions]);
	// Why `&& !streaming`: a stream closes its end already, so `truncated` alone must not parse again.
	const closedEnd = truncated && !streaming;
	const snapshot = useMemo(
		() => parser.parse(source, { streaming, truncated: closedEnd }),
		[parser, source, streaming, closedEnd],
	);

	const footnoteId = useId();
	const isHydrated = useIsHydrated();
	const [hasStreamed, setHasStreamed] = useState(streaming);
	if (streaming && !hasStreamed) {
		setHasStreamed(true);
	}

	const completeEvent = useCallbackRef((count: number, from: number) => {
		for (let index = from; index < count; index += 1) {
			const token = snapshot.blocks[index];
			if (token != null) {
				onBlockComplete?.({ index, token });
			}
		}
	});
	const endEvent = useCallbackRef(() => {
		onStreamEnd?.();
	});
	const reportedRef = useRef(snapshot.completeCount);
	const wasStreamingRef = useRef(streaming);
	const streamRef = useRef(stream);
	useEffect(() => {
		if (snapshot.completeCount > reportedRef.current) {
			completeEvent(snapshot.completeCount, reportedRef.current);
		}
		reportedRef.current = snapshot.completeCount;
		// Why the stream too: a new answer can replace one that has not ended, and each must end once.
		if (wasStreamingRef.current && (!streaming || stream !== streamRef.current)) {
			endEvent();
		}
		wasStreamingRef.current = streaming;
		streamRef.current = stream;
	}, [snapshot, streaming, stream, completeEvent, endEvent]);

	return (
		<div
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "markdown")}
			data-streaming={streaming ? "" : undefined}
			// Why apart from `data-streaming`: the fade rule restyles each block when its attribute changes,
			// so it turns on once, while the answer is short. Why after hydration: a block that the server
			// rendered must not fade in.
			data-streamed={hasStreamed && isHydrated ? "" : undefined}
			aria-busy={streaming || undefined}
			className={cx("min-w-0 wrap-break-word", className)}
			{...props}
		>
			<StreamingContext value={streaming}>
				<FootnoteIdContext value={footnoteId}>
					<LinksContext value={snapshot.links}>
						<NotesContext value={snapshot.notes}>
							{Array.from(
								{ length: Math.ceil(snapshot.blocks.length / GROUP_SIZE) },
								(_, group) => (
									<MarkdownGroup
										// oxlint-disable-next-line react/no-array-index-key -- Why: a group holds the same blocks for the life of the answer.
										key={group}
										blocks={snapshot.blocks.slice(group * GROUP_SIZE, (group + 1) * GROUP_SIZE)}
										start={group * GROUP_SIZE}
										components={renderComponents}
										links={snapshot.links}
									/>
								),
							)}
							{/* Why in the providers: a note's list items compare the definitions, as the answer's do. */}
							<MarkdownFootnoteList notes={snapshot.notes} components={renderComponents} />
						</NotesContext>
					</LinksContext>
				</FootnoteIdContext>
			</StreamingContext>
		</div>
	);
}

export {
	//,
	Markdown,
};

export type {
	//,
	MarkdownBlockEvent,
	MarkdownComponentProps,
	MarkdownComponents,
	MarkdownProps,
	MarkdownTokens,
};
