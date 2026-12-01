import { finalizeFoldRanges, type FoldableRange } from "@ngrok/mantle/highlight-utils";
import { parse, type ParserOptions, type ParserPlugin } from "@babel/parser";
import { buildLineOffsets, offsetToLine } from "./line-offsets.js";

/**
 * AST-based fold computer for the JS/TS/JSX/TSX language family.
 *
 * Mirrors VS Code's TypeScript language service folder by walking the parsed
 * AST instead of pairing brackets in the token stream. This lets us fold
 * constructs that bracket-pairing can't see:
 *
 * - JSX elements (`<Foo>…</Foo>`, fragments, members like `<obj.Foo>`).
 * - Template literals that span multiple lines (including tagged templates).
 *
 * It also keeps every fold the bracket strategy used to give us (block
 * statements, object literals, array literals, class/interface bodies, switch
 * statements) without the per-character scope-walk cost.
 *
 * @see https://github.com/microsoft/vscode/blob/main/extensions/typescript-language-features/src/languageFeatures/folding.ts
 */

/** Subset of supported languages handled by this computer. */
type JsxFoldLanguage = "javascript" | "js" | "typescript" | "ts" | "jsx" | "tsx";

/**
 * Babel plugins for syntax that Babel parses only behind a flag. Without them,
 * a snippet with a decorator, an `accessor` field, or an `import source` or
 * `import defer` statement does not parse and folds nothing.
 */
const proposalPlugins: ParserPlugin[] = [
	"decorators",
	"decoratorAutoAccessors",
	"sourcePhaseImports",
	"deferredImportEvaluation",
];

/**
 * Maps a Mantle language to the Babel parser plugins. JavaScript keeps JSX
 * enabled so JSX-in-JS examples still fold, but TypeScript must stay without
 * JSX: TSX parses generic arrow functions (`<T>(x: T) => ...`) as JSX and drops
 * the AST folds for otherwise-valid TypeScript snippets.
 */
function parserPluginsFor(language: JsxFoldLanguage): ParserPlugin[] {
	switch (language) {
		case "tsx":
			return ["typescript", "jsx", ...proposalPlugins];
		case "typescript":
		case "ts":
			return ["typescript", ...proposalPlugins];
		case "jsx":
		case "javascript":
		case "js":
			return ["jsx", ...proposalPlugins];
	}
}

/** Minimal AST node shape: every Babel node carries `type`, `start`, `end`. */
type AstNode = {
	type: string;
	start: number;
	end: number;
	[key: string]: unknown;
};

/** Type guard for an arbitrary value being an AST node. */
function isAstNode(value: unknown): value is AstNode {
	return (
		typeof value === "object" &&
		value != null &&
		"type" in value &&
		typeof (value as { type?: unknown }).type === "string" &&
		"start" in value &&
		typeof (value as { start?: unknown }).start === "number" &&
		"end" in value &&
		typeof (value as { end?: unknown }).end === "number"
	);
}

/**
 * AST node types whose `start`/`end` positions delimit a foldable region
 * when they span multiple lines.
 *
 * Curated to match VS Code's TypeScript folder:
 * - Block-like statement bodies: covers function/method bodies, class bodies,
 *   `if`/`for`/`while` blocks, modules, namespaces.
 * - Object & array literals: covers JSON-shaped data and JSX style props.
 * - JSX elements & fragments: open/close tags fold like HTML.
 * - Template literals: fold multi-line backtick strings (including tagged).
 * - Switch statements: VS Code folds the whole `switch (…) { … }`, not each case.
 */
const FOLDABLE_NODE_TYPES = new Set<string>([
	"BlockStatement",
	"ClassBody",
	"ObjectExpression",
	"ObjectPattern",
	"ArrayExpression",
	"ArrayPattern",
	"JSXElement",
	"JSXFragment",
	"TemplateLiteral",
	"SwitchStatement",
	// TypeScript-only:
	"TSInterfaceBody",
	"TSTypeLiteral",
	"TSEnumBody",
	"TSEnumDeclaration",
	"TSModuleBlock",
	"TSMappedType",
]);

/** Returns the `openingElement` of a `JSXElement` if present (the `<Foo …>` span). */
function jsxOpeningElement(node: AstNode): AstNode | undefined {
	if (node.type !== "JSXElement") {
		return undefined;
	}
	const opening = node.openingElement;
	return isAstNode(opening) ? opening : undefined;
}

/** Returns true when a `JSXOpeningElement` is self-closing (`<Foo/>`). */
function isSelfClosingOpening(opening: AstNode): boolean {
	return opening.selfClosing === true;
}

