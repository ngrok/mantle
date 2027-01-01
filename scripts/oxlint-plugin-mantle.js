// Custom oxlint rules for the conventions that no built-in rule checks.
// Each rule names the doc section it enforces, so the message can point there.
// Why one file per rule under oxlint-rules/: the rules ported from the frontend repo stay diffable against their source.

/** @import { AstNode, CallExpressionNode, Rule } from "../packages/oxlint-plugin/src/types.ts" */

import dataAttributeContract from "./oxlint-rules/data-attribute-contract.js";
import descriptiveNames from "./oxlint-rules/descriptive-names.js";
import floatOrigin from "./oxlint-rules/float-origin.js";
import imgDimensions from "./oxlint-rules/img-dimensions.js";
import motionCurve from "./oxlint-rules/motion-curve.js";
import multilineExports from "./oxlint-rules/multiline-exports.js";
import noBarrelImports from "./oxlint-rules/no-barrel-imports.js";
import noBooleanPositionalParam from "./oxlint-rules/no-boolean-positional-param.js";
import noClassnameConstruction from "./oxlint-rules/no-classname-construction.js";
import noClsxClassnames from "./oxlint-rules/no-clsx-classnames.js";
import noEmDashComment from "./oxlint-rules/no-em-dash-comment.js";
import noHeadlessComponentImport from "./oxlint-rules/no-headless-component-import.js";
import noLayoutTransition from "./oxlint-rules/no-layout-transition.js";
import noReactHooksSuppression from "./oxlint-rules/no-react-hooks-suppression.js";
import noServerPartIdentity from "./oxlint-rules/no-server-part-identity.js";
import noStructuralCombinator from "./oxlint-rules/no-structural-combinator.js";
import noUnanchoredChildVariant from "./oxlint-rules/no-unanchored-child-variant.js";
import preferCanUseDom from "./oxlint-rules/prefer-can-use-dom.js";
import preferTypeAlias from "./oxlint-rules/prefer-type-alias.js";
import propVocabulary from "./oxlint-rules/prop-vocabulary.js";
import requireSuppressionReason from "./oxlint-rules/require-suppression-reason.js";
import testAssertions from "./oxlint-rules/test-assertions.js";

/**
 * Whether a node is the literal `null`.
 * @param {AstNode | null | undefined} node
 * @returns {boolean}
 */
function isNullLiteral(node) {
	return node != null && node.type === "Literal" && node.raw === "null";
}

/**
 * The name of a member property or a plain identifier, or `null` for a computed key.
 * @param {AstNode | null | undefined} node
 * @returns {string | null}
 */
function propertyName(node) {
	if (node == null) {
		return null;
	}
	if (node.type === "Identifier") {
		return node.name;
	}
	if (node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier") {
		return node.property.name;
	}
	return null;
}

/**
 * Read a matcher chain such as `expect(x).not.toHaveClass("a")`.
 * Returns the `expect` argument, whether `.not` sits in the chain, and the matcher name.
 * @param {CallExpressionNode} node
 */
function readMatcherCall(node) {
	if (node.callee.type !== "MemberExpression" || node.callee.computed) {
		return null;
	}
	const matcher = node.callee.property.name;
	let object = node.callee.object;
	let negated = false;
	if (object.type === "MemberExpression" && !object.computed && object.property.name === "not") {
		negated = true;
		object = object.object;
	}
	if (object.type !== "CallExpression" || propertyName(object.callee) !== "expect") {
		return null;
	}
	return { subject: object.arguments[0], negated, matcher };
}

/**
 * Whether a timer callback is the promise resolver, or a function that calls it: `resolve` or `() => resolve()`.
 * @param {AstNode | null | undefined} callback
 * @param {string} resolveName
 * @returns {boolean}
 */
function isResolveCallback(callback, resolveName) {
	if (callback == null) {
		return false;
	}
	if (callback.type === "Identifier") {
		return callback.name === resolveName;
	}
	// Why the parameter check: a callback parameter with the resolver's name shadows the resolver.
	if (
		(callback.type !== "FunctionExpression" && callback.type !== "ArrowFunctionExpression") ||
		callback.params.some((param) => param.type === "Identifier" && param.name === resolveName)
	) {
		return false;
	}
	const { body } = callback;
	if (body == null) {
		return false;
	}
	const statements = body.type === "BlockStatement" ? body.body : [body];
	return statements.some((statement) => {
		const expression = statement.type === "ExpressionStatement" ? statement.expression : statement;
		return expression.type === "CallExpression" && propertyName(expression.callee) === resolveName;
	});
}

