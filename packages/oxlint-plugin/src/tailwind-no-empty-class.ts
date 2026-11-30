import path from "node:path";
import { checkClasses } from "./tailwind-design-system.ts";
import type {
	AstNode,
	CallExpressionNode,
	JsxAttributeNode,
	PropertyNode,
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

/** Calls whose object keys are configuration and variant names, not classes. */
const RECIPE_FUNCTIONS = new Set(["cva", "tv"]);

/** Whether a call's object keys are classes: `cx({ "p-4": on })` but not `cva(…, { variants })`. */
type KeyMode = "classes" | "data";

/** A string in a class position, and the node the report underlines. */
type ClassLiteral = { node: ReportTarget; text: string };

/**
 * The text of a template quasi without a token that runs into an interpolation, such as `bg-gray`
 * in `` `bg-gray${shade}` ``. That token is part of a class the code builds at runtime.
 */
function wholeTokens(
	text: string,
	{ afterExpression, beforeExpression }: { afterExpression: boolean; beforeExpression: boolean },
): string {
	let start = 0;
	let end = text.length;
	if (afterExpression && /^\S/.test(text)) {
		const space = text.search(/\s/);
		start = space === -1 ? text.length : space;
	}
	if (beforeExpression && /\S$/.test(text)) {
		end = Math.max(start, text.search(/\s\S*$/));
	}
	return text.slice(start, end);
}

/** The name a call reads: `cx` for `cx(…)` and `utils.cx(…)`. */
function calleeName(node: CallExpressionNode): string | undefined {
	const { callee } = node;
	if (callee.type === "Identifier") {
		return callee.name;
	}
	return callee.type === "MemberExpression" && callee.property.type === "Identifier"
		? callee.property.name
		: undefined;
}

/** Whether a call is to a class function such as `cx` or `cn`, or a member call such as `utils.cn`. */
function isClassCall(node: CallExpressionNode): boolean {
	return CLASS_FUNCTIONS.has(calleeName(node) ?? "");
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
function collectClassLiterals(
	node: AstNode | null | undefined,
	out: ClassLiteral[],
	keys: KeyMode = "classes",
): void {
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
			for (const [index, quasi] of node.quasis.entries()) {
				out.push({
					node: quasi,
					text: wholeTokens(quasi.value.cooked ?? "", {
						afterExpression: index > 0,
						beforeExpression: index < node.quasis.length - 1,
					}),
				});
			}
			for (const expression of node.expressions) {
				collectClassLiterals(expression, out, keys);
			}
			return;
		case "JSXExpressionContainer":
		case "ParenthesizedExpression":
		case "TSAsExpression":
		case "TSSatisfiesExpression":
			collectClassLiterals(node.expression, out, keys);
			return;
		case "ConditionalExpression":
			collectClassLiterals(node.consequent, out, keys);
			collectClassLiterals(node.alternate, out, keys);
			return;
		case "LogicalExpression":
			if (node.operator !== "&&") {
				collectClassLiterals(node.left, out, keys);
			}
			collectClassLiterals(node.right, out, keys);
			return;
		case "ArrayExpression":
			for (const element of node.elements) {
				collectClassLiterals(element, out, keys);
			}
			return;
		case "CallExpression":
			if (isClassCall(node)) {
				const mode = RECIPE_FUNCTIONS.has(calleeName(node) ?? "") ? "data" : "classes";
				for (const argument of node.arguments) {
					collectClassLiterals(argument, out, mode);
				}
			}
			return;
		case "ObjectExpression":
			for (const property of node.properties) {
				if (property.type !== "Property") {
					continue;
				}
				if (keys === "classes" && !property.computed && property.key.type === "Identifier") {
					out.push({ node: property.key, text: property.key.name });
				} else if (keys === "classes" && !property.computed) {
					collectClassLiterals(property.key, out, keys);
				}
				// Why values too: `cva` and `tv` nest class lists as values of variant maps.
				collectRecipeValue(property, out, keys);
			}
			return;
		default:
			return;
	}
}

/** The name of a non-computed property key, or `undefined`. */
function keyName(property: PropertyNode): string | undefined {
	if (property.computed) {
		return undefined;
	}
	if (property.key.type === "Identifier") {
		return property.key.name;
	}
	return property.key.type === "Literal" && typeof property.key.value === "string"
		? property.key.value
		: undefined;
}

/**
 * Reads a recipe property value as a class list. In a class call such as `cx`, a value is a
 * condition, so the walk reads only the key. In a recipe, `defaultVariants` holds option names, and
 * a `compoundVariants` entry holds classes only under `class` or `className`.
 */
function collectRecipeValue(property: PropertyNode, out: ClassLiteral[], keys: KeyMode): void {
	const name = keyName(property);
	// Why skip it: in `cx({ "p-4": isOn })` the value is a condition, not a class.
	if (keys === "classes") {
		return;
	}
	if (name === "compoundVariants" && property.value.type === "ArrayExpression") {
		for (const entry of property.value.elements) {
			if (entry?.type !== "ObjectExpression") {
				continue;
			}
			for (const item of entry.properties) {
				if (item.type === "Property" && ["class", "className"].includes(keyName(item) ?? "")) {
					collectClassLiterals(item.value, out, keys);
				}
			}
		}
	} else if (name !== "defaultVariants") {
		collectClassLiterals(property.value, out, keys);
	}
}

/**
 * Whether the collector of an outer class attribute or class call reaches this call. It walks up
 * only through the positions the collector reads, so a call under another function, a comparison,
 * or the left side of `&&` is checked on its own visit.
 */
function isInsideClassPosition(node: CallExpressionNode): boolean {
	let child: AstNode = node;
	let throughValue = false;
	for (let current: AstNode | null = node.parent; current != null; current = current.parent) {
		switch (current.type) {
			case "JSXAttribute":
				return isClassAttribute(current);
			case "CallExpression":
				// Why the recipe check: only `cva` and `tv` read an object value as classes.
				return (
					isClassCall(current) && (!throughValue || RECIPE_FUNCTIONS.has(calleeName(current) ?? ""))
				);
			case "ConditionalExpression":
				if (child === current.test) {
					return false;
				}
				break;
			case "LogicalExpression":
				if (current.operator === "&&" && child === current.left) {
					return false;
				}
				break;
			case "Property":
				if (current.computed && child === current.key) {
					return false;
				}
				if (child === current.value) {
					throughValue = true;
				}
				break;
			case "TemplateLiteral":
			case "JSXExpressionContainer":
			case "ParenthesizedExpression":
			case "TSAsExpression":
			case "TSSatisfiesExpression":
			case "ArrayExpression":
			case "ObjectExpression":
				break;
			default:
				return false;
		}
		child = current;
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
