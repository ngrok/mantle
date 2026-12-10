/**
 * Requires each `tiny-invariant` message to be dev-only:
 * `invariant(ok, IS_DEV ? message : undefined)`. A consumer's production
 * build folds the guard to `undefined` and drops the message. A bare message
 * stays in every production bundle, because the library only skips the
 * formatting, not the string at the call site.
 *
 * @example
 * // ❌ Incorrect
 * invariant(ok, "Button needs a single child.");
 *
 * // ✅ Correct
 * import { IS_DEV } from "../../utils/dev.js";
 * invariant(ok, IS_DEV ? "Button needs a single child." : undefined);
 */

/** Whether `node` is `IS_DEV ? <message> : undefined`. */
function isDevOnly(node) {
	return (
		node.type === "ConditionalExpression" &&
		node.test.type === "Identifier" &&
		node.test.name === "IS_DEV" &&
		node.alternate.type === "Identifier" &&
		node.alternate.name === "undefined"
	);
}

const invariantDevMessage = {
	meta: {},
	create(context) {
		// Why the local name: a module can import the default under another name, such as `assert`.
		const names = new Set();
		return {
			ImportDeclaration(node) {
				if (node.source.value !== "tiny-invariant") {
					return;
				}
				for (const specifier of node.specifiers) {
					names.add(specifier.local.name);
				}
			},
			CallExpression(node) {
				const message = node.arguments[1];
				if (
					message == null ||
					node.callee.type !== "Identifier" ||
					!names.has(node.callee.name) ||
					isDevOnly(message)
				) {
					return;
				}
				context.report({
					message:
						"Guard the invariant message with `IS_DEV ? message : undefined` (from `utils/dev.js`), so production builds drop it.",
					node: message,
				});
			},
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"invariant-dev-message": invariantDevMessage,
	},
};

export default plugin;
