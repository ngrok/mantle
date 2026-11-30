import type {
	JsxChild,
	JsxElement,
	JsxElementName,
	JsxExpression,
	JsxFragment,
	ReportTarget,
} from "./types.ts";

/**
 * What a JSX child can put in the DOM. Every field can be true at once, because one conditional
 * reaches several outcomes.
 *
 * The rules in this package all turn on the difference between a text node and an element node,
 * since a browser translation engine moves only text nodes. See
 * `decisions/2026-08-04-translation-safe-label-wrappers.md` in the mantle repo.
 */
export type RenderKinds = {
	/** Renders a text node that an engine can move. */
	text: boolean;
	/** Renders an element node, which no engine moves. */
	element: boolean;
	/** Renders blank text, which no engine moves. A swap with other text is a text write. */
	blank: boolean;
	/** Renders no node, so the child mounts and unmounts as the condition flips. */
	nothing: boolean;
	/** Renders something this package cannot read statically. */
	unknown: boolean;
};

const NONE: RenderKinds = {
	text: false,
	element: false,
	blank: false,
	nothing: false,
	unknown: false,
};
const NOTHING: RenderKinds = { ...NONE, nothing: true };
const TEXT: RenderKinds = { ...NONE, text: true };
const ELEMENT: RenderKinds = { ...NONE, element: true };
const BLANK: RenderKinds = { ...NONE, blank: true };
const UNKNOWN: RenderKinds = { ...NONE, unknown: true };

function union(...kinds: RenderKinds[]): RenderKinds {
	return {
		text: kinds.some((kind) => kind.text),
		element: kinds.some((kind) => kind.element),
		blank: kinds.some((kind) => kind.blank),
		nothing: kinds.some((kind) => kind.nothing),
		unknown: kinds.some((kind) => kind.unknown),
	};
}

type LogicalExpression = Extract<JsxExpression, { type: "LogicalExpression" }>;

/** How a fragment's children add up: every node they render, or only the first one. */
type FragmentReader = (children: readonly JsxChild[]) => RenderKinds;

/**
 * Strips the syntax that changes nothing at runtime: a type assertion, `satisfies`, a non-null
 * assertion, and an optional chain.
 */
export function unwrap(expression: JsxExpression): JsxExpression {
	switch (expression.type) {
		case "TSAsExpression":
		case "TSSatisfiesExpression":
		case "TSNonNullExpression":
		case "TSTypeAssertion":
		case "ChainExpression":
			return unwrap(expression.expression);
		default:
			return expression;
	}
}

/** The returned expression of a `.map()` arrow callback, or `null` for any other expression. */
function mapCallbackBody(expression: JsxExpression): JsxExpression | null {
	if (expression.type !== "CallExpression") {
		return null;
	}
	const { callee, arguments: args } = expression;
	const [callback] = args;
	// Why only an expression body: a block body can return from any branch.
	if (
		callee.type === "MemberExpression" &&
		!callee.computed &&
		callee.property.type === "Identifier" &&
		callee.property.name === "map" &&
		callback?.type === "ArrowFunctionExpression" &&
		callback.body.type !== "BlockStatement"
	) {
		return callback.body;
	}
	return null;
}

/** Whether a call is `.map()` with an arrow callback, whatever the callback's body. */
function isMapCall(expression: JsxExpression): boolean {
	return (
		expression.type === "CallExpression" &&
		expression.callee.type === "MemberExpression" &&
		!expression.callee.computed &&
		expression.callee.property.type === "Identifier" &&
		expression.callee.property.name === "map" &&
		expression.arguments[0]?.type === "ArrowFunctionExpression"
	);
}

/** Whether an expression reads only a callback parameter, such as `n` or `item.id`. */
function readsParameter(expression: JsxExpression, parameters: ReadonlySet<string>): boolean {
	const node = unwrap(expression);
	if (node.type === "Identifier") {
		return parameters.has(node.name);
	}
	return (
		node.type === "MemberExpression" && !node.computed && readsParameter(node.object, parameters)
	);
}

/**
 * Whether a `.map()` renders rows that never change: it runs over an array literal, and its
 * callback returns one element with no condition and a key that reads only the callback parameter.
 */
function mapsFixedList(expression: JsxExpression): boolean {
	if (expression.type !== "CallExpression" || expression.callee.type !== "MemberExpression") {
		return false;
	}
	const list = unwrap(expression.callee.object);
	const [callback] = expression.arguments;
	if (
		list.type !== "ArrayExpression" ||
		list.elements.length === 0 ||
		!list.elements.every((element) => element != null && element.type !== "SpreadElement") ||
		callback?.type !== "ArrowFunctionExpression" ||
		callback.body.type === "BlockStatement"
	) {
		return false;
	}
	const row = unwrap(callback.body);
	// Why: a row that always renders nonempty text keeps its node, and a text update cannot throw.
	const rowKinds = renderKinds(row);
	if (
		(rowKinds.text || rowKinds.blank) &&
		!rowKinds.nothing &&
		!rowKinds.element &&
		!rowKinds.unknown
	) {
		return true;
	}
	if (row.type !== "JSXElement" || isFragmentElement(row)) {
		return false;
	}
	const value = keyAttribute(row)?.value;
	if (value == null || value.type === "Literal") {
		return true;
	}
	const parameters = new Set(
		callback.params.flatMap((parameter) =>
			parameter.type === "Identifier" ? [parameter.name] : [],
		),
	);
	if (value.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
		return false;
	}
	// Why: the index of a fixed-length list never changes, so neither does a key that reads it.
	const index = callback.params[1];
	if (index?.type === "Identifier" && readsParameter(value.expression, new Set([index.name]))) {
		return true;
	}
	// Why literal items: a key over variables can swap rows, and a swap is an insert.
	return (
		readsParameter(value.expression, parameters) &&
		list.elements.every((element) => element != null && isLiteralRow(element))
	);
}

/** Whether an array item is a literal, or an object literal whose every value is a literal. */
function isLiteralRow(element: JsxExpression | { type: "SpreadElement" }): boolean {
	if (element.type === "Literal") {
		return true;
	}
	return (
		element.type === "ObjectExpression" &&
		element.properties.every(
			(property) =>
				property.type === "Property" &&
				!property.computed &&
				unwrap(property.value).type === "Literal",
		)
	);
}

/** Whether an element is `Fragment` or `React.Fragment`, which owns no host node. */
export function isFragmentElement(node: JsxElement): boolean {
	const name = elementName(node.openingElement.name);
	return name === "Fragment" || name === "React.Fragment";
}

/** Whether an expression reads `.length`, which renders `0` when falsy. */
function readsCount(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	return (
		node.type === "MemberExpression" &&
		!node.computed &&
		node.property.type === "Identifier" &&
		node.property.name === "length"
	);
}

/** Whether an expression holds an optional chain, which yields `undefined` when it stops. */
function isOptionalChain(expression: JsxExpression): boolean {
	let node = expression;
	while (
		node.type === "TSAsExpression" ||
		node.type === "TSSatisfiesExpression" ||
		node.type === "TSNonNullExpression" ||
		node.type === "TSTypeAssertion"
	) {
		node = node.expression;
	}
	return node.type === "ChainExpression";
}

function literalKinds(value: unknown): RenderKinds {
	// Why `""` is nothing: React creates no text node for an empty string.
	if (value == null || typeof value === "boolean" || value === "") {
		return NOTHING;
	}
	if (typeof value === "string" && value.trim() === "") {
		return BLANK;
	}
	if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") {
		return TEXT;
	}
	return UNKNOWN;
}

/** What the falsy left side of `&&` renders: `0` for a count, and nothing otherwise. */
const NUMERIC_OPERATORS = new Set([
	"+",
	"-",
	"~",
	"*",
	"/",
	"%",
	"**",
	"|",
	"&",
	"^",
	"<<",
	">>",
	">>>",
]);

