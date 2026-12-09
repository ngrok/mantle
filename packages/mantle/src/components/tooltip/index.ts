/**
 * Re-exports for the Tooltip component.
 *
 * @see https://mantle.ngrok.com/components/overlays/tooltip
 */

import * as TooltipParts from "./tooltip-parts.js";

export {
	//,
	TooltipProvider,
} from "./tooltip.js";

/**
 * A popup that displays information related to an element when the element receives keyboard focus or the mouse hovers over it.
 *
 * Use `Tooltip` to show a short, non-essential label or hint when the user
 * hovers or focuses an element (e.g., the meaning of an icon button, a
 * keyboard shortcut, or a brief explanation). Tooltips are NON-INTERACTIVE:
 * do not put buttons, links, or form controls inside one. Per the WAI-ARIA
 * tooltip pattern, tooltips never receive focus, so interactive content
 * inside them is unreachable for keyboard users. For interactive overlay
 * content (forms, settings, color pickers), use `Popover`. For non-essential
 * preview cards (user/repo previews, link previews), use `HoverCard`.
 *
 * A `<TooltipProvider>` is optional. Mount one to set the open delay for the
 * tooltips inside it.
 *
 * `Tooltip.Content` is a native `popover` in the browser's top layer, so it paints
 * above the page with no `z-index`. It portals into the content of the open
 * `Dialog`, `AlertDialog`, `Sheet`, or `Popover` that holds it, else into
 * `document.body`. It does not show while an overlay that does not hold it
 * is open. A script places it next to its trigger. Where the browser has no
 * popover API, it is a fixed box at `z-50`.
 *
 * @useWhen Show a short, non-interactive hint for an element on hover or focus, such as the meaning
 * of an icon button.
 *
 * @siblings
 * - `Popover`: the content is interactive, or the trigger only shows the content, such as an info icon that touch users must reach too (`openOnHover`).
 * - `HoverCard`: the content is a rich preview of a link.
 *
 * @do Wrap a focusable element, such as a `Button` or an `IconButton`, in `Tooltip.Trigger asChild`,
 * so keyboard users reach the tooltip too.
 * @do Mount a `TooltipProvider` only to change the timing of the tooltips inside it:
 * `delayDuration`, `skipDelayDuration`, or `disableHoverableContent`. A tooltip works without one,
 * unlike in Radix.
 * @dont Pass the text in a `title` prop, as MUI and Ant Design `Tooltip` take. Put the text in
 * `Tooltip.Content`.
 * @dont Put a link, a button, or a field in `Tooltip.Content`. A tooltip never takes focus, so use
 * `Popover`.
 * @dont Put text that a person must read to finish a task in a tooltip, or put a tooltip on an info
 * icon. A tap never opens a tooltip. Use `Popover` with `openOnHover` on
 * `Popover.Trigger`.
 * @dont Use a tooltip as the only name of an icon-only control. The tooltip only describes its
 * trigger (`aria-describedby`), so keep the `label` on `IconButton`.
 *
 * @see https://mantle.ngrok.com/components/overlays/tooltip
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/
 *
 * @example
 * Composition:
 * ```
 * Tooltip.Root
 * ├── Tooltip.Trigger
 * └── Tooltip.Content
 * ```
 *
 * @example
 * ```tsx
 * <Tooltip.Root>
 *   <Tooltip.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Hover me
 *     </Button>
 *   </Tooltip.Trigger>
 *   <Tooltip.Content>
 *     This is a tooltip
 *   </Tooltip.Content>
 * </Tooltip.Root>
 * ```
 */
const Tooltip = TooltipParts;

export {
	//,
	Tooltip,
};
