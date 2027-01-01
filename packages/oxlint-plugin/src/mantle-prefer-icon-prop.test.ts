import { mantlePreferIconProp } from "./mantle-prefer-icon-prop.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Button, IconButton } from "@ngrok/mantle/button";
import { Icon } from "@ngrok/mantle/icon";
import { CaretDownIcon } from "@ngrok/mantle-icons/CaretDown";
import { PlusIcon } from "@ngrok/mantle-icons/Plus";
`;

const error = {
	message:
		'Pass the icon through the `icon` prop of `Button`, with `iconPlacement="end"` for a trailing icon. A child icon gets no size, and `isLoading` hides it with the label. With `icon`, the spinner replaces the icon and the label stays. A second icon, such as a trailing caret, is the one icon that goes in the children.',
};

ruleTester.run("mantle-prefer-icon-prop", mantlePreferIconProp, {
	valid: [
		`${IMPORTS}<Button icon={<PlusIcon />}>Add model</Button>`,
		// A button with an icon keeps a trailing caret in its children.
		`${IMPORTS}<Button icon={<PlusIcon />}>Add<CaretDownIcon /></Button>`,
		// An icon-only button is mantle-prefer-icon-button's report.
		`${IMPORTS}<Button><PlusIcon /></Button>`,
		`${IMPORTS}<Button><PlusIcon />{null}{false}{" "}</Button>`,
		// asChild, a spread, or a children prop can carry content the code does not show.
		`${IMPORTS}<Button asChild><a href="/new"><PlusIcon /> New</a></Button>`,
		`${IMPORTS}<Button {...props}><PlusIcon /> New</Button>`,
		`${IMPORTS}<IconButton label="Add" icon={<PlusIcon />} />`,
		// A child expression is not an icon the check can see.
		`${IMPORTS}<Button>{icon} New</Button>`,
		// A local component named like an icon can render anything.
		`${IMPORTS}function StatusIcon() { return "ok"; }\n<Button><StatusIcon /> Status</Button>`,
		// A Button from another module is not mantle's.
		`import { Button } from "./button";\nimport { PlusIcon } from "@ngrok/mantle-icons/Plus";\n<Button><PlusIcon /> New</Button>`,
	],
	invalid: [
		{
			code: `${IMPORTS}<Button appearance="filled">\n\t<PlusIcon />\n\tAdd model\n</Button>`,
			errors: [error],
		},
		{ code: `${IMPORTS}<Button>{label}<Icon svg={<CaretDownIcon />} /></Button>`, errors: [error] },
		{ code: `${IMPORTS}<Button>Details <svg /></Button>`, errors: [error] },
	],
});
