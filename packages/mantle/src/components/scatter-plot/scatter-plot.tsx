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
	useXAxisPrimitive,
	useYAxisPrimitive,
} from "../chart/registration.js";
import type {
	GridPrimitiveProps,
	ReferenceLinePrimitiveProps,
	XAxisPrimitiveProps,
	YAxisPrimitiveProps,
} from "../chart/registration.js";
import { ChartRootPrimitive } from "../chart/root.js";
import type { ChartRootBaseProps } from "../chart/root.js";
import { useTooltipPrimitive } from "../chart/tooltip.js";
import type { TooltipPrimitiveProps } from "../chart/tooltip.js";
import type {
	ChartDatum,
	ChartDatumEvent,
	PointShape,
	PointSize,
	SeriesColor,
	YAxisSide,
	YDomain,
} from "../chart/types.js";
import { createCanvasBackend } from "../chart/canvas-backend.js";
import { createScatterView, preloadScatter3d } from "../chart/scatter-engine.js";
import { useChartContext } from "../chart/context.js";
import { TREND_PAINTS } from "../chart/trend-line.js";
import type { TrendFit } from "../chart/trend-line.js";
import { useEffect, useId, useLayoutEffect } from "react";
import invariant from "tiny-invariant";

/** The mark of each point part. A scatter view paints it, so it brings no painter. */
const SCATTER_MARK = { mark: "scatter" } as const;

/**
 * Props for {@link ScatterPlot.List}.
 */
type ScatterPlotListProps = ChartListPrimitiveProps;

/**
 * Props for {@link ScatterPlot.Root}. Scatter x values must be continuous
 * (numbers or `Date`s; there is no categorical scatter axis). Set `zKey` to
 * switch the chart into the 3D projection: points render inside a rotatable
 * cube (drag to orbit), depth-sorted with gentle perspective.
 *
 * Keep it to eight series or fewer: the top seven, plus an "Other" series in
 * `"neutral"`. Scatter is an all-pairs chart form: any point can land next to a
 * point from any other series, so every pair of series colors must stay apart.
 * Mantle does not guarantee that any set of colors stays apart. To show more
 * series, facet into small multiples.
 */
type ScatterPlotRootProps<
	TDatum extends ChartDatum = ChartDatum,
	TMode extends ChartMode = "interactive",
> = Omit<ChartRootBaseProps, "stacked"> &
	ChartAccessibilityProps<TMode> & {
		/** Rows of data; each row is one point per composed `ScatterPlot.Point` series. */
		data: readonly TDatum[];
		/**
		 * The key of each row's x value (number or `Date`). If no row has the key, the Root throws.
		 */
		xKey: Extract<keyof TDatum, string>;
		/** Override the auto-detected x scale (`Date` values → `"time"`, numbers → `"linear"`). */
		xScale?: "linear" | "time";
	} & ScatterPlotDepthProps<TDatum>;

/**
 * The 3D half of {@link ScatterPlot.Root}'s props: `dimensions` only means
 * something in the 3D projection, so it is only representable alongside
 * `zKey`.
 */
type ScatterPlotDepthProps<TDatum extends ChartDatum = ChartDatum> =
	| {
			/**
			 * The key of each row's depth value. When set, the scatter renders in
			 * 3D: drag the plot to rotate the cube. Axis parts and reference lines
			 * apply to the 2D projection only and are ignored in 3D (the cube frame
			 * carries orientation). If no row has the key, the Root throws. The 3D
			 * code loads when a Root with a `zKey` mounts, so a 2D scatter plot
			 * never downloads it.
			 */
			zKey: Extract<keyof TDatum, string>;
			/**
			 * How many axes the cloud currently occupies (default `3`). Changing it
			 * morphs the points onto the x axis line (`1`), the xy plane (`2`), or
			 * the full cube (`3`) with a smooth glide. This is the pattern behind "click
			 * 1D/2D/3D to see the clusters separate" explainers. The y and z frame
			 * edges fade in with their dimension.
			 */
			dimensions?: 1 | 2 | 3;
	  }
	| {
			zKey?: never;
			dimensions?: never;
	  };

/**
 * Props for {@link ScatterPlot.Point}.
 */
