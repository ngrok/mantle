import {
	firstNodeKinds,
	fragmentSwap,
	hostSwap,
	hasConditionalKey,
	isFragmentElement,
	isGuardedByAncestor,
	isMetadata,
	isTextWrapped,
	isTranslateNoSubtree,
	mountsElement,
	renderedChildren,
	sharesGuard,
	textRange,
} from "./ast.ts";
import type { JsxChild, JsxElement, JsxFragment, Rule } from "./types.ts";

/**
 * Whether React reads this fragment's children in place of the fragment. A fragment with a
 * conditional key remounts as a whole, so it stays one child.
 */
function isFragment(node: JsxChild): node is JsxElement | JsxFragment {
	return (
		node.type === "JSXFragment" ||
		(node.type === "JSXElement" && isFragmentElement(node) && !hasConditionalKey(node))
	);
}

/**
 * The children React renders, with each fragment child opened in place. A fragment owns no host
 * node, so an insert inside it lands before the next node after it.
 */
function hostChildren(children: readonly JsxChild[]): JsxChild[] {
	return renderedChildren(children).flatMap((child) =>
		isFragment(child) ? hostChildren(child.children) : [child],
	);
}

/**
 * The first later sibling whose first node can be a moved text node, or `null`. React inserts
 * before the next node that exists, so the walk goes on past a child that can render nothing.
 */
function textAnchor(child: JsxChild, siblings: readonly JsxChild[]): JsxChild | null {
	for (const sibling of siblings) {
		// Why skip: a sibling with the same guard mounts in the same commit, so it is never old text.
		if (sharesGuard(child, sibling)) {
			continue;
		}
		// Why stop: a `link` can stay in place and be the anchor, so the text after it is not.
		if (isMetadata(sibling)) {
			return null;
		}
		const kinds = firstNodeKinds(sibling);
		// Why only known text: `{children}` or `{label}` holds an element at many call sites.
		if (kinds.text) {
			return sibling;
		}
		if (!kinds.nothing) {
			return null;
		}
	}
	return null;
}

/**
 * Reports a conditional element that renders immediately before literal text. A `.map()` counts as
 * conditional, because a new row mounts the same way. A child it cannot read, such as `{children}`,
 * is not reported.
 *
 * Google Translate takes each text node out of its parent and puts translated `<font>` nodes in its place. When the
 * condition turns on, React calls `parent.insertBefore(element, textNode)` against a node the
 * parent no longer owns, and the DOM raises `NotFoundError`. React re-throws it, so the root
 * tears down and the page goes blank.
 *
 * Three fixes work. Wrap the text in an element that carries its own `data-slot`, move the
 * conditional element after the text so the mount becomes an `appendChild`, or mount the element
 * unconditionally and write text into it.
 *
 * @example
 * // ❌ the icon inserts before a moved text node
 * <button>
 *   {icon && <Icon svg={icon} />}
 *   Create endpoint
 * </button>
 *
 * // ✅ the icon inserts before an element sibling
 * <button>
 *   {icon && <Icon svg={icon} />}
 *   <span data-slot="button-label">Create endpoint</span>
 * </button>
 */
export const jsxNoConditionalBeforeText: Rule = {
	meta: {
		type: "problem",
		docs: {
			description: "Disallow a conditional element immediately before bare text children.",
			url: "https://github.com/ngrok/mantle/blob/main/docs/browser-translation.md#never-render-a-conditional-element-immediately-before-bare-text-children",
		},
		messages: {
			conditionalBeforeText:
				"A conditional element renders immediately before this text. Once a browser translation engine moves the text node, the element's insert raises `NotFoundError` and the page goes blank. Wrap the text in an element with its own `data-slot`, move the conditional element after the text, or mount it unconditionally.",
		},
	},
	create(context) {
		function check(node: JsxElement | JsxFragment) {
			// Why skip a nested fragment: its parent reads its children in place.
			const { parent } = node;
			if (isFragment(node) && (parent.type === "JSXElement" || parent.type === "JSXFragment")) {
				return;
			}
			if (isTranslateNoSubtree(node) || isTextWrapped(node)) {
				return;
			}
			const children = hostChildren(node.children);
			const reported = new Set<JsxChild>();
			for (const [index, child] of children.entries()) {
				// A ternary between two fragments can insert before text inside itself.
				if (
					child.type === "JSXExpressionContainer" &&
					child.expression.type !== "JSXEmptyExpression" &&
					fragmentSwap(child.expression)?.inner === true
				) {
					context.report({ node: child, messageId: "conditionalBeforeText" });
				}
				if (!mountsElement(child) || isGuardedByAncestor(node, child)) {
					continue;
				}
				const anchor = textAnchor(child, children.slice(index + 1));
				if (anchor == null || reported.has(anchor)) {
					continue;
				}
				reported.add(anchor);
				context.report({ node: textRange(anchor), messageId: "conditionalBeforeText" });
			}
		}

		return {
			JSXElement: check,
			JSXFragment: check,
			// Why: a ternary between two layouts of one host reuses it, so a new child inserts there.
			ConditionalExpression(node) {
				if (hostSwap(node)?.inner === true) {
					context.report({ node, messageId: "conditionalBeforeText" });
				}
			},
		};
	},
};
