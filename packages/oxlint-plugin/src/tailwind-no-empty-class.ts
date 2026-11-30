import path from "node:path";
import { checkClasses } from "./tailwind-design-system.ts";
import type {
	AstNode,
	CallExpressionNode,
	JsxAttributeNode,
	ReportTarget,
	Rule,
	RuleContext,
} from "./types.ts";

/** Functions whose string arguments, and the string keys of the objects passed to them, are class lists. */
const CLASS_FUNCTIONS = new Set([
	"classNames",
	"clsx",
	"cn",
	"cva",
	"cx",
	"tv",
	"twJoin",
	"twMerge",
]);

/** A test file. Why skip it: a test passes marker classes such as `list-class` to assert they land. */
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;

type Options = { cssEntry: string; allow: ReadonlySet<string> };

/** The rule's options, or `null` when no `cssEntry` is set. */
function readOptions(options: readonly unknown[]): Options | null {
	const [first] = options;
	if (typeof first !== "object" || first == null || !("cssEntry" in first)) {
		return null;
	}
	const { cssEntry } = first;
	if (typeof cssEntry !== "string" || cssEntry === "") {
		return null;
	}
	const allow =
		"allow" in first && Array.isArray(first.allow)
			? first.allow.filter((name): name is string => typeof name === "string")
			: [];
	return { cssEntry, allow: new Set(allow) };
}

/** A string in a class position, and the node the report underlines. */
type ClassLiteral = { node: ReportTarget; text: string };

/** Whether a call is to a class function such as `cx` or `cn`, or a member call such as `utils.cn`. */
function isClassCall(node: CallExpressionNode): boolean {
	const { callee } = node;
	if (callee.type === "Identifier") {
		return CLASS_FUNCTIONS.has(callee.name);
	}
	return (
		callee.type === "MemberExpression" &&
		callee.property.type === "Identifier" &&
		CLASS_FUNCTIONS.has(callee.property.name)
	);
}

/** Whether a JSX attribute takes classes: `className`, `class`, or a name that ends in `ClassName`. */
function isClassAttribute(node: JsxAttributeNode): boolean {
	return (
		node.name.type === "JSXIdentifier" && /^(class|className|\w+ClassName)$/.test(node.name.name)
	);
}

/**
 * Every string that holds classes in a class position: a literal, a template quasi, either
 * branch of a condition, the right side of `&&`, either side of `||` and `??`, an array item,
 * and an object key or value in a class function. A call to another function, a comparison, and a
 * computed key hold data, so the walk stops there.
 */
function collectClassLiterals(node: AstNode | null | undefined, out: ClassLiteral[]): void {
	if (node == null) {
		return;
	}
	switch (node.type) {
		case "Literal":
			if (typeof node.value === "string") {
				out.push({ node, text: node.value });
			}
			return;
		case "TemplateLiteral":
			for (const quasi of node.quasis) {
				out.push({ node: quasi, text: quasi.value.cooked ?? "" });
			}
			for (const expression of node.expressions) {
				collectClassLiterals(expression, out);
			}
			return;
		case "JSXExpressionContainer":
		case "ParenthesizedExpression":
		case "TSAsExpression":
		case "TSSatisfiesExpression":
			collectClassLiterals(node.expression, out);
			return;
		case "ConditionalExpression":
			collectClassLiterals(node.consequent, out);
			collectClassLiterals(node.alternate, out);
			return;
		case "LogicalExpression":
			if (node.operator !== "&&") {
				collectClassLiterals(node.left, out);
			}
			collectClassLiterals(node.right, out);
			return;
		case "ArrayExpression":
			for (const element of node.elements) {
				collectClassLiterals(element, out);
			}
			return;
		case "CallExpression":
			if (isClassCall(node)) {
				for (const argument of node.arguments) {
					collectClassLiterals(argument, out);
				}
			}
			return;
		case "ObjectExpression":
			for (const property of node.properties) {
				if (property.type !== "Property") {
					continue;
				}
				if (!property.computed && property.key.type === "Identifier") {
					out.push({ node: property.key, text: property.key.name });
				} else if (!property.computed) {
					collectClassLiterals(property.key, out);
				}
				// Why values too: `cva` and `tv` nest class lists as values of variant maps.
				collectClassLiterals(property.value, out);
			}
			return;
		default:
			return;
	}
}

/** Whether a call sits inside a class attribute or another class call, whose visit already reads it. */
function isInsideClassPosition(node: CallExpressionNode): boolean {
	for (let current: AstNode | null = node.parent; current != null; current = current.parent) {
		if (current.type === "JSXAttribute") {
			return isClassAttribute(current);
		}
		if (current.type === "CallExpression" && isClassCall(current)) {
			return true;
		}
	}
	return false;
}

function report(context: RuleContext, options: Options, literals: readonly ClassLiteral[]): void {
	const entries = literals.flatMap(({ node, text }) =>
		text
			.split(/\s+/)
			.filter((className) => className !== "" && !options.allow.has(className))
			.map((className) => ({ node, className })),
	);
	if (entries.length === 0) {
		return;
	}
	const verdicts = checkClasses(
		path.resolve(context.cwd, options.cssEntry),
		entries.map(({ className }) => className),
	);
	for (const [index, { node, className }] of entries.entries()) {
		const verdict = verdicts[index];
		if (verdict === "empty") {
			context.report({
				node,
				message: `\`${className}\` generates no CSS in this Tailwind theme, so it does nothing. Use a class the theme defines. If it is a marker class, such as a test hook, add it to the rule's \`allow\` list.`,
			});
		} else if (verdict === "unknown-variant") {
			context.report({
				node,
				message: `\`${className}\` has a variant this Tailwind theme does not define, so it does nothing. Use a variant the theme defines.`,
			});
		}
	}
}

/**
 * Reports a Tailwind class that generates no CSS, such as `bg-gray-150` or `w-21.4`, and a
 * utility whose variant the theme does not define. Tailwind gives no build error for either.
 *
 * The rule loads the app's real theme from `cssEntry`, so a token the theme adds counts, and a
 * class that a plain CSS rule in the entry's stylesheets defines passes. It reads `className`,
 * `class`, and `*ClassName` attributes, and the arguments of `cx`, `cn`, `clsx`, `cva`, `tv`,
 * `twMerge`, `twJoin`, and `classNames`. It skips test files.
 *
 * Options: `{ cssEntry: string; allow?: string[] }`. `cssEntry` is the CSS file that imports
 * Tailwind, relative to the oxlint working directory. `allow` lists marker classes that hold no
 * style, such as `group/card`.
 *
 * @example
 * // ❌
 * <div className="bg-gray-150" />
 * // ✅
 * <div className="bg-gray-100" />
 */
export const tailwindNoEmptyClass: Rule = {
	meta: {
		schema: [
			{
				type: "object",
				properties: {
					cssEntry: { type: "string" },
					allow: { type: "array", items: { type: "string" } },
				},
				required: ["cssEntry"],
				additionalProperties: false,
			},
		],
	},
	create(context) {
		const options = readOptions(context.options);
		if (options == null || TEST_FILE.test(context.physicalFilename)) {
			return {};
		}
		return {
			JSXAttribute(node) {
				if (isClassAttribute(node)) {
					const literals: ClassLiteral[] = [];
					collectClassLiterals(node.value, literals);
					report(context, options, literals);
				}
			},
			CallExpression(node) {
				if (isClassCall(node) && !isInsideClassPosition(node)) {
					const literals: ClassLiteral[] = [];
					collectClassLiterals(node, literals);
					report(context, options, literals);
				}
			},
		};
	},
};
