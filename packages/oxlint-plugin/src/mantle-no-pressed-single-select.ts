import { pressedSingleSelects } from "./mantle-checks.ts";
import type { ReportTarget, Rule } from "./types.ts";

/**
 * Reports an element that a `.map()` renders whose `aria-pressed` tests if its item is the picked
 * one. The buttons then form one choice, but each announces as an on/off toggle, and arrow keys do
 * not move between them. Use `SegmentedControl` for a view or mode switch, `RadioGroup` for a
 * choice in a form, or `aria-current` for the current item in a list. Independent toggles, such as
 * `aria-pressed={visible.has(line.key)}`, pass.
 *
 * @example
 * // ❌
 * views.map((option) => <button aria-pressed={option === view} onClick={() => setView(option)} />)
 * // ✅
 * <SegmentedControl.Root value={view} onValueChange={setView}>…</SegmentedControl.Root>
 */
export const mantleNoPressedSingleSelect: Rule = {
	meta: {},
	create(context) {
		return {
			Program(node) {
				for (const found of pressedSingleSelects(node)) {
					// Why the cast: the check reads the tree as plain data, and the node came from it.
					// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Why: see above.
					context.report({ node: found.node as unknown as ReportTarget, message: found.message });
				}
			},
		};
	},
};
