import { mantleNoButtonAnchor } from "./mantle-no-button-anchor.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Anchor } from "@ngrok/mantle/anchor";
import { Button, IconButton } from "@ngrok/mantle/button";
import { Code } from "@ngrok/mantle/code";
import { Link } from "react-router";
`;

function error(label: string) {
	return {
		message: `\`${label} asChild\` wraps \`Anchor\`, so two parts style one link: the icon stacks above the text, and the link's underline and color fight the button's. Put a plain \`<a>\` or a router \`Link\` under \`asChild\`. For a text link, use \`Anchor\` alone.`,
	};
}

ruleTester.run("mantle-no-button-anchor", mantleNoButtonAnchor, {
	valid: [
		`${IMPORTS}<Button asChild><a href="/docs">Docs</a></Button>`,
		`${IMPORTS}<Button asChild><Link to="/docs">Docs</Link></Button>`,
		`${IMPORTS}<Anchor href="/docs">Docs</Anchor>`,
		// Code docs teach Anchor under Code asChild.
		`${IMPORTS}<Code asChild><Anchor href="/docs">--url</Anchor></Code>`,
		// Without asChild, the Anchor renders inside the button, which other rules and review catch.
		`${IMPORTS}<Button asChild={false}><Anchor href="/docs">Docs</Anchor></Button>`,
		// An Anchor from another module is not mantle's.
		`import { Button } from "@ngrok/mantle/button";\nimport { Anchor } from "./anchor";\n<Button asChild><Anchor href="/">Docs</Anchor></Button>`,
	],
	invalid: [
		{
			code: `${IMPORTS}<Button asChild appearance="filled">\n\t<Anchor href="/billing">Upgrade</Anchor>\n</Button>`,
			errors: [error("Button")],
		},
		{
			code: `${IMPORTS}<IconButton asChild label="Open docs" icon={<span />}><Anchor href="/docs" /></IconButton>`,
			errors: [error("IconButton")],
		},
		{
			code: `import * as button from "@ngrok/mantle/button";\nimport { Anchor as A } from "@ngrok/mantle/anchor";\n<button.Button asChild><A href="/" /></button.Button>`,
			errors: [error("button.Button")],
		},
	],
});
