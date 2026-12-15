"use client";

import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import { FileTextFillIcon } from "@ngrok/mantle-icons/FileTextFill";
import { TerminalFillIcon } from "@ngrok/mantle-icons/TerminalFill";
import type { ComponentProps, Dispatch, ReactNode, SetStateAction } from "react";
import {
	createContext,
	Fragment,
	isValidElement,
	memo,
	useCallback,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import assert from "tiny-invariant";
import { composeHandlers } from "../../behaviors/compose-handlers.js";
import {
	getTabListProps,
	getTabPanelProps,
	getTabProps,
	useTabs,
} from "../../behaviors/use-tabs.js";
import type { TabsBehavior } from "../../behaviors/use-tabs.js";
import { useCopyToClipboard } from "../../hooks/use-copy-to-clipboard.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { clsx } from "../../utils/cx/clsx.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { announce, mountSharedStatus } from "../../utils/shared-status.js";
import { Icon as MantleIcon } from "../icon/icon.js";
import type { SvgAttributes } from "../icon/types.js";
import { TrafficPolicyFileIcon } from "../icons/traffic-policy-file.js";
import { IconButton } from "../button/icon-button.js";
import { Slot } from "../slot/index.js";
import { escapeHtml } from "./escape-html.js";
import { tokenClassForColor } from "./token-classes.js";
import { indexFoldRanges, type LineFold as FoldMarkup } from "./decorate-highlighted-html.js";
import { attachFoldHandler, resetFoldState } from "./fold-runtime.js";
import type { Mode } from "./resolve-pre-rendered-props.js";
import { lineHtml, type ResultLine } from "./line-html.js";
import type { CodeLine, CodeToken } from "./line-tokenizer.js";
import { pendingFoldRanges } from "./fold-range-utils.js";
import type { MantleCodeBlockValue } from "./mantle-code.js";

type CodeBlockContextType = {
	codeId: string;
	copyTextRef: { current: string };
	hasExpanderButton: boolean;
	isCodeExpanded: boolean;
	registerCode: () => void;
	setIsCodeExpanded: Dispatch<SetStateAction<boolean>>;
	unregisterCode: () => void;
};

const CodeBlockContext = createContext<CodeBlockContextType | null>(null);

const CodeBlockTabsContext = createContext<TabsBehavior | null>(null);

/** Returns the root's tab state, throwing when the root has no `defaultTab` or `activeTab`. */
function useCodeBlockTabs(partName: string): TabsBehavior {
	const tabs = useContext(CodeBlockTabsContext);
	assert(
		tabs != null,
		`${partName} must be rendered within a <CodeBlock.Root> that has \`defaultTab\` or \`activeTab\`.`,
	);
	return tabs;
}

/**
 * Owns the tab state of a tabbed `CodeBlock.Root`. It mounts when the root
 * first gets `defaultTab` or `activeTab`, so a default that arrives later
 * still applies.
 */
const CodeBlockTabs = ({
	activeTab,
	children,
	defaultTab,
	onActiveTabChange,
}: Pick<CodeBlockRootProps, "activeTab" | "defaultTab" | "onActiveTabChange"> & {
	children: ReactNode;
}) => {
	const tabs = useTabs({
		value: activeTab,
		defaultValue: defaultTab,
		onValueChange: onActiveTabChange,
	});
	return <CodeBlockTabsContext.Provider value={tabs}>{children}</CodeBlockTabsContext.Provider>;
};

/** Returns the nearest `CodeBlock` context, throwing if called outside a `CodeBlock.Root`. */
function useCodeBlockContext(): CodeBlockContextType {
	const context = useContext(CodeBlockContext);
	assert(context != null, "CodeBlock subcomponents must be rendered within a <CodeBlock.Root>.");
	return context;
}

type CodeBlockRootProps = Omit<ComponentProps<"div">, "align"> &
	WithAsChild & {
		/**
		 * The default active tab value (uncontrolled).
		 * Only relevant when using `CodeBlock.TabList` / `CodeBlock.TabContent`.
		 */
		defaultTab?: string;
		/**
		 * The controlled active tab value.
		 * Only relevant when using `CodeBlock.TabList` / `CodeBlock.TabContent`.
		 */
		activeTab?: string;
		/**
		 * Callback fired when the active tab changes.
		 * Only relevant when using `CodeBlock.TabList` / `CodeBlock.TabContent`.
		 */
		onActiveTabChange?: (value: string) => void;
	} & WithDataSlot;

/**
 * The key that marks `CodeBlock.ExpanderButton`. Why a marker and not the
 * function: a reference from `Root` keeps the button and its icon in every
 * bundle, also a bundle that never renders the button.
 */
const EXPANDER_BUTTON_MARK = "~mantleCodeBlockExpanderButton";

/**
 * Whether `node` holds a `CodeBlock.ExpanderButton` element, in up to `depth`
 * levels of elements. Why from the elements and not from an effect: the
 * server renders no effect, and a stream can flush the code before the button.
 * Why only host elements and fragments: a component can render its children
 * conditionally, such as an inactive `TabContent`, and code that collapses
 * with no button cannot expand. The `mantle.css` rule finds those buttons.
 */
function holdsExpanderButton(node: unknown, depth: number): boolean {
	// Why not `Children.toArray`: it unwraps a promise child, which suspends the
	// render, and it drains a one-shot iterator child.
	const children: readonly unknown[] = Array.isArray(node) ? node : [node];
	return children.some((child) => {
		if (Array.isArray(child)) {
			return holdsExpanderButton(child, depth);
		}
		if (!isValidElement<{ children?: ReactNode }>(child)) {
			return false;
		}
		if (child.type === Fragment) {
			return holdsExpanderButton(child.props.children, depth);
		}
		// Why not `template` and `noscript`: their children are not live elements when scripting is on.
		if (typeof child.type === "string") {
			return (
				depth > 1 &&
				child.type !== "template" &&
				child.type !== "noscript" &&
				holdsExpanderButton(child.props.children, depth - 1)
			);
		}
		// Why the type check: `Suspense` and `StrictMode` have a symbol type, and `in` throws on it.
		return typeof child.type === "function" && EXPANDER_BUTTON_MARK in child.type;
	});
}

/**
 * Shiki-powered code blocks with build-time syntax highlighting and zero browser bundle.
 * This is the root component for all CodeBlock components.
 *
 * For tabbed code blocks, pass `defaultTab` (uncontrolled) or `activeTab` / `onActiveTabChange`
 * (controlled) to enable tab switching with `CodeBlock.TabList` and `CodeBlock.TabContent`.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-orientation` | `"horizontal"` | Present when `defaultTab` or `activeTab` is set. Omitted otherwise. |
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockroot
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const Root = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	defaultTab,
	activeTab,
	onActiveTabChange,
	ref,
	...props
}: CodeBlockRootProps) => {
	const copyTextRef = useRef("");
	// Why Root owns the id: `ExpanderButton` renders `aria-controls` from it, and
	// an id that `Code` registers from a mount effect is absent in the server HTML.
	const codeId = useId();
	const mountedCodeCount = useRef(0);
	const [isCodeExpanded, setIsCodeExpanded] = useState(false);
	// Why three levels: the button, and up to two wrappers, as the `mantle.css` rule finds.
	// Why one more with `asChild`: the slotted element is the root, not a wrapper.
	const hasExpanderButton = holdsExpanderButton(props.children, asChild ? 4 : 3);

	const registerCode = useCallback(() => {
		assert(
			mountedCodeCount.current === 0,
			"You can only render a single CodeBlock.Code within a CodeBlock.",
		);
		mountedCodeCount.current += 1;
	}, []);

	const unregisterCode = useCallback(() => {
		mountedCodeCount.current -= 1;
	}, []);

	const context: CodeBlockContextType = useMemo(
		() =>
			({
				codeId,
				copyTextRef,
				hasExpanderButton,
				isCodeExpanded,
				registerCode,
				setIsCodeExpanded,
				unregisterCode,
			}) as const,
		[codeId, hasExpanderButton, isCodeExpanded, registerCode, unregisterCode],
	);

	const hasTabs = defaultTab != null || activeTab != null;
	const Component = asChild ? Slot : "div";

	const tree = (
		<Component
			data-slot={joinDataSlot(dataSlot, "code-block")}
			data-orientation={hasTabs ? "horizontal" : undefined}
			className={cx(
				"text-mono w-full overflow-hidden rounded-xl border border-gray-300 bg-base font-mono",
				"[&_svg]:shrink-0",
				className,
			)}
			ref={ref}
			{...props}
		/>
	);

	return (
		<CodeBlockContext.Provider value={context}>
			{hasTabs ? (
				<CodeBlockTabs
					activeTab={activeTab}
					defaultTab={defaultTab}
					onActiveTabChange={onActiveTabChange}
				>
					{tree}
				</CodeBlockTabs>
			) : (
				tree
			)}
		</CodeBlockContext.Provider>
	);
};

/**
 * The body of the `CodeBlock`. This is where `CodeBlock.Code` and
 * the optional `CodeBlock.CopyButton` are rendered. Put the copy button
 * before the code: the first two lines of the code after it make room for it.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockbody
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const Body = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "code-block-body")}
			className={cx(
				"relative",
				// Why per-line breathing room: the scroll range ends at the edge of
				// the max-content <code>, so without a small reserve the longest
				// line touches the container edge at the end of the scroll range.
				"[&_.mantle-code-line]:pr-4",
				// Why only the first two lines reserve copy-button space: the size-7
				// button sits at `right-3 top-3`, over the first two text-mono lines
				// only. Why 6rem: the backdrop of the button fades the code from 5rem
				// to the right edge, and the end of a line must stop 1rem clear of it. Per-line padding adds to the max-content width of the `w-max`
				// <code>, so a blanket reserve forced a horizontal scrollbar even when
				// every line fit the container. Why a sibling selector: a `:has()` on
				// Body made each line that a stream inserted restyle the lines of the
				// block. The `:has(>…)` tests only the children of the button's
				// wrapper, so an insert in the code does not recheck it. This rule
				// outranks the breathing room above on specificity. Why the `:not()`:
				// streamed lines render in groups of 64, and each group after the
				// first starts with lines that are not the block's first two.
				"[&_:is([data-slot~=code-block-copy-button],:has(>[data-slot~=code-block-copy-button]))~*_.mantle-code-line:nth-child(-n+2):not(.mantle-code-group+.mantle-code-group>*)]:pr-24",
				className,
			)}
			ref={ref}
			{...props}
		/>
	);
};

/** A fold toggle `<button>` in highlighted HTML, whatever the order of its attributes. */
const FOLD_TOGGLE = /<button\b[^>]*\bclass="mantle-code-fold-toggle"/;

/**
 * Matches `SHIKI_VAL_<index>` placeholders injected by the Vite plugin for
 * interpolated template expressions. Hoisted to module scope to avoid
 * re-creating the regex on every substitution call.
 */
const LEGACY_SHIKI_VAL_PATTERN = /SHIKI_VAL_(\d+)/g;

/** Escapes special characters in a string for use in a `RegExp` constructor. */
function escapeForRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const maxPreValPatternCacheSize = 500;
const preValPatternCache = new Map<string, RegExp>();

/**
 * Returns the cached `RegExp` for the given `preValToken`, falling back to the
 * legacy `SHIKI_VAL_<n>` pattern when the token is missing or empty.
 */
function getTemplateValPattern(preValToken: string | undefined): RegExp {
	if (preValToken == null || preValToken.length === 0) {
		return LEGACY_SHIKI_VAL_PATTERN;
	}

	let cached = preValPatternCache.get(preValToken);
	if (cached == null) {
		if (preValPatternCache.size >= maxPreValPatternCacheSize) {
			preValPatternCache.clear();
		}
		cached = new RegExp(`${escapeForRegExp(preValToken)}(\\d+)__`, "g");
		preValPatternCache.set(preValToken, cached);
	}
	return cached;
}

/**
 * Replaces placeholder tokens in `input` with values from `vals`, applying
 * `mapValue` to each substituted value. Returns the input unchanged when
 * no placeholders are present.
 */
function substituteTemplateVals({
	input,
	vals,
	preValToken,
	mapValue,
}: {
	input: string;
	vals: unknown[];
	preValToken: string | undefined;
	mapValue: (value: unknown) => string;
}): string {
	if (preValToken == null) {
		if (!input.includes("SHIKI_VAL_")) {
			return input;
		}
	} else if (!input.includes(preValToken)) {
		return input;
	}

	return input.replaceAll(getTemplateValPattern(preValToken), (match, indexText: string) => {
		const index = Number.parseInt(indexText, 10);
		if (Number.isNaN(index) || index < 0 || index >= vals.length) {
			return match;
		}
		return mapValue(vals[index]);
	});
}

/** Substitutes placeholder tokens in pre-rendered HTML, HTML-escaping each interpolated value. */
function substitutePreVals(html: string, vals: unknown[], preValToken: string | undefined): string {
	return substituteTemplateVals({
		input: html,
		vals,
		preValToken,
		mapValue: (value) => escapeHtml(String(value)),
	});
}

/** Substitutes placeholder tokens in plain text (for the copy button), without HTML escaping. */
function substitutePreValsPlainText(
	text: string,
	vals: unknown[],
	preValToken: string | undefined,
): string {
	return substituteTemplateVals({
		input: text,
		vals,
		preValToken,
		mapValue: (value) => String(value),
	});
}

type CodeBlockCodeProps = Omit<ComponentProps<"pre">, "children" | "translate"> & {
	/**
	 * The code value produced by `mantleCode("lang")` tagged template.
	 * Contains pre-rendered Shiki HTML (when the Vite plugin is active) and
	 * the original code string for the copy button.
	 *
	 * There is no `language` prop and no `children`, as in `react-syntax-highlighter`:
	 * the language goes to `mantleCode`. For code that you only have at runtime,
	 * build the value with `jsonCodeBlockValue`, `useCodeBlockStream`, or
	 * `createMantleCodeBlockValue`.
	 */
	value: MantleCodeBlockValue;
};

/**
 * One token as an element: plain text in the inherited foreground color, a
 * `<span>` with a short token class from `mantle.css`, or a `<span>` with an
 * inline style for a color with no class or a font style. Why a function and
 * not a component: a component adds a React fiber for each token, and a
 * 665-line block has more than 7,000 tokens.
 */
function renderToken(token: CodeToken, index: number): ReactNode {
	const fontStyle = token.fontStyle ?? 0;
	const tokenClass = token.color == null ? "" : tokenClassForColor(token.color);
	if (tokenClass === "" && fontStyle === 0) {
		return token.content;
	}
	const className = tokenClass === "" ? undefined : tokenClass;
	return (
		<span
			// oxlint-disable-next-line react/no-array-index-key -- Why: a token has no identity but its position in a line that renders as a whole.
			key={index}
			className={className}
			style={
				tokenClass == null || fontStyle !== 0
					? {
							color: tokenClass == null ? token.color : undefined,
							fontStyle: fontStyle & 1 ? "italic" : undefined,
							fontWeight: fontStyle & 2 ? "bold" : undefined,
							textDecoration:
								fontStyle & 12
									? clsx(fontStyle & 4 && "underline", fontStyle & 8 && "line-through")
									: undefined,
						}
					: undefined
			}
		>
			{token.content}
		</span>
	);
}

/**
 * The text of one line. A finished highlighted line is one HTML string, from
 * the highlighter or from `lineHtml`; the line that streams renders each token
 * as an element, so React patches only its new tokens and a selection in it
 * keeps its text. Why `memo` on the line alone: a new gutter or fold must not
 * set the HTML again, as React 19.2 does for each new `__html` object.
 */
const CodeLineContent = memo(function CodeLineContent({
	line,
	streams,
}: {
	line: ResultLine | string;
	streams: boolean;
}) {
	const ref = useRef<HTMLSpanElement>(null);
	// Whether the line shows its HTML. Why state: a line that stops streaming keeps its elements while a selection
	// touches them, because the HTML replaces each text node and the selection would collapse.
	const [settled, setSettled] = useState(!streams);
	// The tokens that the line rendered as elements. Why state: a finished line arrives as HTML, and while it is not
	// settled it still renders the elements of its last tokens. Settling drops them.
	const [elementTokens, setElementTokens] = useState<CodeLine | undefined>(undefined);
	const lineTokens = typeof line === "string" || "html" in line ? undefined : line;
	if (!settled && lineTokens != null && lineTokens !== elementTokens) {
		setElementTokens(lineTokens);
	}
	useEffect(() => {
		if (streams || settled) {
			return;
		}
		const selection = document.getSelection();
		const touches = () =>
			ref.current != null &&
			selection != null &&
			!selection.isCollapsed &&
			selection.containsNode(ref.current, true);
		const settle = () => {
			if (!touches()) {
				setSettled(true);
				setElementTokens(undefined);
			}
		};
		settle();
		document.addEventListener("selectionchange", settle);
		return () => document.removeEventListener("selectionchange", settle);
	}, [streams, settled]);

	if (typeof line === "string" || lineTokens?.length === 0) {
		// Why a space: an empty line keeps its height, and each browser copies it as a blank line (see `decorateHighlightedHtml`).
		return (
			<span className="mantle-code-line-content">
				{typeof line === "string" && line !== "" ? line : " "}
			</span>
		);
	}
	let tokens = lineTokens;
	// The text of a finished line after its last tokens. Why plain text: it keeps the selection, and the line takes
	// its colors once it settles.
	let rest = "";
	let html: string | undefined;
	if (lineTokens == null) {
		const heldText = settled ? undefined : elementTokens?.map((token) => token.content).join("");
		if (heldText != null && "html" in line && line.text.startsWith(heldText)) {
			tokens = elementTokens;
			rest = line.text.slice(heldText.length);
		} else if ("html" in line) {
			html = line.html;
		}
	} else if (!streams && settled) {
		html = lineHtml(lineTokens);
	}
	if (html == null && tokens != null) {
		return (
			<span key="tokens" ref={ref} className="mantle-code-line-content">
				{tokens.map(renderToken)}
				{rest}
			</span>
		);
	}
	return (
		<span
			// Why a new key: React keeps the old children of a span on its alternate fiber, and a finished line
			// never renders again to drop them. A new span frees the fibers of the tokens that streamed.
			key="html"
			className="mantle-code-line-content"
			// Why safe: `lineHtml` writes only escaped text and the fixed token class names.
			dangerouslySetInnerHTML={{ __html: html ?? "" }}
		/>
	);
});

/** The fold markup of one streamed line, with the `counter-set` value of a line that closes a fold. */
type LineFold = FoldMarkup & { counterSet: string };

/**
 * One line of browser-highlighted code, with the same markup as a line of
 * pre-rendered HTML, so the two share one stylesheet and one geometry.
 * Why `memo`: a streamed block renders again for each update, and a finished
 * line keeps its tokens, so it skips the render.
 */
const CodeLineView = memo(function CodeLineView({
	line,
	lineNumber,
	fold,
	gutter,
	streams,
}: {
	line: ResultLine | string;
	lineNumber: number;
	fold: LineFold | undefined;
	/** The numbers of this line's group, one on each row, on the first line of a group with line numbers. */
	gutter?: string | undefined;
	/** Whether this is the last line of the block, which more code can still extend. */
	streams: boolean;
}) {
	// Why no number element: `mantle.css` draws the numbers from a counter or
	// from the gutter string, so the digits stay out of the code's text.
	// Why the same fold markup as `decorateHighlightedHtml`: the fold runtime and `mantle.css` read only these attributes.
	return (
		<span
			// Why `clsx`: mantle class names, not Tailwind utilities (see `decorateHighlightedHtml`).
			className={clsx("mantle-code-line", fold?.opener != null && "mantle-code-line-opener")}
			data-line-number={lineNumber}
			data-fold-regions={fold?.regions}
			style={fold?.closer === true ? { counterSet: fold.counterSet } : undefined}
		>
			{gutter != null && (
				<span aria-hidden="true" className="mantle-code-gutter" data-numbers={gutter} />
			)}
			{fold?.opener != null && (
				<button
					type="button"
					className="mantle-code-fold-toggle"
					data-fold-line={fold.opener}
					aria-expanded="true"
					aria-label="Toggle code folding"
				/>
			)}
			<CodeLineContent line={line} streams={streams} />
		</span>
	);
});

/**
 * The line numbers of `count` lines from `start`, one on each row.
 * `mantle.css` draws them in a group's sticky gutter.
 */
function gutterNumbers(start: number, count: number): string {
	let numbers = String(start);
	for (let index = 1; index < count; index += 1) {
		numbers += `\n${start + index}`;
	}
	return numbers;
}

/** How many lines of browser-highlighted code render in one group. */
const LINE_GROUP_SIZE = 64;

/** Props of a group of lines. `start` is the index of its first line in the block. */
type CodeLineGroupProps = {
	lines: readonly (ResultLine | string)[];
	/** The fold markup of each line, by its index in the block. */
	folds: ReadonlyMap<number, LineFold> | undefined;
	start: number;
	lineNumberStart: number;
	/** Whether the group draws the numbers of its lines in its gutter. */
	showLineNumbers: boolean;
	/** Whether the group holds the last line of the block. */
	endsBlock: boolean;
};

/**
 * Two renders of a group show the same lines. Why `===`: a finished line
 * keeps its tokens, and a plain line is a string. Why a loop and not
 * `every`: `every` skips the holes of a sparse array.
 */
function isSameLineGroup(previous: CodeLineGroupProps, next: CodeLineGroupProps): boolean {
	if (
		previous.start !== next.start ||
		previous.folds !== next.folds ||
		previous.lineNumberStart !== next.lineNumberStart ||
		previous.showLineNumbers !== next.showLineNumbers ||
		previous.endsBlock !== next.endsBlock ||
		previous.lines.length !== next.lines.length
	) {
		return false;
	}
	for (let index = 0; index < next.lines.length; index += 1) {
		if (previous.lines[index] !== next.lines[index]) {
			return false;
		}
	}
	return true;
}

/**
 * A run of lines in a `.mantle-code-group` element. Why groups: each update
 * of a streamed block then renders only the group that changed, not an
 * element for each line of the block. Why an element: `mantle.css` gives it
 * layout containment, so a new line lays out and paints only the last group,
 * unless it widens the block. A 665-line stream at 4x CPU spent 27% less
 * time in style and 36% less in layout in Chromium. Why a gutter for each
 * group: a full group's numbers never change, so a new line lays out only the
 * numbers of the last group.
 */
const CodeLineGroup = memo(function CodeLineGroup({
	lines,
	folds,
	start,
	lineNumberStart,
	showLineNumbers,
	endsBlock,
}: CodeLineGroupProps) {
	// Why no element for a group of holes: a sparse `lines` array can leave the
	// first group empty, and the copy-button clearance reserves space only in
	// the first group.
	if (!lines.some(() => true)) {
		return null;
	}
	// Why two slots for each line, with a hole as two empty slots: React matches the unkeyed newlines by their
	// position, so a hole that fills must not shift them and move the lines after it.
	// Why no `Fragment`: it adds a fiber for each line.
	const children: ReactNode[] = [];
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (line === undefined) {
			children.push(null, null);
			continue;
		}
		children.push(
			// Why a newline: `textContent` keeps the line breaks, the same as pre-rendered HTML.
			start + index > 0 ? "\n" : null,
			<CodeLineView
				// oxlint-disable-next-line react/no-array-index-key -- Why: a line has no identity but its position, and an appended line must not remount the lines above it.
				key={index}
				line={line}
				lineNumber={lineNumberStart + (start + index)}
				fold={folds?.get(start + index)}
				gutter={
					showLineNumbers && index === 0
						? gutterNumbers(lineNumberStart + start, lines.length)
						: undefined
				}
				streams={endsBlock && index === lines.length - 1}
			/>,
		);
	}
	return <span className="mantle-code-group">{children}</span>;
}, isSameLineGroup);

