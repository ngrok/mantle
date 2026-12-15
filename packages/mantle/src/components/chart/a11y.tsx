"use client";

import type { ReactNode, Ref } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useCallbackRef } from "../../hooks/use-callback-ref.js";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import { datumValue, toEpochOrNumber } from "./datum.js";
import type { XSummary } from "./describe.js";
import { describeChartParts } from "./describe.js";
import { formatNumber, formatXValue } from "./format.js";
import { levelIndex } from "./levels.js";
import type { ChartStore, TooltipConfig } from "./store.js";
import type { ChartDatum, HoverSnapshot, SeriesMark, XScaleKind } from "./types.js";
import type { ChartReadout } from "./context.js";
import { useStoreSeries } from "./context.js";
import type { ChartListContextValue } from "./list.js";

/**
 * The screen-reader layer of an interactive chart: the description, the
 * keyboard-step announcers, and the sr-only data table.
 *
 * This module is internal shared implementation, not exported from the package.
 */

/** The hover snapshot of a keyboard step alone, else `null`: a pointer hover is never announced. */
const keyboardHover = (store: ChartStore): HoverSnapshot | null => {
	const hover = store.getSnapshot().hover;
	return hover?.viaKeyboard === true ? hover : null;
};

/** The `data` index of the datum the keyboard cursor is on, else `null`. */
const keyboardIndex = (store: ChartStore): number | null => keyboardHover(store)?.index ?? null;

/**
 * The rule the two announcers share: an announcement follows a keyboard step,
 * not a data update. A step to another datum clears the text, waits
 * {@link ANNOUNCE_DELAY_MS}, then announces the text of the latest snapshot. A
 * data update under a parked cursor publishes a new snapshot for the same
 * datum, so it starts no wait and announces nothing.
 */
const useKeyboardStepAnnouncement = ({
	store,
	xHasTimeOfDay,
	announce,
	readout,
}: {
	store: ChartStore;
	/** The family's own readout, which words the announcement. */
	readout?: ChartReadout;
	/** Whether the dataset's x dates carry a time-of-day component (label granularity). */
	xHasTimeOfDay: boolean;
	/** Writes the live region: the text of a step when its wait ends, and `""` to clear it. */
	announce: (text: string) => void;
}): void => {
	// Why the index and not the snapshot: each ingest publishes a new snapshot
	// object for the same datum, and a registration or a pointer hover is no step.
	const index = useSyncExternalStore(
		store.subscribe,
		() => keyboardIndex(store),
		() => keyboardIndex(store),
	);
	// Why a callback ref: a render that passes a new `announce` or a new
	// `xHasTimeOfDay` must not start the wait again.
	const write = useCallbackRef((hover: HoverSnapshot | null) => {
		announce(
			hover == null
				? ""
				: (readout?.announce(hover) ??
						announcementFor(hover, { xHasTimeOfDay, tooltip: store.getSnapshot().tooltip })),
		);
	});
	useEffect(() => {
		// Why clear first: assistive technology (AT) does not announce text that did
		// not change, so a step to a datum that reads the same must start from an
		// empty region.
		write(null);
		if (index == null) {
			return;
		}
		const timer = setTimeout(() => write(keyboardHover(store)), ANNOUNCE_DELAY_MS);
		return () => clearTimeout(timer);
	}, [index, store, write]);
};

/**
 * Rows the sr-only data-table twin renders before summarizing. Screen-reader
 * users navigate the keyboard point cursor for dense data; the table is the
 * bounded structural alternative (an unbounded table at 100k rows would be a
 * million-node DOM bomb and unusable to AT anyway).
 */
const CHART_TABLE_ROW_LIMIT = 150;

/**
 * The overlay's accessible description: the chart kind, how many points or
 * categories it holds, their x range, the series, and the keyboard keys. A
 * dormant chart has no data table yet, so this is what a screen reader gets
 * from it. One string child, so React writes it with `textContent` and a
 * browser translation engine cannot detach it. The grouped count and the x
 * range wait for hydration, because `Intl` output can differ between the
 * server and the client.
 */
