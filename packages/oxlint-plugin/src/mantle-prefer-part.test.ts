import { mantlePreferPart } from "./mantle-prefer-part.ts";
import { ruleTester } from "./rule-tester.ts";

const GAP = "If no mantle part fits, report the gap with the mantle MCP `report_gap` tool.";
const DOCS = "https://mantle.ngrok.com/components";

function raw(part: string, tag: string) {
	return { message: `Use ${part} instead of a raw \`<${tag}>\`. ${GAP}` };
}

ruleTester.run("mantle-prefer-part", mantlePreferPart, {
	valid: [
		'<Separator className="my-4" />',
		'<Label htmlFor="name">Name</Label>',
		"<Details><Summary>More</Summary></Details>",
		// A member name is a component, not a DOM element.
		"<Form.label />",
		// Mantle docs teach a raw label as the asChild child of RadioGroup.ItemContent.
		'<RadioGroup.ItemContent asChild><label htmlFor="daily">Daily</label></RadioGroup.ItemContent>',
		{ code: '<hr className="my-4" />', options: [{ allow: ["hr"] }] },
		// An Object.prototype key is not a tag with a part.
		"<constructor />",
		// CodeBlock owns a <code> inside a <pre>.
		"<pre><code>npm install</code></pre>",
		// DescriptionList renders a bordered card, and a plain label list may not want one.
		"<dl><dt>Region</dt><dd>us</dd></dl>",
		// A mantle part with asChild styles its child, as TruncatedText does a <code>.
		'import { TruncatedText } from "@ngrok/mantle/truncated-text";\n<TruncatedText asChild value={id}><code /></TruncatedText>',
		'import { ClampedText } from "@ngrok/mantle/clamped-text";\n<ClampedText.Text asChild><code>{expression}</code></ClampedText.Text>',
		// A parameter with the same name in another function does not drop the import.
		'import { TruncatedText } from "@ngrok/mantle/truncated-text";\nfunction f(TruncatedText) { return TruncatedText; }\n<TruncatedText asChild value={id}><code /></TruncatedText>',
		{ code: "<p>Run <code>ngrok http 80</code></p>", options: [{ allow: ["code"] }] },
	],
	invalid: [
		{
			code: '<hr className="my-4" />',
			errors: [
				raw(
					`\`Separator\` from \`@ngrok/mantle/separator\` (${DOCS}/structure/separator), with \`semantic\` when it marks a real boundary`,
					"hr",
				),
			],
		},
		{
			code: "<details><summary>More</summary></details>",
			errors: [
				raw(
					`\`Details\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
					"details",
				),
				raw(
					`\`Summary\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
					"summary",
				),
			],
		},
		{
			code: "<p>Run <code>ngrok http 80</code></p>",
			errors: [raw(`\`Code\` from \`@ngrok/mantle/code\` (${DOCS}/data-display/code)`, "code")],
		},
		{
			// A component from another module with asChild does not style its child the mantle way.
			code: 'import { Slot } from "./slot";\n<Slot asChild><code>id</code></Slot>',
			errors: [raw(`\`Code\` from \`@ngrok/mantle/code\` (${DOCS}/data-display/code)`, "code")],
		},
		{
			// A trigger with asChild renders no text style, so its raw child still gets a report.
			code: 'import { Tooltip } from "@ngrok/mantle/tooltip";\n<Tooltip.Trigger asChild><kbd>K</kbd></Tooltip.Trigger>',
			errors: [raw(`\`Kbd\` from \`@ngrok/mantle/kbd\` (${DOCS}/data-display/kbd)`, "kbd")],
		},
		{
			code: "<kbd>K</kbd>",
			errors: [raw(`\`Kbd\` from \`@ngrok/mantle/kbd\` (${DOCS}/data-display/kbd)`, "kbd")],
		},
	],
});
