import { mantlePreferControl } from "./mantle-prefer-control.ts";
import { ruleTester } from "./rule-tester.ts";

const GAP = "If no mantle part fits, report the gap with the mantle MCP `report_gap` tool.";

function rawControl(part: string, tag: string) {
	return { message: `Use ${part} instead of a raw \`<${tag}>\`. ${GAP}` };
}

ruleTester.run("mantle-prefer-control", mantlePreferControl, {
	valid: [
		"<Input value={name} onChange={onChange} />",
		// No person sees these inputs.
		'<input type="hidden" name="intent" value="decline" />',
		'<input ref={pickerRef} type="file" hidden />',
		'<input className="hidden" />',
		// A spam honeypot.
		'<input aria-hidden="true" className="sr-only" tabIndex={-1} name="website" />',
		// A directory can allow an element.
		{ code: "<table />", options: [{ allow: ["table"] }] },
		// A member name is a component, not a DOM element.
		"<Form.input />",
	],
	invalid: [
		{
			code: "<textarea />",
			errors: [rawControl("`TextArea` from `@ngrok/mantle/text-area`", "textarea")],
		},
		{ code: "<input />", errors: [rawControl("`Input` from `@ngrok/mantle/input`", "input")] },
		{
			code: '<input type="checkbox" />',
			errors: [rawControl("`Checkbox` from `@ngrok/mantle/checkbox`", "input")],
		},
		// A ternary that can render a visible radio.
		{
			code: '<input type={on ? "hidden" : "radio"} />',
			errors: [rawControl("`RadioGroup` from `@ngrok/mantle/radio-group`", "input")],
		},
		// A value from an expression can be off, so it does not count as hidden.
		{
			code: "<input aria-hidden={isHidden} />",
			errors: [rawControl("`Input` from `@ngrok/mantle/input`", "input")],
		},
		// A branch the code does not show can be a visible input.
		{
			code: '<input type={isHidden ? "hidden" : inputType} />',
			errors: [rawControl("`Input` from `@ngrok/mantle/input`", "input")],
		},
		{ code: "<select />", errors: [rawControl("`Select` from `@ngrok/mantle/select`", "select")] },
	],
});
