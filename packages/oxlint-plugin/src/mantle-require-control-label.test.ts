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
		message: `\`${label}\` has no label. A placeholder is not a label: it disappears once the user types. Wrap the control in \`Field.Control\` inside \`Field.Item\` with \`Field.Label\` from \`@ngrok/mantle/field\` (https://mantle.ngrok.com/components/forms/field). When the layout has no room for a visible label, give \`Field.Label\` the \`sr-only\` class, or set \`aria-label\`.`,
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
		// A Select.Root with an id passes it to the trigger.
		`${IMPORTS}<Select.Root id="region"><Select.Trigger><Select.Value /></Select.Trigger></Select.Root>`,
		// Field.Control gives a nested trigger its id through context.
		`${IMPORTS}<Field.Item name="r"><Field.Label>Region</Field.Label><Field.Control><Select.Root><Select.Trigger><Select.Value /></Select.Trigger></Select.Root></Field.Control></Field.Item>`,
		`${IMPORTS}<Select.Trigger aria-label="Region"><Select.Value /></Select.Trigger>`,
		// A shadowing parameter makes only its own use a local component.
		`${IMPORTS}function Custom(Input) { return <Input />; }`,
		// A named Input passes its name to its capture, also through a host wrapper.
		`${IMPORTS}<Input aria-label="Search"><InputCapture /></Input>`,
		`${IMPORTS}<Input aria-label="Search"><span className="contents"><InputCapture /></span></Input>`,
		// A named capture passed as the children prop names the input.
		`${IMPORTS}<Input children={<InputCapture aria-label="Query" />} />`,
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
		// Trigger text is the combobox's value, not its name.
		{
			code: `${IMPORTS}<Select.Root><Select.Trigger><span className="sr-only">Region</span><Select.Value /></Select.Trigger></Select.Root>`,
			errors: [error("Select.Trigger")],
		},
		// Select.Root forwards only its id to the trigger.
		{
			code: `${IMPORTS}<Select.Root aria-label="Region"><Select.Trigger><Select.Value /></Select.Trigger></Select.Root>`,
			errors: [error("Select.Trigger")],
		},
		// A Select.Root id does not name a sibling input.
		{
			code: `${IMPORTS}<Select.Root id="r"><Input /></Select.Root>`,
			errors: [error("Input")],
		},
		// Field.Control clones its id onto its direct child only.
		{
			code: `${IMPORTS}<Field.Item name="q"><Field.Label>Query</Field.Label><Field.Control><div><Input /></div></Field.Control></Field.Item>`,
			errors: [error("Input")],
		},
		// Field.Item alone gives the input no id.
		{
			code: `${IMPORTS}<Field.Item name="q"><Field.Label>Query</Field.Label><Input /></Field.Item>`,
			errors: [error("Input")],
		},
		// A host wrapper does not hide a capture from its Input.
		{
			code: `${IMPORTS}<Input><span className="contents"><InputCapture /></span></Input>`,
			errors: [error("InputCapture")],
		},
		// A literal null child renders the default input.
		{ code: `${IMPORTS}<Input>{null}</Input>`, errors: [error("Input")] },
		// Fragments are transparent.
		{
			code: `import * as React from "react";\n${IMPORTS}<React.Fragment><Input /></React.Fragment>`,
			errors: [error("Input")],
		},
		// A component declared in this file does not exempt its children.
		{
			code: `${IMPORTS}const Row = ({ children }) => <div>{children}</div>;\n<Row><Input /></Row>`,
			errors: [error("Input")],
		},
		// A blank or null name names nothing.
		{
			code: `${IMPORTS}<><Input aria-label="  " /><Input title="" /><Input aria-label={null} /></>`,
			errors: [error("Input"), error("Input"), error("Input")],
		},
		// A label pointed elsewhere does not name what it encloses.
		{ code: `${IMPORTS}<label htmlFor="other">Name<Input /></label>`, errors: [error("Input")] },
		// A namespace import is still mantle's.
		{
			code: `import * as fields from "@ngrok/mantle/input";\n<fields.Input />`,
			errors: [error("fields.Input")],
		},
		// A function type's parameter does not shadow the import.
		{
			code: `${IMPORTS}type Render = (Input: string) => void;\nconst real = <Input />;`,
			errors: [error("Input")],
		},
		// Shadowing in one function leaves the import intact elsewhere.
		{
			code: `${IMPORTS}function Custom(Input) { return <Input />; }\nconst real = <Input />;`,
			errors: [error("Input")],
		},
		{
			code: `import { Input as Text } from "@ngrok/mantle/input";\n<Text />`,
			errors: [error("Text")],
		},
	],
});
