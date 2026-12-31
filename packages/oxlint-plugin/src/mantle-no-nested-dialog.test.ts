import { mantleNoNestedDialog } from "./mantle-no-nested-dialog.ts";
import { ruleTester } from "./rule-tester.ts";

const IMPORTS = `import { AlertDialog } from "@ngrok/mantle/alert-dialog";
import { Dialog } from "@ngrok/mantle/dialog";
import { Sheet } from "@ngrok/mantle/sheet";
`;

function nested(namespace: string) {
	const confirm =
		namespace === "AlertDialog"
			? ""
			: " To confirm an action, use `AlertDialog` from `@ngrok/mantle/alert-dialog`.";
	return {
		message: `\`${namespace}.Root\` opens inside another \`${namespace}.Content\`. A second ${namespace} on top of the first hides the task the user came from, and each Escape closes one layer. Show the next step in the same ${namespace}, or close it first.${confirm}`,
	};
}

ruleTester.run("mantle-no-nested-dialog", mantleNoNestedDialog, {
	valid: [
		// Sibling dialogs do not nest.
		`${IMPORTS}<><Dialog.Root><Dialog.Content /></Dialog.Root><Dialog.Root><Dialog.Content /></Dialog.Root></>`,
		// Mantle documents a Sheet that stacks over a Dialog.
		`${IMPORTS}<Dialog.Root><Dialog.Content><Sheet.Root><Sheet.Content /></Sheet.Root></Dialog.Content></Dialog.Root>`,
		// An AlertDialog confirms an action in a Sheet.
		`${IMPORTS}<Sheet.Root><Sheet.Content><AlertDialog.Root intent="danger"><AlertDialog.Content /></AlertDialog.Root></Sheet.Content></Sheet.Root>`,
		// A Root beside the Content, under the same Root, is not inside the open dialog.
		`${IMPORTS}<Dialog.Root><Dialog.Trigger><Dialog.Root /></Dialog.Trigger><Dialog.Content /></Dialog.Root>`,
		// A prop other than `children`, such as a handler, does not render inside the content.
		`${IMPORTS}<Dialog.Root><Dialog.Content><button onClick={() => <Dialog.Root />} /></Dialog.Content></Dialog.Root>`,
		// A local component named Dialog is not mantle's.
		"const Dialog = { Root: () => null, Content: () => null };\n<Dialog.Content><Dialog.Root /></Dialog.Content>",
	],
	invalid: [
		{
			code: `${IMPORTS}<Dialog.Root><Dialog.Content><Dialog.Root><Dialog.Content /></Dialog.Root></Dialog.Content></Dialog.Root>`,
			errors: [nested("Dialog")],
		},
		// The kind still nests through another kind between them.
		{
			code: `${IMPORTS}<Sheet.Content><Dialog.Content><Sheet.Root /></Dialog.Content></Sheet.Content>`,
			errors: [nested("Sheet")],
		},
		{
			code: `${IMPORTS}<AlertDialog.Content><AlertDialog.Root intent="danger" /></AlertDialog.Content>`,
			errors: [nested("AlertDialog")],
		},
		// A `children` prop renders inside the content, like JSX children.
		{
			code: `${IMPORTS}<Dialog.Content children={<Dialog.Root />} />`,
			errors: [nested("Dialog")],
		},
		// A namespace import resolves to the same part.
		{
			code: 'import * as D from "@ngrok/mantle/dialog";\n<D.Dialog.Content>{open && <D.Dialog.Root />}</D.Dialog.Content>',
			errors: [nested("Dialog")],
		},
	],
});