/** @type {Rule} */
const noJsxNullTernary = {
	meta: {
		type: "suggestion",
		docs: { description: "Render conditional JSX with `&&`, not a ternary with a `null` arm." },
		messages: {
			nullArm:
				"Write `{condition && <Thing />}` instead of a ternary with a `null` arm. Guard a non-boolean condition first (CONVENTIONS.md § Readability & Maintainability).",
		},
	},
	create(context) {
		return {
			ConditionalExpression(node) {
				const container = node.parent;
				const isChild =
					container?.type === "JSXExpressionContainer" && container.parent?.type !== "JSXAttribute";
				if (isChild && (isNullLiteral(node.consequent) || isNullLiteral(node.alternate))) {
					context.report({ node, messageId: "nullArm" });
				}
			},
		};
	},
};

/** @type {Rule} */
const noSleepInTests = {
	meta: {
		type: "problem",
		docs: { description: "Never wait for a fixed time in a test." },
		messages: {
			sleep:
				"A `setTimeout` sleep is a race, not a wait. Use `waitFor`, `findBy*`, or `expect.poll` on the state you need (docs/testing.md § Determinism).",
		},
	},
	create(context) {
		return {
			NewExpression(node) {
				if (node.callee.type !== "Identifier" || node.callee.name !== "Promise") {
					return;
				}
				const executor = node.arguments[0];
				if (
					executor?.type !== "FunctionExpression" &&
					executor?.type !== "ArrowFunctionExpression"
				) {
					return;
				}
				const resolve = executor.params[0];
				const executorBody = executor.body;
				if (resolve?.type !== "Identifier" || executorBody == null) {
					return;
				}
				const body = executorBody.type === "BlockStatement" ? executorBody.body : [executorBody];
				const callsSetTimeoutWithResolve = body.some((statement) => {
					const expression =
						statement.type === "ExpressionStatement" ? statement.expression : statement;
					return (
						expression.type === "CallExpression" &&
						propertyName(expression.callee) === "setTimeout" &&
						isResolveCallback(expression.arguments[0], resolve.name)
					);
				});
				if (callsSetTimeoutWithResolve) {
					context.report({ node, messageId: "sleep" });
				}
			},
		};
	},
};

const presenceMatchers = new Set(["toBeDefined", "toBeTruthy"]);

/** @type {Rule} */
const noPresenceMatcherOnGetBy = {
	meta: {
		type: "problem",
		docs: { description: "Never wrap a `getBy*` query in a presence matcher." },
		messages: {
			presence:
				"`getBy*` already throws when it finds nothing, so this matcher adds no coverage. Use `toBeInTheDocument()` or assert a value (docs/testing.md § The bar).",
		},
	},
	create(context) {
		return {
			CallExpression(node) {
				const call = readMatcherCall(node);
				if (call == null || call.subject?.type !== "CallExpression") {
					return;
				}
				const isGetBy = propertyName(call.subject.callee)?.startsWith("getBy") === true;
				const isPresence =
					(!call.negated && presenceMatchers.has(call.matcher)) ||
					(call.negated && call.matcher === "toBeNull");
				if (isGetBy && isPresence) {
					context.report({ node, messageId: "presence" });
				}
			},
		};
	},
};

/** @type {Rule} */
const noBareToHaveBeenCalled = {
	meta: {
		type: "problem",
		docs: { description: "Assert a spy's call count and arguments, not only that it ran." },
		messages: {
			bare: "A bare `toHaveBeenCalled()` cannot see a call count. Use `toHaveBeenCalledTimes(n)` with `toHaveBeenLastCalledWith(…)` (docs/testing.md § The bar).",
		},
	},
	create(context) {
		return {
			CallExpression(node) {
				const call = readMatcherCall(node);
				if (call != null && !call.negated && call.matcher === "toHaveBeenCalled") {
					context.report({ node, messageId: "bare" });
				}
			},
		};
	},
};