/** Whether an expression always yields a number, so a falsy result is `0` or `NaN` and renders. */
function isNumeric(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	if (node.type === "Literal") {
		return typeof node.value === "number";
	}
	if (node.type === "UnaryExpression") {
		return (
			node.operator !== "!" &&
			node.operator !== "void" &&
			node.operator !== "delete" &&
			node.operator !== "typeof"
		);
	}
	// Why: `items?.length ?? 0` is a count with a number fallback.
	if (node.type === "LogicalExpression" && node.operator === "??") {
		return (readsCount(node.left) || isNumeric(node.left)) && isNumeric(node.right);
	}
	// Why not `+` between two values: it joins strings.
	return (
		node.type === "BinaryExpression" &&
		NUMERIC_OPERATORS.has(node.operator) &&
		node.operator !== "+"
	);
}

/**
 * Whether an interpolated value always prints at least one character: a number, or a `+` with a
 * nonempty literal on one side, such as `index + 1`.
 */
function printsSomething(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	if (isNumeric(node)) {
		return true;
	}
	if (node.type !== "BinaryExpression" || node.operator !== "+") {
		return false;
	}
	return [node.left, node.right].some((side) => {
		const value = unwrap(side);
		return (
			value.type === "Literal" &&
			(typeof value.value === "number" || (typeof value.value === "string" && value.value !== ""))
		);
	});
}

function falsyKinds(left: JsxExpression): RenderKinds {
	if (isNumeric(left)) {
		return TEXT;
	}
	if (!readsCount(left)) {
		return NOTHING;
	}
	// Why nothing too: an optional chain such as `items?.length` can stop at `undefined`.
	return isOptionalChain(left) ? union(TEXT, NOTHING) : TEXT;
}

/**
 * What the left side of `??` or `||` renders once the operator replaces its value. `??` replaces
 * only `null` and `undefined`, so it keeps `false`. `||` replaces every falsy value.
 */
function keptKinds(
	expression: JsxExpression,
	operator: "??" | "||",
	readFragment: FragmentReader,
): RenderKinds {
	const node = unwrap(expression);
	switch (node.type) {
		case "ConditionalExpression":
			return union(
				keptKinds(node.consequent, operator, readFragment),
				keptKinds(node.alternate, operator, readFragment),
			);
		case "LogicalExpression":
			if (node.operator !== "&&") {
				// A value that the inner operator keeps reaches the outer one. Only `??` inside `??`
				// keeps a falsy value, so every other pair keeps the truthy values alone.
				const inner = node.operator === "??" && operator === "??" ? "??" : "||";
				return union(
					keptKinds(node.left, inner, readFragment),
					keptKinds(node.right, operator, readFragment),
				);
			}
			// Why: `??` keeps `false` and `0`, and replaces `undefined`.
			if (operator === "||") {
				return keptKinds(node.right, operator, readFragment);
			}
			return union(
				keptKinds(node.right, operator, readFragment),
				readsCount(node.left) ? TEXT : NOTHING,
			);
		case "Literal":
			if (operator === "??" ? node.value == null : !node.value) {
				return NONE;
			}
			break;
		case "Identifier":
			if (node.name === "undefined") {
				return NONE;
			}
			break;
		case "TemplateLiteral":
			// Why: `||` replaces the `""` that an empty interpolation renders.
			if (operator === "||" && node.expressions.length > 0) {
				return TEXT;
			}
			break;
		default:
			break;
	}
	return kindsOf(node, readFragment);
}

/** Whether a value is always truthy, so `||` and `??` never reach their right side. */
function isAlwaysTruthy(expression: JsxExpression): boolean {
	// Why: `items?.map(…)` stops at `undefined` when `items` is nullish.
	if (isOptionalChain(expression)) {
		return false;
	}
	const node = unwrap(expression);
	return (
		node.type === "JSXElement" ||
		node.type === "JSXFragment" ||
		node.type === "ArrayExpression" ||
		mapCallbackBody(node) != null ||
		(node.type === "TemplateLiteral" && node.quasis.some((quasi) => quasi.value.cooked !== ""))
	);
}

/** Whether a value is never `null` or `undefined`, so `??` never reaches its right side. */
function isNeverNullish(expression: JsxExpression): boolean {
	if (isAlwaysTruthy(expression)) {
		return true;
	}
	if (isOptionalChain(expression)) {
		return false;
	}
	const node = unwrap(expression);
	switch (node.type) {
		case "Literal":
			return node.value != null;
		case "TemplateLiteral":
		case "BinaryExpression":
			return true;
		case "UnaryExpression":
			return node.operator !== "void";
		case "ConditionalExpression":
			return isNeverNullish(node.consequent) && isNeverNullish(node.alternate);
		default:
			return false;
	}
}

function logicalKinds(node: LogicalExpression, readFragment: FragmentReader): RenderKinds {
	if (
		(node.operator === "||" && isAlwaysTruthy(node.left)) ||
		(node.operator === "??" && isNeverNullish(node.left))
	) {
		return kindsOf(node.left, readFragment);
	}
	// Why: a literal left side decides which side renders, so the other side never does.
	const left = unwrap(node.left);
	if (node.operator === "&&" && left.type === "Literal") {
		return left.value ? kindsOf(node.right, readFragment) : literalKinds(left.value);
	}
	const right = kindsOf(node.right, readFragment);
	if (node.operator === "&&") {
		// Why text for a count: `items.length && <Row />` renders `0` while the list is empty.
		return union(right, falsyKinds(node.left));
	}
	return union(keptKinds(node.left, node.operator, readFragment), right);
}

/** Whether a call is `createPortal(…)`, which renders its content in another container. */
function isPortalCall(node: JsxExpression): boolean {
	if (node.type !== "CallExpression") {
		return false;
	}
	const { callee } = node;
	return (
		(callee.type === "Identifier" && callee.name === "createPortal") ||
		(callee.type === "MemberExpression" &&
			callee.property.type === "Identifier" &&
			callee.property.name === "createPortal")
	);
}

const COMPARISONS = new Set(["===", "!==", "==", "!=", "<", ">", "<=", ">=", "in", "instanceof"]);

function kindsOf(expression: JsxExpression, readFragment: FragmentReader): RenderKinds {
	const node = unwrap(expression);
	const body = mapCallbackBody(node);
	if (body != null) {
		return union(kindsOf(body, readFragment), mapsFixedList(node) ? NONE : NOTHING);
	}
	// Why nothing: a portal renders in another container, and a comparison renders a boolean.
	if (isPortalCall(node) || (node.type === "BinaryExpression" && COMPARISONS.has(node.operator))) {
		return NOTHING;
	}
	switch (node.type) {
		case "JSXElement":
			return isFragmentElement(node) ? readFragment(node.children) : elementKinds(node);
		case "JSXFragment":
			return readFragment(node.children);
		case "TemplateLiteral":
			if (node.expressions.length === 0) {
				return literalKinds(node.quasis[0]?.value.cooked);
			}
			// Why: a number always prints at least one character.
			if (node.expressions.some((part) => printsSomething(part))) {
				return TEXT;
			}
			// Why nothing too: with no fixed text, `${label}` renders `""` when `label` is empty.
			return node.quasis.every((quasi) => quasi.value.cooked === "") ? union(TEXT, NOTHING) : TEXT;
		case "Literal":
			return literalKinds(node.value);
		case "UnaryExpression":
			return node.operator === "!" || node.operator === "void" || node.operator === "delete"
				? NOTHING
				: TEXT;
		case "Identifier":
			return node.name === "undefined" ? NOTHING : UNKNOWN;
		case "ConditionalExpression":
			return union(kindsOf(node.consequent, readFragment), kindsOf(node.alternate, readFragment));
		case "LogicalExpression":
			return logicalKinds(node, readFragment);
		default:
			return UNKNOWN;
	}
}

