import { mantleRequireFocusableTooltipTrigger } from "./mantle-require-focusable-tooltip-trigger.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { Badge } from "@ngrok/mantle/badge";
import { Button, IconButton } from "@ngrok/mantle/button";
import { Icon } from "@ngrok/mantle/icon";
import { Tooltip } from "@ngrok/mantle/tooltip";
import { InfoIcon } from "@ngrok/mantle-icons/Info";
import { Row } from "./row";
`;

function error(label: string) {
	return {
		message: `\`${label}\` takes no keyboard focus, so a keyboard user never opens this tooltip. Put a \`Button\` or \`IconButton\` from \`@ngrok/mantle/button\` under \`Tooltip.Trigger asChild\`, or drop \`asChild\` so the trigger renders its own button. When the text explains content rather than a control, show it in the page or in a \`Popover\` from \`@ngrok/mantle/popover\`.`,
	};
}

function trigger(child: string) {
	return `${IMPORTS}<Tooltip.Root><Tooltip.Trigger asChild>${child}</Tooltip.Trigger><Tooltip.Content>Hi</Tooltip.Content></Tooltip.Root>`;
}

ruleTester.run("mantle-require-focusable-tooltip-trigger", mantleRequireFocusableTooltipTrigger, {
	valid: [
		trigger('<IconButton label="Info" icon={<InfoIcon />} />'),
		trigger("<Button>Save</Button>"),
		trigger('<a href="/docs">Docs</a>'),
		trigger('<button type="button">?</button>'),
		// Without asChild, the trigger renders its own button.
		`${IMPORTS}<Tooltip.Trigger><InfoIcon /></Tooltip.Trigger>`,
		// A tabIndex, a spread, or asChild on the child can make it focusable.
		trigger("<span tabIndex={0}>3</span>"),
		trigger("<span {...props}>3</span>"),
		trigger('<Badge asChild><button type="button">New</button></Badge>'),
		// A focus inside the trigger bubbles to it.
		trigger("<span><Button disabled>Save</Button></span>"),
		trigger("<span>{deleteButton}</span>"),
		trigger("<span>{props.children}</span>"),
		trigger("<span>{renderAction()}</span>"),
		trigger("<div><span tabIndex={0}>3</span></div>"),
		trigger('<Badge color="info"><button type="button">New</button></Badge>'),
		trigger("<span contentEditable>edit</span>"),
		trigger("<video controls src={src} />"),
		// Slot passes the trigger's tabIndex to the child.
		`${IMPORTS}<Tooltip.Trigger asChild tabIndex={0}><span>3</span></Tooltip.Trigger>`,
		// An IconButton renamed like an icon is still a button.
		`${IMPORTS}import { IconButton as SaveIcon } from "@ngrok/mantle/button";\n<Tooltip.Trigger asChild><SaveIcon appearance="ghost" intent="neutral" label="Save" icon={<InfoIcon />} /></Tooltip.Trigger>`,
		// Another component can render a control.
		trigger("<Row />"),
		// More than one child is not a single asChild target.
		trigger("<span>a</span><span>b</span>"),
	],
	invalid: [
		{ code: trigger('<span className="truncate">{name}</span>'), errors: [error("<span>")] },
		{ code: trigger("<time dateTime={at}>{ago}</time>"), errors: [error("<time>")] },
		{ code: trigger("<a>Docs</a>"), errors: [error("<a>")] },
		{ code: trigger("<span tabIndex={-1}>3</span>"), errors: [error("<span>")] },
		{ code: trigger('<span tabIndex="-1">3</span>'), errors: [error("<span>")] },
		{
			code: trigger('<button type="button" tabIndex={-1}>?</button>'),
			errors: [error("<button>")],
		},
		{ code: trigger('<span contentEditable="false">x</span>'), errors: [error("<span>")] },
		{ code: trigger("<span tabIndex={undefined}>3</span>"), errors: [error("<span>")] },
		{ code: trigger('<div><input type="hidden" name="id" /></div>'), errors: [error("<div>")] },
		{
			// A tabIndex on the child wins over the one the trigger passes through Slot.
			code: `${IMPORTS}<Tooltip.Trigger asChild tabIndex={0}><span tabIndex={-1}>3</span></Tooltip.Trigger>`,
			errors: [error("<span>")],
		},
		{ code: trigger("<span>{props.label}</span>"), errors: [error("<span>")] },
		{ code: trigger("<Icon svg={<InfoIcon />} />"), errors: [error("Icon")] },
		{ code: trigger("<InfoIcon />"), errors: [error("InfoIcon")] },
		{ code: trigger('<Badge color="danger">Revoked</Badge>'), errors: [error("Badge")] },
		{
			code: trigger('<div className="flex"><Icon svg={<InfoIcon />} /></div>'),
			errors: [error("<div>")],
		},
	],
});
