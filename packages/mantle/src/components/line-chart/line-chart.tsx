"use client";

import { ChartAxisTitlePrimitive } from "../chart/axis-title.js";
import type { AxisTitlePrimitiveProps } from "../chart/axis-title.js";
import type { ChartAccessibilityProps, ChartMode } from "../chart/context.js";
import { ChartCopyButtonPrimitive } from "../chart/copy-button.js";
import type { CopyButtonPrimitiveProps } from "../chart/copy-button.js";
import { ChartLegendPrimitive } from "../chart/legend.js";
import type { LegendPrimitiveProps } from "../chart/legend.js";
import { ChartListPrimitive } from "../chart/list.js";
import type { ChartListPrimitiveProps } from "../chart/list.js";
import {
	useGridPrimitive,
	useReferenceLinePrimitive,
	useSeriesPrimitive,
	useValueLabelsPrimitive,
	useXAxisPrimitive,
	useYAxisPrimitive,
} from "../chart/registration.js";
import { createLinePainter } from "../chart/line-painter.js";
import type {
	GridPrimitiveProps,
	ContinuousReferenceLinePrimitiveProps,
	ContinuousXAxisPrimitiveProps,
	ValueLabelsPrimitiveProps,
	YAxisPrimitiveProps,
} from "../chart/registration.js";
import { ChartRootPrimitive } from "../chart/root.js";
import type { ChartRootBaseProps } from "../chart/root.js";
import { useTooltipPrimitive } from "../chart/tooltip.js";
import type { TooltipPrimitiveProps } from "../chart/tooltip.js";
import type {
	ChartDatum,
	ChartDatumEvent,
	ContinuousXScale,
	CurveKind,
	LineStyle,
	PointShape,
	SeriesColor,
	YAxisSide,
} from "../chart/types.js";
import { createSvgBackend } from "../chart/svg-backend.js";

/** The mark of each series part, with the painter it brings. */
const LINE_MARK = { mark: "line", painter: createLinePainter } as const;

/**
 * Props for {@link LineChart.List}.
 */
type LineChartListProps = ChartListPrimitiveProps;

/**
 * Props for {@link LineChart.Root}. Lines never stack, so there is no
 * `stacked` prop.
 */
type LineChartRootProps<
	TDatum extends ChartDatum = ChartDatum,
	TMode extends ChartMode = "interactive",
> = Omit<ChartRootBaseProps, "stacked"> &
	ChartAccessibilityProps<TMode> & {
		/** Rows of data; each `LineChart.Line` reads one numeric key per row. */
		data: readonly TDatum[];
		/**
		 * The key of each row's x value. If no row has the key, the Root throws.
		 */
		xKey: Extract<keyof TDatum, string>;
		/**
		 * Override the auto-detected x scale (`Date` values → `"time"`, numbers →
		 * `"linear"`, strings → `"point"`).
		 */
		xScale?: ContinuousXScale;
	};

/**
 * Props for {@link LineChart.Line}.
 */