type ScatterPlotPointProps = {
	/**
	 * The row key this series reads its y values from.
	 * If no row has the key, the chart throws, so put the key in every row, with
	 * `null` for no value. A row with no value renders a gap.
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
	 * <ScatterPlot.Point dataKey="latency" label="Latency" color="blue" />
	 * ```
	 */
	color: SeriesColor;
	/**
	 * The glyph this series' points wear, mirrored by the legend key and the
	 * hover dot: `"circle"`, `"square"`, `"triangle"`, `"diamond"`,
	 * `"triangle-down"`, `"plus"`, `"cross"`, or `"star"`. Shape is the
	 * redundant encoding that keeps overlapping clouds distinguishable without
	 * color vision. Defaults to `"circle"`.
	 */
	shape?: PointShape;
	/**
	 * The size of this series' points in 2D: `"md"` (the default) is a 4px
	 * radius with a 2px surface ring, and `"sm"` is a 2px radius with no ring.
	 * Set `"sm"` to keep a dense cloud quiet under a `ScatterPlot.TrendLine`.
	 * The hover dot and the 24px hit radius do not change. The 3D projection
	 * ignores it.
	 *
	 * @default "md"
	 */
	size?: PointSize;
	/**
	 * The y axis whose scale places this series: `"left"` (the default) or
	 * `"right"`. A `"right"` series needs a {@link ScatterPlot.YAxis} with `side="right"`.
	 */
	yAxis?: YAxisSide;
};

/**
 * Props for {@link ScatterPlot.TrendLine}.
 */
type ScatterPlotTrendLineProps = {
	/** The `dataKey` of the `ScatterPlot.Point` series to fit. A key that matches no series paints nothing. */
	dataKey: string;
	/**
	 * The fit to draw. `"linear"` (the default) is the ordinary least-squares
	 * line through the series' points.
	 *
	 * @default "linear"
	 */
	fit?: TrendFit;
};

/**
 * Props for {@link ScatterPlot.Grid}.
 */
type ScatterPlotGridProps = GridPrimitiveProps;

/**
 * Props for {@link ScatterPlot.XAxis}.
 */
type ScatterPlotXAxisProps = XAxisPrimitiveProps;

/**
 * Props for {@link ScatterPlot.YAxis}.
 */
type ScatterPlotYAxisProps = YAxisPrimitiveProps<YDomain, false>;

/**
 * Props for {@link ScatterPlot.ReferenceLine}.
 */
type ScatterPlotReferenceLineProps = ReferenceLinePrimitiveProps;

/**
 * Props for {@link ScatterPlot.Tooltip}.
 */
type ScatterPlotTooltipProps = TooltipPrimitiveProps;

/**
 * Props for {@link ScatterPlot.Legend}.
 */
type ScatterPlotLegendProps = LegendPrimitiveProps;

/**
 * Props for {@link ScatterPlot.CopyButton}.
 */
type ScatterPlotCopyButtonProps = CopyButtonPrimitiveProps;

