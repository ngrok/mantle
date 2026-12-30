/**
 * Forbids a module in `packages/mantle/src/behaviors`, `hooks`, or `utils` to import from
 * `packages/mantle/src/components`. A test file in those folders can import a component to
 * render it, so the rule skips test files.
 *
 * Why: the headless layers sit below the styled components. An import from `components/` can
 * put a styled module, its CSS classes, and its dependencies in each bundle that uses the hook.
 * Move the shared helper into `utils/`, and import it from there in both layers.
 *
 * @example
 * // ❌ Incorrect, in packages/mantle/src/hooks/use-focus-trap.tsx
 * import { findTabbableDescendants } from "../components/alert/tabbable-neighbors.js";
 *
 * // ✅ Correct
 * import { findTabbableDescendants } from "../utils/tabbable.js";
 */

import path from "node:path";

const HEADLESS_FILE = /^(.*\/packages\/mantle\/src)\/(?:behaviors|hooks|utils)\//;
const TEST_FILE = /\.test\.[jt]sx?$/;

const MESSAGE =
	"A headless module must not import from `components/`. Move the shared code into `utils/`, and import it from there.";

const noHeadlessComponentImport = {
	meta: {
		type: "problem",
		docs: { description: "Do not import from `components/` in behaviors, hooks, or utils." },
	},
	create(context) {
		const filename = path.resolve(context.filename).replaceAll("\\", "/");
		const match = HEADLESS_FILE.exec(filename);
		if (match == null || TEST_FILE.test(filename)) {
			return {};
		}
		const componentsDir = `${match[1]}/components/`;

		function check(node) {
			const source = node.source;
			if (source?.type !== "Literal" || typeof source.value !== "string") {
				return;
			}
			if (!source.value.startsWith(".")) {
				return;
			}
			const target = path
				.resolve(path.dirname(filename), source.value)
				.replaceAll("\\", "/")
				.concat("/");
			if (target.startsWith(componentsDir)) {
				context.report({ message: MESSAGE, node: source });
			}
		}

		return {
			ImportDeclaration: check,
			ImportExpression: check,
			ExportAllDeclaration: check,
			ExportNamedDeclaration: check,
		};
	},
};

const plugin = {
	meta: { name: "mantle" },
	rules: {
		"no-headless-component-import": noHeadlessComponentImport,
	},
};

export default plugin;
