import { mantleNoVagueDestructiveLabel } from "./mantle-no-vague-destructive-label.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { AlertDialog } from "@ngrok/mantle/alert-dialog";
import { Button } from "@ngrok/mantle/button";
`;

function vague(label: string) {
	return {
		message: `"${label}" does not say what this destructive action does. Name it with a verb and a noun, such as "Delete endpoint", so the user reads the result before they click.`,
	};
}

ruleTester.run("mantle-no-vague-destructive-label", mantleNoVagueDestructiveLabel, {
	valid: [
		`${IMPORTS}<Button appearance="filled" intent="danger">Delete endpoint</Button>`,
		// Mantle's own examples name the action with one verb.
		`${IMPORTS}<AlertDialog.Root intent="danger"><AlertDialog.Action>Delete</AlertDialog.Action></AlertDialog.Root>`,
		// Not destructive.
		`${IMPORTS}<Button appearance="filled" intent="neutral">OK</Button>`,
		`${IMPORTS}<AlertDialog.Root intent="info"><AlertDialog.Action>Continue</AlertDialog.Action></AlertDialog.Root>`,
		// An Action can set its own tone over the dialog's.
		`${IMPORTS}<AlertDialog.Root intent="danger"><AlertDialog.Action intent="neutral">OK</AlertDialog.Action></AlertDialog.Root>`,
		// Another component can render its own info root around the action.
		`${IMPORTS}<AlertDialog.Root intent="danger"><InfoDialog><AlertDialog.Action>OK</AlertDialog.Action></InfoDialog></AlertDialog.Root>`,
		// A word in a nested element names the action.
		`${IMPORTS}<Button appearance="filled" intent="danger">Confirm <span>deletion</span></Button>`,
		// The check cannot read an expression, a component, or a tone that a spread can set.
		`${IMPORTS}<Button appearance="filled" intent="danger">Confirm <span>{label}</span></Button>`,
		`${IMPORTS}<Button appearance="filled" intent="danger"><Trans>OK</Trans></Button>`,
		`${IMPORTS}<Button appearance="filled" intent="danger" {...props}>OK</Button>`,
		`${IMPORTS}<AlertDialog.Root intent="danger"><AlertDialog.Action {...props}>OK</AlertDialog.Action></AlertDialog.Root>`,
		`${IMPORTS}<AlertDialog.Root intent="danger" {...props}><AlertDialog.Action>OK</AlertDialog.Action></AlertDialog.Root>`,
		`${IMPORTS}<Button appearance="filled" intent="danger">{label}</Button>`,
		`${IMPORTS}<Button appearance="filled" intent={tone}>OK</Button>`,
	],
	invalid: [
		{
			code: `${IMPORTS}<Button appearance="filled" intent="danger">Confirm</Button>`,
			errors: [vague("Confirm")],
		},
		// The Action reads its tone from the dialog.
		{
			code: `${IMPORTS}<AlertDialog.Root intent="danger"><AlertDialog.Content><AlertDialog.Action type="button">\n\tContinue\n</AlertDialog.Action></AlertDialog.Content></AlertDialog.Root>`,
			errors: [vague("Continue")],
		},
		// Text inside an HTML element counts.
		{
			code: `${IMPORTS}<Button appearance="filled" intent="danger"><span>Confirm</span></Button>`,
			errors: [vague("Confirm")],
		},
		// A `children` prop inherits the dialog's tone.
		{
			code: `${IMPORTS}<AlertDialog.Root intent="danger" children={<AlertDialog.Action>Yes</AlertDialog.Action>} />`,
			errors: [vague("Yes")],
		},
		// An icon adds no words, and the case and the end mark do not change the label.
		{
			code: `${IMPORTS}<Button appearance="filled" intent="danger" icon={<TrashIcon />}>{"OK!"}</Button>`,
			errors: [vague("OK!")],
		},
	],
});
