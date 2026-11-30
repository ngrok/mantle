# Each series part brings the paint code of its mark

**Date:** 2026-11-29
**Status:** Accepted
**Amends:** the deferred item "Marks for each family through the factory seam" of [2026-11-13-chart-audit-pass.md](./2026-11-13-chart-audit-pass.md). Its trigger was the next change that touches the paint path of more than one family, and #1994 (a line or an area over bars) was that change.
**Evidence:** `node ./scripts/bundle-size.ts --dist <dist> --json <out>` (Vite 8.4.0, Node 26, gzip level 9) over two clean package builds in one orb. "Base" is `main` at `700b9802`. The chart scenarios are in `packages/mantle/bundle-size.json`, so CI reports them on each pull request. Eight more variants (each family with `AxisTitle` or `logScale`, a line chart with an area, and a sparkline) were measured with local entries. Issue #2013 holds the per-PR growth.

## Context

In one cycle every chart grew by about 4.5 KB gzip, also a chart that uses none of the new features: mixed marks (#1994), a right y axis (#1996), `AxisTitle` (#2001), `logScale` (#2003), and an x domain (#2009). The engine is one module, so each family ships the code of every family. To size each candidate, we removed its code from `engine.ts` and built the package again:

| Code removed from the engine                                 | Gzip saved on each chart |
| ------------------------------------------------------------ | ------------------------ |
| Line, area, and decimation paint                             | 2.65 KB                  |
| Bar paint (vertical, horizontal, empty slots)                | 1.85 KB                  |
| Right-axis alignment to the left grid                        | 0.69 KB                  |
| The log-scale hooks (plot columns, the glide between scales) | 0.50 KB                  |
| The `XAxis` domain window                                    | 0.38 KB                  |

## Decision

1. **A series part passes its painter when it registers.** `BarChart.Bar` passes `createBarPainter` (`bar-painter.ts`). `LineChart.Line` and `AreaChart.Area` pass `createLinePainter` (`line-painter.ts`), which also owns the decimation cache. The store keeps one painter for each mark. The engine makes a painter on its first paint and calls it one time for each mark in a frame, in the old order: areas, then bars, then lines. A painter reads the engine through a `MarkHost` (`mark-painter.ts`), as the scatter view reads it through `ScatterHost`. `BarChart.EmptySlot` brings the bar painter too, because a bar chart of lines alone still outlines its empty slots.
2. **A `YScale` brings the engine code of a scaled axis.** `YScale` gains a required `engine` field, and `logScale` sets it to `createScaledAxes` (`scaled-axes.ts`): the plotted columns, the key of a scale change, and the glide from one scale to the next. The engine makes it from the first `YAxis` scale and keeps it for its life, so a switch back to linear still glides. Cody approved the sketch in the Amp thread, as a `patch`: `YScale` has no exported name and no docs.
3. **Behavior does not change.** The paint code moved with no change to its logic. Paint and hit testing stay synchronous, the hit test stays in the engine, and the decimation cache keeps its key and its clear at ingest. `import-boundary.test.ts` fails when a bar painter comes back into Line or Area, or a line painter into Bar, ScatterPlot, or WorldMap.

## Consequences

| Scenario (gzip, before render) | Base     | This change | Change   |
| ------------------------------ | -------- | ----------- | -------- |
| `bar-chart`                    | 45,316 B | 43,392 B    | −1,924 B |
| `line-chart`                   | 45,398 B | 44,051 B    | −1,347 B |
| `area-chart`                   | 44,500 B | 43,191 B    | −1,309 B |
| `scatter-plot`                 | 43,628 B | 40,009 B    | −3,619 B |
| `bar-chart-with-line`          | 45,329 B | 45,929 B    | +600 B   |

- With `AxisTitle` or `logScale`, each family saves within 60 B of the figures above. A line chart with an area saves 1,304 B, and a sparkline 1,326 B.
- The seam costs about 0.6 KB: the removal sizes above minus the measured savings. The two painter modules, their cross-chunk imports, and the host closures cost it. A chart that composes a bar and a line pays the seam and both painters, so it grows by 600 B.
- The package `dist` has two more static chunks: one for each painter, apart from the `"use client"` chunk of its family. Nothing loads lazily, and a consumer's bundler merges them into the page as before.

The scaled-axes move (#2013), measured the same way against `main` at `439ce82f`:

| Scenario (gzip, before render) | Base     | This change | Change |
| ------------------------------ | -------- | ----------- | ------ |
| `bar-chart`                    | 43,392 B | 43,125 B    | −267 B |
| `line-chart`                   | 44,051 B | 43,801 B    | −250 B |
| `area-chart`                   | 43,191 B | 42,941 B    | −250 B |
| `scatter-plot`                 | 40,009 B | 39,741 B    | −268 B |
| `bar-chart-with-line`          | 45,929 B | 45,692 B    | −237 B |

- Each family with `logScale` grows by 336 to 342 B (local entries). It pays for the seam: the host closures and the field names that the minifier cannot shorten across a chunk.
- The code joins the existing chunk of `logScale`, so `dist` keeps its chunk count.

## Measured and not shipped

- **The right y axis and the `XAxis` domain** (0.69 KB and 0.38 KB). Each is a prop value on a part that every chart imports. A split with no load step needs a new import at the call site, which is a breaking `minor`. [2026-11-12](./2026-11-12-chart-engine-optimization.md) rejected a breaking split for 1.5 KB.
- **`AxisTitle`** (+227 B). Its code is in the store and the data table, and it is too small to split.
