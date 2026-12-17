import { mantleRequireControlLabel } from "./mantle-require-control-label.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Field } from "@ngrok/mantle/field";
import { Input, InputCapture } from "@ngrok/mantle/input";
import { Label } from "@ngrok/mantle/label";
import { Select } from "@ngrok/mantle/select";
import { TextArea } from "@ngrok/mantle/text-area";
import { QuestionItem } from "./question-item";
`;

function error(label: string) {
	return {
		message: `\`${label}\` has no label. A placeholder is not a label: it disappears once the user types. Wrap the control in \`Field.Item\` with \`Field.Label\` and \`Field.Control\` from \`@ngrok/mantle/field\` (https://mantle.ngrok.com/components/forms/field). When the layout has no room for a visible label, give \`Field.Label\` the \`sr-only\` class, or set \`aria-label\`.`,
	};
}

ruleTester.run("mantle-require-control-label", mantleRequireControlLabel, {
	valid: [
		`${IMPORTS}<Input aria-label="Search" />`,
		// An id lets a \`<label htmlFor>\` elsewhere name it.
		`${IMPORTS}<><Label htmlFor="name">Name</Label><Input id="name" /></>`,
		`${IMPORTS}<Field.Item name="n"><Field.Label>Name</Field.Label><Field.Control><Input /></Field.Control></Field.Item>`,
		`${IMPORTS}<Label>Notes<TextArea /></Label>`,
		`${IMPORTS}<label>Notes<TextArea /></label>`,
		// A spread can carry a name.
		`${IMPORTS}<Input {...props} />`,
		// A named Select.Root passes its id to the trigger.
		`${IMPORTS}<Select.Root id="region"><Select.Trigger><Select.Value /></Select.Trigger></Select.Root>`,
		// A trigger with its own text names itself.
		`${IMPORTS}<Select.Trigger><span className="sr-only">Region</span><Select.Value /></Select.Trigger>`,
		// A named Input passes its name to its capture.
		`${IMPORTS}<Input aria-label="Search"><InputCapture /></Input>`,
		// A capture outside an Input in this file takes its props from the Input that renders it.
		`${IMPORTS}const children = <><InputCapture /></>;`,
		// A component from another module can wrap its children in a label.
		`${IMPORTS}<QuestionItem question={q}><TextArea /></QuestionItem>`,
		// No mantle import: an Input from another module is not mantle's.
		`import { Input } from "./input";\n<Input />`,
	],
	invalid: [
		{ code: `${IMPORTS}<Input placeholder="Header name" />`, errors: [error("Input")] },
		{ code: `${IMPORTS}<TextArea placeholder="Body" />`, errors: [error("TextArea")] },
		{
			code: `${IMPORTS}<Select.Root><Select.Trigger><Select.Value placeholder="Method" /></Select.Trigger></Select.Root>`,
			errors: [error("Select.Trigger")],
		},
		{
			code: `${IMPORTS}<Input><InputCapture placeholder="Filter" /></Input>`,
			errors: [error("InputCapture")],
		},
		// A host element does not name the control.
		{ code: `${IMPORTS}<div><Input /></div>`, errors: [error("Input")] },
		{
			code: `import { Input as Text } from "@ngrok/mantle/input";\n<Text />`,
			errors: [error("Text")],
		},
	],
});