/**
 * What a non-fragment element puts in its parent. React 19 hoists `meta` and `link` into `<head>`
 * unless they carry `itemProp`, so they put nothing here.
 */
function elementKinds(node: JsxElement): RenderKinds {
	return isMetadata(node) ? NOTHING : ELEMENT;
}

/**
 * Whether React 19 can hoist this element into `<head>`: `title`, `meta`, or `link`. A rule never
 * counts one as an element that mounts here, and never reads past one to find an anchor, because
 * a `link` with no `precedence` stays in place.
 */
export function isMetadata(node: JsxChild): boolean {
	if (node.type !== "JSXElement") {
		return false;
	}
	const name = elementName(node.openingElement.name);
	// Why `itemProp`: React keeps microdata metadata in place.
	return (
		(name === "title" || name === "meta" || name === "link") &&
		!node.openingElement.attributes.some(
			(attribute) =>
				attribute.type === "JSXSpreadAttribute" ||
				(attribute.name.type === "JSXIdentifier" && attribute.name.name === "itemProp"),
		)
	);
}

/** The character for a numeric reference. An out-of-range reference reads as text, not blank. */
function codePoint(value: number): string {
	return value <= 0x10ffff ? String.fromCodePoint(value) : "\ufffd";
}

/** Whether JSX text is blank. The parser keeps an entity such as `&nbsp;` as written. */
function isBlankText(value: string): boolean {
	return (
		value
			.replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => codePoint(Number.parseInt(hex, 16)))
			.replace(/&#(\d+);/g, (_, decimal: string) => codePoint(Number(decimal)))
			.replace(/&(?:nbsp|ensp|emsp|thinsp);/gi, " ")
			.trim() === ""
	);
}

function childKinds(child: JsxChild, readFragment: FragmentReader): RenderKinds {
	switch (child.type) {
		case "JSXText":
			return isBlankText(child.value) ? BLANK : TEXT;
		case "JSXExpressionContainer":
			return child.expression.type === "JSXEmptyExpression"
				? NOTHING
				: kindsOf(child.expression, readFragment);
		case "JSXElement":
			return isFragmentElement(child) ? readFragment(child.children) : elementKinds(child);
		case "JSXFragment":
			return readFragment(child.children);
		default:
			return UNKNOWN;
	}
}

/** Every node a fragment's children can render. A fragment owns no host node of its own. */
function everyNode(children: readonly JsxChild[]): RenderKinds {
	const kinds = renderedChildren(children).map((child) => childKinds(child, everyNode));
	return {
		...union(...kinds),
		// A fragment renders nothing only when each of its children can render nothing.
		nothing: kinds.every((kind) => kind.nothing),
	};
}

/** What the first node that a fragment's children render can be. */
function firstNode(children: readonly JsxChild[]): RenderKinds {
	let first = NOTHING;
	for (const child of renderedChildren(children)) {
		const kinds = childKinds(child, firstNode);
		first = { ...union(first, kinds), nothing: kinds.nothing };
		if (!kinds.nothing) {
			return first;
		}
	}
	return first;
}

/**
 * Reads everything an expression can put in the DOM.
 *
 * A conditional recurses, so `cond && (wide ? <Full /> : <Compact />)` reports an element and
 * nothing, never text. A fragment reports what its children render. A `.map()` reports what its
 * callback returns, plus nothing for an empty array. An expression this function cannot read
 * statically reports `unknown`, never a guess, and each rule decides what to do with that.
 *
 * @example
 * // `<Icon />` → { element: true }
 * // `"Show more"` → { text: true }
 * // `icon && <Icon />` → { element: true, nothing: true }
 * // `open ? "Less" : ""` → { text: true, nothing: true }
 * // `items.map((item) => <Row key={item.id} />)` → { element: true, nothing: true }
 * // `children` → { unknown: true }
 * const kinds = renderKinds(container.expression);
 */
export function renderKinds(expression: JsxExpression): RenderKinds {
	return kindsOf(expression, everyNode);
}

/**
 * Reads what the first DOM node of a child can be. React inserts a new node before the first node
 * of the next sibling, so this is the node an insert names.
 *
 * @example
 * // `Save` → { text: true }
 * // `{rows.map((row) => <Row key={row.id} />)}` → { element: true, nothing: true }
 * // `<><b />Save</>` → { element: true }
 * const kinds = firstNodeKinds(child);
 */
export function firstNodeKinds(child: JsxChild): RenderKinds {
	return childKinds(child, firstNode);
}

/**
 * Whether an expression can change what it renders: a conditional, or a `.map()` whose list can
 * grow, shrink, or empty.
 */
export function canChange(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	return (
		node.type === "ConditionalExpression" ||
		node.type === "LogicalExpression" ||
		(mapCallbackBody(node) != null && !mapsFixedList(node))
	);
}

/**
 * Whether an expression can hold text inside a list or a fragment. React writes only a lone string
 * or number through `setTextContent`, so text in a list or a fragment is not on that repair path.
 * A list of elements is safe beside a string branch, because the switch resets the text content.
 */
export function holdsTextInListOrFragment(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	const body = mapCallbackBody(node);
	if (body != null) {
		return renderKinds(body).text;
	}
	switch (node.type) {
		case "ConditionalExpression":
			return (
				holdsTextInListOrFragment(node.consequent) || holdsTextInListOrFragment(node.alternate)
			);
		case "LogicalExpression":
			return holdsTextInListOrFragment(node.left) || holdsTextInListOrFragment(node.right);
		case "ArrayExpression":
			return node.elements.some(
				(element) =>
					element == null ||
					element.type === "SpreadElement" ||
					renderKinds(element).text ||
					renderKinds(element).unknown,
			);
		case "JSXFragment":
			return everyNode(node.children).text;
		case "JSXElement":
			return isFragmentElement(node) && everyNode(node.children).text;
		default:
			return false;
	}
}

/** How a conditional text child can fail: its text unmounts, or it changes into an element. */
export type TextHazard = "unmount" | "becomesElement";

function hazardOf(kinds: RenderKinds): TextHazard | null {
	if (!kinds.text) {
		return null;
	}
	if (kinds.nothing) {
		return "unmount";
	}
	return kinds.element ? "becomesElement" : null;
}

type ConditionalExpression = Extract<JsxExpression, { type: "ConditionalExpression" }>;

/** A fragment's key and rendered children, or `null` when the expression is not a fragment. */
function fragmentParts(
	expression: JsxExpression,
): { key: string | null; children: JsxChild[] } | null {
	const node = unwrap(expression);
	if (node.type === "JSXFragment") {
		return { key: "", children: renderedChildren(node.children) };
	}
	if (node.type === "JSXElement" && isFragmentElement(node)) {
		return { key: staticKey(node), children: renderedChildren(node.children) };
	}
	return null;
}

/**
 * The children of two fragment branches that React matches one by one, or `null`. React matches
 * two fragments with the same readable key, however each one is spelled.
 */
function matchedFragments(node: ConditionalExpression): [JsxChild[], JsxChild[]] | null {
	const consequent = fragmentParts(node.consequent);
	const alternate = fragmentParts(node.alternate);
	if (consequent?.key == null || consequent.key !== alternate?.key) {
		return null;
	}
	return [consequent.children, alternate.children];
}

function kindsAt(
	children: readonly JsxChild[],
	index: number,
	readFragment: FragmentReader,
): RenderKinds {
	const child = children[index];
	return child == null ? NOTHING : childKinds(child, readFragment);
}

/** Whether two matched children are one element that React reuses. */
function isSameChild(left: JsxChild | undefined, right: JsxChild | undefined): boolean {
	return left?.type === "JSXElement" && right?.type === "JSXElement" && isSameElement(left, right);
}

