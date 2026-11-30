import {
	hostSwap,
	hasConditionalKey,
	renderKinds,
	canChange,
	holdsTextInListOrFragment,
	isGuardedByAncestor,
	isFragmentElement,
	isTextWrapped,
	isTranslateNoSubtree,
	renderedChildren,
	textHazard,
	unwrap,
} from "./ast.ts";
import type { JsxChild, JsxElement, JsxFragment, Rule } from "./types.ts";

/** Whether a lone child goes through `setTextContent`: anything but text in a list or a fragment. */
function isLonePrimitive(child: JsxChild | undefined): boolean {
	return (
		child?.type !== "JSXExpressionContainer" ||
		child.expression.type === "JSXEmptyExpression" ||
		!holdsTextInListOrFragment(child.expression)
	);
}

/**
 * Reports a conditional text child that can unmount, or change into an element, while a sibling
 * stays mounted. A `.map()` counts as conditional, because an empty list unmounts every row.
 *
 * This is the other half of the translation crash. A browser translation engine moves the text
 * node, so React's `removeChild` names a node the parent no longer owns and the DOM raises
 * `NotFoundError`.
 *
 * Three shapes stay quiet on purpose. A conditional whose every branch renders text is safe, since
 * React writes the new value through `commitTextUpdate`, which cannot throw. So is the lone
 * child of an element, which React updates through `setTextContent`; the failure needs a sibling. And
 * so is a branch this package cannot read statically: `{expanded && belowTheFold}` reads as
 * unknown, and that identifier holds an element far more often than a string.
 *
 * @example
 * // ❌ the text unmounts while the icon remains
 * <button>
 *   {label && "Submit"}
 *   <Icon svg={caret} />
 * </button>
 *
 * // ✅ every update is a text write
 * <button>
 *   <span data-slot="button-label">{label}</span>
 *   <Icon svg={caret} />
 * </button>
 *
 * // ✅ not reported: both branches render text, so the value changes in place
 * <button>
 *   {open ? "Show less" : "Show more"}
 *   <Icon svg={caret} />
 * </button>
 */
export const jsxNoConditionalTextWithSiblings: Rule = {
	meta: {
		type: "problem",
		docs: {
			description:
				"Disallow a conditional text child that can unmount or change type beside a sibling.",
			url: "https://github.com/ngrok/mantle/blob/main/docs/browser-translation.md#never-render-a-conditional-element-immediately-before-bare-text-children",
		},
		messages: {
			textCanUnmount:
				"This conditional renders text in one branch and nothing in another. When the text unmounts while a sibling remains, React removes a text node that a browser translation engine moved, the DOM raises `NotFoundError`, and the page goes blank. Wrap the text in an element that stays mounted.",
			textBecomesElement:
				"This conditional renders text in one branch and an element in another. When the text changes type, React replaces a text node that a browser translation engine moved, the DOM raises `NotFoundError`, and the page goes blank. Render an element in both branches.",
		},
	},
	create(context) {
		function check(node: JsxElement | JsxFragment) {
			if (isTranslateNoSubtree(node) || isTextWrapped(node)) {
				return;
			}
			const children = renderedChildren(node.children);
			// Why: a `Fragment` owns no host node, so a new key makes React remove its text one by one.
			for (const child of children) {
				if (
					child.type === "JSXElement" &&
					isFragmentElement(child) &&
					hasConditionalKey(child) &&
					renderKinds(child).text
				) {
					context.report({ node: child, messageId: "textCanUnmount" });
				}
			}
			// Why only a lone primitive of a host element: React writes a lone string or number
			// through `setTextContent`, which repairs the subtree. A list and a fragment own no host
			// node, and neither does `Fragment`.
			if (
				node.type === "JSXElement" &&
				!isFragmentElement(node) &&
				children.length < 2 &&
				isLonePrimitive(children[0])
			) {
				return;
			}
			for (const child of children) {
				if (
					child.type !== "JSXExpressionContainer" ||
					child.expression.type === "JSXEmptyExpression"
				) {
					continue;
				}
				const expression = unwrap(child.expression);
				if (!canChange(expression) || isGuardedByAncestor(node, child)) {
					continue;
				}
				const hazard = textHazard(expression);
				if (hazard != null) {
					context.report({
						node: child,
						messageId: hazard === "unmount" ? "textCanUnmount" : "textBecomesElement",
					});
				}
			}
		}

		return {
			JSXElement: check,
			JSXFragment: check,
			// Why: a ternary between two layouts of one host reuses it, so old text can be removed.
			ConditionalExpression(node) {
				const hazard = hostSwap(node)?.hazard;
				if (hazard != null) {
					context.report({
						node,
						messageId: hazard === "unmount" ? "textCanUnmount" : "textBecomesElement",
					});
				}
			},
		};
	},
};