const ChartDescription = ({
	id,
	kind,
	slotName,
	seriesRef,
	summary,
	instructions,
	readout,
}: {
	id: string;
	kind: SeriesMark;
	readout?: ChartReadout;
	slotName: string;
	/** The Root writes the registered series into this span after every commit. */
	seriesRef: Ref<HTMLSpanElement>;
	summary: XSummary;
	/** Whether to end with the keyboard instructions: an interactive chart answers them, a static one does not. */
	instructions: boolean;
}) => {
	const hydrated = useIsHydrated();
	const parts =
		readout?.describe(summary, hydrated) ?? describeChartParts({ kind, summary, hydrated });
	return (
		// Why sr-only, not hidden: a hidden span would shape no text, but browse
		// mode would no longer read the description as page content.
		<span id={id} data-slot={`${slotName}-description`} className="sr-only">
			<span>{parts.sentence}</span>
			<span ref={seriesRef} />
			{instructions && <span>{parts.instructions}</span>}
		</span>
	);
};

/**
 * Debounced polite announcements for keyboard stepping, so rapid arrowing
 * doesn't flood the screen-reader queue.
 */
const ChartAnnouncer = ({
	store,
	xHasTimeOfDay,
	readout,
}: {
	store: ChartStore;
	/** Whether the dataset's x dates carry a time-of-day component (label granularity). */
	xHasTimeOfDay: boolean;
	readout?: ChartReadout;
}) => {
	const [announcement, setAnnouncement] = useState("");
	useKeyboardStepAnnouncement({ store, xHasTimeOfDay, announce: setAnnouncement, readout });
	return (
		<span role="status" aria-live="polite" className="sr-only">
			{announcement}
		</span>
	);
};

/** The wait before a keyboard step announces, so fast arrowing does not flood the reader. */
const ANNOUNCE_DELAY_MS = 120;

/** The text of a formatter result that a screen reader can hear: a string or a number. An element has none. */
const plainText = (result: ReactNode): string | null => {
	if (typeof result === "string") {
		return result;
	}
	return typeof result === "number" ? String(result) : null;
};

/**
 * What a keyboard step announces: the x value, the Total of a stacked chart,
 * then each series' value. The `labelFormat` and `valueFormat` of a composed
 * Tooltip part apply when they return a string or a number, so the announcement
 * says what the tooltip shows.
 */
const announcementFor = (
	hover: HoverSnapshot,
	{ xHasTimeOfDay, tooltip }: { xHasTimeOfDay: boolean; tooltip: TooltipConfig | null },
): string => {
	const valueText = (value: number, dataKey: string): string =>
		plainText(tooltip?.valueFormat?.(value, dataKey)) ?? formatNumber(value);
	const label =
		plainText(tooltip?.labelFormat?.(hover.xValue)) ??
		formatXValue(hover.xValue, { datasetHasTimeOfDay: xHasTimeOfDay });
	if (hover.emptySlotLabel != null) {
		return `${label}. ${hover.emptySlotLabel}`;
	}
	const values = [
		// The tooltip passes the Total to `valueFormat` under the key "total".
		...(hover.total == null ? [] : [`Total: ${valueText(hover.total, "total")}`]),
		...hover.points.map(
			(point) =>
				`${point.label}: ${point.value == null ? "no data" : valueText(point.value, point.dataKey)}${point.level == null ? "" : ` (${point.level})`}`,
		),
	].join(", ");
	const zPart =
		hover.zValue === undefined
			? ""
			: `, z: ${hover.zValue == null ? "no data" : formatNumber(hover.zValue)}`;
	return `${label}. ${values}${zPart}`;
};

/**
 * The announcer of a chart inside a List: it writes to the list's one live
 * region instead of rendering its own. It renders nothing.
 */
