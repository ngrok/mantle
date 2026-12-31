import { mantlePreferVisibleOptions } from "./mantle-prefer-visible-options.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Select } from "@ngrok/mantle/select";
import { RegionItems } from "./region-items";
`;

const TRIGGER = "<Select.Trigger><Select.Value /></Select.Trigger>";

function items(count: number) {
	return Array.from(
		{ length: count },
		(_, index) => `<Select.Item value="v${index}">V${index}</Select.Item>`,
	).join("");
}

function few(count: number) {
	return {
		message: `This \`Select\` has ${count} fixed options. When a few options fit, show them all: use \`RadioGroup\` from \`@ngrok/mantle/radio-group\` in a form, or \`SegmentedControl\` from \`@ngrok/mantle/segmented-control\` to switch a view or a mode. Keep \`Select\` when the row has no room for them.`,
	};
}

ruleTester.run("mantle-prefer-visible-options", mantlePreferVisibleOptions, {
	valid: [
		`${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(4)}</Select.Content></Select.Root>`,
		`${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(1)}</Select.Content></Select.Root>`,
		// Options from an expression can grow.
		`${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(2)}{extra.map((item) => <Select.Item key={item} value={item}>{item}</Select.Item>)}</Select.Content></Select.Root>`,
		// A local component can render more options.
		`${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(2)}<RegionItems /></Select.Content></Select.Root>`,
		// A component under a lowercase namespace can render more options.
		`import * as regions from "./region-items";\n${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(2)}<regions.RegionItems /></Select.Content></Select.Root>`,
		// A `children` prop can hold more options.
		`${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(2)}<Select.Group children={more} /></Select.Content></Select.Root>`,
		// A Select that is not mantle's.
		`import { Select } from "./select";\n<Select.Root><Select.Content>${items(2)}</Select.Content></Select.Root>`,
	],
	invalid: [
		{
			code: `${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(2)}</Select.Content></Select.Root>`,
			errors: [few(2)],
		},
		// A nested Select owns its options, so only the inner one reports.
		{
			code: `${IMPORTS}<Select.Root>${TRIGGER}<Select.Content>${items(1)}<div><Select.Root><Select.Content>${items(2)}</Select.Content></Select.Root></div></Select.Content></Select.Root>`,
			errors: [few(2)],
		},
		// Groups and an expression in the trigger do not hide the fixed options.
		{
			code: `${IMPORTS}<Select.Root><Select.Trigger>{icon}</Select.Trigger><Select.Content><Select.Group><Select.Label>Range</Select.Label>${items(3)}</Select.Group></Select.Content></Select.Root>`,
			errors: [few(3)],
		},
	],
});