/**
 * The `CodeBlock` content. Renders pre-highlighted code from `mantleCode()`,
 * or browser-highlighted code from `useCodeBlockStream()`.
 *
 * Mantle's Vite plugin or server highlighter sets `value["~preHtml"]`.
 * `useCodeBlockStream` sets `value["~lines"]` instead: each line then renders
 * as React elements with the same markup, and a line that did not change
 * does not render again. Streamed lines fold once `useCodeBlockStream` gets
 * `complete: true`.
 *
 * The `<pre>` is `dir="ltr"` unless the call site sets `dir`, so code reads left
 * to right in a right-to-left page.
 *
 * The `<pre>` always carries `translate="no"`, so a browser translation engine
 * skips the code. A translated CLI flag, env var, or YAML key is wrong, and the
 * reader copies it anyway. The `translate` prop is omitted from the type, so no
 * call site can turn the guard off.
 *
 * CSS draws line numbers with empty alternative text, so a screen reader hears
 * the code, not "1 const x", and a copy holds no numbers.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-expanded` | present when expanded | Presence-only. Only with a composed `CodeBlock.ExpanderButton`, which carries `aria-expanded`. |
 * | `data-syntax-highlighted` | present when highlighted | Presence-only. The value carried pre-rendered Shiki HTML. |
 * | `data-foldable` | present when foldable | Presence-only. The pre-rendered HTML has fold toggles, or the streamed lines can fold, so each line makes room for the fold gutter. |
 * | `data-lang` | the language id | The value's language. |
 * | `data-mantle-line-numbers` | `"true"` \| `"false"` | Whether the gutter shows line numbers. |
 * | `data-mantle-line-number-start` | a number as a string | The first line number. |
 * | `data-mantle-highlight-lines` | comma-separated line numbers | Present when lines are highlighted. |
 * | `data-line-number` | a number | On each `.mantle-code-line`. The line number the gutter shows. |
 * | `data-mantle-gutter` | present with a gutter | Presence-only. On the `<code>` of streamed lines with line numbers, until the block gets its fold ranges at the end of the stream. The first line of each group of 64 holds one sticky `.mantle-code-gutter` that draws the group's numbers, in place of a number on each line. |
 * | `data-numbers` | the group's line numbers | On each `.mantle-code-gutter`. The numbers of its group, one on each row, that `mantle.css` draws with `attr()`. |
 * | `data-fold-line` | a fold id | On each fold toggle `<button>`. The URI-encoded id of the region the button folds. |
 * | `data-fold-regions` | space-separated fold ids | On each line inside a foldable region. The id of each region that holds it. |
 * | `data-folded-regions` | space-separated fold ids | On the `<code>` while a region is folded. The id of each folded region. |
 * | `data-fold-hidden` | `"true"` \| `"false"` | On a line a fold changed. `"true"` while a folded region hides it; `"false"` only while it opens, then removed. |
 * | `data-fold-instant` | present on a large fold | Presence-only. On each line past the first 50 that a fold changes. The line hides or shows with no motion. |
 *
 * Inside the highlighted HTML, each line is a `.mantle-code-line` with
 * `data-line-number`, and `mantle.css` draws the gutter number, the fold caret,
 * and the folded marker. A token has a short color class, such as `tk` for a
 * keyword, or no element in the foreground color.
 *
 * | CSS Variable | Default | Description |
 * | --- | --- | --- |
 * | `--mantle-line-number-start` | `1` | The CSS counter start for the line-number gutter. |
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockcode
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const Code = ({ className, dir, style, value, ref, ...props }: CodeBlockCodeProps) => {
	const preRef = useRef<HTMLPreElement>(null);
	const composedRef = useComposedRefs(preRef, ref);
	const { codeId, copyTextRef, hasExpanderButton, isCodeExpanded, registerCode, unregisterCode } =
		useCodeBlockContext();
	const {
		language,
		code,
		"~preValToken": __preValToken,
		"~preVals": __preVals,
		"~highlightLines": __highlightLines,
		"~lineNumberStart": __lineNumberStart,
		"~preHtml": __preHtml,
		"~lines": lines,
		"~foldableRanges": foldableRanges,
		"~showLineNumbers": __showLineNumbers,
	} = value;

	const effectiveHighlightLines = __highlightLines;
	const effectiveLineNumberStart = __lineNumberStart ?? 1;
	const effectiveShowLineNumbers = __showLineNumbers ?? false;
	// Why only while the fold ranges are pending or absent: a fold hides lines
	// with `display: none`, and a group's gutter would still draw their numbers.
	const showGutter =
		effectiveShowLineNumbers && (foldableRanges == null || foldableRanges === pendingFoldRanges);
	const copyText = useMemo(
		() =>
			__preVals != null && __preVals.length > 0
				? substitutePreValsPlainText(code, __preVals, __preValToken)
				: code,
		[__preValToken, __preVals, code],
	);

	useLayoutEffect(() => {
		copyTextRef.current = copyText;
	}, [copyTextRef, copyText]);

	// Why count in an effect: React can discard a render, so only a commit proves
	// that a second `CodeBlock.Code` is mounted.
	useEffect(() => {
		registerCode();

		return () => {
			unregisterCode();
		};
	}, [registerCode, unregisterCode]);

	const hasLines = lines != null;
	const renderedHtml = useMemo(() => {
		if (__preHtml == null || hasLines) {
			return undefined;
		}
		return __preVals != null && __preVals.length > 0
			? substitutePreVals(__preHtml, __preVals, __preValToken)
			: __preHtml;
	}, [__preHtml, __preValToken, __preVals, hasLines]);

	// The fold markup of each streamed line, by its index. Why the counter
	// value here: a line that closes a fold sets the line counter again, as
	// in `decorateHighlightedHtml`.
	const lineCount = lines?.length;
	const lineFolds = useMemo(() => {
		if (lineCount == null || foldableRanges == null || foldableRanges.length === 0) {
			return undefined;
		}
		const folds = new Map<number, LineFold>();
		for (const [bufferLine, fold] of indexFoldRanges(foldableRanges)) {
			const index = bufferLine - 1;
			if (index >= lineCount) {
				continue;
			}
			folds.set(index, {
				...fold,
				counterSet: `mantle-line calc(var(--mantle-line-number-start,1) + ${index})`,
			});
		}
		return folds;
		// Why the line count, not `lines`: a streamed block gets a new array on each
		// render, and a new map resets the folds. New lines must reset them.
	}, [foldableRanges, lineCount]);

	// Attach a single delegated click handler per <pre> so fold toggles do
	// not pay the cost of N React re-renders or N event handlers (see the
	// performance rationale in `fold-runtime.ts`). Re-attaches when the
	// rendered HTML changes since `<code>` gets a new dangerouslySetInnerHTML.
	// Only highlighted HTML has fold toggles, so plain text gets no handler.
	// Why a layout effect: a passive effect runs after paint, so a click on a
	// new toggle can land before its handler. And a stream that resumes must
	// show its folded lines in the same frame that its gutter comes back.
	useIsomorphicLayoutEffect(() => {
		const pre = preRef.current;
		if (pre == null || (renderedHtml == null && lineFolds == null)) {
			return undefined;
		}
		const codeElement = pre.querySelector("code");
		if (codeElement != null) {
			resetFoldState(codeElement);
		}
		const detach = attachFoldHandler(pre);
		return () => {
			detach();
			// Why: a streamed block that resumes or gets new code keeps its line elements, and a folded line must not stay hidden with no toggle.
			if (codeElement != null) {
				resetFoldState(codeElement);
			}
		};
	}, [lineFolds, renderedHtml]);

	const isPreRendered = renderedHtml != null || hasLines;
	// Why not for lines: they render as elements, and a streamed block would escape all of its code on each update.
	const displayHtml = hasLines ? "" : (renderedHtml ?? escapeHtml(copyText));

	// React diffs `dangerouslySetInnerHTML` by prop reference; a fresh
	// `{ __html }` literal each render re-applies `innerHTML`, wiping any
	// runtime-managed DOM state on the children (e.g. fold attributes).
	const innerHtmlProp = useMemo(() => ({ __html: displayHtml }), [displayHtml]);
	// Why omit `MozTabSize`: Firefox reads `-moz-tab-size` as an alias of
	// `tab-size`. React writes a number as `2px`, and on a client mount it writes
	// an `undefined` value as `""`, which clears `tab-size` too.
	const { MozTabSize: _mozTabSize, ...preStyle } = style ?? {};

	return (
		<pre
			data-slot="code-block-code"
			// Why data-expanded and not aria-expanded: `aria-expanded` is not a global
			// attribute and `<pre>` has no role that supports it. The expander
			// button owns the ARIA state; this attribute mirrors it for styling.
			data-expanded={isCodeExpanded ? "" : undefined}
			className={cx(
				"scrollbar overflow-x-auto overscroll-x-none overflow-y-hidden py-4",
				!isPreRendered && "pr-24",
				"data-[mantle-line-numbers~='false']:pl-4",
				"text-mono m-0 font-mono outline-hidden",
				// Why a class and not only the `:has()` rule in `mantle.css`: that rule
				// waits for the button, which a stream can flush after the code. Why not a
				// utility: `mantle.css` sets the height in `@layer components`, so a
				// `max-h-*` class on `Code` wins, also with scripting off.
				hasExpanderButton && "mantle-code-collapsed",
				className,
			)}
			data-syntax-highlighted={isPreRendered ? "" : undefined}
			// Why an attribute and not `pre:has(.mantle-code-fold-toggle)` in `mantle.css`:
			// with `:has()`, each line that a stream inserted restyled the lines of the block.
			// Why the button tag: code text can hold the class name, but its `<` is escaped.
			data-foldable={
				(lines != null && foldableRanges != null) ||
				(renderedHtml != null && FOLD_TOGGLE.test(renderedHtml))
					? ""
					: undefined
			}
			data-lang={language}
			data-mantle-highlight-lines={
				isPreRendered && effectiveHighlightLines != null && effectiveHighlightLines.length > 0
					? effectiveHighlightLines.join(",")
					: undefined
			}
			data-mantle-line-number-start={
				isPreRendered && effectiveShowLineNumbers ? String(effectiveLineNumberStart) : "1"
			}
			data-mantle-line-numbers={isPreRendered && effectiveShowLineNumbers ? "true" : "false"}
			id={codeId}
			ref={composedRef}
			style={
				{
					...preStyle,
					"--mantle-line-number-start": String(effectiveLineNumberStart),
					tabSize: 2,
				} as ComponentProps<"pre">["style"]
			}
			// Why: code reads left to right in a right-to-left page too. Without it the
			// lines align right and the bidi algorithm moves their punctuation.
			dir={dir ?? "ltr"}
			{...props}
			// Why after the spread: a wider props object can still carry `translate`
			// past the type, and translated code is wrong at every call site.
			translate="no"
		>
			{lines == null ? (
				<code
					className="text-size-inherit block min-w-full w-max"
					dangerouslySetInnerHTML={innerHtmlProp}
				/>
			) : (
				<code
					className="text-size-inherit block min-w-full w-max"
					data-mantle-gutter={showGutter ? "" : undefined}
				>
					{Array.from({ length: Math.ceil(lines.length / LINE_GROUP_SIZE) }, (_, group) => (
						<CodeLineGroup
							// oxlint-disable-next-line react/no-array-index-key -- Why: a group holds the same lines for the life of the block, and an appended line must not remount the lines above it.
							key={group}
							lines={lines.slice(group * LINE_GROUP_SIZE, (group + 1) * LINE_GROUP_SIZE)}
							folds={lineFolds}
							start={group * LINE_GROUP_SIZE}
							lineNumberStart={effectiveLineNumberStart}
							showLineNumbers={showGutter}
							endsBlock={(group + 1) * LINE_GROUP_SIZE >= lines.length}
						/>
					))}
				</code>
			)}
		</pre>
	);
};

/**
 * The (optional) header slot of the `CodeBlock`. This is where
 * `CodeBlock.Icon` and `CodeBlock.Title` are rendered.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockheader
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const Header = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "code-block-header")}
			className={cx(
				"flex items-center gap-1 border-b border-gray-300 bg-base px-4 py-2 text-gray-700",
				className,
			)}
			ref={ref}
			{...props}
		/>
	);
};

/**
 * The (optional) title of the `CodeBlock`. Renders as `h3` by default;
 * use `asChild` to render a different element.
 *
 * The heading carries `translate="no"` by default, because the title usually names
 * a file (`example.ts`), and a translated filename names a file that does not
 * exist. The slot takes arbitrary children though, so pass `translate="yes"` when
 * the title is prose rather than a filename. `CodeBlock.Code` takes no such
 * override: a block of code is never translatable.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblocktitle
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const Title = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"h3"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "h3";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "code-block-title")}
			ref={ref}
			className={cx("m-0 font-sans text-xs font-medium", className)}
			translate="no"
			{...props}
		/>
	);
};

/** The motion of the copy and check paths of `CopyButton` as they swap. */
const COPY_PATH_CLASS =
	"origin-center transform-fill motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:ease-out-strong";