type LineChartLineProps = {
	/**
	 * The row key this series reads its numeric values from.
	 * If no row has the key, the chart throws, so put the key in every row, with
	 * `null` for no value. A row with no value renders a gap, unless `connectNulls`
	 * joins across it.
	 */
	dataKey: string;
	/** Display name for the legend, tooltip, and data table. Defaults to `dataKey`. */
	label?: string;
	/**
	 * The color the series paints: a mantle color name, the same `Color` that
	 * `Badge` takes, or any CSS color. Required: name every series' color on
	 * purpose. Give an "Other" series `"neutral"`, and a series that means good
	 * or bad a functional color such as `"danger"`.
	 *
	 * A static CSS color (raw hex) cannot follow the two themes, so prefer a
	 * `var(--your-token)` declared per theme.
	 *
	 * @example
	 * ```tsx
	 * <LineChart.Line dataKey="p99" label="p99" color="blue" />
	 * ```
	 */
	color: SeriesColor;
	/**
	 * Interpolation between points: `"linear"` (default), `"monotone"`
	 * (smoothed), or `"step"`.
	 */
	curve?: CurveKind;
	/**
	 * Draw point markers with a surface ring. `true` marks every point, and
	 * hides the markers when points are denser than ~12px apart. `"last"`
	 * marks only the last point that has a value, at any density: the end dot
	 * of a sparkline.
	 *
	 * @example
	 * ```tsx
	 * <LineChart.Line dataKey="used" label="Used" color="warning" markers="last" />
	 * ```
	 */
	markers?: boolean | "last";
	/**
	 * Join across `null`/missing values instead of leaving gaps. Gaps are the
	 * default and usually correct.
	 */
	connectNulls?: boolean;
	/**
	 * The glyph the hover dot, the painted point markers, and the legend key
	 * wear: `"circle"`, `"square"`, `"triangle"`, `"diamond"`,
	 * `"triangle-down"`, `"plus"`, `"cross"`, or `"star"`. Shape is a redundant
	 * encoding alongside color that keeps series distinguishable without color
	 * vision. Defaults to `"circle"`.
	 */
	shape?: PointShape;
	/**
	 * The stroke the line and its legend key draw: `"solid"` (the default),
	 * `"dashed"`, or `"dotted"`. Like `shape`, it keeps series apart without
	 * color, and it still reads on a dense line where markers hide.
	 *
	 * @example
	 * ```tsx
	 * <LineChart.Line dataKey="cached" label="Cached input" color="gray" lineStyle="dashed" />
	 * ```
	 */
	lineStyle?: LineStyle;
	/**
	 * The y axis whose scale places this series: `"left"` (the default) or
	 * `"right"`. A `"right"` series needs a {@link LineChart.YAxis} with `side="right"`.
	 */
	yAxis?: YAxisSide;
};

/**
 * Props for {@link LineChart.Grid}.
 */
type LineChartGridProps = GridPrimitiveProps;

/**
 * Props for {@link LineChart.XAxis}. The tick formatter receives the row's x
 * value: a `Date` on time scales, a number on linear scales, and the
 * category value on point scales. On a linear or time scale, `domain` fixes
 * either end of the axis.
 */
type LineChartXAxisProps = ContinuousXAxisPrimitiveProps;

/**
 * Props for {@link LineChart.YAxis}. Lines encode value by vertical position,
 * not length from a baseline, so `domain` can fix either end.
 */
type LineChartYAxisProps = YAxisPrimitiveProps;

/**
 * Props for {@link LineChart.ReferenceLine}: `y` for a horizontal line, or `x`
 * for a vertical one on a linear or time scale.
 */
type LineChartReferenceLineProps = ContinuousReferenceLinePrimitiveProps;

/**
 * Props for {@link LineChart.ValueLabels}.
 */
type LineChartValueLabelsProps = ValueLabelsPrimitiveProps;

/**
 * Props for {@link LineChart.Tooltip}.
 */
type LineChartTooltipProps = TooltipPrimitiveProps;

/**
 * Props for {@link LineChart.Legend}.
 */
type LineChartLegendProps = LegendPrimitiveProps;

/**
 * Props for {@link LineChart.CopyButton}.
 */
type LineChartCopyButtonProps = CopyButtonPrimitiveProps;

