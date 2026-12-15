"use client";

import type { ReactNode } from "react";
import { createContext, use, useId, useLayoutEffect, useSyncExternalStore } from "react";
import invariant from "tiny-invariant";
import { ChartAxisTitlePrimitive } from "../chart/axis-title.js";
import type { AxisTitlePrimitiveProps } from "../chart/axis-title.js";
import type { ChartAccessibilityProps, ChartMode } from "../chart/context.js";
import { useChartContext } from "../chart/context.js";
import { ChartCopyButtonPrimitive } from "../chart/copy-button.js";
import type { CopyButtonPrimitiveProps } from "../chart/copy-button.js";
import { ChartLegendPrimitive } from "../chart/legend.js";
import type { LegendPrimitiveProps } from "../chart/legend.js";
import { ChartListPrimitive } from "../chart/list.js";
import type { ChartListPrimitiveProps } from "../chart/list.js";
import {
	useEmptySlotPrimitive,
	useGridPrimitive,
	useReferenceLinePrimitive,
	useSeriesPrimitive,
	registerOnServer,
	useXAxisPrimitive,
	useYAxisPrimitive,
} from "../chart/registration.js";
import { createBarPainter } from "../chart/bar-painter.js";
import type {
	EmptySlotPrimitiveProps,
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
	BarOrientation,
	BarTexture,
	ChartDatum,
	ChartDatumEvent,
	SeriesColor,
	YAxisSide,
} from "../chart/types.js";
import { createSvgBackend } from "../chart/svg-backend.js";

/** The mark of each series part, with the painter it brings. */
const BAR_MARK = { mark: "bar", painter: createBarPainter } as const;

/**
 * Props for {@link BarChart.List}.
 */
type BarChartListProps = ChartListPrimitiveProps;

/**
 * Props for {@link BarChart.Root}.
 */
type BarChartRootProps<
	TDatum extends ChartDatum = ChartDatum,
	TMode extends ChartMode = "interactive",
> = ChartRootBaseProps &
	ChartAccessibilityProps<TMode> & {
		/** Rows of data; each `BarChart.Bar` reads one numeric key per row. */
		data: readonly TDatum[];
		/**
		 * The key of each row's category (x) value. If no row has the key, the Root throws.
		 */
		xKey: Extract<keyof TDatum, string>;
		/**
		 * The direction the bars point. This names the bars, not an axis.
		 * `"vertical"` (default) bars stand up from a bottom baseline with
		 * categories along the x axis; `"horizontal"` bars run rightward from a
		 * left baseline with categories down the y axis, better for long category
		 * labels or many categories. The value axis, baseline, reference lines, and
		 * the two rung textures (`"perpendicular"` and `"parallel"`) all flip to
		 * match.
		 *
		 * Recharts names the axis instead: its `layout="vertical"` draws
		 * horizontal bars. Here, horizontal bars are `orientation="horizontal"`.
		 */
		orientation?: BarOrientation;
	};

/**
 * Props for {@link BarChart.Bar}.
 */