type CodeBlockCopyButtonProps = Omit<ComponentProps<"button">, "aria-label" | "children" | "type"> &
	SelfClosingWithAsChild & {
		/**
		 * Not part of the API: `label` is the single way to name the button.
		 * Typed `never` rather than only omitted because TypeScript skips
		 * excess-attribute checks for hyphenated JSX attributes; the `never`
		 * type makes the JSX call site a compile error.
		 */
		"aria-label"?: never;
		/**
		 * The accessible name for the copy button, rendered as its `aria-label` (like the `alt` text on an `<img>`).
		 *
		 * @default "Copy code"
		 */
		label?: string;
		/**
		 * Callback fired when the copy button is clicked, passes the copied text as an argument.
		 */
		onCopy?: (value: string) => void;
		/**
		 * Callback fired when an error occurs during copying.
		 */
		onCopyError?: (error: unknown) => void;
	};

/**
 * The optional copy button. Copies the raw source of the mounted
 * `CodeBlock.Code` to the clipboard (in a tabbed block, the active tab's code).
 * Omit it to render the code block without a copy control.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-copied` | present after a copy | Presence-only. Set when a copy succeeds and cleared a moment later. The check icon shows while it is present. |
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockcopybutton
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
const CopyButton = ({
	className,
	label = "Copy code",
	onCopy,
	onCopyError,
	onClick,
	ref,
	...props
}: CodeBlockCopyButtonProps) => {
	const { copyTextRef } = useCodeBlockContext();
	const copyToClipboard = useCopyToClipboard();
	const [wasCopied, setWasCopied] = useState(false);
	const composedRef = useComposedRefs(ref, mountSharedStatus);
	const timeoutHandle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	useEffect(() => {
		return () => {
			if (timeoutHandle.current != null) {
				clearTimeout(timeoutHandle.current);
			}
		};
	}, []);

	return (
		<span
			data-slot="code-block-copy-button"
			className={cx(
				"absolute right-3 top-3 z-10 inline-flex size-7 items-center justify-center rounded-(--icon-button-border-radius,0.375rem) bg-base",
				// Why a backdrop: code that scrolls under the button must not show on both sides of it.
				// It fades the code out over 40px to the left of the button, as `scroll-fade-x` does,
				// and hides it from 4px before the button to the right edge. Why not a mask on the
				// `<pre>`: a mask costs a layer on each paint while the code streams.
				"before:pointer-events-none before:absolute before:inset-y-0 before:-right-3 before:-left-10 before:-z-1 before:bg-linear-to-r before:from-transparent before:to-(--background-color-base) before:to-[2.25rem]",
				// Why `Canvas` in forced colors: the browser drops the gradient, and the strip must stay solid.
				"forced-colors:before:bg-[Canvas]",
			)}
		>
			<IconButton
				type="button"
				appearance="ghost"
				intent="neutral"
				size="sm"
				label={label}
				// Why one svg with both paths, and not `IconSwap`: CSS swaps the paths on
				// `data-copied`, so a copy button renders 3 components fewer. Why a named
				// group: an ancestor with its own `data-copied` must not swap them.
				icon={
					<svg viewBox="0 0 256 256" fill="currentColor">
						<path
							className={clsx(
								COPY_PATH_CLASS,
								"group-data-copied/copy:scale-50 group-data-copied/copy:opacity-0",
							)}
							d="M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z"
						/>
						<path
							className={clsx(
								COPY_PATH_CLASS,
								"not-group-data-copied/copy:scale-50 not-group-data-copied/copy:opacity-0",
							)}
							d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"
						/>
					</svg>
				}
				data-copied={wasCopied ? "" : undefined}
				className={cx("group/copy bg-base not-disabled:hover:bg-neutral-500/15", className)}
				ref={composedRef}
				onClick={async (event) => {
					// Why if-guards: the React Compiler cannot lower `?.()` inside a `try`
					// body, and the bail-out ships `CopyButton` uncompiled.
					try {
						if (onClick != null) {
							onClick(event);
						}
						if (event.defaultPrevented) {
							// Why reset: the cleared timeout no longer returns the copy icon.
							if (timeoutHandle.current != null) {
								clearTimeout(timeoutHandle.current);
							}
							setWasCopied(false);
							return;
						}
						// Why read it before the await: React clears `currentTarget` after the handler returns.
						const button = event.currentTarget;
						const text = copyTextRef.current;
						await copyToClipboard(text);
						if (onCopy != null) {
							onCopy(text);
						}
						// Why one shared region: the icon swap is silent to a screen reader,
						// and an answer with many code blocks must not hold a region for each.
						announce(button, "Copied", { repeat: true });
						setWasCopied(true);
						if (timeoutHandle.current != null) {
							clearTimeout(timeoutHandle.current);
						}
						timeoutHandle.current = setTimeout(() => {
							setWasCopied(false);
						}, 2000);
					} catch (error) {
						onCopyError?.(error);
					}
				}}
				{...props}
			/>
		</span>
	);
};

type CodeBlockExpanderButtonProps = Omit<
	ComponentProps<"button">,
	"children" | "aria-controls" | "aria-expanded"
> &
	WithDataSlot;

/** The component of `ExpanderButton`, declared on its own so the React Compiler checks it. */
const ExpanderButtonPart = ({
	"data-slot": dataSlot,
	className,
	onClick,
	ref,
	...props
}: CodeBlockExpanderButtonProps) => {
	const { codeId, isCodeExpanded, setIsCodeExpanded } = useCodeBlockContext();

	// Why: `data-expanded` on the `<pre>` is present only with a composed button.
	useEffect(
		() => () => {
			setIsCodeExpanded(false);
		},
		[setIsCodeExpanded],
	);

	return (
		<button
			{...props}
			data-slot={joinDataSlot(dataSlot, "code-block-expander-button")}
			aria-controls={codeId}
			aria-expanded={isCodeExpanded}
			className={cx(
				"flex w-full items-center justify-center gap-0.5 border-t border-gray-300 bg-base px-4 py-2 font-sans text-gray-700 hover:bg-base-hover",
				// Why inset: the button meets three edges of the root's `overflow-hidden`, which
				// clips a ring or a forced-colors outline drawn outside the button.
				"focus-visible:focus-ring focus-visible:ring-inset focus-visible:-outline-offset-2",
				// Why: with scripting off, the click cannot expand the code, and `mantle.css` shows it in full.
				"noscript:hidden",
				className,
			)}
			ref={ref}
			type="button"
			onClick={(event) => {
				setIsCodeExpanded((prev) => !prev);
				onClick?.(event);
			}}
		>
			{isCodeExpanded ? "Show less" : "Show more"}{" "}
			<MantleIcon
				svg={<CaretDownBoldIcon />}
				className={cx(
					"size-4",
					isCodeExpanded && "rotate-180",
					"transition-transform duration-200 ease-out-strong motion-reduce:transition-none",
				)}
			/>
		</button>
	);
};