/**
 * The root of a line chart: owns the data, the scales, the renderer,
 * and the entire interaction contract (a crosshair snapped to the nearest x
 * with a tooltip reading every series, keyboard stepping with polite
 * announcements, an sr-only description, an sr-only data table, Enter/Space +
 * click activation). Rendering decimates to min/max per pixel column, so series
 * of 100k+ points stay smooth. Compose the chrome and series parts as
 * children.
 *
 * A Root mounts dormant: a shell of the plot, the named overlay, and its
 * sr-only description. It builds its paint surface and its engine
 * once it comes within one viewport of the visible area, takes focus, or
 * prints (on-screen charts first, a few milliseconds at a time), and it mounts
 * the sr-only data table once focus lands inside it. A list of charts pays
 * for the ones a reader can see, and a page of sparklines holds no hidden
 * tables until a reader asks for one. A server render holds the table
 * of each interactive chart outside a List from the first paint, so the
 * server HTML carries the data.
 *
 * The Root's own subtree is addressable by slot: `line-chart` on the wrapper,
 * then `line-chart-plot`, `line-chart-svg`,
 * `line-chart-crosshair`,
 * `line-chart-hover-band`, `line-chart-markers`, `line-chart-tooltip`,
 * `line-chart-description`, and, once focus lands inside the chart,
 * `line-chart-data-table`. A line chart shows the crosshair and one marker
 * dot per series, and never the band. The surface and the three layers are
 * engine-owned: absent from server HTML and from a dormant chart. The surface arrives at activation (near the viewport, on
 * focus, or before print), and the layers arrive on the first hover or
 * keyboard step. A static or
 * decorative chart inserts the surface alone. The tooltip
 * surface mounts on the first hover or keyboard step and stays.
 * Each hover dot carries `chart-active-point` plus a `data-shape` of
 * `"circle"`, `"square"`, `"triangle"`, `"diamond"`, `"triangle-down"`,
 * `"plus"`, `"cross"`, or `"star"`, naming the glyph its series wears.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"line-chart-description"` | The `sr-only` description the overlay's `aria-describedby` points at: the chart kind, the point count, the x range, the series labels, and, on an interactive chart, the keyboard instructions. Omitted when `mode="decorative"`. |
 * | `data-slot` | `"line-chart-data-table"` | The `sr-only` data table. Mounts once focus lands inside the chart (`data-engaged` appears) and stays. A server render holds it from the first paint, except inside a List. Interactive charts only. |
 * | `data-engaged` | present once engaged | On the Root. Appears once focus lands inside the chart, and never goes away. On the client, the data table mounts with it. Visibility paints the chart but never flips it. Interactive charts only. |
 * | `data-y-scale` | `"log"` or absent | On the Root. Present while a `YAxis` on either side has `scale={logScale}`. Absent on a linear chart. |
 * | `data-value` | a number | On each cell of the `sr-only` data table that shows a finite number, and on a numeric x row header. The raw number. A missing value has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartroot
 *
 * @example
 * ```tsx
 * const data = [
 *   { time: new Date("2026-07-18T10:00:00Z"), p50: 120, p99: 480 },
 *   { time: new Date("2026-07-18T10:01:00Z"), p50: 132, p99: 510 },
 *   { time: new Date("2026-07-18T10:02:00Z"), p50: 101, p99: 460 },
 * ];
 *
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Line dataKey="p99" label="p99" curve="monotone" color="emerald" />
 *   <LineChart.Tooltip />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const Root = <TDatum extends ChartDatum = ChartDatum, TMode extends ChartMode = "interactive">(
	props: LineChartRootProps<TDatum, TMode>,
) => (
	<ChartRootPrimitive
		kind="line"
		componentName="LineChart"
		slotName="line-chart"
		paintBackend={createSvgBackend}
		{...props}
	/>
);

/**
 * One line series. Renders nothing itself: it registers the series with the
 * chart, which paints it. Compose one `Line` per series; `null` and
 * missing values render as gaps unless `connectNulls` joins across them.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartline
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Line dataKey="p99" label="p99" curve="monotone" color="emerald" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const Line = (props: LineChartLineProps) => useSeriesPrimitive("LineChart.Line", LINE_MARK, props);

/**
 * Horizontal hairline gridlines behind the lines (renderless; the chart
 * paints it). Omit the part to omit the grid.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartgrid
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const Grid = (props: LineChartGridProps) => useGridPrimitive("LineChart.Grid", props);

/**
 * Tick labels along the bottom of the plot (renderless; the chart paints it).
 * Labels that would collide are skipped, never rotated.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartxaxis
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis tickFormat={(time) => (time instanceof Date ? time.toLocaleTimeString() : String(time))} />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const XAxis = (props: LineChartXAxisProps) => useXAxisPrimitive("LineChart.XAxis", props);

/**
 * Value tick labels along the left of the plot (renderless; the chart
 * paints it). Ticks land on clean thousands-separated numbers.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartyaxis
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis tickFormat={(value) => `${value}ms`} />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const YAxis = (props: LineChartYAxisProps) => useYAxisPrimitive("LineChart.YAxis", props);

/**
 * Props for {@link LineChart.AxisTitle}.
 */
type LineChartAxisTitleProps = AxisTitlePrimitiveProps;

