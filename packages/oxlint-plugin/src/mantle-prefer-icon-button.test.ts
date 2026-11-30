import { mantlePreferIconButton } from "./mantle-prefer-icon-button.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Button } from "@ngrok/mantle/button";
import { Icon } from "@ngrok/mantle/icon";
import { TrashIcon } from "@phosphor-icons/react/Trash";
`;

const error = {
	message:
		"This `Button` shows only an icon and has no accessible name. Use `IconButton` from `@ngrok/mantle/button`, which requires a `label`.",
};

ruleTester.run("mantle-prefer-icon-button", mantlePreferIconButton, {
	valid: [
		`${IMPORTS}<Button><TrashIcon /> Delete</Button>`,
		`${IMPORTS}<Button icon={<TrashIcon />}>Delete</Button>`,
		`${IMPORTS}<Button aria-label="Delete"><TrashIcon /></Button>`,
		`${IMPORTS}<Button title="Delete"><TrashIcon /></Button>`,
		// A spread or a children prop can carry a name or content the code does not show.
		`${IMPORTS}<Button {...props}><TrashIcon /></Button>`,
		`${IMPORTS}<Button children={label} icon={<TrashIcon />} />`,
		`${IMPORTS}<Button asChild><a href="/"><TrashIcon /></a></Button>`,
		// A Button from another module is not mantle's.
		`import { Button } from "./button";\nimport { TrashIcon } from "@phosphor-icons/react/Trash";\n<Button><TrashIcon /></Button>`,
		// A local component named like an icon can render text.
		`${IMPORTS}function DeleteIcon() { return "Delete"; }\n<Button><DeleteIcon /></Button>`,
		// The child expression can render text.
		`${IMPORTS}<Button>{icon}</Button>`,
		// A fragment that also holds text names the button.
		`${IMPORTS}<Button><><TrashIcon /> Delete</></Button>`,
		// A local namespace is not an import, so its members can render text.
		`${IMPORTS}const Parts = { DeleteIcon: () => "Delete" };\n<Button><Parts.DeleteIcon /></Button>`,
	],
	invalid: [
		{ code: `${IMPORTS}<Button appearance="ghost"><TrashIcon /></Button>`, errors: [error] },
		{ code: `${IMPORTS}<Button icon={<TrashIcon />} />`, errors: [error] },
		{
			code: `${IMPORTS}<Button>\n\t{/* trash */}\n\t<Icon svg={<TrashIcon />} />\n</Button>`,
			errors: [error],
		},
		{ code: `${IMPORTS}<Button><svg /></Button>`, errors: [error] },
		// An empty label names nothing.
		{ code: `${IMPORTS}<Button aria-label=""><TrashIcon /></Button>`, errors: [error] },
		{ code: `${IMPORTS}<Button aria-label={null} icon={<TrashIcon />} />`, errors: [error] },
		{ code: `${IMPORTS}<Button title="  "><TrashIcon /></Button>`, errors: [error] },
		// A namespace icon, and an icon in a fragment.
		{
			code: `import { Button } from "@ngrok/mantle/button";\nimport * as Icons from "@phosphor-icons/react";\n<Button><Icons.TrashIcon /></Button>`,
			errors: [error],
		},
		{ code: `${IMPORTS}<Button><><TrashIcon /></></Button>`, errors: [error] },
		{
			code: `import { Button as Action } from "@ngrok/mantle/button";\nimport { TrashIcon } from "@phosphor-icons/react/Trash";\n<Action><TrashIcon /></Action>`,
			errors: [error],
		},
	],
});
