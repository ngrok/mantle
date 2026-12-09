/**
 * Re-exports for the Dropdown Menu component.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu
 */

import * as DropdownMenuParts from "./dropdown-menu-parts.js";

/**
 * A menu of options or actions, triggered by a button.
 *
 * `DropdownMenu.Content` and `DropdownMenu.SubContent` are native `popover`
 * elements in the browser's top layer, so they paint above the page with no
 * `z-index`. They portal into the content of the open `Dialog`, `AlertDialog`,
 * `Sheet`, or `Popover` that holds them, else into `document.body`. They do not
 * show while an overlay that does not hold them is open. A script places them
 * next to their trigger. Where the browser has no popover API, they are fixed
 * boxes at `z-50`.
 *
 * @useWhen Show a menu of actions or options when the user clicks a button.
 *
 * @siblings
 * - `Select`: the user picks one value for a form field.
 * - `SplitButton`: a default action runs on one click, and the menu holds its alternatives.
 * - `Command`: the user searches many actions or pages from the keyboard.
 * - `Popover`: the floating content is a small form or other content, not a menu.
 *
 * @do Wrap an `<a>` or a router `Link` in `DropdownMenu.Item asChild` for an item that navigates.
 * @do Use `DropdownMenu.CheckboxItem` for a toggle, and `DropdownMenu.RadioGroup` with
 * `DropdownMenu.RadioItem` for one choice of a set. Call `event.preventDefault()` in `onSelect` to
 * keep the menu open after a selection.
 * @dont Expect the open menu to make the page inert, as Radix and shadcn/ui `DropdownMenu` do by
 * default. The page stays live, as with a native popover. Set `modal` on `DropdownMenu.Root` to opt
 * in.
 * @dont Pass a `menu={{ items }}` object, as Ant Design `Dropdown` takes. Render one
 * `DropdownMenu.Item` for each action in `DropdownMenu.Content`.
 * @dont Navigate from an item's `onSelect` with `navigate()` or `window.location`. Render the item as
 * a real link with `asChild`.
 * @dont Use a `DropdownMenu` to pick the value of a form field. Use `Select`.
 *
 * @see https://mantle.ngrok.com/components/overlays/dropdown-menu
 *
 * @example
 * Composition:
 * ```
 * DropdownMenu.Root
 * ├── DropdownMenu.Trigger
 * └── DropdownMenu.Content
 *     ├── DropdownMenu.Group
 *     │   ├── DropdownMenu.Label
 *     │   ├── DropdownMenu.Item
 *     │   │   └── DropdownMenu.Shortcut
 *     │   ├── DropdownMenu.CheckboxItem
 *     │   └── DropdownMenu.RadioGroup
 *     │       └── DropdownMenu.RadioItem
 *     ├── DropdownMenu.Separator
 *     └── DropdownMenu.Sub
 *         ├── DropdownMenu.SubTrigger
 *         └── DropdownMenu.SubContent
 * ```
 *
 * @example
 * ```tsx
 * <DropdownMenu.Root>
 *   <DropdownMenu.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Open Menu
 *     </Button>
 *   </DropdownMenu.Trigger>
 *   <DropdownMenu.Content>
 *     <DropdownMenu.Item>Item 1</DropdownMenu.Item>
 *     <DropdownMenu.Item>Item 2</DropdownMenu.Item>
 *   </DropdownMenu.Content>
 * </DropdownMenu.Root>
 * ```
 */
const DropdownMenu = DropdownMenuParts;

export {
	//,
	DropdownMenu,
};