/**
 * Names the axis it sits in, as HTML text beside the plot. Compose it inside
 * `LineChart.XAxis` or `LineChart.YAxis`. An x title sits under the plot and also heads
 * the x column of the sr-only data table. A y title reads bottom to top on
 * the left, and top to bottom beside a right axis. The title is one line, and
 * it truncates with an ellipsis, so keep it short.
 *
 * Renders a `div`; `asChild` swaps the element.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"line-chart-axis-title"` | Targets the title. |
 * | `data-axis` | `"x"` \| `"y"` | The axis the title names: `"y"` for a left or a right axis. |
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartaxistitle
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.XAxis>
 *     <LineChart.AxisTitle>time</LineChart.AxisTitle>
 *   </LineChart.XAxis>
 *   <LineChart.YAxis>
 *     <LineChart.AxisTitle>value</LineChart.AxisTitle>
 *   </LineChart.YAxis>
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 * </LineChart.Root>
 * ```
 */
const AxisTitle = (props: LineChartAxisTitleProps) => (
	<ChartAxisTitlePrimitive partName="LineChart.AxisTitle" slotName="line-chart" {...props} />
);

/**
 * A dashed horizontal marker at a y value, such as an SLO threshold, a budget,
 * or a limit, or a vertical marker at an x value, such as zero or a deploy
 * (renderless; the chart paints it).
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartreferenceline
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.ReferenceLine y={500} label="SLO" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const ReferenceLine = (props: LineChartReferenceLineProps) =>
	useReferenceLinePrimitive("LineChart.ReferenceLine", props);

/**
 * A formatted value label at each point of one line, such as the cost of each
 * week (renderless; the chart paints it). Compose one for each line to label,
 * with the line's `dataKey`.
 *
 * A label paints above its point, except at a dip: a point lower than the
 * point the line joins it to on each side. The line joins points across a gap
 * only with `connectNulls`, so without it a point beside a gap is no dip. An
 * end of the line is never a dip. The line climbs out of a dip on both sides
 * and can cross a label above it, so a dip's label paints below its point.
 * A dip too near the bottom of the plot for its label keeps the label above.
 *
 * The labels fit the chart's own width with no breakpoint. When the plot is
 * too narrow to show every label apart, the chart keeps the first label and
 * every Nth one after it, with the smallest N that keeps them apart, and
 * the last. When even the first and the last collide, the last label alone
 * paints. A chart under about 57px tall paints no labels. The labels move with the line, and a point with no value
 * has no label. A line long enough that the chart draws it one column per
 * device pixel paints no labels. The labels of each line thin on their own, so
 * two labeled lines can paint labels over each other where they meet: label
 * one line, or lines that stay apart.
 *
 * The labels are part of the painted surface, which assistive technology does
 * not read: the data table, the announcements, and the tooltip read each
 * value once. The labels are painted text, so they have no `data-slot`.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartvaluelabels
 *
 * @example
 * ```tsx
 * const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
 * const formatUsd = (value: number) => usd.format(value);
 *
 * <LineChart.Root data={data} xKey="week" aria-label="Token cost by week">
 *   <LineChart.XAxis />
 *   <LineChart.Line dataKey="costUsd" label="Cost" color="green" markers />
 *   <LineChart.ValueLabels dataKey="costUsd" format={formatUsd} />
 * </LineChart.Root>
 * ```
 */
const ValueLabels = (props: LineChartValueLabelsProps) =>
	useValueLabelsPrimitive("LineChart.ValueLabels", props);