/**
 * The (optional) expander button of the `CodeBlock`. Toggles the expanded
 * state of the code block. As a child of `CodeBlock.Root`, it makes the code
 * collapsible, and the server HTML paints the code collapsed, so the page does
 * not shift when it hydrates.
 *
 * It carries `aria-expanded` and `aria-controls` that points at the `<pre>`.
 * It does not take `asChild`: it renders its own label and caret, so there is
 * no single child to clone. Style it with `className`.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockexpanderbutton
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
// Why `defineProperty`: the mark stays out of the exported type, and `Object.assign` does not copy it.
const ExpanderButton = /* @__PURE__ */ Object.defineProperty(
	ExpanderButtonPart,
	EXPANDER_BUTTON_MARK,
	{
		value: true,
	},
);

type CodeBlockIconProps = Omit<SvgAttributes, "children"> &
	(
		| {
				/**
				 * A custom icon SVG to display in the code block header.
				 * (Pass only one of `svg` or `preset`.)
				 */
				svg: ReactNode;
				/**
				 * A preset icon to display in the code block header.
				 * (Pass only one of `svg` or `preset`.)
				 */
				preset?: undefined;
		  }
		| {
				/**
				 * A custom icon SVG to display in the code block header.
				 * (Pass only one of `svg` or `preset`.)
				 */
				svg?: undefined;
				/**
				 * A preset icon to display in the code block header.
				 * (Pass only one of `svg` or `preset`.)
				 */
				preset: Mode;
		  }
	) &
	WithDataSlot;