type BarChartBarProps = {
	/**
	 * The row key this series reads its numeric values from.
	 * If no row has the key, the chart throws, so put the key in every row, with
	 * `null` for no value. A row where no series has a value renders a gap, or
	 * an outlined slot when the chart composes `BarChart.EmptySlot`.
	 */
	dataKey: string;
	/** Display name for the legend, tooltip, and data table. Defaults to `dataKey`. */
	label?: string;
	/**
	 * The y axis whose scale places this series: `"left"` (the default) or
	 * `"right"`. A `"right"` series needs a {@link BarChart.YAxis} with `side="right"`.
	 */
	yAxis?: YAxisSide;
} & (
	| {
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
			 * <BarChart.Bar dataKey="errors" label="Errors" color="danger" />
			 * ```
			 */
			color: SeriesColor;
			/**
			 * The fill texture the series wears, on the bars and on its legend key:
			 * `"solid"` (default), diagonal hatch lines at 45° (`"hatch"`), the 135°
			 * mirror (`"hatch-reverse"`), both (`"crosshatch"`), rungs perpendicular
			 * to the bar's length (`"perpendicular"`: horizontal lines on vertical
			 * bars), rungs parallel to it (`"parallel"`: vertical lines on vertical
			 * bars), the orthogonal lattice of both rung directions (`"grid"`), or an
			 * offset dot field (`"dots"`).
			 *
			 * The two rung textures flip with the Root's `orientation`, in opposite
			 * senses. Every other value is direction-free, `"grid"` included: it is the
			 * orthogonal lattice against `"crosshatch"`'s diagonal one.
			 *
			 * A textured series paints its marks in the full series color over a light
			 * tint of it, so it reads as the light member of its color's pair. Texture
			 * is a redundant identity encoding alongside color: grouped and stacked
			 * series stay distinguishable without color vision, in grayscale print, and
			 * under forced colors. Keep it purposeful: two series of one color told
			 * apart by texture, such as In and Out traffic, or the series in a pair that
			 * color alone cannot separate.
			 */
			texture?: BarTexture;
			/** A bar with one `color` has no levels. */
			children?: never;
	  }
	| {
			color?: never;
			texture?: never;
			/**
			 * The `BarChart.Level` parts that color each bar by its value, in place
			 * of one `color`: one base Level with no `from`, and one Level for each
			 * threshold above it.
			 */
			children: ReactNode;
	  }
);

/**
 * Props for {@link BarChart.Level}.
 */
type BarChartLevelProps = {
	/**
	 * The lowest value of the level: each value at or above it, and below the
	 * next level's `from`, paints this level. Leave it out on the one base
	 * level, which takes every value below the first `from`, negative values
	 * included.
	 */
	from?: number;
	/** The level's name in the legend, the tooltip, and the data table, such as `"At limit"`. */
	label: string;
	/** The color the level's bars paint: a mantle color name or any CSS color, as on `BarChart.Bar`. */
	color: SeriesColor;
};

/**
 * Props for {@link BarChart.Grid}.
 */
type BarChartGridProps = GridPrimitiveProps;

/**
 * Props for {@link BarChart.XAxis}. The tick formatter receives the row's
 * category value.
 */
type BarChartXAxisProps = XAxisPrimitiveProps;

/**
 * Props for {@link BarChart.YAxis}. Bars encode value by length from a shared
 * zero baseline, so a `domain` must include `0`: a negative minimum makes room
 * for bars below zero, and a domain that leaves out zero throws.
 */
type BarChartYAxisProps = YAxisPrimitiveProps;

/**
 * Props for {@link BarChart.ReferenceLine}.
 */
type BarChartReferenceLineProps = ReferenceLinePrimitiveProps;

/**
 * Props for {@link BarChart.EmptySlot}.
 */
type BarChartEmptySlotProps = EmptySlotPrimitiveProps;

/**
 * Props for {@link BarChart.Tooltip}.
 */
type BarChartTooltipProps = TooltipPrimitiveProps;

/**
 * Props for {@link BarChart.Legend}.
 */
type BarChartLegendProps = LegendPrimitiveProps;

/**
 * Props for {@link BarChart.CopyButton}.
 */
type BarChartCopyButtonProps = CopyButtonPrimitiveProps;

/**
 * The root of a bar chart: owns the data, the scales, the renderer,
 * and the entire interaction contract (per-category hover with a lifted band
 * and tooltip, keyboard stepping with polite announcements, an sr-only
 * description, an sr-only data table, Enter/Space + click activation).
 * Compose the chrome and series parts as children.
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
 * The Root's own subtree is addressable by slot: `bar-chart` on the wrapper,
 * then `bar-chart-plot`, `bar-chart-svg`,
 * `bar-chart-crosshair`,
 * `bar-chart-hover-band`, `bar-chart-markers`, `bar-chart-tooltip`,
 * `bar-chart-description`, and, once focus lands inside the chart,
 * `bar-chart-data-table`. A bar chart shows the band and never the crosshair.
 * The markers hold one hover dot for each composed `LineChart.Line` or
 * `AreaChart.Area`, and stay empty on a chart of bars alone. The surface and the three layers are engine-owned: absent
 * from server HTML and from a dormant chart. The surface arrives at activation (near the viewport, on
 * focus, or before print), and the layers arrive on the first hover or
 * keyboard step. A static or decorative chart
 * inserts the surface alone. The tooltip surface mounts on the
 * first hover or keyboard step and stays.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"bar-chart-description"` | The `sr-only` description the overlay's `aria-describedby` points at: the chart kind, the category count, the first and last category, the series labels, and, on an interactive chart, the keyboard instructions. Omitted when `mode="decorative"`. |
 * | `data-slot` | `"bar-chart-data-table"` | The `sr-only` data table. Mounts once focus lands inside the chart (`data-engaged` appears) and stays. A server render holds it from the first paint, except inside a List. Interactive charts only. |
 * | `data-engaged` | present once engaged | On the Root. Appears once focus lands inside the chart, and never goes away. On the client, the data table mounts with it. Visibility paints the chart but never flips it. Interactive charts only. |
 * | `data-y-scale` | `"log"` or absent | On the Root. Present while a `YAxis` on either side has `scale={logScale}`. Absent on a linear chart. |
 * | `data-value` | a number | On each cell of the `sr-only` data table that shows a finite number, and on a numeric x row header. The raw number. A missing value has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartroot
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
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Root = <TDatum extends ChartDatum = ChartDatum, TMode extends ChartMode = "interactive">(
	props: BarChartRootProps<TDatum, TMode>,
) => (
	<ChartRootPrimitive
		kind="bar"
		componentName="BarChart"
		slotName="bar-chart"
		paintBackend={createSvgBackend}
		{...props}
	/>
);

/**
 * One bar series. Renders nothing itself: it registers the series with the
 * chart, which paints it. Compose one `Bar` per series; with
 * `stacked` on the Root, bars stack from the baseline up in registration
 * order, so a `Bar` that mounts later stacks on top whatever its position in
 * the JSX. `texture` adds a pattern fill as a redundant identity encoding
 * alongside color, worn by the bars and the series' legend key alike.
 *
 * To draw a trend over the bars, such as a running total, compose a
 * `LineChart.Line` or an `AreaChart.Area` in the same Root. It runs through
 * each category's center on the shared y axis, takes no bar slot, and never
 * joins a stack. Vertical bars only.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartbar
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Bar = ({ children, ...props }: BarChartBarProps) => {
	const { store } = useChartContext("BarChart.Bar");
	// Why the color: a Bar without one colors its bars by its Levels, so it
	// needs them even when a conditional Level renders nothing.
	const leveled = props.color == null;
	// Why neutral: a bar with levels paints each bar in its level's color, so
	// the series color shows only where no level applies, such as a gap.
	useSeriesPrimitive("BarChart.Bar", BAR_MARK, { ...props, color: props.color ?? "neutral" });
	// Why a subscription: a Level that goes away or gains a `from` after mount
	// must check the base again.
	const hasBase = useSyncExternalStore(
		store.subscribe,
		() => store.hasBaseLevel(props.dataKey),
		() => store.hasBaseLevel(props.dataKey),
	);
	// Why the store read too: a child's layout effect runs before its
	// parent's, so on mount every Level has registered, but the render before
	// it read none.
	useLayoutEffect(() => {
		invariant(
			!leveled || hasBase || store.hasBaseLevel(props.dataKey),
			() =>
				`BarChart.Bar "${props.dataKey}" has levels but no base level. Give one BarChart.Level no \`from\`: it colors every value below the first \`from\`.`,
		);
	}, [store, leveled, hasBase, props.dataKey]);
	return leveled ? <BarLevelContext value={props.dataKey}>{children}</BarLevelContext> : null;
};

/**
 * The `dataKey` of the `BarChart.Bar` around a `BarChart.Level`, or `null`
 * outside one.
 */
const BarLevelContext = createContext<string | null>(null);

/**
 * One level of a `BarChart.Bar` that colors each bar by its value, such as
 * good, approaching a limit, and at the limit (renderless; the chart paints
 * it). Compose one base Level with no `from`, and one Level for each
 * threshold above it. A value at or above a level's `from` and below the next
 * level's paints that level's color. Negative values follow the same number
 * line, so the base level takes the lowest values.
 *
 * Color is not the only signal: the tooltip, the keyboard announcement, and
 * the data table name each value's level, and the legend lists the levels in
 * place of the series. Levels of the chart that share a label and a color
 * share one legend key. Pair the levels with a `BarChart.ReferenceLine` to
 * draw the limit.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartlevel
 *
 * @example
 * ```tsx
 * <BarChart.Root data={days} xKey="day" aria-label="Largest pool, highest count each day">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="count" label="Pool size">
 *     <BarChart.Level label="Good" color="success" />
 *     <BarChart.Level from={160} label="Approaching limit" color="warning" />
 *     <BarChart.Level from={200} label="At limit" color="danger" />
 *   </BarChart.Bar>
 *   <BarChart.ReferenceLine y={200} label="Limit 200" color="danger" />
 *   <BarChart.Tooltip />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Level = ({ from = Number.NEGATIVE_INFINITY, label, color }: BarChartLevelProps): null => {
	const { store, serverStore } = useChartContext("BarChart.Level");
	const dataKey = use(BarLevelContext);
	invariant(dataKey != null, "BarChart.Level must be composed inside BarChart.Bar.");
	const id = useId();
	// Why: the server data table names the level of each value, as the client table does.
	registerOnServer(serverStore, (server) =>
		server.registerLevel(dataKey, id, { from, label, color }),
	);
	useLayoutEffect(
		() => store.registerLevel(dataKey, id, { from, label, color }),
		[store, dataKey, id, from, label, color],
	);
	return null;
};

/**
 * Hairline value gridlines behind the bars (renderless; the chart paints it).
 * The default runs perpendicular to the bars: horizontal lines for vertical
 * bars, vertical lines for horizontal bars. Pass `lines` to force a direction.
 * Omit the part to omit the grid.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartgrid
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Grid = (props: BarChartGridProps) => useGridPrimitive("BarChart.Grid", props);

/**
 * Category labels for the bars (renderless; the chart paints it): along the
 * bottom for vertical bars, down the left gutter for horizontal bars. Labels
 * that would collide are skipped, never rotated.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartxaxis
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis tickFormat={(month) => String(month).slice(0, 3)} />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const XAxis = (props: BarChartXAxisProps) => useXAxisPrimitive("BarChart.XAxis", props);

/**
 * Value tick labels (renderless; the chart paints it): along the left for
 * vertical bars, across the bottom for horizontal bars. Ticks land on clean
 * thousands-separated numbers.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartyaxis
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis tickFormat={(value) => `${value / 1000}k`} />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const YAxis = (props: BarChartYAxisProps) => useYAxisPrimitive("BarChart.YAxis", props);

/**
 * Props for {@link BarChart.AxisTitle}.
 */
type BarChartAxisTitleProps = AxisTitlePrimitiveProps;

/**
 * Names the axis it sits in, as HTML text beside the plot. Compose it inside
 * `BarChart.XAxis` or `BarChart.YAxis`. An x title sits under the plot and also heads
 * the x column of the sr-only data table. A y title reads bottom to top on
 * the left, and top to bottom beside a right axis. The title is one line, and
 * it truncates with an ellipsis, so keep it short. On horizontal bars, the x
 * title sits on the left and the y title sits under the plot.
 *
 * Renders a `div`; `asChild` swaps the element.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"bar-chart-axis-title"` | Targets the title. |
 * | `data-axis` | `"x"` \| `"y"` | The axis the title names: `"y"` for a left or a right axis. |
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartaxistitle
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="day" aria-label="Requests by day">
 *   <BarChart.XAxis>
 *     <BarChart.AxisTitle>day</BarChart.AxisTitle>
 *   </BarChart.XAxis>
 *   <BarChart.YAxis>
 *     <BarChart.AxisTitle>value</BarChart.AxisTitle>
 *   </BarChart.YAxis>
 *   <BarChart.Bar dataKey="requests" label="Requests" color="blue" />
 * </BarChart.Root>
 * ```
 */
const AxisTitle = (props: BarChartAxisTitleProps) => (
	<ChartAxisTitlePrimitive partName="BarChart.AxisTitle" slotName="bar-chart" {...props} />
);

/**
 * A dashed marker at the value `y`, such as an SLO threshold, a budget, or a
 * limit (renderless; the chart paints it). It crosses the value axis: a horizontal
 * line for vertical bars, a vertical line for horizontal bars.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartreferenceline
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.ReferenceLine y={250} label="Capacity" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const ReferenceLine = (props: BarChartReferenceLineProps) =>
	useReferenceLinePrimitive("BarChart.ReferenceLine", props);

/**
 * Marks each row with no reading as an empty slot (renderless; the chart
 * paints it). A row where no `BarChart.Bar` has a value (`null` or a missing
 * key) paints a 1px outline as wide as the row's bars, 30% of the plot from
 * the baseline, toward the side with room on a chart of negative values. The
 * tooltip, the keyboard announcement, and the data table say `label` there
 * instead of a value for each series.
 *
 * A `0` is a reading, not an empty slot: a row of zeros paints no outline and
 * reads `0`. The outline marks a slot, not a value, so it never moves the
 * value axis. Omit the part and a row with no reading stays a gap.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartemptyslot
 *
 * @example
 * ```tsx
 * const hours = [
 *   { hour: "13:00", bytesOut: 60, bytesIn: 40 },
 *   { hour: "14:00", bytesOut: null, bytesIn: null },
 *   { hour: "15:00", bytesOut: 0, bytesIn: 0 },
 * ];
 *
 * <BarChart.Root data={hours} xKey="hour" stacked aria-label="Traffic by hour">
 *   <BarChart.Bar dataKey="bytesOut" label="Bytes out" color="neutral" />
 *   <BarChart.Bar dataKey="bytesIn" label="Bytes in" color="neutral" texture="hatch" />
 *   <BarChart.EmptySlot label="No traffic reported" />
 * </BarChart.Root>
 * ```
 */
const EmptySlot = (props: BarChartEmptySlotProps) =>
	useEmptySlotPrimitive("BarChart.EmptySlot", props, createBarPainter);

/**
 * Customizes the hover/keyboard tooltip readout. The tooltip itself is part
 * of `BarChart.Root`'s interaction contract and renders even when this part is
 * absent. Compose it to format the label or values, append a footer, or
 * replace the content entirely via the render-prop `children`.
 *
 * **Structure.** A `children` readout renders inside a
 * `<div data-slot="bar-chart-tooltip-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"bar-chart-tooltip-label"` | On the `<div>` wrapping a `children` readout. The default readout has none. |
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barcharttooltip
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Tooltip valueFormat={(value) => `${value} visits`} footer="Click to view logs" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Tooltip = (props: BarChartTooltipProps) => useTooltipPrimitive("BarChart.Tooltip", props);

/**
 * The legend: series names keyed by color swatches, rendered as real DOM in
 * flow below the plot by default. `placement` moves it above the plot or over
 * the plot's top-end corner. Always compose it on multi-series charts:
 * identity must never rely on color-matching alone. It renders nothing for a
 * single series (the chart's title already names it).
 *
 * **Structure.** A `children` render prop renders inside a
 * `<div data-slot="bar-chart-legend-label">`. When it goes away, React removes
 * that div instead of your own text nodes: a browser translation engine
 * reparents a text node, and a removal aimed at one throws. The div is
 * `display: contents`, so it lays out nothing of its own. To style it as a box,
 * set a display of your own on it first.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"bar-chart-legend"` | The legend list. |
 * | `data-slot` | `"bar-chart-legend-label"` | On the `<div>` wrapping a `children` render prop. The default legend has none. |
 * | `data-placement` | `"bottom"` \| `"top"` \| `"inset"` | On the legend list, naming its `placement`: in flow below the plot (the default), in flow above it, or over the plot's top-end corner. |
 * | `data-line-style` | `"solid"` \| `"dashed"` \| `"dotted"` | On the stroke of each line key, naming the `lineStyle` its `LineChart.Line` draws. The stroke paints the pattern itself, so target this only to restyle a key. |
 * | `data-texture` | `"solid"` \| `"hatch"` \| `"hatch-reverse"` \| `"crosshatch"` \| `"perpendicular"` \| `"parallel"` \| `"grid"` \| `"dots"` | On each series' swatch, naming the `texture` its `BarChart.Bar` registered. The swatch paints the pattern itself, so target this only to restyle a key. |
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartlegend
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Grid />
 *   <BarChart.XAxis />
 *   <BarChart.YAxis />
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
 *   <BarChart.Legend />
 * </BarChart.Root>
 * ```
 */
const Legend = (props: BarChartLegendProps) => (
	<ChartLegendPrimitive partName="BarChart.Legend" slotName="bar-chart" {...props} />
);

/**
 * A button that copies the chart's current data to the clipboard as a
 * markdown table (ISO dates, plain numbers, one column per series). The table
 * pastes into Slack, issues, docs, spreadsheets, and LLM chats. Renders
 * in flow where composed (alongside `Legend`, below the plot); `Root` is
 * relatively positioned, so `className` can dock it over a corner instead
 * (e.g. `absolute right-0 top-0`).
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartcopybutton
 *
 * @example
 * ```tsx
 * <BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
 *   <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *   <BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
 *   <BarChart.Legend />
 *   <BarChart.CopyButton />
 * </BarChart.Root>
 * ```
 */
const CopyButton = (props: BarChartCopyButtonProps) => (
	<ChartCopyButtonPrimitive partName="BarChart.CopyButton" slotName="bar-chart" {...props} />
);

/**
 * Groups a list of charts, such as one chart per card, so they share one
 * `role="status"` live region. A page of 100 charts mounts one region instead
 * of one per chart. Copy buttons announce in one shared region. Each chart keeps
 * its own tooltip, description, and data table.
 *
 * Renders a `div` (`bar-chart-list`) that holds the charts in a `display: contents`
 * wrapper (`bar-chart-list-items`), so a grid or flex layout on the List reaches
 * the cards, and the live region as its last child. No `asChild`: a list
 * element such as `ul` cannot hold the live region as a child.
 *
 * @see https://mantle.ngrok.com/components/charts/bar-chart#barchartlist
 *
 * @example
 * ```tsx
 * <BarChart.List>
 *   {agents.map((agent) => (
 *     <BarChart.Root key={agent.id} data={agent.rows} xKey="month" aria-label={agent.name}>
 *       <BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
 *       <BarChart.Tooltip />
 *     </BarChart.Root>
 *   ))}
 * </BarChart.List>
 * ```
 */
const List = (props: BarChartListProps) => (
	<ChartListPrimitive slotName="bar-chart-list" {...props} />
);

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
};
export {
	//,
	Root,
	Bar,
	Level,
	Grid,
	XAxis,
	YAxis,
	AxisTitle,
	ReferenceLine,
	EmptySlot,
	Tooltip,
	Legend,
	CopyButton,
	List,
};