/**
 * Customizes the hover/keyboard tooltip readout. The tooltip itself is part
 * of `LineChart.Root`'s interaction contract and renders even when this part
 * is absent. Compose it to format the label or values, append a footer, or
 * replace the content entirely via the render-prop `children`.
 *
 * **Structure.** A `children` readout renders inside a
 * `<div data-slot="line-chart-tooltip-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"line-chart-tooltip-label"` | On the `<div>` wrapping a `children` readout. The default readout has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linecharttooltip
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Tooltip valueFormat={(value) => `${value}ms`} footer="Click to view logs" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const Tooltip = (props: LineChartTooltipProps) => useTooltipPrimitive("LineChart.Tooltip", props);

/**
 * The legend: series names keyed by color swatches, rendered as real DOM in
 * flow below the plot by default. `placement` moves it above the plot or over
 * the plot's top-end corner. Always compose it on multi-series charts:
 * identity must never rely on color-matching alone. It renders nothing for a
 * single series (the chart's title already names it).
 *
 * **Structure.** A `children` render prop renders inside a
 * `<div data-slot="line-chart-legend-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"line-chart-legend"` | The legend list. |
 * | `data-slot` | `"line-chart-legend-label"` | On the `<div>` wrapping a `children` render prop. The default legend has none. |
 * | `data-placement` | `"bottom"` \| `"top"` \| `"inset"` | On the legend list, naming its `placement`: in flow below the plot (the default), in flow above it, or over the plot's top-end corner. |
 * | `data-line-style` | `"solid"` \| `"dashed"` \| `"dotted"` | On the stroke of each line key, naming the `lineStyle` its `LineChart.Line` draws. The stroke paints the pattern itself, so target this only to restyle a key. |
 * | `data-shape` | `"circle"` \| `"square"` \| `"triangle"` \| `"diamond"` \| `"triangle-down"` \| `"plus"` \| `"cross"` \| `"star"` | On the glyph riding each swatch's stroke, naming what its `LineChart.Line` wears: the `shape` it set, else the circle. The glyph clips itself to that shape, so target this only to restyle a key. |
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartlegend
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Grid />
 *   <LineChart.XAxis />
 *   <LineChart.YAxis />
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Line dataKey="p99" label="p99" curve="monotone" color="emerald" />
 *   <LineChart.Legend />
 * </LineChart.Root>
 * ```
 */
const Legend = (props: LineChartLegendProps) => (
	<ChartLegendPrimitive partName="LineChart.Legend" slotName="line-chart" {...props} />
);

/**
 * A button that copies the chart's current data to the clipboard as a
 * markdown table (ISO dates, plain numbers, one column per series). The table
 * pastes into Slack, issues, docs, spreadsheets, and LLM chats. Renders
 * in flow where composed (alongside `Legend`, below the plot); `Root` is
 * relatively positioned, so `className` can dock it over a corner instead
 * (e.g. `absolute right-0 top-0`).
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartcopybutton
 *
 * @example
 * ```tsx
 * <LineChart.Root data={data} xKey="time" aria-label="Request latency">
 *   <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *   <LineChart.Line dataKey="p99" label="p99" color="emerald" />
 *   <LineChart.Legend />
 *   <LineChart.CopyButton />
 * </LineChart.Root>
 * ```
 */
const CopyButton = (props: LineChartCopyButtonProps) => (
	<ChartCopyButtonPrimitive partName="LineChart.CopyButton" slotName="line-chart" {...props} />
);

/**
 * Groups a list of charts, such as one chart per card, so they share one
 * `role="status"` live region. A page of 100 charts mounts one region instead
 * of one per chart. Copy buttons announce in one shared region. Each chart keeps
 * its own tooltip, description, and data table.
 *
 * Renders a `div` (`line-chart-list`) that holds the charts in a `display: contents`
 * wrapper (`line-chart-list-items`), so a grid or flex layout on the List reaches
 * the cards, and the live region as its last child. No `asChild`: a list
 * element such as `ul` cannot hold the live region as a child.
 *
 * @see https://mantle.ngrok.com/components/charts/line-chart#linechartlist
 *
 * @example
 * ```tsx
 * <LineChart.List>
 *   {agents.map((agent) => (
 *     <LineChart.Root key={agent.id} data={agent.rows} xKey="time" aria-label={agent.name}>
 *       <LineChart.Line dataKey="p50" label="p50" color="blue" />
 *       <LineChart.Tooltip />
 *     </LineChart.Root>
 *   ))}
 * </LineChart.List>
 * ```
 */
const List = (props: LineChartListProps) => (
	<ChartListPrimitive slotName="line-chart-list" {...props} />
);

export type {
	//,
	ChartDatumEvent,
	ChartMode,
	SeriesColor,
	LineChartAxisTitleProps,
	LineChartCopyButtonProps,
	LineChartGridProps,
	LineChartLegendProps,
	LineChartListProps,
	LineChartLineProps,
	LineChartReferenceLineProps,
	LineChartRootProps,
	LineChartTooltipProps,
	LineChartValueLabelsProps,
	LineChartXAxisProps,
	LineChartYAxisProps,
};
export {
	//,
	Root,
	Line,
	Grid,
	XAxis,
	YAxis,
	AxisTitle,
	ReferenceLine,
	ValueLabels,
	Tooltip,
	Legend,
	CopyButton,
	List,
};
