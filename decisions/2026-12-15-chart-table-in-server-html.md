# A server render holds each interactive chart's data table

**Date:** 2026-12-15
**Status:** Accepted
**Scope:** `packages/mantle/src/components/chart/{a11y.tsx,registration.ts,root.tsx}`, `BarChart.Level`, the `WorldMap` data table
**Amends:** §2 and the "accepted regression" of [2026-10-08-chart-list-mount-cost.md](./2026-10-08-chart-list-mount-cost.md), on its deferred trigger "a scraper needs every table without focusing each chart"
**Ticket:** DXP-591

## Context

A chart painted nothing in server HTML. The server HTML held the chart box, the description with a plain count, and nothing else: no series names and no values. A blog figure was empty for a search engine or an answer engine, which reads the server HTML and runs no scripts.

Two causes kept the existing accessible parts out of the server HTML:

1. Every part registered in a layout effect, and a server runs none. The server store held no series, so the table had no columns.
2. The data table mounted on focus alone. A server render has no focus.

## Decision

1. **A series part and a `BarChart.Level` also register in render on the server and on the hydration pass** (`useServerRegistration`). The table renders after the parts, so it names the series. The store belongs to the Root of that render and has no listener before the first commit, and a registration keys on its id, so a second pass overwrites the entry. The layout effect still registers and owns the cleanup. A legend composed after the series now lists them in server HTML too.
2. **A server render mounts the data table of each interactive chart outside a List** (`ChartDataTableGate`). A latch from the first render keeps it, so the table a screen reader is on never unmounts. A chart that mounts on the client keeps the focus gate. A chart inside a List keeps the focus gate on the server too: the List is the page of many charts that the gate is for.
3. **Until hydration, the table writes values without `Intl`:** a date as ISO 8601 in UTC, and a number as `String(value)`. The server and the reader can differ in locale and time zone, and a different text fails hydration. The description waits for hydration for the same reason. After hydration the table writes the locale's form.
4. **Each value cell carries `suppressHydrationWarning`.** The server and the client can hold different data for one row. The docs examples build dates in local time, so a server in UTC and a reader in Chicago hold different instants. Without the flag, React rendered the whole page again on the client and dropped the table. With it, React keeps the server text and attributes in that cell. A cell whose client text after hydration equals its hydration text keeps the server value until the data changes. That is the cost of data that differs between the server and the client.

Static and decorative charts are unchanged: a static chart has no table by contract, because its values sit beside it, and a decorative chart has no accessible content.

## Consequences

- **Measured on the docs site** (2026-12-15, dev server, `/preview/components/charts/*`): every one of the 69 chart examples renders; each interactive chart outside a List carries its table in server HTML; the List, static, and decorative examples carry none. In headless Chromium with `TZ=America/Chicago` and `TZ=Asia/Tokyo`, against a server in UTC, the bar chart overview hydrated with no error and kept its 91-row table.
- **More HTML and more nodes to hydrate on a server-rendered page:** up to 150 rows times the series for each interactive chart outside a List. Hydration adopts the nodes and creates none. No client code runs for it that did not run before, apart from one re-render of each series part and each table when hydration ends.
- **The screen reader's table list now names every server-rendered chart,** not only the focused ones. This reverses the accepted regression of 2026-10-08 for those charts.
- **The description's series sentence still arrives on the client.** The description renders inside the plot, before the series parts, so the server cannot know the series there. Moving it after the parts changes the reading order, which needs its own decision. The table header names the series in server HTML.
- The x column header reads the `xKey` until hydration, because an `AxisTitle` reads its own text from the DOM.

## Alternatives rejected

- **Server-rendered SVG of the marks:** a crawler gets path shapes, not values, and the server has no width or text metrics to lay them out.
- **The table for every chart, also on a client mount:** it reverses 2026-10-08 for the list pages that decision measured.
- **An opaque server table that the client replaces after hydration:** it creates every table node again on the client, and it needs a server-or-client branch in render.
