import plugin from "./index.ts";
import { ruleTester } from "./rule-tester.ts";

function ruleOf(id: string) {
	const rule = plugin.rules[id];
	if (rule == null) {
		throw new Error(`The plugin has no rule ${id}.`);
	}
	return rule;
}

const GAP = "If no mantle part fits, report the gap with the mantle MCP `report_gap` tool.";

ruleTester.run("mantle-prefer-control", ruleOf("mantle-prefer-control"), {
	valid: ["<Input />"],
	invalid: [
		{
			code: "<textarea />",
			errors: [
				{
					message: `Use \`TextArea\` from \`@ngrok/mantle/text-area\` instead of a raw \`<textarea>\`. ${GAP} Docs: https://mantle.ngrok.com/lint-rules#mantle-prefer-control`,
				},
			],
		},
	],
});

// A rule that reports through `messageId` gets the link too.
ruleTester.run("jsx-require-translate-no", ruleOf("jsx-require-translate-no"), {
	valid: ['<kbd translate="no">K</kbd>'],
	invalid: [
		{
			code: "<kbd>K</kbd>",
			errors: [
				{
					message:
						'`<kbd>` holds a string a reader copies or retypes, and a translated one is wrong. Set `translate="no"` on it. When the element can never hold prose, also omit `translate` from its props type and stamp the attribute after the props spread. Docs: https://mantle.ngrok.com/lint-rules#jsx-require-translate-no',
				},
			],
		},
	],
});
