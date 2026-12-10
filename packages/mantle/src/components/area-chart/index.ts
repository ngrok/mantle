/**
 * Re-exports for the Area Chart component.
 *
 * @see https://mantle.ngrok.com/components/charts/area-chart
 */

import { logScale } from "../chart/log-scale.js";
import * as AreaChartParts from "./area-chart-parts.js";
/**
 * An area chart for showing how values (and, when stacked, a
 * total and its parts) change over a continuous x axis. Each area fills with
 * a 10% wash of the series color plus a 2px band-edge stroke; the Root-level
 * `stacked` prop stacks the series in registration order from the baseline.
 * Each series names its own `color`. Interaction ships with `Root`
 * unconditionally: a crosshair with an every-series tooltip, keyboard
 * stepping, aria-live announcements, and an sr-only description. A Root builds
 * and paints its surface once it comes within one viewport of the visible
 * area, takes focus, or prints, and it mounts its sr-only data table once
 * focus lands inside it. Large datasets decimate before painting.
 *
 * **CSS variables (public API):**
 *
 * | CSS Variable | Default | Description |
 * | --- | --- | --- |
 * | `--color-chart-<name>` | per theme | The color a series with `color="<name>"` paints. Every mantle color name has one: the 600 step of its hue in light mode, and the 500 step in dark mode. Most names reach 3:1 contrast on the card surface, and the docs page lists the names that do not. |
 *
 * Two ways to change a series color, both public API. The `color` prop on
 * `AreaChart.Area` takes a color name or any CSS color. To restyle a color name for one chart,
 * redeclare its token on `Root`:
 * `className="[--color-chart-blue:var(--color-brand)]"`. Every token resolves in
 * `Root`'s own cascade, so a declaration scoped there wins for
 * that chart and leaves every other chart on the page alone.
 *
 * @useWhen Show how a volume, or a total and its parts, changes across an ordered x axis, such as
 * time.
 *
 * @siblings
 * - `LineChart`: the series are trends to compare, and filled areas would hide where they cross.
 * - `BarChart`: the reader compares values across categories by bar length from zero.
 *
 * @do Pass `data` and `xKey` on `AreaChart.Root`. Unless `mode="decorative"`, name the chart with
 * `aria-label` or `aria-labelledby`. Compose one `AreaChart.Area` for each series, with its `dataKey`,
 * `label`, and `color`.
 * @do Set `stacked` on `AreaChart.Root` to show a total and its parts. The first series that
 * registers sits at the baseline.
 * @do Compose `AreaChart.Legend` on a chart with more than one series, and keep a chart to eight
 * series. Sum the rest into one "Other" series with `color="neutral"` only when the values add up,
 * such as counts. Do not sum percentiles, averages, or rates.
 * @do Keep `data` and each `tickFormat` function stable between renders. The chart compares them by
 * identity, so a new array or a new function paints the chart again.
 * @dont Give each `AreaChart.Area` a `stackId`, as Recharts teaches. `stacked` on the root stacks every
 * area on the left axis. A stacked chart throws on a right-axis area.
 * @dont Wrap the chart in a `ResponsiveContainer` or set `width` and `height`, as Recharts teaches.
 * `AreaChart.Root` fills its width at 16:9. Set another size in `className`, such as
 * `className="aspect-auto h-52"`.
 * @dont Leave out `color` and expect a palette, as Tremor's `colors` and Chart.js defaults teach. Each
 * `AreaChart.Area` requires a `color`, such as `color="blue"`.
 * @dont Overlap many filled series to compare trends. Use a `LineChart`, where the fills cannot hide
 * where the series cross.
 *
 * @see https://mantle.ngrok.com/components/charts/area-chart
 *
 * @example
 * Composition:
 * ```
 * AreaChart.Root
 * ├── AreaChart.Grid
 * ├── AreaChart.XAxis
 * │   └── AreaChart.AxisTitle
 * ├── AreaChart.YAxis
 * │   └── AreaChart.AxisTitle
 * ├── AreaChart.Area (one per series)
 * ├── AreaChart.ReferenceLine
 * ├── AreaChart.Tooltip
 * ├── AreaChart.Legend
 * └── AreaChart.CopyButton
 * ```
 *
 * A List groups Roots:
 * ```
 * AreaChart.List
 * └── AreaChart.Root (one per chart)
 * ```
 *
 * @example
 * ```tsx
 * const data = [
 *   { date: new Date("2026-07-15"), http: 4200, tcp: 1400 },
 *   { date: new Date("2026-07-16"), http: 5100, tcp: 1650 },
 *   { date: new Date("2026-07-17"), http: 4700, tcp: 1500 },
 * ];
 *
 * <AreaChart.Root data={data} xKey="date" stacked aria-label="Traffic by protocol">
 *   <AreaChart.Grid />
 *   <AreaChart.XAxis />
 *   <AreaChart.YAxis />
 *   <AreaChart.Area dataKey="http" label="HTTP" color="blue" />
 *   <AreaChart.Area dataKey="tcp" label="TCP" color="emerald" />
 *   <AreaChart.Tooltip />
 *   <AreaChart.Legend />
 * </AreaChart.Root>
 * ```
 */
const AreaChart = AreaChartParts;

export {
	//,
	AreaChart,
	logScale,
};
export type {
	//,
	AreaChartAreaProps,
	AreaChartAxisTitleProps,
	AreaChartCopyButtonProps,
	AreaChartGridProps,
	AreaChartLegendProps,
	AreaChartListProps,
	AreaChartReferenceLineProps,
	AreaChartRootProps,
	AreaChartTooltipProps,
	AreaChartXAxisProps,
	AreaChartYAxisProps,
	ChartDatumEvent,
	ChartMode,
	SeriesColor,
} from "./area-chart.js";
