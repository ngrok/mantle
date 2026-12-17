/**
 * Re-exports for the OverlayLink component.
 *
 * @see https://mantle.ngrok.com/components/primitives/overlay-link
 */

import * as OverlayLinkParts from "./overlay-link-parts.js";

/**
 * Makes a whole box, such as a card or a list row, open one link, and keeps the controls inside
 * the box working. `OverlayLink.Link` covers `OverlayLink.Root`, so a pointer anywhere on the box
 * is on a real link: the browser shows its URL, right-click offers "Open link in new tab", and a
 * middle-click or a modified click opens a new tab. It needs no JavaScript and works before
 * hydration. Links, buttons, and form controls in the box sit above the overlay, so each one
 * takes its own clicks. Text under the overlay does not select with a drag; wrap the text a reader
 * must copy in `OverlayLink.Raised`.
 *
 * Pass `href` to `OverlayLink.Link` for a document navigation, or `asChild` with your router's
 * link for a client navigation. Mantle imports no router.
 *
 * @useWhen Make a whole card or row open a link, with the controls inside it still working.
 *
 * @siblings
 * - `DataTable`: the box is a table row; use `DataTable.RowAnchor`.
 * - `Anchor`: the link is a run of text, not a whole box.
 * - `SandboxedOnClick`: a control inside a clickable box must not also trigger the box's own click handler.
 *
 * @do Give `OverlayLink.Link` an `aria-label` that names the target, such as `Endpoint ep_123`.
 * @do Pass your router's link to `OverlayLink.Link` with `asChild`, and its `to` or `href` on that
 * child, for a client navigation.
 * @do Wrap text that a reader must copy, such as an ID, in `OverlayLink.Raised`, or give it a copy button.
 * @dont Wrap the whole card in an `<a>`, as Bootstrap's card examples teach. A link cannot hold
 * the card's buttons or links, and a screen reader reads every word in the card as the link's name.
 * @dont Put an `onClick` with `navigate()` on a `<div>`, as many React card examples teach. A
 * keyboard cannot reach it, and the browser shows no URL and offers no new tab.
 * @dont Stretch a link with an `::after` pseudo-element, as Bootstrap's `stretched-link` does.
 * `OverlayLink.Root` also lifts the controls and draws the focus ring.
 *
 * @see https://mantle.ngrok.com/components/primitives/overlay-link
 *
 * @example
 * Composition:
 * ```
 * OverlayLink.Root
 * ├── OverlayLink.Link
 * └── OverlayLink.Raised
 * ```
 *
 * @example
 * ```tsx
 * <OverlayLink.Root className="rounded-xl border p-4 hover:bg-card-hover">
 *   <OverlayLink.Link asChild aria-label="Endpoint ep_123">
 *     <Link to="/endpoints/ep_123" />
 *   </OverlayLink.Link>
 *   <h2>https://api.example.com</h2>
 *   <OverlayLink.Raised>ep_123</OverlayLink.Raised>
 *   <Button type="button" appearance="outlined" intent="neutral">Pause</Button>
 * </OverlayLink.Root>
 * ```
 */
const OverlayLink = OverlayLinkParts;

export {
	//,
	OverlayLink,
};

export type {
	//,
	OverlayLinkLinkProps,
	OverlayLinkRaisedProps,
	OverlayLinkRootProps,
} from "./overlay-link.js";
