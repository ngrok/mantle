import { jsxNoConditionalBeforeText } from "./jsx-no-conditional-before-text.ts";
import { jsxNoConditionalTextWithSiblings } from "./jsx-no-conditional-text-with-siblings.ts";
import { jsxRequireTranslateNo } from "./jsx-require-translate-no.ts";
import { mantleNoHandRolledDisclosure } from "./mantle-no-hand-rolled-disclosure.ts";
import { mantleNoImportantOverride } from "./mantle-no-important-override.ts";
import { mantlePreferControl } from "./mantle-prefer-control.ts";
import { mantlePreferIconButton } from "./mantle-prefer-icon-button.ts";
import { mantlePreferPart } from "./mantle-prefer-part.ts";
import { mantleRequireControlLabel } from "./mantle-require-control-label.ts";
import { tailwindNoEmptyClass } from "./tailwind-no-empty-class.ts";
import type { Rule } from "./types.ts";

/**
 * ngrok's house oxlint rules, under the `ngrok` namespace.
 *
 * The `jsx-*` rules read a JSX tree for the shapes a browser translation engine turns into a
 * blank page. The mechanism, the update-by-update table of what breaks, and the rejected
 * alternatives are in `decisions/2026-08-04-translation-safe-label-wrappers.md` in the mantle
 * repo. `docs/browser-translation.md` states the rules the code follows.
 *
 * `tailwind-no-empty-class` reports a Tailwind class that generates no CSS. The `mantle-*` rules
 * report code that rebuilds or overrides a part of `@ngrok/mantle`.
 *
 * @example
 * // .oxlintrc.json
 * {
 *   "jsPlugins": ["@ngrok/oxlint-plugin"],
 *   "rules": {
 *     "ngrok/jsx-no-conditional-before-text": "error",
 *     "ngrok/jsx-no-conditional-text-with-siblings": "error",
 *     "ngrok/jsx-require-translate-no": "error",
 *     "ngrok/tailwind-no-empty-class": ["error", { "cssEntry": "app/global.css" }]
 *   }
 * }
 */
const plugin: { meta: { name: string }; rules: Record<string, Rule> } = {
	meta: { name: "ngrok" },
	rules: {
		"jsx-no-conditional-before-text": jsxNoConditionalBeforeText,
		"jsx-no-conditional-text-with-siblings": jsxNoConditionalTextWithSiblings,
		"jsx-require-translate-no": jsxRequireTranslateNo,
		"mantle-no-hand-rolled-disclosure": mantleNoHandRolledDisclosure,
		"mantle-no-important-override": mantleNoImportantOverride,
		"mantle-prefer-control": mantlePreferControl,
		"mantle-prefer-icon-button": mantlePreferIconButton,
		"mantle-prefer-part": mantlePreferPart,
		"mantle-require-control-label": mantleRequireControlLabel,
		"tailwind-no-empty-class": tailwindNoEmptyClass,
	},
};

export default plugin;
