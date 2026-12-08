/**
 * Re-exports for the Split Button component.
 *
 * @see https://mantle.ngrok.com/components/actions/split-button
 */

import * as SplitButtonParts from "./split-button-parts.js";

/**
 * A button group that pairs a one-click default action with a dropdown menu
 * of related alternatives. Best for when users typically want one action but
 * occasionally need variants.
 *
 * @useWhen Run a default action on one click, and offer related alternatives in an attached menu.
 *
 * @siblings
 * - `Button`: the control runs one action, with no alternatives.
 * - `DropdownMenu`: the button only opens a menu and runs no default action.
 *
 * @do Set `size` on `SplitButton.Root`. Both halves share it, and the parts take no `size`.
 * @do Name the menu in the `label` of `SplitButton.MenuTrigger`, such as `"More copy options"`.
 * @dont Look for `appearance`, `intent`, or a `variant` on the parts, as MUI's `ButtonGroup` and Ant
 * Design's `Dropdown.Button` teach. A split button always draws outlined neutral, so it never
 * competes with the filled primary action of the view.
 * @dont Build one from a `ButtonGroup`, a `Button`, and a `DropdownMenu`. `SplitButton` joins the two
 * halves, gives them one size, and names the menu trigger.
 * @dont Use it for a menu with no default action. Use a `DropdownMenu` with a `Button` trigger.
 *
 * @see https://mantle.ngrok.com/components/actions/split-button
 *
 * @example
 * Composition:
 * ```
 * SplitButton.Root
 * ├── SplitButton.PrimaryAction
 * ├── SplitButton.MenuTrigger
 * └── SplitButton.MenuContent
 *     └── SplitButton.MenuItem
 * ```
 *
 * @example
 * ```tsx
 * <SplitButton.Root>
 *   <SplitButton.PrimaryAction icon={<CopyIcon />} onClick={copyMarkdownPage}>
 *     Copy page
 *   </SplitButton.PrimaryAction>
 *   <SplitButton.MenuTrigger label="Open doc actions menu" />
 *   <SplitButton.MenuContent>
 *     <SplitButton.MenuItem onClick={copyMarkdownPage}>
 *       <Icon svg={<CopyIcon />} />
 *       Copy page
 *     </SplitButton.MenuItem>
 *     <SplitButton.MenuItem asChild onClick={copyMarkdownPage}>
 *       <a href={markdownUrl} target="_blank" rel="noopener noreferrer">
 *         <Icon svg={<FileTextIcon />} />
 *         View as Markdown
 *       </a>
 *     </SplitButton.MenuItem>
 *   </SplitButton.MenuContent>
 * </SplitButton.Root>
 * ```
 */
const SplitButton = SplitButtonParts;

export {
	//,
	SplitButton,
};