/** @type {Rule} */
const noAbsentClassAssertion = {
	meta: {
		type: "problem",
		docs: { description: "Never assert that a class is absent." },
		messages: {
			absent:
				"`not.toHaveClass` passes when the regression comes back under another class or an inline style. Assert the data attribute or the behavior the class implements (docs/testing.md § Assert behavior, not styling internals).",
		},
	},
	create(context) {
		return {
			CallExpression(node) {
				const call = readMatcherCall(node);
				if (call != null && call.negated && call.matcher === "toHaveClass") {
					context.report({ node, messageId: "absent" });
				}
			},
		};
	},
};

/** @type {Rule} */
const noDisplayName = {
	meta: {
		type: "problem",
		docs: { description: "Never set `displayName`; React DevTools reads the function name." },
		messages: { displayName: "Remove the `displayName` assignment (COMPONENT_SPEC.md §1.7)." },
	},
	create(context) {
		return {
			AssignmentExpression(node) {
				if (propertyName(node.left) === "displayName" && node.left.type === "MemberExpression") {
					context.report({ node, messageId: "displayName" });
				}
			},
		};
	},
};

/**
 * Whether a name is PascalCase, such as `DropdownMenu`, and not UPPER_SNAKE_CASE.
 * @param {string} name
 */
const isPascalCase = (name) => /^[A-Z][a-z0-9]/.test(name);

/** @type {Rule} */
const noNamespaceObject = {
	meta: {
		type: "problem",
		docs: {
			description: "Ship a compound component namespace as a module namespace, not an object.",
		},
		messages: {
			namespaceObject:
				"Export the parts from `<name>-parts.ts`, and alias its namespace import in `index.ts`. Bundlers keep every property of an object (COMPONENT_SPEC.md §3.4).",
		},
	},
	create(context) {
		return {
			VariableDeclarator(node) {
				const init = node.init?.type === "TSAsExpression" ? node.init.expression : node.init;
				const statement =
					node.parent.parent?.type === "ExportNamedDeclaration" ? node.parent.parent : node.parent;
				if (
					statement.parent?.type !== "Program" ||
					node.id.type !== "Identifier" ||
					!isPascalCase(node.id.name) ||
					init?.type !== "ObjectExpression" ||
					init.properties.length === 0
				) {
					return;
				}
				const allParts = init.properties.every(
					(property) =>
						property.type === "Property" &&
						!property.computed &&
						property.key.type === "Identifier" &&
						isPascalCase(property.key.name) &&
						(property.value.type === "Identifier" || property.value.type === "MemberExpression"),
				);
				if (allParts) {
					context.report({ node, messageId: "namespaceObject" });
				}
			},
		};
	},
};

/** @type {Rule} */
const noDefaultExport = {
	meta: {
		type: "problem",
		docs: { description: "Use named exports in packages." },
		messages: { defaultExport: "Use a named export (CONVENTIONS.md § Files & Modules)." },
	},
	create(context) {
		return {
			ExportDefaultDeclaration(node) {
				// Why: an ambient `declare module "*.css"` block must use a default export to model the import.
				if (node.parent?.type === "TSModuleBlock") {
					return;
				}
				context.report({ node, messageId: "defaultExport" });
			},
		};
	},
};

export default {
	meta: { name: "mantle" },
	rules: {
		"no-absent-class-assertion": noAbsentClassAssertion,
		"no-bare-to-have-been-called": noBareToHaveBeenCalled,
		"no-default-export": noDefaultExport,
		"no-display-name": noDisplayName,
		"no-jsx-null-ternary": noJsxNullTernary,
		"no-namespace-object": noNamespaceObject,
		"no-presence-matcher-on-get-by": noPresenceMatcherOnGetBy,
		"no-sleep-in-tests": noSleepInTests,
		...dataAttributeContract.rules,
		...descriptiveNames.rules,
		...floatOrigin.rules,
		...imgDimensions.rules,
		...motionCurve.rules,
		...multilineExports.rules,
		...noBarrelImports.rules,
		...noBooleanPositionalParam.rules,
		...noClassnameConstruction.rules,
		...noClsxClassnames.rules,
		...noEmDashComment.rules,
		...noHeadlessComponentImport.rules,
		...noLayoutTransition.rules,
		...noReactHooksSuppression.rules,
		...noStructuralCombinator.rules,
		...noUnanchoredChildVariant.rules,
		...preferCanUseDom.rules,
		...noServerPartIdentity.rules,
		...preferTypeAlias.rules,
		...propVocabulary.rules,
		...requireSuppressionReason.rules,
		...testAssertions.rules,
	},
};