const ChartListAnnouncer = ({
	id,
	list,
	store,
	xHasTimeOfDay,
	readout,
}: {
	id: string;
	list: ChartListContextValue;
	store: ChartStore;
	xHasTimeOfDay: boolean;
	readout?: ChartReadout;
}) => {
	// Why: a chart that unmounts takes its last announcement out of the shared region.
	useEffect(() => () => list.announce(id, ""), [id, list]);
	useKeyboardStepAnnouncement({
		store,
		xHasTimeOfDay,
		announce: (text) => list.announce(id, text),
		readout,
	});
	return null;
};

/**
 * The referenced text never announces a change, so there is nothing to
 * subscribe to. React still reads the snapshot again after the mount commit.
 */
function subscribeToNothing(): () => void {
	return () => {
		// Why: intentionally empty. The snapshot changes only with `labelledBy`.
	};
}

/**
 * Resolves the chart's name for the data-table caption: the `aria-label` when
 * set, else the text of the `aria-labelledby` element once it is in the DOM.
 * The server render falls back to "Chart data" because the referenced element
 * is not reachable there.
 *
 * Why `useSyncExternalStore`: the text lives in the DOM, outside React. React
 * reads the snapshot again after the mount commit, so a referenced element
 * that mounts in the same commit still resolves.
 */
const useResolvedChartLabel = (label: string | undefined, labelledBy: string | undefined) => {
	const referencedText = useSyncExternalStore(
		subscribeToNothing,
		() => readReferencedText(labelledBy),
		() => undefined,
	);
	return label ?? referencedText;
};

/**
 * Matches every chart data table. The label skips their text: a referenced
 * ancestor of the chart holds the caption, and a caption that feeds its own
 * snapshot renders forever.
 */
const CHART_DATA_TABLE_SELECTOR = '[data-slot$="-data-table"]';

/**
 * Joins the trimmed text of each element that `labelledBy` names, in order,
 * without the text of a chart data table. Returns `undefined` when no element
 * has text.
 */
function readReferencedText(labelledBy: string | undefined): string | undefined {
	if (labelledBy == null) {
		return undefined;
	}
	const text = labelledBy
		.split(/\s+/)
		.map((id) => textOutsideChartTables(document.getElementById(id)))
		.filter(Boolean)
		.join(" ");
	return text || undefined;
}

/**
 * Returns the trimmed text of `element` without the text of a chart data table
 * inside it.
 */
function textOutsideChartTables(element: HTMLElement | null): string {
	if (element == null) {
		return "";
	}
	if (element.querySelector(CHART_DATA_TABLE_SELECTOR) == null) {
		return element.textContent?.trim() ?? "";
	}
	const walker = document.createTreeWalker(
		element,
		NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
		{
			acceptNode: (node) => {
				if (node instanceof Element) {
					return node.matches(CHART_DATA_TABLE_SELECTOR)
						? NodeFilter.FILTER_REJECT
						: NodeFilter.FILTER_SKIP;
				}
				return NodeFilter.FILTER_ACCEPT;
			},
		},
	);
	let text = "";
	for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
		text += node.textContent ?? "";
	}
	return text.trim();
}

/** Whether a cell holds a value the chart plots. */
const isFiniteNumber = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value);

/** Whether an x value has no text form: `null`, a missing key, or a number that is not finite. */
const hasNoTextForm = (x: unknown): boolean =>
	x == null || (typeof x === "number" && !Number.isFinite(x));

/**
 * The text of a number in a data table: the locale's form after hydration,
 * and `String(value)` before it. Why: `Intl` output follows the locale and the
 * time zone, which can differ between the server and the reader, and a text
 * that differs fails hydration. The description waits for hydration the same way.
 */
const tableNumberText = (value: number, hydrated: boolean): string =>
	hydrated ? formatNumber(value) : String(value);

/**
 * The text of a valid date before hydration: ISO 8601 in UTC, which reads the
 * same on the server and the client. A date at UTC midnight drops the time.
 */
const isoDateText = (date: Date): string => {
	const iso = date.toISOString();
	return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : `${iso.slice(0, 16)}Z`;
};

/**
 * Reads one x value for its row header: the text a reader hears, and the
 * `Date` behind it when the text is a date. On a `"time"` scale an epoch number
 * and a date string are dates too, as the engine reads them. On a `"linear"`
 * scale an x with no text form reads as an em dash, as a value cell does.
 */