/**
 * The root of a scatter plot: owns the data, the scales, the canvas
 * renderer, and the entire interaction contract (the tooltip, keyboard
 * stepping with polite announcements, an sr-only description, an sr-only
 * data table, Enter/Space + click activation). Hovering hits the nearest
 * point within 24px (never a pinpoint target); the tooltip reads that point's
 * series, x, and y (and z in 3D). With `zKey` the plot becomes a rotatable
 * 3D cube: drag to orbit, with points depth-sorted under gentle perspective.
 *
 * A Root mounts dormant: a shell of the plot, the named overlay, and its
 * sr-only description. It builds its canvas and its engine
 * once it comes within one viewport of the visible area, takes focus, or
 * prints (on-screen charts first, a few milliseconds at a time), and it mounts
 * the sr-only data table once focus lands inside it. A list of charts pays
 * for the ones a reader can see, and a page of sparklines holds no hidden
 * tables until a reader asks for one. A server render holds the table
 * of each interactive chart outside a List from the first paint, so the
 * server HTML carries the data.
 *
 * The Root's own subtree is addressable by slot: `scatter-plot` on the wrapper,
 * then `scatter-plot-plot`, `scatter-plot-canvas`, `scatter-plot-crosshair`,
 * `scatter-plot-hover-band`, `scatter-plot-markers`, `scatter-plot-tooltip`,
 * `scatter-plot-description`, and, once focus lands inside the chart,
 * `scatter-plot-data-table`. A scatter plot shows one marker dot on the hit
 * point, and never the crosshair or the band. The canvas and the three
 * layers are engine-owned: absent from server HTML and from a dormant chart. The canvas arrives at activation (near the viewport, on
 * focus, or before print), and the layers arrive on the first hover or
 * keyboard step. A
 * static or decorative chart inserts the canvas alone. The
 * tooltip surface mounts on the first hover or keyboard step and stays. That dot carries `chart-active-point` plus a `data-shape` of
 * `"circle"`, `"square"`, `"triangle"`, `"diamond"`, `"triangle-down"`,
 * `"plus"`, `"cross"`, or `"star"`, naming the glyph its series wears.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"scatter-plot-description"` | The `sr-only` description the overlay's `aria-describedby` points at: the chart kind, the point count, the x range, the series labels, and, on an interactive chart, the keyboard instructions. Omitted when `mode="decorative"`. |
 * | `data-slot` | `"scatter-plot-data-table"` | The `sr-only` data table. Mounts once focus lands inside the chart (`data-engaged` appears) and stays. A server render holds it from the first paint, except inside a List. Interactive charts only. |
 * | `data-engaged` | present once engaged | On the Root. Appears once focus lands inside the chart, and never goes away. On the client, the data table mounts with it. Visibility paints the chart but never flips it. Interactive charts only. |
 * | `data-value` | a number | On each cell of the `sr-only` data table that shows a finite number, and on a numeric x row header. The raw number. A missing value has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotroot
 *
 * @example
 * ```tsx
 * const data = [
 *   { latency: 12, throughputA: 840, throughputB: 720 },
 *   { latency: 28, throughputA: 610, throughputB: 590 },
 *   { latency: 45, throughputA: 340, throughputB: 410 },
 * ];
 *
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Point dataKey="throughputB" label="Region B" color="emerald" />
 *   <ScatterPlot.Tooltip />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const Root = <TDatum extends ChartDatum = ChartDatum, TMode extends ChartMode = "interactive">(
	props: ScatterPlotRootProps<TDatum, TMode>,
) => {
	const is3d = props.zKey != null;
	// Why at mount and not at the first paint: a chart that activates for
	// print paints at once, and the print snapshot cannot wait for an import.
	useEffect(() => {
		if (is3d) {
			preloadScatter3d().catch(() => {
				// The loader reports the failure, and the first 3D paint loads it again.
			});
		}
	}, [is3d]);
	return (
		<ChartRootPrimitive
			kind="scatter"
			componentName="ScatterPlot"
			slotName="scatter-plot"
			// Why canvas: a point cloud past a few thousand marks redraws faster there.
			paintBackend={createCanvasBackend}
			scatterView={createScatterView}
			{...props}
		/>
	);
};

/**
 * One point series. Renders nothing itself: it registers the series with the
 * chart, which paints its points on canvas (by default r=4 dots with a
 * surface ring, degrading gracefully past thousands of points).
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotpoint
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Point dataKey="throughputB" label="Region B" color="emerald" />
 *   <ScatterPlot.Tooltip />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const Point = (props: ScatterPlotPointProps) =>
	useSeriesPrimitive("ScatterPlot.Point", SCATTER_MARK, props);

/**
 * A fitted line through one series' points, so a reader sees the slope of the
 * relationship and not only the cloud. Renderless (painted on canvas over every
 * series); 2D only (ignored in the 3D projection).
 *
 * The line is solid, 2px, and in the series' color. It runs from the series'
 * lowest x to its highest x, and never past them. The plot clips an end
 * that falls past the y range. It fades in with its series, and fits again
 * on each data update. A series with fewer than two points, or with every point at one x,
 * draws no line. The legend, the tooltip, and the data table do not show it.
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplottrendline
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="tokens" aria-label="Time to first token by prompt length">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="uncached" label="Uncached" color="sky" size="sm" />
 *   <ScatterPlot.Point dataKey="cached" label="Cached" color="pink" shape="diamond" size="sm" />
 *   <ScatterPlot.TrendLine dataKey="uncached" fit="linear" />
 *   <ScatterPlot.TrendLine dataKey="cached" fit="linear" />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const TrendLine = (props: ScatterPlotTrendLineProps): null => {
	const context = useChartContext("ScatterPlot.TrendLine");
	invariant(
		// Why the name too: `WorldMap.Root` is a scatter kind, and its view paints no trend line.
		context.componentName === "ScatterPlot",
		() => `ScatterPlot.TrendLine cannot be composed inside ${context.componentName}.Root.`,
	);
	const id = useId();
	const { dataKey, fit = "linear" } = props;
	useLayoutEffect(
		() => context.store.registerTrendLine(id, { dataKey, paint: TREND_PAINTS[fit] }),
		[context.store, id, dataKey, fit],
	);
	return null;
};

/**
 * Hairline gridlines behind the points. Renderless (painted on canvas); 2D only
 * (the 3D cube frame carries orientation). Omit the part to omit the grid.
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotgrid
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid lines="both" />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const Grid = (props: ScatterPlotGridProps) => useGridPrimitive("ScatterPlot.Grid", props);

/**
 * Value labels along the bottom of the plot (renderless; painted on canvas;
 * 2D only). Labels that would collide are skipped, never rotated.
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotxaxis
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis tickFormat={(value) => `${value}ms`} />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const XAxis = (props: ScatterPlotXAxisProps) => useXAxisPrimitive("ScatterPlot.XAxis", props);

/**
 * Value tick labels along the left of the plot (renderless; painted on
 * canvas; 2D only). Ticks land on clean thousands-separated numbers.
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotyaxis
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis tickFormat={(value) => `${value / 1000}k`} />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const YAxis = (props: ScatterPlotYAxisProps) => useYAxisPrimitive("ScatterPlot.YAxis", props);

/**
 * Props for {@link ScatterPlot.AxisTitle}.
 */