/**
 * A small icon for the `CodeBlock` header. Pass either a custom `svg`
 * or a `preset` value (not both).
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblockicon
 *
 * @example
 * ```tsx
 * <CodeBlock.Root>
 *   <CodeBlock.Header>
 *     <CodeBlock.Icon preset="file" />
 *     <CodeBlock.Title>example.ts</CodeBlock.Title>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.Code value={mantleCode("typescript")`const x = "hello";`} />
 *   </CodeBlock.Body>
 *   <CodeBlock.ExpanderButton />
 * </CodeBlock.Root>
 * ```
 */
function CodeBlockIconComponent({
	"data-slot": dataSlot,
	className,
	preset,
	svg: _svgProp,
	...props
}: CodeBlockIconProps) {
	let svg = _svgProp;
	if (preset != null) {
		switch (preset) {
			case "file":
				svg = <FileTextFillIcon />;
				break;
			case "cli":
				svg = <TerminalFillIcon />;
				break;
			case "traffic-policy":
				svg = <TrafficPolicyFileIcon />;
				break;
		}
	}
	return (
		<MantleIcon
			data-slot={joinDataSlot(dataSlot, "code-block-icon")}
			className={cx("size-5", className)}
			svg={svg}
			{...props}
		/>
	);
}

type CodeBlockTabListProps = ComponentProps<"div"> & WithDataSlot;