const xHeaderFor = (
	x: unknown,
	{
		xScale,
		xHasTimeOfDay,
		hydrated,
	}: { xScale: XScaleKind | undefined; xHasTimeOfDay: boolean; hydrated: boolean },
): { text: string; date: Date | null } => {
	const value = xScale === "time" ? new Date(toEpochOrNumber(x, true)) : x;
	if (value instanceof Date) {
		const date = Number.isNaN(value.getTime()) ? null : value;
		return {
			// `formatXValue` reads an invalid date as an em dash.
			text:
				hydrated || date == null
					? formatXValue(value, { datasetHasTimeOfDay: xHasTimeOfDay })
					: isoDateText(date),
			date,
		};
	}
	// Why the linear scale alone: it has no position for such an x, so the chart
	// drops the row. A band or point scale plots the x as a category.
	if (xScale === "linear" && hasNoTextForm(value)) {
		return { text: "—", date: null };
	}
	// Why `String`: the engine paints any other x as the category `String(x)`.
	return {
		text: typeof value === "number" ? tableNumberText(value, hydrated) : String(value),
		date: null,
	};
};

/** The props of a chart's sr-only data table, which a family's readout can replace. */
type ChartDataTableProps = {
	data: readonly ChartDatum[];
	/** The chart's `aria-label`, so multi-chart pages get distinct captions. */
	label: string | undefined;
	/**
	 * The chart's `aria-labelledby`. The caption reads the referenced element's
	 * text after mount, so an `aria-labelledby` chart gets the same distinct
	 * caption as an `aria-label` chart.
	 */
	labelledBy: string | undefined;
	slotName: string;
	store: ChartStore;
	/** Whether the dataset's x dates carry a time-of-day component (label granularity). */
	xHasTimeOfDay: boolean;
	xKey: string;
	/**
	 * The chart's x scale. On a `"time"` scale a row header reads an epoch number
	 * and a date string as dates, as it reads a `Date` on every scale.
	 */
	xScale?: XScaleKind;
	zKey: string | undefined;
};

/**
 * The chart's structural twin: an sr-only table of the data, bounded to
 * {@link CHART_TABLE_ROW_LIMIT} rows with a caption stating the summarization.
 * The keyboard point cursor and the Markdown copy reach the rows past the
 * bound.
 */
