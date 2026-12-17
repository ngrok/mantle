/**
 * Re-exports for the Accordion component.
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion
 */

import * as AccordionParts from "./accordion-parts.js";
import { Details, Summary } from "./details.js";

/**
 * A vertically stacked set of disclosure sections styled after the shadcn /
 * ngrok.com accordion.
 *
 * Its defining feature: collapsed content is never removed from the DOM (it
 * stays put with `hidden="until-found"`), so the browser's find-in-page (⌘F /
 * Ctrl-F) can find text inside closed sections and auto-expand them (synced via
 * the `beforematch` event). Built on plain `<div>`/`<button>` elements, so a
 * section header can be any layout, including a non-toggling action button
 * beside the trigger.
 *
 * `Accordion.Root` defaults to `type="multiple"` (sections open independently);
 * pass `type="single"` when opening one section should auto-close the others.
 *
 * @useWhen Stack titled sections that each expand and collapse in place to show and hide their
 * content, such as questions and answers or a group of advanced settings. Use `Accordion` when the
 * page reads or sets which sections are open, or when a header holds a control beside the toggle.
 * Use `Details` and `Summary` from the same entry for static sections, such as a marketing FAQ: the
 * same look on native `<details>`, with no client JavaScript. Never mix the two in one group.
 *
 * @siblings
 * - `Tabs`: one section shows at a time, and a row of tabs switches between them.
 * - `Strata`: every section stays open, with its title and explanation beside its content.
 *
 * @do Use `Accordion` or `Details` for any section that shows and hides, instead of a toggle with
 * `aria-expanded`, local state, and `{open && children}`. Such a toggle drops `aria-controls`,
 * unmounts closed content so find-in-page misses it, and skips the motion. The
 * `ngrok/mantle-no-hand-rolled-disclosure` rule in `@ngrok/oxlint-plugin` reports it.
 * @do Set `type="single"` on `Accordion.Root` when opening one section must close the others.
 * In that mode, `value` and `defaultValue` are a `string`, and `""` means no section is open.
 * @do Put `Accordion.TriggerIcon` as the last child of `Accordion.Trigger`, and wrap the content
 * of each `Accordion.Content` in `Accordion.Body`.
 * @do Use `Details` and `Summary` for a group of static sections, such as a marketing FAQ, and keep
 * `Accordion` parts out of that group. Give each `Details` the same `name` to keep at most one
 * section open.
 * @dont Expect opening one section to close the others, as a Bootstrap accordion with
 * `data-bs-parent` does. `type`
 * defaults to `"multiple"`, so each section opens on its own.
 * @dont Add `collapsible`, as in Radix and shadcn/ui. Mantle has no such prop: a second click
 * closes the open section in both modes.
 * @dont Expect `Accordion.Trigger` to draw a caret, as the shadcn/ui trigger does. Add
 * `Accordion.TriggerIcon` yourself.
 * @dont Control each section with `expanded` and `onChange` on the item, as in MUI. Control the
 * open sections from `Accordion.Root` with `value` and `onValueChange`.
 * @dont Pad `Accordion.Content` with your own classes. It stays unpadded so it collapses to zero
 * height. Wrap its content in `Accordion.Body`, which adds the padding.
 *
 * @see https://mantle.ngrok.com/components/data-display/accordion
 *
 * @example
 * Composition:
 * ```
 * Accordion.Root
 * └── Accordion.Item
 *     ├── Accordion.Trigger
 *     │   └── Accordion.TriggerIcon
 *     └── Accordion.Content
 *         └── Accordion.Body
 * ```
 *
 * @example
 * ```tsx
 * <Accordion.Root type="single" defaultValue="item-1">
 *   <Accordion.Item value="item-1">
 *     <Accordion.Trigger>
 *       Is it accessible?
 *       <Accordion.TriggerIcon />
 *     </Accordion.Trigger>
 *     <Accordion.Content>
 *       <Accordion.Body>Yes. It adheres to the WAI-ARIA disclosure pattern.</Accordion.Body>
 *     </Accordion.Content>
 *   </Accordion.Item>
 * </Accordion.Root>
 * ```
 */
const Accordion = AccordionParts;

export {
	//,
	Accordion,
	Details,
	Summary,
};
