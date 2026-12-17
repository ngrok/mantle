import { mantleNoHandRolledDisclosure } from "./mantle-no-hand-rolled-disclosure.ts";
import { ruleTester } from "./rule-tester.ts";

const error = {
	message:
		"Do not set `aria-expanded` by hand. To show and hide content, use `Accordion` or `Details` from `@ngrok/mantle/accordion` (https://mantle.ngrok.com/components/data-display/accordion). They set `aria-expanded` and `aria-controls`, keep closed content findable, and animate. If no mantle part fits, report the gap with the mantle MCP `report_gap` tool.",
};

ruleTester.run("mantle-no-hand-rolled-disclosure", mantleNoHandRolledDisclosure, {
	valid: [
		// A Tailwind variant that styles the state a mantle part sets is not a hand-written attribute.
		'<Accordion.Trigger className="aria-expanded:pb-4" />',
		"<Button onClick={toggle}>Show</Button>",
		// A props object passed through is not a JSX attribute.
		'trigger({ "aria-expanded": open })',
		// A popup trigger, such as a navigation sheet's, names its popup.
		'<IconButton label="Open navigation" aria-expanded={open} aria-haspopup="dialog" />',
	],
	invalid: [
		{ code: "<Button aria-expanded={open} onClick={toggle}>Show</Button>", errors: [error] },
		{ code: '<button type="button" aria-expanded="false" />', errors: [error] },
		// A static false still wires the state by hand.
		{ code: "<div aria-expanded={false} />", errors: [error] },
	],
});