/** Whether React reuses this keyed element from the other branch, at any position. */
function isReusedByKey(child: JsxChild | undefined, other: readonly JsxChild[]): boolean {
	if (child?.type !== "JSXElement" || !staticKey(child)) {
		return false;
	}
	return other.some((candidate) => isSameChild(candidate, child));
}

/**
 * Where a switch from the `from` children to the `to` children inserts each new element: before a
 * text node that both branches render (`inner`), or past the fragment's end (`outer`).
 *
 * React skips a node that it places in the same commit, so the insert names the first later node
 * that it reuses. Only a reused text node can be one the engine moved.
 */
function swapInserts(
	from: readonly JsxChild[],
	to: readonly JsxChild[],
): { inner: boolean; outer: boolean } {
	let inner = false;
	let outer = false;
	for (let index = 0; index < to.length; index++) {
		if (
			!kindsAt(to, index, everyNode).element ||
			isSameChild(from[index], to[index]) ||
			isReusedByKey(to[index], from)
		) {
			continue;
		}
		// Why: React matches two nested fragments with one key child by child, as it does the outer pair.
		const fromParts = childFragment(from[index]);
		const toParts = childFragment(to[index]);
		if (fromParts?.key != null && fromParts.key === toParts?.key) {
			const nested = swapInserts(fromParts.children, toParts.children);
			inner ||= nested.inner;
			if (!nested.outer) {
				continue;
			}
		}
		let anchored = false;
		for (let next = index + 1; next < to.length && !anchored; next++) {
			const later = kindsAt(to, next, firstNode);
			const earlier = kindsAt(from, next, firstNode);
			if (later.text && earlier.text && !later.nothing && !earlier.nothing) {
				inner = true;
				anchored = true;
			} else if (
				isSameChild(from[next], to[next]) ||
				isReusedByKey(to[next], from) ||
				(later.blank && earlier.blank)
			) {
				anchored = true;
			}
		}
		outer ||= !anchored;
	}
	return { inner, outer };
}

/**
 * Where a ternary between two matched fragments inserts an element: before text inside the
 * fragment (`inner`), or past the fragment's end (`outer`). `null` when the branches do not match.
 *
 * @example
 * // `busy ? <><i />Loading</> : <><b />Save</>` → { inner: true, outer: false }
 * // `on ? <><b />On</> : <><b />Off</>` → { inner: false, outer: false }
 * // `on ? <>Use <a /> here.</> : <>Done.</>` → { inner: false, outer: true }, a new `.` is no anchor
 */
export function fragmentSwap(expression: JsxExpression): { inner: boolean; outer: boolean } | null {
	const node = unwrap(expression);
	const pair = node.type === "ConditionalExpression" ? matchedFragments(node) : null;
	if (pair == null) {
		return null;
	}
	const [left, right] = pair;
	const forward = swapInserts(left, right);
	const back = swapInserts(right, left);
	return { inner: forward.inner || back.inner, outer: forward.outer || back.outer };
}

/** Whether a child renders the same nodes on every render of its parent. */
function isFixedChild(child: JsxChild): boolean {
	if (child.type === "JSXElement") {
		return !hasConditionalKey(child);
	}
	if (child.type === "JSXExpressionContainer") {
		return child.expression.type === "JSXEmptyExpression" || !canChange(child.expression);
	}
	return true;
}

/**
 * How a ternary between two layouts of one host element changes its children, or `null` when the
 * branches are not one host. React reuses the host and matches the two child lists by position, so
 * the children read the way two matched fragments do. A branch with fewer than two children is
 * skipped: React writes a lone string as text content, and that path does not throw.
 *
 * @example
 * // `busy ? <button><Spinner />Saving</button> : <button><Icon />Save</button>`
 * // → { inner: true, hazard: null }, because the new icon inserts before the old text
 * // `busy ? <button><i />Sending</button> : <button>Send<b /></button>`
 * // → { inner: true, hazard: "becomesElement" }
 * const swap = hostSwap(expression);
 */
export function hostSwap(
	expression: JsxExpression,
): { inner: boolean; hazard: TextHazard | null } | null {
	const node = unwrap(expression);
	if (node.type !== "ConditionalExpression") {
		return null;
	}
	const consequent = unwrap(node.consequent);
	const alternate = unwrap(node.alternate);
	if (
		consequent.type !== "JSXElement" ||
		alternate.type !== "JSXElement" ||
		!isSameElement(consequent, alternate) ||
		isTranslateNoSubtree(consequent) ||
		isTranslateNoSubtree(alternate)
	) {
		return null;
	}
	const left = renderedChildren(consequent.children);
	const right = renderedChildren(alternate.children);
	// Why fixed children only: the element rules already read a child that changes by itself.
	if (left.length < 2 || right.length < 2 || ![...left, ...right].every(isFixedChild)) {
		return null;
	}
	return {
		inner: swapInserts(left, right).inner || swapInserts(right, left).inner,
		hazard: pairedHazard(left, right),
	};
}

/**
 * How a conditional child can remove a text node that an engine moved, or `null` when it
 * cannot.
 *
 * React matches the children of two fragments with the same key one by one, so such a ternary is
 * read position by position. Fragments with different keys remount, and so does a fragment against
 * any other branch, so their text counts as removed.
 *
 * @example
 * // `on && "Save"` → "unmount"
 * // `on ? <><b />On</> : <><b />Off</>}` → null, because React writes the new text in place
 * // `on ? <>On</> : "Off"` → "becomesElement"
 * const hazard = textHazard(expression);
 */
export function textHazard(expression: JsxExpression): TextHazard | null {
	const node = unwrap(expression);
	// Why: `(on && <>…</>) || <>…</>` picks between two fragments the way a ternary does.
	if (node.type === "LogicalExpression" && node.operator === "||") {
		const guarded = unwrap(node.left);
		const first =
			guarded.type === "LogicalExpression" && guarded.operator === "&&"
				? fragmentParts(guarded.right)
				: null;
		const second = fragmentParts(node.right);
		if (first?.key != null && first.key === second?.key) {
			return pairedHazard(first.children, second.children);
		}
	}
	if (node.type === "ConditionalExpression") {
		const pair = matchedFragments(node);
		if (pair != null) {
			return pairedHazard(...pair);
		}
		const consequent = fragmentParts(node.consequent);
		const alternate = fragmentParts(node.alternate);
		const consequentNode = unwrap(node.consequent);
		const alternateNode = unwrap(node.alternate);
		// Why null: an unreadable key can equal the other one, and React reconciles an unkeyed
		// fragment and an array in place as the same list.
		if (
			(consequent != null && consequent.key == null) ||
			(alternate != null && alternate.key == null) ||
			(consequent != null && alternateNode.type === "ArrayExpression") ||
			(alternate != null && consequentNode.type === "ArrayExpression")
		) {
			return null;
		}
		// Why unmount: two fragments with different keys remount, so React removes every text node.
		if (consequent != null && alternate != null) {
			return renderKinds(node).text ? "unmount" : null;
		}
		if ((consequent == null) !== (alternate == null)) {
			return hazardOf({ ...renderKinds(node), element: true });
		}
	}
	return hazardOf(renderKinds(node));
}

/**
 * The hazard of two fragment branches that React matches child by child. A nested fragment pair
 * is matched child by child too, so its children are compared one by one.
 */
function pairedHazard(left: readonly JsxChild[], right: readonly JsxChild[]): TextHazard | null {
	const length = Math.max(left.length, right.length);
	for (let index = 0; index < length; index++) {
		const leftChild = left[index];
		const rightChild = right[index];
		const leftParts =
			leftChild?.type === "JSXExpressionContainer" ? null : childFragment(leftChild);
		const rightParts =
			rightChild?.type === "JSXExpressionContainer" ? null : childFragment(rightChild);
		const hazard =
			leftParts != null &&
			rightParts != null &&
			leftParts.key != null &&
			leftParts.key === rightParts.key
				? pairedHazard(leftParts.children, rightParts.children)
				: hazardOf(union(kindsAt(left, index, everyNode), kindsAt(right, index, everyNode)));
		if (hazard != null) {
			return hazard;
		}
	}
	return null;
}

