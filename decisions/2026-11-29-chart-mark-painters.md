# Each series part brings the paint code of its mark

**Date:** 2026-11-29
**Status:** Accepted
**Amends:** the deferred item "Marks for each family through the factory seam" of [2026-11-13-chart-audit-pass.md](./2026-11-13-chart-audit-pass.md). Its trigger was the next change that touches the paint path of more than one family, and #1994 (a line or an area over bars) was that change.
**Evidence:** `node ./scripts/bundle-size.ts --dist <dist> --json` (Vite 8.4.0, Node 26, gzip level 9) over two clean package builds in one orb, with 13 chart scenarios added locally. "Base" is `main` at `700b9802`. Issue #2013 holds the per-PR growth.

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

1. **A series part passes its painter when it registers.** `BarChart.Bar` passes `createBarPainter` (`bar-painter.ts`). `LineChart.Line` and `AreaChart.Area` pass `createLinePainter` (`line-painter.ts`), which also owns the decimation cache. The store keeps one painter for each mark. The engine makes a painter on its first paint and calls it one time for each mark in a frame, in the old order: areas, then bars, then lines. A painter reads the engine through a `MarkHost` (`mark-painter.ts`), as the scatter view reads it through `ScatterHost`.
2. **Behavior does not change.** The paint code moved with no change to its logic. Paint and hit testing stay synchronous, the hit test stays in the engine, and the decimation cache keeps its key and its clear at ingest. `import-boundary.test.ts` fails when a bar painter comes back into Line or Area, or a line painter into Bar, ScatterPlot, or WorldMap.

## Consequences

| Scenario (gzip, before render)      | Base     | This change | Change   |
| ----------------------------------- | -------- | ----------- | -------- |
| `bar-chart`                         | 45,316 B | 43,375 B    | −1,941 B |
| `line-chart` (with `ReferenceLine`) | 45,398 B | 44,091 B    | −1,307 B |
| `area-chart`                        | 44,500 B | 43,222 B    | −1,278 B |
| `sparkline` (`Root` and `Line`)     | 44,174 B | 42,872 B    | −1,302 B |
| `scatter`                           | 43,629 B | 39,990 B    | −3,639 B |
| `bar-chart` + `LineChart.Line`      | 45,329 B | 45,962 B    | +633 B   |

- With `AxisTitle`, with `logScale`, and with `AreaChart.Area` in a line chart, each family saves within 50 B of the figures above.
- The seam costs about 0.6 KB: the removal sizes above minus the measured savings. The two painter modules, their cross-chunk imports, and the host closures cost it. A chart that composes a bar and a line pays the seam and both painters, so it grows by 633 B.
- The package `dist` has two more static chunks: one for each painter, apart from the `"use client"` chunk of its family. Nothing loads lazily, and a consumer's bundler merges them into the page as before.

## Measured and not shipped

- **The log-scale hooks on `logScale`** (0.50 KB before a seam). The hook must be a field of `YScale`, and the `YAxis` `scale` prop takes any `YScale` that a consumer writes, so the change needs an API sketch.
- **The right y axis and the `XAxis` domain** (0.69 KB and 0.38 KB). Each is a prop value on a part that every chart imports. A split with no load step needs a new import at the call site, which is a breaking `minor`. [2026-11-12](./2026-11-12-chart-engine-optimization.md) rejected a breaking split for 1.5 KB.
- **`AxisTitle`** (+227 B). Its code is in the store and the data table, and it is too small to split.
