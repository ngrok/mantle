import { noHandRolledDisclosure } from "./mantle-checks.ts";
import type { Rule } from "./types.ts";

/**
 * Reports a hand-written `aria-expanded`. Code that sets it wires its own disclosure or popup, and
 * such a toggle often has no `aria-controls`, unmounts the closed content so find-in-page misses
 * it, and skips the motion and keyboard contract of mantle's parts. The message names `Accordion`
 * and `Details`. An element that also sets `aria-haspopup` opens a popup, so the rule passes it.
 *
 * @example
 * // ❌
 * <Button aria-expanded={open} onClick={toggle}>Show rules</Button>
 * {open && <Rules />}
 * // ✅
 * <Accordion.Root type="single" collapsible>…</Accordion.Root>
 */
export const mantleNoHandRolledDisclosure: Rule = {
	meta: {},
	create(context) {
		return {
			JSXOpeningElement(node) {
				const found = noHandRolledDisclosure(node);
				if (found != null) {
					const expanded = node.attributes.find(
						(item) => item.type === "JSXAttribute" && item.name.name === "aria-expanded",
					);
					context.report({ node: expanded ?? node, message: found.message });
				}
			},
		};
	},
};
