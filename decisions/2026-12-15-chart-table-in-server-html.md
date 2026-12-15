# A server render holds each interactive chart's data table

**Date:** 2026-12-15
**Status:** Accepted
**Scope:** `packages/mantle/src/components/chart/{a11y.tsx,context.ts,registration.ts,root.tsx}`, `BarChart.Level`
**Amends:** §2 and the "accepted regression" of [2026-10-08-chart-list-mount-cost.md](./2026-10-08-chart-list-mount-cost.md), on its deferred trigger "a scraper needs every table without focusing each chart"
**Ticket:** DXP-591

## Context

A chart painted nothing in server HTML. The server HTML held the chart box, the description with a plain count, and nothing else: no series names and no values. A blog figure was empty for a search engine or an answer engine, which reads the server HTML and runs no scripts.

Two causes kept the existing accessible parts out of the server HTML:

1. Every part registered in a layout effect, and a server runs none. The server store held no series, so the table had no columns.
2. The data table mounted on focus alone. A server render has no focus.

## Decision

1. **On the server alone, the Root makes a second store, and the series parts, `BarChart.Level`, and `EmptySlot` register in it during render** (`registerOnServer`). A server runs no layout effect, so the live store stays empty there. Only the server data table reads the second store. The client never registers in render, so a Suspense boundary, an abandoned render, or a legend cannot see a speculative registration.
2. **A server render mounts the data table of each interactive chart outside a List** (`ChartDataTableGate`). A chart that mounts on the client keeps the focus gate. A chart inside a List keeps the focus gate on the server too: the List is the page of many charts that the gate is for.
3. **The hydration pass adopts the server table without reading it,** through an empty `dangerouslySetInnerHTML` wrapper, and the client then mounts its own table from the live store. The client store fills in layout effects, after the hydration pass, and the client rows can differ from the server rows, such as a date built in local time. A compared table failed hydration and made React render the whole page again on the client. The latch keeps the table after the swap.

Static and decorative charts are unchanged: a static chart has no table by contract, because its values sit beside it, and a decorative chart has no accessible content.

## Consequences

- **Measured on the docs site** (2026-12-15, dev server, `/preview/components/charts/*`): all 69 chart examples render; each interactive chart outside a List carries its table in server HTML; the List, static, and decorative examples carry none. In headless Chromium with `TZ=America/Chicago` and `TZ=Asia/Tokyo`, against a server in UTC, the bar chart overview hydrated with no error, and its 91-row table holds the client's own values.
- **The server table uses the server's locale and time zone.** The client table replaces it at hydration with the reader's.
- **The client mounts each server table once more after hydration:** up to 150 rows times the series for each interactive chart outside a List. A screen reader that is already inside the table at that moment loses its place once.
- **The screen reader's table list now names every server-rendered chart,** not only the focused ones. This reverses the accepted regression of 2026-10-08 for those charts.
- **Server HTML names the series in the table alone.** The legend and the description's series sentence still arrive on the client, because they read the live store.
- The x column header reads the `xKey` in server HTML, because an `AxisTitle` reads its own text from the DOM.
- **A part that suspends, or sits inside a Suspense boundary within the Root, makes the server table unreliable.** React can render the table before a lazy part resolves, and it does not revisit the table after. The server store cannot tell which branch React emits: `prerender` renders a fallback before the content, so the table can name the fallback series, and a branch that errors leaves its registrations behind. A registration that the store rejects there, such as two Levels with one `from` across a fallback and its content, is left out instead of failing the render. On the client, a part that waits in a boundary joins the table when the boundary commits. Reopen if a chart composes its parts behind Suspense.
- **A server render with DOM globals,** such as one inside a happy-dom test, reads as a client and renders no table. `canUseDOM()` is the server signal the rest of mantle uses.

## Alternatives rejected

- **Server-rendered SVG of the marks:** a crawler gets path shapes, not values, and the server has no width or text metrics to lay them out.
- **The table for every chart, also on a client mount:** it reverses 2026-10-08 for the list pages that decision measured.
- **A server table that hydration compares:** render-time registration on the client broke under Suspense and abandoned renders, and data that differs between the server and the client made React render the whole page again.
- **Render-time registration into the live store:** a legend then showed the series before the Root published its mode and bar direction.