/**
 * A tab list for the `CodeBlock` header. Renders pill-styled tab triggers
 * that switch which code is displayed. It follows the WAI-ARIA tabs pattern.
 *
 * Place this inside `CodeBlock.Header` and pair with `CodeBlock.TabContent`
 * in `CodeBlock.Body` to conditionally render code based on the active tab.
 * `CodeBlock.Root` owns the tab state via `defaultTab` / `activeTab` / `onActiveTabChange`.
 *
 * When the tabs exceed the available width they scroll horizontally with an edge
 * fade (`scroll-fade-x`) instead of wrapping to a second row.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblocktablist
 *
 * @example
 * ```tsx
 * <CodeBlock.Root defaultTab="yml">
 *   <CodeBlock.Header>
 *     <CodeBlock.TabList>
 *       <CodeBlock.TabTrigger value="yml">policy.yml</CodeBlock.TabTrigger>
 *       <CodeBlock.TabTrigger value="json">policy.json</CodeBlock.TabTrigger>
 *     </CodeBlock.TabList>
 *   </CodeBlock.Header>
 *   <CodeBlock.Body>
 *     <CodeBlock.CopyButton />
 *     <CodeBlock.TabContent value="yml">
 *       <CodeBlock.Code value={ymlValue} />
 *     </CodeBlock.TabContent>
 *     <CodeBlock.TabContent value="json">
 *       <CodeBlock.Code value={jsonValue} />
 *     </CodeBlock.TabContent>
 *   </CodeBlock.Body>
 * </CodeBlock.Root>
 * ```
 */