/**
 * Recursively walks every AST node reachable from `root`, calling `visit`
 * with each one. Mirrors the helper used in the Vite plugin but stays local
 * so this module has no extra cross-package dependency.
 */
function walk(root: unknown, visit: (node: AstNode) => void): void {
	if (Array.isArray(root)) {
		for (const item of root) {
			walk(item, visit);
		}
		return;
	}
	if (!isAstNode(root)) {
		return;
	}
	visit(root);
	for (const value of Object.values(root)) {
		if (Array.isArray(value)) {
			for (const item of value) {
				walk(item, visit);
			}
			continue;
		}
		if (isAstNode(value)) {
			walk(value, visit);
		}
	}
}

/**
 * Pushes a {@link FoldableRange} for the source span `[startOffset, endOffset]`
 * (inclusive) when it crosses a line boundary. Single-line spans contribute
 * nothing: there's nothing to fold.
 */
function pushRange({
	ranges,
	lineOffsets,
	startOffset,
	endOffset,
}: {
	ranges: FoldableRange[];
	lineOffsets: readonly number[];
	startOffset: number;
	endOffset: number;
}): void {
	const startLine = offsetToLine(lineOffsets, startOffset);
	const endLine = offsetToLine(lineOffsets, endOffset);
	if (endLine > startLine) {
		ranges.push({ id: String(startLine), startLine, endLine });
	}
}

/**
 * Computes foldable ranges for a JS/TS/JSX/TSX source string by parsing it
 * with `@babel/parser` and walking the AST. Errors are tolerated: a partial AST
 * still produces useful folds, and source that does not parse folds nothing.
 *
 * @example
 * computeJsxFoldRanges({ code: "<Foo>\n  <Bar/>\n</Foo>", language: "tsx" });
 * // => [{ id: "1", startLine: 1, endLine: 3 }]
 */
function computeJsxFoldRanges({
	code,
	language,
}: {
	/** Raw source code to parse and fold. */
	code: string;
	/** Resolved Mantle language; controls grammar selection (TS vs JS, JSX vs plain). */
	language: JsxFoldLanguage;
}): FoldableRange[] {
	if (code.length === 0) {
		return [];
	}

	const options: ParserOptions = {
		// `unambiguous` accepts both `script` and `module` code, matching how a
		// code block is rendered without `import`/`export` context.
		sourceType: "unambiguous",
		// Why: a snippet with top-level `await` and no `import` or `export` parses
		// as a script, where `await [` would read as an index into `await`.
		allowAwaitOutsideFunction: true,
		plugins: parserPluginsFor(language),
		// Records recoverable syntax errors and keeps the partial AST.
		errorRecovery: true,
		// The walk reads no comments, so do not attach them to nodes.
		attachComment: false,
	};
	let program: unknown;
	try {
		program = parse(code, options).program;
	} catch {
		// Why: Babel throws on an error it cannot recover from. A code block
		// that does not parse still renders, just without folds.
		return [];
	}
	const lineOffsets = buildLineOffsets(code);
	const ranges: FoldableRange[] = [];

	walk(program, (node) => {
		// JSX elements get split treatment so multi-line attribute lists fold
		// even on self-closing tags (which have no separate body to fold).
		if (node.type === "JSXElement") {
			const opening = jsxOpeningElement(node);
			const isSelfClosing = opening != null && isSelfClosingOpening(opening);
			if (isSelfClosing) {
				// Self-closing tags fold the open-tag span only; there's no
				// body. Diverges from VS Code's stock TS folder, which doesn't
				// fold these at all, but matches what JSX authors actually want
				// for long attribute lists across multiple lines.
				if (opening != null) {
					pushRange({
						ranges,
						lineOffsets,
						startOffset: opening.start,
						endOffset: opening.end - 1,
					});
				}
				return;
			}
			// Non-self-closing: fold the whole element AND any multi-line
			// opening tag's attribute list. After dedup, when both share an
			// opener line, the larger element fold wins, but the open-tag
			// fold survives when it has its own opener line offset.
			pushRange({ ranges, lineOffsets, startOffset: node.start, endOffset: node.end - 1 });
			if (opening != null) {
				pushRange({ ranges, lineOffsets, startOffset: opening.start, endOffset: opening.end - 1 });
			}
			return;
		}
		if (!FOLDABLE_NODE_TYPES.has(node.type)) {
			return;
		}
		pushRange({ ranges, lineOffsets, startOffset: node.start, endOffset: node.end - 1 });
	});

	return finalizeFoldRanges(ranges);
}

export {
	//,
	computeJsxFoldRanges,
};
export type { JsxFoldLanguage };
