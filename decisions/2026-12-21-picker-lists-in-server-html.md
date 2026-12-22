# A server render holds each picker's options

**Date:** 2026-12-21
**Status:** Accepted (2026-12-21)
**Scope:** `packages/mantle/src/behaviors/{use-popup.ts,use-listbox.ts}`, `Select.Content`, `Combobox.Content`, `MultiSelect.Content`, `SearchSelect.Content`
**Amends:** the sentence "A closed popup renders no options" in §6 of [2026-11-21-mantle-owned-behavior-hooks.md](./2026-11-21-mantle-owned-behavior-hooks.md)

## Context

A closed picker rendered no options. The list mounted when it opened, as a portal into `document.body` or the overlay that held it. The server HTML of a page with a picker thus held no option, unlike a native `<select>`, whose options are in the HTML before any script runs.

Cody asked for each picker whose options are known up front to put them in the server HTML. A picker whose options load later, or that the app renders conditionally, shows what the app renders.

## Decision

1. Each picker's `Content` renders at all times, in place, with `hidden` while the list is closed. `usePopup` takes `open` and returns `shown`. It shows the popover and starts the placement and the outside-press listener only while `shown` is true.
2. `useListbox` takes `open`. A closed list holds no observer and no overlay subscription, so a closed picker still costs no DOM listener. An item with a function child keeps its own store subscription, which stays quiet while the list is closed.
3. The popup does not portal. `popover="manual"` puts the open list in the top layer, so the place in the DOM does not change what paints on top. In a browser with no popover API, the list is a fixed box at `z-50`, as before.
4. An open list that an overlay covers stays mounted and `hidden` until the overlay closes.

## Consequences

- The server HTML holds each option, its value, and its `aria-selected`. A search engine, an answer engine, and the first paint see them.
- A closed picker costs one DOM node for each option. A page with many long pickers pays for each one. An app that does not want this renders `Content` only while the picker is open, and passes the same condition to `open`.
- A `hidden` list is out of the accessibility tree, so a screen reader reads a closed picker as before.
- A test that asserted no option while the list is closed now asserts that the list is `hidden`.