const TabList = ({
	"data-slot": dataSlot,
	className,
	onFocus,
	onMouseDown,
	ref,
	...props
}: CodeBlockTabListProps) => {
	const listProps = getTabListProps(useCodeBlockTabs("CodeBlock.TabList"));
	return (
		// oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- Why: a focus on the list moves to a tab; the list is only the entry point for a Tab forward (WAI-ARIA tabs pattern).
		<div
			{...listProps}
			role="tablist"
			data-slot={joinDataSlot(dataSlot, "code-block-tab-list")}
			className={cx(
				"scroll-fade-x flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-none",
				// Reserve room inside the scroll box for each trigger's focus ring: `overflow-x-auto`
				// promotes `overflow-y` to `auto`, which would otherwise clip the `ring-4` box-shadow.
				// The negative margin cancels the padding so the header layout is unchanged. `min-w-0`
				// lets the list shrink (and thus scroll) inside the flex `CodeBlock.Header`.
				"-m-1 p-1",
				className,
			)}
			ref={ref}
			{...props}
			onFocus={composeHandlers(onFocus, listProps.onFocus)}
			onMouseDown={composeHandlers(onMouseDown, listProps.onMouseDown)}
		/>
	);
};

type CodeBlockTabTriggerProps = ComponentProps<"button"> &
	WithDataSlot & {
		/** The value that joins the trigger to its `CodeBlock.TabContent`. */
		value: string;
	};