/** A fragment child's key and children, or `null` when the child is not a fragment. */
function childFragment(
	child: JsxChild | undefined,
): { key: string | null; children: JsxChild[] } | null {
	if (child?.type === "JSXFragment" || child?.type === "JSXElement") {
		return fragmentParts(child);
	}
	return null;
}

/**
 * Whether React puts this child in the DOM at all.
 *
 * JSX drops whitespace-only text that holds a line break, and a JSX comment container renders
 * nothing. A space between two children on one line stays, as a blank text node.
 */
export function isRendered(child: JsxChild): boolean {
	if (child.type === "JSXText") {
		return child.value.trim() !== "" || !child.value.includes("\n");
	}
	if (child.type === "JSXExpressionContainer") {
		return child.expression.type !== "JSXEmptyExpression";
	}
	return true;
}

/**
 * The children React renders, in source order, with the dropped whitespace and comments removed.
 *
 * @example
 * // <button>⏎⇥{icon && <Icon />}⏎⇥{children}⏎</button>
 * // → [{icon && <Icon />}, {children}]
 * const rendered = renderedChildren(node.children);
 */
export function renderedChildren(children: readonly JsxChild[]): JsxChild[] {
	return children.filter((child) => isRendered(child));
}

/** Spells a JSX tag name the way the config names it: `kbd`, `Kbd`, or `CodeBlock.Code`. */
export function elementName(name: JsxElementName): string {
	switch (name.type) {
		case "JSXIdentifier":
			return name.name;
		case "JSXNamespacedName":
			return `${name.namespace.name}:${name.name.name}`;
		case "JSXMemberExpression":
			return `${elementName(name.object)}.${name.property.name}`;
	}
}

type JsxAttribute = Extract<
	JsxElement["openingElement"]["attributes"][number],
	{ type: "JSXAttribute" }
>;

function keyAttribute(node: JsxElement): JsxAttribute | null {
	for (const attribute of node.openingElement.attributes) {
		if (
			attribute.type === "JSXAttribute" &&
			attribute.name.type === "JSXIdentifier" &&
			attribute.name.name === "key"
		) {
			return attribute;
		}
	}
	return null;
}

function keyValue(attribute: JsxAttribute): string | null {
	const { value } = attribute;
	if (value == null) {
		return null;
	}
	const literal = value.type === "JSXExpressionContainer" ? value.expression : value;
	if (literal.type === "JSXEmptyExpression") {
		return null;
	}
	const expression = unwrap(literal);
	if (
		expression.type === "Literal" &&
		(typeof expression.value === "string" || typeof expression.value === "number")
	) {
		return `=${String(expression.value)}`;
	}
	return null;
}

/**
 * An element's static key, as React compares it: `""` when it has none, and `null` when this
 * package cannot read it. React turns a key into a string, so `key={1}` equals `key="1"`. The
 * attributes apply in order: a spread can carry a key, so it adds the name of the spread value,
 * and a later `key` replaces whatever came before.
 */
function staticKey(node: JsxElement): string | null {
	let key: string | null = "";
	for (const attribute of node.openingElement.attributes) {
		if (attribute.type === "JSXSpreadAttribute") {
			const argument = unwrap(attribute.argument);
			if (argument.type === "ObjectExpression" && !mayCarryKey(argument)) {
				continue;
			}
			key = argument.type === "Identifier" && key != null ? `${key}...${argument.name}` : null;
		} else if (attribute.name.type === "JSXIdentifier" && attribute.name.name === "key") {
			key = keyValue(attribute);
		}
	}
	return key;
}

type ObjectExpression = Extract<JsxExpression, { type: "ObjectExpression" }>;

/** Whether an object literal can set `key`: a `key` property, a computed key, or a spread. */
function mayCarryKey(object: ObjectExpression): boolean {
	return object.properties.some(
		(property) =>
			property.type === "SpreadElement" ||
			(property.computed && property.key.type !== "Literal") ||
			(property.key.type === "Identifier" && property.key.name === "key") ||
			(property.key.type === "Literal" && property.key.value === "key"),
	);
}

/** Whether a spread after the `key` attribute can replace the key. */
function keyOverridden(node: JsxElement): boolean {
	const { attributes } = node.openingElement;
	const keyIndex = attributes.findIndex(
		(attribute) =>
			attribute.type === "JSXAttribute" &&
			attribute.name.type === "JSXIdentifier" &&
			attribute.name.name === "key",
	);
	return attributes.slice(keyIndex + 1).some((attribute) => {
		if (attribute.type !== "JSXSpreadAttribute") {
			return false;
		}
		const argument = unwrap(attribute.argument);
		return argument.type !== "ObjectExpression" || mayCarryKey(argument);
	});
}

/** The string a literal key renders as, or `null` for any other expression. */
function literalKey(expression: JsxExpression): string | null {
	const node = unwrap(expression);
	return node.type === "Literal" &&
		(typeof node.value === "string" || typeof node.value === "number")
		? String(node.value)
		: null;
}

/**
 * Whether an element's key is a ternary between two different literals, so a flip remounts the
 * element whole with its children.
 *
 * @example
 * // `<p key={on ? "open" : "closed"}>` → true
 * // `<span key={item.id ?? index}>` → false
 */
/** The test of an element's toggle key, such as `on` in `key={on ? "a" : "b"}`, or `null`. */
function toggleKeyTest(node: JsxElement): JsxExpression | null {
	if (!hasToggleKey(node)) {
		return null;
	}
	const value = keyAttribute(node)?.value;
	if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
		return null;
	}
	const expression = unwrap(value.expression);
	return expression.type === "ConditionalExpression" ? expression.test : null;
}

export function hasToggleKey(node: JsxElement): boolean {
	if (keyOverridden(node)) {
		return false;
	}
	const value = keyAttribute(node)?.value;
	if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
		return false;
	}
	const expression = unwrap(value.expression);
	if (expression.type !== "ConditionalExpression") {
		return false;
	}
	const consequent = literalKey(expression.consequent);
	const alternate = literalKey(expression.alternate);
	return consequent != null && alternate != null && consequent !== alternate;
}

/** Whether an element's key is a conditional, which remounts the element when it flips. */
export function hasConditionalKey(node: JsxElement): boolean {
	if (keyOverridden(node)) {
		return false;
	}
	const value = keyAttribute(node)?.value;
	if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
		return false;
	}
	const expression = unwrap(value.expression);
	// Why: React turns a key into a string, so `on ? 1 : "1"` never changes it.
	if (expression.type === "ConditionalExpression") {
		const consequent = literalKey(expression.consequent);
		if (consequent != null && consequent === literalKey(expression.alternate)) {
			return false;
		}
	}
	return canChange(expression);
}

/** Every JSX element a conditional or a logical expression can return. */
function elementOutcomes(expression: JsxExpression): JsxElement[] {
	const node = unwrap(expression);
	switch (node.type) {
		case "JSXElement":
			return [node];
		case "ConditionalExpression":
			return [...elementOutcomes(node.consequent), ...elementOutcomes(node.alternate)];
		case "LogicalExpression":
			return [...elementOutcomes(node.left), ...elementOutcomes(node.right)];
		default:
			return [];
	}
}

/**
 * Whether every outcome of a conditional is one element that React reuses. With the same type and
 * the same key, React updates the element in place and inserts nothing.
 *
 * @example
 * // `on ? <i title="on" /> : <i title="off" />` → true
 * // `(on && <i title="on" />) || <i title="off" />` → true
 */
