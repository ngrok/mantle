# DisclosureNav keeps its open state on the DOM

**Date:** 2026-12-02
**Status:** Accepted (2026-12-02)

## Context

Site and app headers need a row of links with panels of more links: a marketing mega menu, or a short app nav. The WAI-ARIA Authoring Practices Guide (APG) gives the disclosure navigation pattern for this. It is not a menu: the links stay in the Tab order, and the arrow keys are optional shortcuts.

The ecosystem builds it as `NavigationMenu` (Radix, Base UI, shadcn/ui). Three facts about those builds shaped this one:

- Radix unmounts a closed panel unless the consumer sets `forceMount`, so the links of a closed panel are not in the server HTML. ngrok.ai and the www and blog navs each render a hidden second copy of their links for crawlers for that reason.
- With a viewport, Radix moves the panel out of its `<li>`. It then adds a focusable `aria-hidden` proxy to keep the Tab order, which axe reports, and an `aria-owns` span. Base UI moves the panel to a portal with focus guards.
- A minified build with React external measured 13.2 KB gzip for Radix NavigationMenu 1.4.1 and 39.0 KB for Base UI NavigationMenu 1.9.0 (esbuild 0.28, all parts).

## Decision

1. **The name is `DisclosureNav`.** `NavigationMenu` holds the reserved word `Menu` (COMPONENT_SPEC.md §1.4), and the component emits no `role="menu"`.
2. **Each panel stays in its item, right after its trigger.** That is the APG markup. The Tab order needs no proxy, and each link is in the server HTML.
3. **The open state lives on the DOM, not in React state.** One set of delegated listeners on the `<nav>` writes `aria-expanded` on the trigger, and `hidden` and `data-open` on the panel. A press runs no React render. React renders `aria-expanded={false}` and `hidden`, and it does not write those attributes again while their props stay the same.
4. **A closed panel is `hidden`, and `hidden="until-found"` once it mounts on the client where the browser supports it.** A closed panel stays out of reach in jsdom and with no stylesheet, and a find in the page opens the panel that holds the match. The check is the shared `supportsBeforeMatch()`, which `Accordion` and `Sidebar` also read.
5. **The panel takes its place from its item with plain CSS.** Only `DisclosureNav.Viewport` uses CSS anchor positioning, to read the box of the open panel. `align="center"` uses auto margins in a box that reaches 100vw past each side of the item, not a translate, because anchor positioning reads a box without its transforms. `justify-self` on an absolute box would need Chrome 122, Firefox 134, and Safari 26. A closed panel is `position: fixed`, so its kept box adds no scroll width to the page.
6. **Below `lg`, a `DisclosureNav.ListTrigger` turns the list into a full-height overlay that locks the page scroll.** The approved sketch had a non-modal panel below `md` that pushes the page down. ngrok.ai, www, blog, and gpu-compare all switch below `lg` and use a full-height overlay with a scroll lock, so Cody approved this change on 2026-12-02. The list reads the trigger's `aria-expanded` through a Tailwind `peer`, so the overlay state is CSS, also in the server HTML. The overlay shares the page scroll lock of the modal dialogs (`utils/scroll-lock.ts`). It traps no focus, and focus that leaves the nav closes it. `ListTrigger` is client code for one reason: its ref cleanup frees the page scroll when a header unmounts it while the overlay is open. The breakpoint is fixed at `lg`; a `mobileBreakpoint` prop can come when a product needs another one.

## Consequences

- No `value`, `defaultValue`, or `onValueChange` yet. A controlled open state needs the controller to report to React, which a later change can add when a product needs it.
- A press runs about 2 ms of script at 4× CPU slowdown in Chromium, against about 24 ms for the same nav built on `Popover`. The first frame still restyles more than a hand-written nav: about 19 ms from `keydown` to the next frame, against about 13 ms. `until-found` costs about 2 ms of that, and anchor positioning on each panel cost another 4 ms before the panels moved to plain CSS.
- WebKit misplaces a box anchored to an element that has `position-try-fallbacks`, so a panel does not flip at the edge of the page.
- Firefox puts the viewport on the open panel, but does not animate it there.
- A panel does not open before hydration. Its links work, and they are in the HTML.