type ScatterPlotAxisTitleProps = AxisTitlePrimitiveProps;

/**
 * Names the axis it sits in, as HTML text beside the plot. Compose it inside
 * `ScatterPlot.XAxis` or `ScatterPlot.YAxis`. An x title sits under the plot and also heads
 * the x column of the sr-only data table. A y title reads bottom to top on
 * the left, and top to bottom beside a right axis. The title is one line, and
 * it truncates with an ellipsis, so keep it short. A 3D plot labels
 * its own frame from the data keys, so it shows no title.
 *
 * Renders a `div`; `asChild` swaps the element.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"scatter-plot-axis-title"` | Targets the title. |
 * | `data-axis` | `"x"` \| `"y"` | The axis the title names: `"y"` for a left or a right axis. |
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotaxistitle
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="tokens" aria-label="Time to first token by prompt length">
 *   <ScatterPlot.XAxis>
 *     <ScatterPlot.AxisTitle>tokens</ScatterPlot.AxisTitle>
 *   </ScatterPlot.XAxis>
 *   <ScatterPlot.YAxis>
 *     <ScatterPlot.AxisTitle>value</ScatterPlot.AxisTitle>
 *   </ScatterPlot.YAxis>
 *   <ScatterPlot.Point dataKey="ttft" label="Cached" color="blue" />
 * </ScatterPlot.Root>
 * ```
 */
const AxisTitle = (props: ScatterPlotAxisTitleProps) => (
	<ChartAxisTitlePrimitive partName="ScatterPlot.AxisTitle" slotName="scatter-plot" {...props} />
);

/**
 * A dashed horizontal marker at a y value. Renderless (painted on canvas); 2D
 * only (ignored in the 3D projection).
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotreferenceline
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Grid />
 *   <ScatterPlot.XAxis />
 *   <ScatterPlot.YAxis />
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.ReferenceLine y={500} label="Target" />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const ReferenceLine = (props: ScatterPlotReferenceLineProps) =>
	useReferenceLinePrimitive("ScatterPlot.ReferenceLine", props);

/**
 * Customizes the hover/keyboard tooltip readout. The tooltip itself is part
 * of `ScatterPlot.Root`'s interaction contract and renders even when this
 * part is absent. Compose it to format the label or values, append a footer,
 * or replace the content entirely via the render-prop `children`.
 * In 3D the readout also carries the point's z value.
 *
 * **Structure.** A `children` readout renders inside a
 * `<div data-slot="scatter-plot-tooltip-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"scatter-plot-tooltip-label"` | On the `<div>` wrapping a `children` readout. The default readout has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplottooltip
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Tooltip valueFormat={(value) => `${value} rps`} />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const Tooltip = (props: ScatterPlotTooltipProps) =>
	useTooltipPrimitive("ScatterPlot.Tooltip", props);

/**
 * The legend: series names keyed by color dots, rendered as real DOM in flow
 * below the plot by default. `placement` moves it above the plot or over the
 * plot's top-end corner. Always compose it on multi-series charts: identity
 * must never rely on color-matching alone. It renders nothing for a single
 * series (the chart's title already names it).
 *
 * **Structure.** A `children` render prop renders inside a
 * `<div data-slot="scatter-plot-legend-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"scatter-plot-legend"` | The legend list. |
 * | `data-slot` | `"scatter-plot-legend-label"` | On the `<div>` wrapping a `children` render prop. The default legend has none. |
 * | `data-placement` | `"bottom"` \| `"top"` \| `"inset"` | On the legend list, naming its `placement`: in flow below the plot (the default), in flow above it, or over the plot's top-end corner. |
 * | `data-shape` | `"circle"` \| `"square"` \| `"triangle"` \| `"diamond"` \| `"triangle-down"` \| `"plus"` \| `"cross"` \| `"star"` | On each series' swatch, naming the glyph its `ScatterPlot.Point` wears: the `shape` it set, else the circle. The swatch clips itself to that glyph, so target this only to restyle a key. |
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotlegend
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Point dataKey="throughputB" label="Region B" color="emerald" />
 *   <ScatterPlot.Tooltip />
 *   <ScatterPlot.Legend />
 * </ScatterPlot.Root>
 * ```
 */