function swapsSameElement(expression: JsxExpression): boolean {
	const kinds = renderKinds(expression);
	if (kinds.text || kinds.nothing || kinds.unknown || kinds.blank) {
		return false;
	}
	const [first, ...rest] = elementOutcomes(expression);
	return first != null && rest.length > 0 && rest.every((element) => isSameElement(first, element));
}

/** Whether React reuses one element for the other: the same type and the same readable key. */
function isSameElement(left: JsxElement, right: JsxElement): boolean {
	const key = staticKey(left);
	return (
		!isFragmentElement(left) &&
		key != null &&
		key === staticKey(right) &&
		elementName(left.openingElement.name) === elementName(right.openingElement.name)
	);
}

/**
 * Whether this child can mount an element as it changes: a conditional, or a `.map()` that gains a
 * row.
 *
 * The mount inserts before the first node of whatever sibling follows. When that node is a text
 * node the translation engine moved, the insert names a node the parent no longer owns and the
 * DOM raises `NotFoundError`.
 *
 * @example
 * // `{icon && <Icon />}` → true
 * // `{rows.map((row) => <Row key={row.id} />)}` → true
 * // `<Row key={open ? "a" : "b"} />` → true, because a new key remounts the element
 * // `{open ? <i title="on" /> : <i title="off" />}` → false, because React reuses the `<i>`
 * // `{open ? "Less" : "More"}` → false, because neither branch is an element
 * const mounts = mountsElement(child);
 */
export function mountsElement(child: JsxChild): boolean {
	if (child.type === "JSXElement") {
		return (
			hasConditionalKey(child) &&
			!isMetadata(child) &&
			(!isFragmentElement(child) || everyNode(child.children).element)
		);
	}
	if (child.type !== "JSXExpressionContainer" || child.expression.type === "JSXEmptyExpression") {
		return false;
	}
	const expression = unwrap(child.expression);
	const swap = fragmentSwap(expression);
	if (swap != null) {
		return swap.outer;
	}
	const kinds = renderKinds(expression);
	// Why blank text with nothing: a blank text node that mounts is an insert too.
	return (
		canChange(expression) &&
		(kinds.element || (kinds.blank && kinds.nothing)) &&
		!swapsSameElement(expression)
	);
}

/**
 * The range to underline for a text child, with the JSX whitespace around it trimmed off.
 *
 * A `JSXText` span runs from the end of the previous child to the start of the next one, so it
 * swallows the newline and the indent. Reporting it whole starts the underline on the line above
 * the text. Every other child already has a tight span.
 *
 * @example
 * // <button>⏎⇥{icon && <Icon />}⏎⇥Submit⏎</button>
 * // → the range of `Submit`, not the range that starts after `/>}`
 * context.report({ node: textRange(child), messageId: "conditionalBeforeText" });
 */
export function textRange(child: JsxChild): ReportTarget {
	if (child.type !== "JSXText") {
		return child;
	}
	// Why `raw`: an entity such as `&amp;` is one character in `value` and five in the source, so
	// only the raw text measures the same units as the span.
	const text = child.raw ?? child.value;
	const start = child.range[0] + (text.length - text.trimStart().length);
	const end = child.range[1] - (text.length - text.trimEnd().length);
	return end > start ? { range: [start, end] } : child;
}

/**
 * An element's own `translate` mode, read in JSX order, so the last assignment wins:
 *
 * - `"no"` or `"yes"`: a static value. `translate=""` means yes, as in HTML.
 * - `"dynamic"`: a bare attribute or an expression this package cannot read.
 * - `"spread"`: a spread after a static value, which can override it.
 * - `null`: no value, so the element inherits the mode of its parent.
 */
export type TranslateMode = "no" | "yes" | "dynamic" | "spread" | null;

type JsxAttributeValue = Extract<
	JsxElement["openingElement"]["attributes"][number],
	{ type: "JSXAttribute" }
>["value"];

function staticMode(text: string | null | undefined): TranslateMode {
	const value = text?.toLowerCase();
	if (value === "no") {
		return "no";
	}
	// Why `null` for any other string: HTML reads an invalid value as inherit.
	return value === "yes" || value === "" ? "yes" : null;
}

function expressionMode(expression: JsxExpression): TranslateMode {
	const node = unwrap(expression);
	if (node.type === "Literal" && typeof node.value === "string") {
		return staticMode(node.value);
	}
	if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
		return staticMode(node.quasis[0]?.value.cooked);
	}
	// Why `null`: React renders no attribute for `undefined`, `null`, or a boolean.
	if (
		(node.type === "Identifier" && node.name === "undefined") ||
		(node.type === "Literal" && (node.value == null || typeof node.value === "boolean"))
	) {
		return null;
	}
	return "dynamic";
}

function attributeMode(value: JsxAttributeValue): TranslateMode {
	if (value?.type === "Literal" && typeof value.value === "string") {
		return staticMode(value.value);
	}
	if (value?.type === "JSXExpressionContainer" && value.expression.type !== "JSXEmptyExpression") {
		return expressionMode(value.expression);
	}
	// Why `null` for a bare attribute: its value is `true`, and React renders no attribute for it.
	return value == null ? null : "dynamic";
}

/** Reads one `{...spread}`. An object literal shows its keys, and any other spread can hide one. */
function spreadMode(spread: JsxExpression, mode: TranslateMode): TranslateMode {
	const opaque = mode == null ? null : "spread";
	const argument = unwrap(spread);
	if (argument.type !== "ObjectExpression") {
		return opaque;
	}
	let result = mode;
	for (const property of argument.properties) {
		if (property.type === "SpreadElement") {
			result = result == null ? null : "spread";
			continue;
		}
		const { key } = property;
		// Why: a computed key such as `[prop]` can name `translate`.
		if (property.computed && key.type !== "Literal") {
			result = result == null ? null : "spread";
			continue;
		}
		const isTranslate =
			(key.type === "Identifier" && key.name === "translate") ||
			(key.type === "Literal" && key.value === "translate");
		// Why a computed key passes: `["translate"]` is a string literal.
		if (isTranslate && (!property.computed || key.type === "Literal")) {
			result = expressionMode(property.value);
		}
	}
	return result;
}

/** Reads an element's own `translate` mode. See [TranslateMode]. */
export function translateMode(node: JsxElement): TranslateMode {
	let mode: TranslateMode = null;
	for (const attribute of node.openingElement.attributes) {
		if (attribute.type === "JSXSpreadAttribute") {
			mode = spreadMode(attribute.argument, mode);
		} else if (attribute.name.type === "JSXIdentifier" && attribute.name.name === "translate") {
			mode = attributeMode(attribute.value);
		}
	}
	return mode;
}

/**
 * The `translate` mode a node inherits: the mode of the nearest enclosing element that sets one.
 *
 * The walk stops at a JSX attribute, a props spread, and a `createPortal` call. Each one renders
 * the element where a component or the portal puts it, outside this subtree, so the subtree's mode
 * does not reach it. The `children` prop of a host element is the exception: it renders inside
 * that element.
 */
export function inheritedTranslateMode(
	node: JsxElement | JsxFragment,
	readMode: (element: JsxElement) => TranslateMode = translateMode,
): TranslateMode {
	let current: JsxElement["parent"] | null = node.parent;
	let property: unknown = null;
	while (current != null) {
		if (current.type === "Property") {
			property = current;
		}
		if (
			current.type === "JSXSpreadAttribute" &&
			readMode === engineMode &&
			spreadsUntranslatedProp(current, property)
		) {
			return "no";
		}
		if (current.type === "JSXSpreadAttribute" && !spreadsHostChildren(current, property)) {
			return null;
		}
		if (current.type === "CallExpression" && isPortalCall(current)) {
			return null;
		}
		if (current.type === "JSXAttribute" && readMode === engineMode && isUntranslatedProp(current)) {
			return "no";
		}
		if (current.type === "JSXAttribute" && !isHostChildrenProp(current)) {
			return null;
		}
		if (current.type === "JSXElement") {
			const mode = readMode(current);
			if (mode != null) {
				return mode;
			}
		}
		current = "parent" in current ? current.parent : null;
	}
	return null;
}