const ChartDataTable = ({
	data,
	label,
	labelledBy,
	slotName,
	store,
	xHasTimeOfDay,
	xKey,
	xScale,
	zKey,
}: ChartDataTableProps) => {
	// Why a selector: `publishHover` replaces the snapshot on every index
	// change. Without the selector, the table reconciles up to 150 rows for a
	// value it never reads.
	const series = useStoreSeries(store);
	// Why a selector: the table reads the label of a composed EmptySlot, not the hover.
	const emptySlotLabel = useSyncExternalStore(
		store.subscribe,
		() => store.getSnapshot().emptySlot?.label ?? null,
		() => store.getSnapshot().emptySlot?.label ?? null,
	);
	// Why a selector: the x column's header reads the x axis's title, not the hover.
	const xTitle = useSyncExternalStore(
		store.subscribe,
		() => store.getSnapshot().xTitle,
		() => store.getSnapshot().xTitle,
	);
	const resolvedLabel = useResolvedChartLabel(label, labelledBy);
	const hydrated = useIsHydrated();
	if (data.length === 0 || series.length === 0) {
		return null;
	}
	const rows = data.slice(0, CHART_TABLE_ROW_LIMIT);
	return (
		// The slot names the twin for programmatic discovery: an agent scraping
		// the machine-readable table targets it without heuristics.
		<div className="sr-only" data-slot={`${slotName}-data-table`}>
			<table>
				<caption>
					{`${resolvedLabel == null ? "Chart data" : `${resolvedLabel}: chart data`}${
						data.length > CHART_TABLE_ROW_LIMIT
							? `. Showing the first ${CHART_TABLE_ROW_LIMIT} of ${data.length} rows.`
							: "."
					}`}
				</caption>
				<thead>
					<tr>
						<th scope="col">{xTitle ?? xKey}</th>
						{series.map((column) => (
							<th key={column.dataKey} scope="col">
								{column.label}
							</th>
						))}
						{zKey != null && <th scope="col">{zKey}</th>}
					</tr>
				</thead>
				<tbody>
					{rows.map((row, index) => {
						// Cells carry the display-formatted text for AT and the raw value
						// beside it for machines. `<time dateTime>` and `data-value` let
						// agents scrape exact timestamps/numbers from the DOM without
						// reverse-engineering locale formatting.
						//
						// Why `suppressHydrationWarning` on each value cell: the server and
						// the client can hold different values for one row, such as a date
						// built in local time. React then keeps the server text in that cell
						// and does not render the whole page again on the client.
						const x = datumValue(row, xKey);
						const header = xHeaderFor(x, { xScale, xHasTimeOfDay, hydrated });
						return (
							// oxlint-disable-next-line react/no-array-index-key -- rows have no identity beyond position; the table is regenerated wholesale on data change, never reordered
							<tr key={index}>
								<th
									scope="row"
									suppressHydrationWarning
									data-value={typeof x === "number" && Number.isFinite(x) ? x : undefined}
								>
									{header.date == null ? (
										header.text
									) : (
										<time dateTime={header.date.toISOString()} suppressHydrationWarning>
											{header.text}
										</time>
									)}
								</th>
								{emptySlotLabel != null &&
								series.every((column) => !isFiniteNumber(datumValue(row, column.dataKey))) ? (
									<td colSpan={series.length} suppressHydrationWarning>
										{emptySlotLabel}
									</td>
								) : (
									series.map((column) => {
										const value = datumValue(row, column.dataKey);
										const isFinite = isFiniteNumber(value);
										if (!isFinite) {
											return (
												<td key={column.dataKey} suppressHydrationWarning>
													—
												</td>
											);
										}
										// Why the level in the cell: color is not the only signal of a level.
										const level = column.levels[levelIndex(column.levels, value)]?.label;
										return (
											<td key={column.dataKey} data-value={value} suppressHydrationWarning>
												{level == null
													? tableNumberText(value, hydrated)
													: `${tableNumberText(value, hydrated)} (${level})`}
											</td>
										);
									})
								)}
								{zKey != null &&
									(() => {
										const zRaw = datumValue(row, zKey);
										const zIsFinite = typeof zRaw === "number" && Number.isFinite(zRaw);
										return (
											<td data-value={zIsFinite ? zRaw : undefined} suppressHydrationWarning>
												{zIsFinite ? tableNumberText(zRaw, hydrated) : "—"}
											</td>
										);
									})()}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
};

/**
 * Renders the data table of an interactive chart once focus engages it, or
 * from the first render when the server renders the chart. The server HTML
 * then holds the table, so a crawler, an answer engine, and a screen reader
 * read the values before the scripts load. The hydration pass renders the
 * same table, and the latch keeps it, so a table a screen reader is on never
 * unmounts. A chart that mounts on the client stays dormant until focus.
 */
const ChartDataTableGate = ({
	engaged,
	serverRendered,
	children,
}: {
	engaged: boolean;
	/**
	 * Whether a server render mounts the table. A chart inside a List does
	 * not: the List is the page of many charts that the focus gate is for.
	 */
	serverRendered: boolean;
	children: ReactNode;
}) => {
	const hydrated = useIsHydrated();
	// Why a latch from the first render: the server and the hydration pass read
	// `hydrated` as false, and a client mount reads it as true.
	const [rendered] = useState(serverRendered && !hydrated);
	return engaged || rendered ? children : null;
};

export type {
	//,
	ChartDataTableProps,
};

export {
	//,
	CHART_TABLE_ROW_LIMIT,
	ChartAnnouncer,
	ChartDataTable,
	ChartDataTableGate,
	ChartDescription,
	ChartListAnnouncer,
	tableNumberText,
	useResolvedChartLabel,
};
