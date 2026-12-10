/**
 * Re-exports for the Bar Chart component.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart
 */

import { logScale } from "../chart/log-scale.js";
import * as BarChartParts from "./bar-chart-parts.js";
/**
 * A bar chart for comparing values across categories, with
 * grouped and stacked variants. Each series names its own `color`. Interaction ships
 * with `Root` unconditionally: a per-category tooltip, keyboard stepping,
 * aria-live announcements, and an sr-only description. A Root builds and paints
 * its surface once it comes within one viewport of the visible area, takes
 * focus, or prints, and it mounts its sr-only data table once focus lands
 * inside it.
 *
 * **CSS variables (public API):**
 *
 * | CSS Variable | Default | Description |
 * | --- | --- | --- |
 * | `--color-chart-<name>` | per theme | The color a series with `color="<name>"` paints. Every mantle color name has one: the 600 step of its hue in light mode, and the 500 step in dark mode. Most names reach 3:1 contrast on the card surface, and the docs page lists the names that do not. |
 *
 * Two ways to change a series color, both public API. The `color` prop on
 * `BarChart.Bar` takes a color name or any CSS color. To restyle a color name
 * for one chart, redeclare its token on `Root`:
 * `className="[--color-chart-blue:var(--color-brand)]"`. Every token resolves in
 * `Root`'s own cascade, so a declaration scoped there wins for
 * that chart and leaves every other chart on the page alone.
 *
 * @useWhen Compare values across categories, with grouped or stacked bars.
 *
 * @siblings
 * - `LineChart`: the chart shows a trend across an ordered x axis, such as time.
 * - `AreaChart`: a total and its parts change across an ordered x axis, such as time.
 *
 * @do Pass `data` and `xKey` on `BarChart.Root`. Unless `mode="decorative"`, name the chart with
 * `aria-label` or `aria-labelledby`. Compose one `BarChart.Bar` for each series, with its `dataKey`,
 * `label`, and `color`, or with `BarChart.Level` parts in place of `color`.
 * @do Set `stacked` on `BarChart.Root` to stack every bar on the left axis. Grouped bars are the
 * default.
 * @do Compose `BarChart.Legend` on a chart with more than one series, and keep a chart to eight
 * series. Sum the rest into one "Other" series only when the values add up, such as counts. Do not
 * sum percentiles, averages, or rates.
 * @do Keep `data` and each `tickFormat` function stable between renders. The chart compares them by
 * identity, so a new array or a new function paints the chart again.
 * @dont Set `layout="vertical"` for horizontal bars, as Recharts teaches. Set
 * `orientation="horizontal"` on `BarChart.Root`: `orientation` names the direction the bars point.
 * @dont Give each `BarChart.Bar` a `stackId`, as Recharts teaches. `stacked` on the root stacks the
 * left-axis bars in the order they register.
 * @dont Wrap the chart in a `ResponsiveContainer` or set `width` and `height`, as Recharts teaches.
 * `BarChart.Root` fills its width at 16:9. Set another size in `className`, such as
 * `className="aspect-auto h-52"`.
 * @dont Leave out `color` and expect a palette, as Tremor's `colors` and Chart.js defaults teach. Each
 * `BarChart.Bar` requires a `color`, unless it composes `BarChart.Level` parts with one base level
 * that has no `from`.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart
 *
 * @example
 * Composition:
 * ```
 * BarChart.Root
 * ├── BarChart.Grid
 * ├── BarChart.XAxis
 * │   └── BarChart.AxisTitle
 * ├── BarChart.YAxis
 * │   └── BarChart.AxisTitle
 * ├── BarChart.Bar (one per series)
 * │   └── BarChart.Level (optional, one per level)
 * ├── BarChart.ReferenceLine
 * ├── BarChart.EmptySlot
 * ├── BarChart.Tooltip
 * ├── BarChart.Legend
 * └── BarChart.CopyButton
 * ```
 *
 * A List groups Roots:
 * ```
 * BarChart.List
 * └── BarChart.Root (one per chart)
 * ```
 *
 * @example
 * ```tsx
 * const data = [
 *   { month: "January", desktop: 186, mobile: 80 },
 *   { month: "February", desktop: 305, mobile: 200 },
 *   { month: "March", desktop: 237, mobile: 120 },
 * ];
 *
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
 *   <BarChart.Tooltip />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const BarChart = BarChartParts;

export {
	//,
	BarChart,
	logScale,
};
export type {
	//,
	BarChartAxisTitleProps,
	BarChartBarProps,
	BarChartCopyButtonProps,
	BarChartEmptySlotProps,
	BarChartGridProps,
	BarChartLegendProps,
	BarChartLevelProps,
	BarChartListProps,
	BarChartReferenceLineProps,
	BarChartRootProps,
	BarChartTooltipProps,
	BarChartXAxisProps,
	BarChartYAxisProps,
	ChartDatumEvent,
	ChartMode,
	SeriesColor,
} from "./bar-chart.js";