type JsxSpreadAttribute = Extract<
	JsxElement["openingElement"]["attributes"][number],
	{ type: "JSXSpreadAttribute" }
>;

function isHostOpening(owner: JsxAttribute["parent"]): boolean {
	return (
		owner.type === "JSXOpeningElement" &&
		owner.name.type === "JSXIdentifier" &&
		/^[a-z]/.test(owner.name.name)
	);
}

/**
 * Whether an attribute renders in place: the `children` prop of a host element such as `div`, or
 * the `fallback` of `Suspense`.
 */
function isHostChildrenProp(attribute: JsxAttribute): boolean {
	if (attribute.name.type !== "JSXIdentifier") {
		return false;
	}
	const owner = attribute.parent;
	if (attribute.name.name === "fallback" && owner.type === "JSXOpeningElement") {
		const name = elementName(owner.name);
		return name === "Suspense" || name === "React.Suspense";
	}
	return attribute.name.name === "children" && isHostOpening(owner);
}

/**
 * Whether the walk reached a host element's spread through its `children` key, as in
 * `<div {...{ children: <kbd>K</kbd> }} />`. That element renders inside the `div`.
 */
function spreadsHostChildren(spread: JsxSpreadAttribute, property: unknown): boolean {
	const argument = unwrap(spread.argument);
	if (argument.type !== "ObjectExpression" || !isHostOpening(spread.parent)) {
		return false;
	}
	return argument.properties.some(
		(entry) =>
			entry === property &&
			entry.type === "Property" &&
			((!entry.computed && entry.key.type === "Identifier" && entry.key.name === "children") ||
				(entry.key.type === "Literal" && entry.key.value === "children")),
	);
}

/**
 * The elements that always render `translate="no"`: Google Translate skips `code` and SVG text, and
 * each mantle part here stamps the attribute after its props spread.
 */
const LOCKED_UNTRANSLATED = new Set([
	"Kbd",
	"CodeBlock.Code",
	"Command.Shortcut",
	"DropdownMenu.Shortcut",
	"OtpInput.Root",
	"OtpInput.Slot",
]);

/** The native elements Google Translate skips: `code` and SVG text. */
const NATIVE_UNTRANSLATED = new Set(["code", "svg"]);

/** The mantle parts that render `translate="no"` unless a prop overrides it. */
const DEFAULT_UNTRANSLATED = new Set(["Code", "CodeBlock.Title", "TruncatedText"]);

/**
 * An element's own mode as the engine reads it. A part in `LOCKED_UNTRANSLATED` is always `no`. A
 * part in `DEFAULT_UNTRANSLATED` is `no` only while no attribute or spread can override it.
 */
export function engineMode(node: JsxElement): TranslateMode {
	const name = elementName(node.openingElement.name);
	// Why `Code`: without `asChild`, it renders a native `code`, which the engine skips.
	if (
		NATIVE_UNTRANSLATED.has(name) ||
		(name === "Code" && !hasAsChild(node)) ||
		hasNotranslateClass(node)
	) {
		return "no";
	}
	return partMode(node);
}

/**
 * An element's own `translate` attribute as it renders, with the defaults of the mantle parts
 * filled in. Unlike `engineMode`, it ignores what the engine skips without an attribute.
 */
export function partMode(node: JsxElement): TranslateMode {
	const name = elementName(node.openingElement.name);
	if (LOCKED_UNTRANSLATED.has(name)) {
		return "no";
	}
	const overridable = node.openingElement.attributes.some((attribute) =>
		attribute.type === "JSXSpreadAttribute"
			? spreadMode(attribute.argument, "no") !== "no"
			: attribute.name.type === "JSXIdentifier" && attribute.name.name === "translate",
	);
	if (DEFAULT_UNTRANSLATED.has(name) && !overridable) {
		return "no";
	}
	return translateMode(node);
}

/**
 * Whether an element's static `className` holds Google's `notranslate` class, with no later spread
 * that can replace it.
 */
function hasNotranslateClass(node: JsxElement): boolean {
	let found = false;
	for (const attribute of node.openingElement.attributes) {
		if (attribute.type === "JSXSpreadAttribute") {
			const argument = unwrap(attribute.argument);
			const replaces =
				argument.type !== "ObjectExpression" ||
				argument.properties.some(
					(property) =>
						property.type === "SpreadElement" ||
						property.computed ||
						(property.key.type === "Identifier" && property.key.name === "className") ||
						(property.key.type === "Literal" && property.key.value === "className"),
				);
			found &&= !replaces;
		} else if (attribute.name.type === "JSXIdentifier" && attribute.name.name === "className") {
			found = staticString(attribute.value)?.split(/\s+/).includes("notranslate") ?? false;
		}
	}
	return found;
}

/** The string an attribute value always holds, or `null` when it is not static. */
function staticString(value: JsxAttributeValue): string | null {
	if (value?.type === "Literal" && typeof value.value === "string") {
		return value.value;
	}
	if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
		return null;
	}
	const expression = unwrap(value.expression);
	if (expression.type === "Literal" && typeof expression.value === "string") {
		return expression.value;
	}
	if (expression.type === "TemplateLiteral" && expression.expressions.length === 0) {
		return expression.quasis[0]?.value.cooked ?? null;
	}
	return null;
}

/** The props that a mantle part renders under `translate="no"`, by part. */
const UNTRANSLATED_PROPS: ReadonlyMap<string, string> = new Map([
	["Sidebar.Trigger", "shortcut"],
	["Sidebar.SearchTrigger", "shortcut"],
	["Sidebar.Tooltip", "shortcut"],
]);

/** Whether the walk reached a part's spread through a key that it renders under `translate="no"`. */
function spreadsUntranslatedProp(spread: JsxSpreadAttribute, property: unknown): boolean {
	const owner = spread.parent;
	const argument = unwrap(spread.argument);
	if (owner.type !== "JSXOpeningElement" || argument.type !== "ObjectExpression") {
		return false;
	}
	const prop = UNTRANSLATED_PROPS.get(elementName(owner.name));
	return argument.properties.some(
		(entry) =>
			entry === property &&
			entry.type === "Property" &&
			!entry.computed &&
			((entry.key.type === "Identifier" && entry.key.name === prop) ||
				(entry.key.type === "Literal" && entry.key.value === prop)),
	);
}

/** Whether an attribute is a prop that its part renders under `translate="no"`. */
function isUntranslatedProp(attribute: JsxAttribute): boolean {
	const owner = attribute.parent;
	return (
		attribute.name.type === "JSXIdentifier" &&
		owner.type === "JSXOpeningElement" &&
		UNTRANSLATED_PROPS.get(elementName(owner.name)) === attribute.name.name
	);
}

/**
 * The mantle parts that wrap each run of text in their children in a `<span>`, so no bare text node
 * of theirs reaches the DOM. See `truncateText` in mantle's `sidebar.tsx`.
 */
const TEXT_WRAPPING_PARTS = new Set(["Sidebar.ItemButton", "Sidebar.DisclosureTrigger"]);

/**
 * Whether a part from `TEXT_WRAPPING_PARTS` receives this node's children as its own. The walk goes
 * up through fragments and the conditionals that hold them, because the part reads into a fragment.
 *
 * @example
 * // `<Sidebar.ItemButton>{icon && <svg />}Servers</Sidebar.ItemButton>` → true
 * // `<Sidebar.ItemButton><b>{icon && <svg />}Servers</b></Sidebar.ItemButton>` → false for `<b>`
 * const wrapped = isTextWrapped(node);
 */