const Legend = (props: ScatterPlotLegendProps) => (
	<ChartLegendPrimitive partName="ScatterPlot.Legend" slotName="scatter-plot" {...props} />
);

/**
 * A button that copies the chart's current data to the clipboard as a
 * markdown table (ISO dates, plain numbers, one column per series, plus the
 * z column on 3D scatters). The table pastes into Slack, issues, docs,
 * spreadsheets, and LLM chats. Renders in flow where composed (alongside
 * `Legend`, below the plot); `Root` is relatively positioned, so `className`
 * can dock it over a corner instead (e.g. `absolute right-0 top-0`).
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotcopybutton
 *
 * @example
 * ```tsx
 * <ScatterPlot.Root data={data} xKey="latency" aria-label="Latency vs throughput">
 *   <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *   <ScatterPlot.Point dataKey="throughputB" label="Region B" color="emerald" />
 *   <ScatterPlot.Legend />
 *   <ScatterPlot.CopyButton />
 * </ScatterPlot.Root>
 * ```
 */
const CopyButton = (props: ScatterPlotCopyButtonProps) => (
	<ChartCopyButtonPrimitive partName="ScatterPlot.CopyButton" slotName="scatter-plot" {...props} />
);

/**
 * Groups a list of charts, such as one chart per card, so they share one
 * `role="status"` live region. A page of 100 charts mounts one region instead
 * of one per chart. Copy buttons announce in one shared region. Each chart
 * keeps its own tooltip, description, and data table.
 *
 * Renders a `div` (`scatter-plot-list`) that holds the charts in a `display: contents`
 * wrapper (`scatter-plot-list-items`), so a grid or flex layout on the List reaches
 * the cards, and the live region as its last child. No `asChild`: a list
 * element such as `ul` cannot hold the live region as a child.
 *
 * @see https://mantle.ngrok.com/components/charts/scatter-plot#scatterplotlist
 *
 * @example
 * ```tsx
 * <ScatterPlot.List>
 *   {agents.map((agent) => (
 *     <ScatterPlot.Root key={agent.id} data={agent.rows} xKey="latency" aria-label={agent.name}>
 *       <ScatterPlot.Point dataKey="throughputA" label="Region A" color="blue" />
 *       <ScatterPlot.Tooltip />
 *     </ScatterPlot.Root>
 *   ))}
 * </ScatterPlot.List>
 * ```
 */
const List = (props: ScatterPlotListProps) => (
	<ChartListPrimitive slotName="scatter-plot-list" {...props} />
);

export type {
	//,
	ChartDatumEvent,
	ChartMode,
	SeriesColor,
	ScatterPlotAxisTitleProps,
	ScatterPlotCopyButtonProps,
	ScatterPlotGridProps,
	ScatterPlotLegendProps,
	ScatterPlotListProps,
	ScatterPlotPointProps,
	ScatterPlotReferenceLineProps,
	ScatterPlotRootProps,
	ScatterPlotTooltipProps,
	ScatterPlotTrendLineProps,
	ScatterPlotXAxisProps,
	ScatterPlotYAxisProps,
};
export {
	//,
	Root,
	Point,
	TrendLine,
	Grid,
	XAxis,
	YAxis,
	AxisTitle,
	ReferenceLine,
	Tooltip,
	Legend,
	CopyButton,
	List,
};
