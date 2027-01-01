import { jsxNoConditionalBeforeText } from "./jsx-no-conditional-before-text.ts";
import { jsxNoConditionalTextWithSiblings } from "./jsx-no-conditional-text-with-siblings.ts";
import { jsxRequireTranslateNo } from "./jsx-require-translate-no.ts";
import { mantleNoHandRolledDisclosure } from "./mantle-no-hand-rolled-disclosure.ts";
import { mantleNoButtonAnchor } from "./mantle-no-button-anchor.ts";
import { mantleNoImportantOverride } from "./mantle-no-important-override.ts";
import { mantleNoNestedDialog } from "./mantle-no-nested-dialog.ts";
import { mantleNoOffGridSpacing } from "./mantle-no-off-grid-spacing.ts";
import { mantleNoPressedSingleSelect } from "./mantle-no-pressed-single-select.ts";
import { mantleNoTransitionAll } from "./mantle-no-transition-all.ts";
import { mantleNoVagueDestructiveLabel } from "./mantle-no-vague-destructive-label.ts";
import { mantlePreferControl } from "./mantle-prefer-control.ts";
import { mantlePreferIconButton } from "./mantle-prefer-icon-button.ts";
import { mantlePreferIconProp } from "./mantle-prefer-icon-prop.ts";
import { mantlePreferPart } from "./mantle-prefer-part.ts";
import { mantlePreferVisibleOptions } from "./mantle-prefer-visible-options.ts";
import { mantleRequireControlLabel } from "./mantle-require-control-label.ts";
import { mantleRequireFocusableTooltipTrigger } from "./mantle-require-focusable-tooltip-trigger.ts";
import { type MantleRuleId, ruleDocsUrl } from "./mantle-checks.ts";
import { tailwindNoEmptyClass } from "./tailwind-no-empty-class.ts";
import type { Rule, RuleContext } from "./types.ts";

/**
 * Sets a rule's docs URL and adds it to the end of each message the rule reports. Why each
 * message: oxlint prints no `meta.docs.url`, and a wrapper here keeps a new rule from shipping
 * without the link.
 */
function withDocs(id: string, rule: Rule): Rule {
	const url = ruleDocsUrl(id);
	const linked = (message: string) => `${message} Docs: ${url}`;
	const messages = rule.meta?.messages;
	return {
		...rule,
		meta: {
			...rule.meta,
			docs: { ...rule.meta?.docs, url },
			...(messages == null
				? {}
				: {
						messages: Object.fromEntries(
							Object.entries(messages).map(([key, message]) => [key, linked(message)]),
						),
					}),
		},
		create(context) {
			const report: RuleContext["report"] = (descriptor) =>
				context.report(
					"message" in descriptor && typeof descriptor.message === "string"
						? { ...descriptor, message: linked(descriptor.message) }
						: descriptor,
				);
			// Why a child object: oxlint freezes `context.report`, so neither an assignment nor a
			// proxy can replace it, and the child still reads every other member from `context`.
			// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: `Object.create` returns `any`.
			return rule.create(Object.create(context, { report: { value: report } }) as RuleContext);
		},
	};
}

/** The rules that the mantle MCP `check` tool runs too, under the same IDs. */
const mantleRules: Record<MantleRuleId, Rule> = {
	"mantle-no-hand-rolled-disclosure": mantleNoHandRolledDisclosure,
	"mantle-no-button-anchor": mantleNoButtonAnchor,
	"mantle-no-important-override": mantleNoImportantOverride,
	"mantle-no-nested-dialog": mantleNoNestedDialog,
	"mantle-no-off-grid-spacing": mantleNoOffGridSpacing,
	"mantle-no-pressed-single-select": mantleNoPressedSingleSelect,
	"mantle-no-transition-all": mantleNoTransitionAll,
	"mantle-no-vague-destructive-label": mantleNoVagueDestructiveLabel,
	"mantle-prefer-control": mantlePreferControl,
	"mantle-prefer-icon-button": mantlePreferIconButton,
	"mantle-prefer-icon-prop": mantlePreferIconProp,
	"mantle-prefer-part": mantlePreferPart,
	"mantle-prefer-visible-options": mantlePreferVisibleOptions,
	"mantle-require-control-label": mantleRequireControlLabel,
	"mantle-require-focusable-tooltip-trigger": mantleRequireFocusableTooltipTrigger,
};

const rules: Record<string, Rule> = {
	"jsx-no-conditional-before-text": jsxNoConditionalBeforeText,
	"jsx-no-conditional-text-with-siblings": jsxNoConditionalTextWithSiblings,
	"jsx-require-translate-no": jsxRequireTranslateNo,
	...mantleRules,
	"tailwind-no-empty-class": tailwindNoEmptyClass,
};

/**
 * ngrok's house oxlint rules, under the `ngrok` namespace.
 *
 * The `jsx-*` rules read a JSX tree for the shapes a browser translation engine turns into a
 * blank page. The mechanism, the update-by-update table of what breaks, and the rejected
 * alternatives are in `decisions/2026-08-04-translation-safe-label-wrappers.md` in the mantle
 * repo. `docs/browser-translation.md` states the rules the code follows.
 *
 * `tailwind-no-empty-class` reports a Tailwind class that generates no CSS. The `mantle-*` rules
 * report code that rebuilds or overrides a part of `@ngrok/mantle`. Each message ends with a link to
 * its rule on https://mantle.ngrok.com/lint-rules.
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
	rules: Object.fromEntries(Object.entries(rules).map(([id, rule]) => [id, withDocs(id, rule)])),
};

export default plugin;