export function isTextWrapped(node: JsxElement | JsxFragment): boolean {
	let current: JsxElement["parent"] | JsxElement | JsxFragment | null = node;
	let slotted = false;
	while (current != null) {
		if (current.type === "JSXElement" && !isFragmentElement(current)) {
			const name = elementName(current.openingElement.name);
			if (TEXT_WRAPPING_PARTS.has(name)) {
				return current === node ? true : !slotted || hasAsChild(current);
			}
			// Why one step: with `asChild`, the part wraps the text of its one child element.
			if (current !== node || slotted) {
				return false;
			}
			slotted = true;
		} else if (
			current.type !== "JSXElement" &&
			current.type !== "JSXFragment" &&
			current.type !== "JSXExpressionContainer" &&
			current.type !== "ConditionalExpression" &&
			current.type !== "LogicalExpression" &&
			current.type !== "ArrayExpression" &&
			current.type !== "ArrowFunctionExpression" &&
			current.type !== "BlockStatement" &&
			current.type !== "ReturnStatement" &&
			current.type !== "IfStatement" &&
			!(current.type === "CallExpression" && isMapCall(current))
		) {
			return false;
		}
		current = "parent" in current ? current.parent : null;
	}
	return false;
}

/** Whether an element sets `asChild` to anything but `false`. */
function hasAsChild(node: JsxElement): boolean {
	return node.openingElement.attributes.some(
		(attribute) =>
			attribute.type === "JSXAttribute" &&
			attribute.name.type === "JSXIdentifier" &&
			attribute.name.name === "asChild" &&
			!(
				attribute.value?.type === "JSXExpressionContainer" &&
				attribute.value.expression.type === "Literal" &&
				attribute.value.expression.value === false
			),
	);
}

/**
 * Whether a translation engine skips this node's children. It skips a subtree whose nearest
 * `translate` is `no`, so it moves no text node there and no insert or removal can throw.
 *
 * @example
 * // `<button translate="no">{on && <i />}Save</button>` → true
 * // `<Code>{on && <i />}Save</Code>` → true, because mantle's `Code` defaults to `no`
 * const skipped = isTranslateNoSubtree(node);
 */
export function isTranslateNoSubtree(node: JsxElement | JsxFragment): boolean {
	// Why: React writes `noscript` and `textarea` content as text and never reconciles the JSX.
	let current: JsxElement["parent"] | JsxElement | JsxFragment | null = node;
	while (current != null) {
		if (
			current.type === "JSXElement" &&
			["noscript", "textarea"].includes(elementName(current.openingElement.name))
		) {
			return true;
		}
		current = "parent" in current ? current.parent : null;
	}
	const own = node.type === "JSXElement" ? engineMode(node) : null;
	return (own ?? inheritedTranslateMode(node, engineMode)) === "no";
}

/**
 * Whether two expressions read the same value: the same identifiers, members, literals, and
 * operators. Any other shape reads as different.
 */
function isSameExpression(left: JsxExpression, right: JsxExpression): boolean {
	const a = unwrap(left);
	const b = unwrap(right);
	if (a.type === "Identifier" && b.type === "Identifier") {
		return a.name === b.name;
	}
	if (a.type === "Literal" && b.type === "Literal") {
		return a.value === b.value;
	}
	if (a.type === "MemberExpression" && b.type === "MemberExpression") {
		return (
			!a.computed &&
			!b.computed &&
			a.property.type === "Identifier" &&
			b.property.type === "Identifier" &&
			a.property.name === b.property.name &&
			isSameExpression(a.object, b.object)
		);
	}
	if (a.type === "UnaryExpression" && b.type === "UnaryExpression") {
		return a.operator === b.operator && isSameExpression(a.argument, b.argument);
	}
	if (
		(a.type === "BinaryExpression" && b.type === "BinaryExpression") ||
		(a.type === "LogicalExpression" && b.type === "LogicalExpression")
	) {
		return (
			a.operator === b.operator &&
			a.left.type !== "PrivateIdentifier" &&
			b.left.type !== "PrivateIdentifier" &&
			isSameExpression(a.left, b.left) &&
			isSameExpression(a.right, b.right)
		);
	}
	return false;
}

/** The guard of a `{guard && …}` child, or `null` for any other child. */
function guardOf(child: JsxChild): JsxExpression | null {
	if (child.type !== "JSXExpressionContainer" || child.expression.type === "JSXEmptyExpression") {
		return null;
	}
	const expression = unwrap(child.expression);
	return expression.type === "LogicalExpression" && expression.operator === "&&"
		? expression.left
		: null;
}

/** Whether a value changes only with its guard: no condition, `.map()`, or toggle key of its own. */
function isFixed(expression: JsxExpression): boolean {
	const node = unwrap(expression);
	return !canChange(node) && !(node.type === "JSXElement" && hasConditionalKey(node));
}

/**
 * The condition a child changes on, when nothing else can change it: `on` in `{on && <i />}` or in
 * `{on ? <i /> : <b />}`, or `null`.
 */
function ancestorGuard(child: JsxChild): JsxExpression | null {
	if (child.type !== "JSXExpressionContainer" || child.expression.type === "JSXEmptyExpression") {
		return null;
	}
	const expression = unwrap(child.expression);
	if (expression.type === "LogicalExpression" && expression.operator === "&&") {
		return isFixed(expression.right) ? expression.left : null;
	}
	if (expression.type === "ConditionalExpression") {
		return isFixed(expression.consequent) && isFixed(expression.alternate) ? expression.test : null;
	}
	return null;
}

/** Whether React reuses the root host of one branch for the other: the same type and key. */
function reusesHost(left: JsxExpression, right: JsxExpression): boolean {
	const a = unwrap(left);
	const b = unwrap(right);
	return a.type === "JSXElement" && b.type === "JSXElement" && isSameElement(a, b);
}

/**
 * Whether two children mount and unmount together: both are `{guard && …}` with the same guard.
 * React then places both in one commit, so the later one is never a text node the engine moved.
 *
 * @example
 * // `{type && <i />}` and `{type && " · "}` → true
 * // `{icon && <i />}` and `{label && "Save"}` → false
 */
export function sharesGuard(left: JsxChild, right: JsxChild): boolean {
	const a = guardOf(left);
	const b = guardOf(right);
	return (
		a != null &&
		b != null &&
		isSameExpression(a, b) &&
		left.type === "JSXExpressionContainer" &&
		left.expression.type === "LogicalExpression" &&
		!canChange(left.expression.right)
	);
}

/**
 * Whether the condition that mounts a child also replaces an enclosing element, so both change in
 * one commit and nothing inserts before old text. The enclosing element can sit behind the same
 * `&&` guard, in the consequent of a ternary on it, or carry a toggle key on it.
 *
 * @example
 * // `{on && <p>{on && <i />}Save</p>}` → true for `{on && <i />}`
 * // `<p key={on ? "a" : "b"}>{on && <i />}Save</p>` → true
 * // `<p key={compact ? "a" : "b"}>{busy && <i />}Save</p>` → false
 */
export function isGuardedByAncestor(node: JsxElement | JsxFragment, child: JsxChild): boolean {
	const guard = ancestorGuard(child);
	if (guard == null) {
		return false;
	}
	let current: JsxElement["parent"] | JsxElement | JsxFragment | null = node;
	let previous: unknown = null;
	while (current != null) {
		if (current.type === "JSXElement" && toggleKeyTest(current) != null) {
			const test = toggleKeyTest(current);
			if (test != null && isSameExpression(test, guard)) {
				return true;
			}
		}
		if (
			current.type === "LogicalExpression" &&
			current.operator === "&&" &&
			current.right === previous &&
			isSameExpression(current.left, guard)
		) {
			return true;
		}
		if (
			current.type === "ConditionalExpression" &&
			current.consequent === previous &&
			isSameExpression(current.test, guard) &&
			!reusesHost(current.consequent, current.alternate)
		) {
			return true;
		}
		previous = current;
		current = "parent" in current ? current.parent : null;
	}
	return false;
}