/**
 * A pill-styled tab trigger for the `CodeBlock` header.
 * Must be rendered within a `CodeBlock.TabList`.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblocktabtrigger
 *
 * @example
 * ```tsx
 * <CodeBlock.TabList>
 *   <CodeBlock.TabTrigger value="yml">policy.yml</CodeBlock.TabTrigger>
 *   <CodeBlock.TabTrigger value="json">policy.json</CodeBlock.TabTrigger>
 * </CodeBlock.TabList>
 * ```
 */
const TabTrigger = ({
	"data-slot": dataSlot,
	className,
	disabled = false,
	onBlur,
	onClick,
	onFocus,
	onKeyDown,
	onMouseDown,
	ref,
	type,
	value,
	...props
}: CodeBlockTabTriggerProps) => {
	const tabProps = getTabProps(useCodeBlockTabs("CodeBlock.TabTrigger"), { value, disabled });
	return (
		<button
			// Why `??`: an explicit `type: undefined` must not drop the default.
			// oxlint-disable-next-line react/button-has-type -- the `??` fallback makes it "button".
			type={type ?? "button"}
			{...tabProps}
			data-slot={joinDataSlot(dataSlot, "code-block-tab-trigger")}
			className={cx(
				"shrink-0 cursor-pointer rounded px-1.5 py-0.5 font-sans text-xs font-medium whitespace-nowrap",
				"text-gray-600 outline-hidden",
				"hover:text-gray-900",
				"aria-selected:bg-neutral-500/15 aria-selected:text-strong",
				"focus-visible:focus-ring",
				className,
			)}
			{...props}
			onClick={onClick}
			onBlur={composeHandlers(onBlur, tabProps.onBlur)}
			onFocus={composeHandlers(onFocus, tabProps.onFocus)}
			onKeyDown={composeHandlers(onKeyDown, tabProps.onKeyDown)}
			onMouseDown={composeHandlers(onMouseDown, tabProps.onMouseDown)}
			ref={useComposedRefs(ref, tabProps.ref)}
		/>
	);
};

type CodeBlockTabContentProps = ComponentProps<"div"> &
	WithDataSlot & {
		/** The value of the trigger that shows this content. */
		value: string;
	};

/**
 * Conditionally renders its children when the associated tab is active.
 * Pair with `CodeBlock.TabList` and `CodeBlock.TabTrigger` in the header,
 * and set `defaultTab` / `activeTab` on `CodeBlock.Root`.
 *
 * @see https://mantle.ngrok.com/components/data-display/code-block#codeblocktabcontent
 *
 * @example
 * ```tsx
 * <CodeBlock.Body>
 *   <CodeBlock.CopyButton />
 *   <CodeBlock.TabContent value="yml">
 *     <CodeBlock.Code value={ymlValue} />
 *   </CodeBlock.TabContent>
 *   <CodeBlock.TabContent value="json">
 *     <CodeBlock.Code value={jsonValue} />
 *   </CodeBlock.TabContent>
 * </CodeBlock.Body>
 * ```
 */
const TabContent = ({
	children,
	"data-slot": dataSlot,
	value,
	...props
}: CodeBlockTabContentProps) => {
	const { shown, panelProps } = getTabPanelProps(useCodeBlockTabs("CodeBlock.TabContent"), {
		value,
	});
	return (
		<div {...panelProps} data-slot={joinDataSlot(dataSlot, "code-block-tab-content")} {...props}>
			{shown && children}
		</div>
	);
};

export {
	//,
	Root,
	Body,
	Code,
	CopyButton,
	ExpanderButton,
	Header,
	CodeBlockIconComponent,
	TabContent,
	TabList,
	TabTrigger,
	Title,
};
