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
			code: "<kbd>K</kbd>",
			errors: [raw(`\`Kbd\` from \`@ngrok/mantle/kbd\` (${DOCS}/data-display/kbd)`, "kbd")],
		},
	],
});
