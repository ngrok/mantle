import type { ComponentProps, ReactNode } from "react";
import invariant from "tiny-invariant";
import type {
	BarOrientation,
	GridLines,
	HoverSnapshot,
	PointShape,
	ReferenceLineSpec,
	SeriesLevel,
	SeriesMark,
	SeriesMeta,
	SeriesSpec,
	XAxisSpec,
	XScaleKind,
	XValue,
	YAxisSide,
	YAxisSpec,
} from "./types.js";
import type { EmptySlotPaintInput } from "./empty-slot.js";
import type { MarkPainterFactory } from "./mark-painter.js";
import type { PaintContext } from "./paint-backend.js";
import type { TrendLineInput } from "./trend-line.js";
import type { ValueLabelLine } from "./value-labels.js";
import { CHART_DECORATIVE_COLOR, cssSeriesColor } from "./colors.js";

/**
 * A composed `BarChart.EmptySlot`: its label, and the paint it brings, so a
 * chart without the part ships no empty-slot paint code. It also brings the
 * bar painter, which places the slots: a bar chart of lines alone has no bar part.
 */
type EmptySlotSpec = {
	label: string;
	paint: (ctx: PaintContext, input: EmptySlotPaintInput) => void;
	painter: MarkPainterFactory;
};

/**
 * A composed `LineChart.ValueLabels`: the line it labels, its formatter, and
 * the paint it brings, so a chart without the part ships no label code.
 */
type ValueLabelsSpec = {
	dataKey: string;
	format: (value: number) => string;
	/** Measure and paint one line's labels. */
	paint: (ctx: PaintContext, line: ValueLabelLine) => void;
	/** The space the plot keeps above its top for the highest label. */
	headroom: number;
};

/**
 * A composed `ScatterPlot.TrendLine`: the series it fits, and the paint of its
 * fit, so a chart without the part ships no fit code.
 */
type TrendLineSpec = {
	dataKey: string;
	/** Fit and stroke one series' line. */
	paint: (ctx: PaintContext, input: TrendLineInput) => void;
};

/**
 * Tooltip customization registered by a composed Tooltip part. Root renders
 * the default hover tooltip when no part is composed; a registered config
 * overrides its formatting/content, never enables or disables the hover layer
 * (interaction is Root's unconditional contract).
 */
type TooltipConfig = {
	/** Format the x/label row of the readout. */
	labelFormat: ((value: XValue) => ReactNode) | undefined;
	/** Format each series value. */
	valueFormat: ((value: number, dataKey: string) => ReactNode) | undefined;
	/** The per-series color key: a short stroke (default) or nothing. */
	indicator: "line" | "none";
	/** Extra content appended below the series rows. */
	footer: ReactNode | ((snapshot: HoverSnapshot) => ReactNode) | undefined;
	/** Replace the entire readout. */
	children: ((snapshot: HoverSnapshot) => ReactNode) | undefined;
	/** The most series rows the default readout shows. */
	maxRows?: number;
	/** Pass-through div props (className, ref, data-*, …) for the tooltip element. */
	divProps: Omit<ComponentProps<"div">, "children">;
};

/**
 * The chart's registration + interaction store. Compound parts (series, grid,
 * axes, tooltip, legend, reference lines) render `null` and register their
 * configuration here from layout effects; the engine and the DOM-rendering
 * parts (legend, tooltip, data table) read from it. Hover/keyboard snapshots
 * are published here by the engine and consumed via `useSyncExternalStore` so
 * a pointer move re-renders only the tooltip subtree, never the chart Root.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/**
 * Immutable view of the store for React consumers. Rebuilt only when content
 * actually changes, so `useSyncExternalStore` gets stable snapshots.
 */
type StoreSnapshot = {
	/** Registered series with display colors, in paint order. */
	series: SeriesMeta[];
	/** The active hover/keyboard position, `null` when idle. */
	hover: HoverSnapshot | null;
	/**
	 * Grid configuration, `null` when no Grid part is composed. `lines` is
	 * `undefined` when the part left the direction to the chart (the engine
	 * defaults it perpendicular to the bars).
	 */
	grid: { lines: GridLines | undefined } | null;
	/** X axis configuration, `null` when no XAxis part is composed. */
	xAxis: XAxisSpec | null;
	/** Each side's y axis configuration, `null` when no YAxis part names that side. */
	yAxes: Readonly<Record<YAxisSide, YAxisSpec | null>>;
	/** Reference lines in registration order. */
	referenceLines: ReferenceLineSpec[];
	/** The composed EmptySlot part's label and paint, `null` when none is composed. */
	emptySlot: EmptySlotSpec | null;
	/** The composed ValueLabels parts in mount order. A later part for one `dataKey` wins. */
	valueLabels: ValueLabelsSpec[];
	/** The composed TrendLine parts in mount order. */
	trendLines: TrendLineSpec[];
	/** Tooltip customization, `null` when no Tooltip part is composed. */
	tooltip: TooltipConfig | null;
	/** The bar direction the Root registered (DOM consumers: legend texture keys). */
	orientation: BarOrientation;
	/** The text of the x axis's `AxisTitle`, which heads the data table's x column. `null` when none is composed. */
	xTitle: string | null;
};

/**
 * What a registration changed, which picks the engine hook: `"series"` needs
 * a new ingest and `"presentation"` a repaint. `"tooltip"` and `"title"` call
 * no hook, because the engine paints nothing from the tooltip config or an
 * axis title.
 */
type RegistrationChange = "series" | "presentation" | "tooltip" | "title";

/** The glyph a series wears when it sets no `shape`. */
const DEFAULT_SHAPE: PointShape = "circle";

/**
 * Create the store a chart Root owns for its lifetime.
 */
class ChartStore {
	#listeners = new Set<() => void>();
	#snapshot: StoreSnapshot = {
		series: [],
		hover: null,
		grid: null,
		xAxis: null,
		yAxes: { left: null, right: null },
		referenceLines: [],
		emptySlot: null,
		valueLabels: [],
		trendLines: [],
		tooltip: null,
		orientation: "vertical",
		xTitle: null,
	};

	#seriesByKey = new Map<string, { spec: SeriesSpec; sequence: number }>();
	/** The sorted specs, rebuilt only when a series registers or unregisters. */
	#specs: readonly SeriesSpec[] | null = null;
	#sequenceByKey = new Map<string, number>();
	/** The painter of each mark that a series part brought. A part passes the same painter each time. */
	#markPainters = new Map<SeriesMark, MarkPainterFactory>();
	#nextSequence = 0;
	/** The `BarChart.Level` parts of each bar series by part id, kept apart from the spec its `Bar` registers. */
	#levelsByKey = new Map<string, Map<string, SeriesLevel>>();

	#grid: { lines: GridLines | undefined } | null = null;
	#decorative = false;
	#orientation: BarOrientation = "vertical";
	#xAxis: XAxisSpec | null = null;
	#yAxes: Record<YAxisSide, YAxisSpec | null> = { left: null, right: null };
	/** Every mounted `YAxis` of each side by part id, in first-mount order; the last one draws. */
	#yAxisParts: Record<YAxisSide, Map<string, { spec: YAxisSpec; sequence: number }>> = {
		left: new Map(),
		right: new Map(),
	};
	#yAxisSequenceById = new Map<string, number>();
	#referenceLines = new Map<string, { spec: ReferenceLineSpec; sequence: number }>();
	#referenceLineSequenceById = new Map<string, number>();
	#emptySlot: EmptySlotSpec | null = null;
	#valueLabels = new Map<string, { spec: ValueLabelsSpec; sequence: number }>();
	#valueLabelSequenceById = new Map<string, number>();
	#trendLines = new Map<string, { spec: TrendLineSpec; sequence: number }>();
	#trendLineSequenceById = new Map<string, number>();
	#tooltip: TooltipConfig | null = null;
	/** Each mounted x title's text by its `AxisTitle`, so a survivor takes over when the winner unmounts. */
	#xTitles = new Map<string, string>();
	#hover: HoverSnapshot | null = null;
	#hoverEver = false;
	#readoutSpace = 0;

	/** Whether the Root is decorative, so every mark paints the one neutral fill. */
	get decorative(): boolean {
		return this.#decorative;
	}

	/**
	 * Whether a hover was ever published. The Root mounts the tooltip surface
	 * on the first one and keeps it, so a chart nobody points at holds none.
	 */
	get hoverEver(): boolean {
		return this.#hoverEver;
	}

	/**
	 * The height the readout can take, in CSS pixels: from the top of the plot
	 * wrapper to the bottom of the plot. The readout shows only the rows that
	 * fit in it. `0` before the first layout.
	 */
	get readoutSpace(): number {
		return this.#readoutSpace;
	}

	/** Engine-side: publish the readout space after a layout, when it changes. */
	setReadoutSpace(space: number): void {
		if (space === this.#readoutSpace) {
			return;
		}
		this.#readoutSpace = space;
		this.#emit();
	}

	/** Engine hook: series registrations changed, so columnar data must re-ingest. */
	onSeriesChange: (() => void) | null = null;
	/** Engine hook: presentation registrations changed, so a repaint suffices. */
	onPresentationChange: (() => void) | null = null;

	subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => {
			this.#listeners.delete(listener);
		};
	};

	getSnapshot = (): StoreSnapshot => this.#snapshot;

	/**
	 * The registered series specs in paint order (engine-side read). The engine
	 * reads them on every frame and every pointer move, so the store keeps the
	 * sorted list until the registrations change.
	 */
	seriesSpecs(): readonly SeriesSpec[] {
		this.#specs ??= [...this.#seriesByKey.values()]
			.toSorted((a, b) => a.sequence - b.sequence)
			.map((entry) => {
				const levels = this.levelsOf(entry.spec.dataKey);
				return levels.length === 0 ? entry.spec : { ...entry.spec, levels };
			});
		return this.#specs;
	}

	/** The glyph one registered series wears. An unregistered key gets the circle. */
	seriesShape(dataKey: string): PointShape {
		return this.#seriesByKey.get(dataKey)?.spec.shape ?? DEFAULT_SHAPE;
	}

	registerSeries(spec: SeriesSpec, painter?: MarkPainterFactory): () => void {
		if (painter != null) {
			this.#markPainters.set(spec.mark, painter);
		}
		// A dataKey keeps its first-seen paint position so prop changes do not move
		// the series behind its siblings.
		const sequence = this.#sequenceByKey.get(spec.dataKey) ?? this.#nextSequence++;
		this.#sequenceByKey.set(spec.dataKey, sequence);
		this.#seriesByKey.set(spec.dataKey, { spec, sequence });
		this.#specs = null;
		this.#publishRegistrations("series");
		return () => {
			const current = this.#seriesByKey.get(spec.dataKey);
			if (current?.spec === spec) {
				this.#seriesByKey.delete(spec.dataKey);
				this.#specs = null;
				this.#publishRegistrations("series");
			}
		};
	}

	/** Whether the bar series `dataKey` has a base level: a Level with no `from`. */
	hasBaseLevel(dataKey: string): boolean {
		for (const level of this.#levelsByKey.get(dataKey)?.values() ?? []) {
			if (level.from === Number.NEGATIVE_INFINITY) {
				return true;
			}
		}
		return false;
	}

	/** The levels of one bar series, base first and `from` ascending. */
	levelsOf(dataKey: string): SeriesLevel[] {
		const parts = this.#levelsByKey.get(dataKey);
		return parts == null ? [] : [...parts.values()].toSorted((a, b) => a.from - b.from);
	}

	/**
	 * Register one `BarChart.Level` of the bar series `dataKey`. Two levels of
	 * one series with the same `from` throw: no value could tell them apart.
	 */
	registerLevel(dataKey: string, id: string, level: SeriesLevel): () => void {
		invariant(
			level.from === Number.NEGATIVE_INFINITY || Number.isFinite(level.from),
			() =>
				`BarChart.Level: "${dataKey}" has a Level with \`from={${level.from}}\`. Give \`from\` a finite number.`,
		);
		const parts = this.#levelsByKey.get(dataKey) ?? new Map<string, SeriesLevel>();
		this.#levelsByKey.set(dataKey, parts);
		const clash = [...parts].find(([other, { from }]) => other !== id && from === level.from);
		invariant(clash == null, () =>
			level.from === Number.NEGATIVE_INFINITY
				? `BarChart.Level: "${dataKey}" has two Levels with no \`from\`. Give only the base Level no \`from\`.`
				: `BarChart.Level: "${dataKey}" has two Levels with \`from={${level.from}}\`. Give each Level its own \`from\`.`,
		);
		parts.set(id, level);
		this.#specs = null;
		this.#publishRegistrations("series");
		return () => {
			if (parts.get(id) === level) {
				parts.delete(id);
				this.#specs = null;
				this.#publishRegistrations("series");
			}
		};
	}

	/** The painter that a series part of `mark` brought, or `null` when none registered. */
	markPainter(mark: SeriesMark): MarkPainterFactory | null {
		return this.#markPainters.get(mark) ?? null;
	}

	/**
	 * Root-side: publish whether the chart is a decorative placeholder, which
	 * repaints every series with the one neutral fill.
	 *
	 * Publishing as a series change is what makes a runtime flip repaint. The
	 * engine's color cache keys on the theme, not on the series, and re-resolves
	 * only when an ingest sees a series' paint input change, which is exactly
	 * what this is.
	 */
	setDecorative(decorative: boolean): void {
		if (this.#decorative === decorative) {
			return;
		}
		this.#decorative = decorative;
		this.#publishRegistrations("series");
	}

	/** Root-side: publish the bar direction so DOM consumers (legend keys) can mirror it. */
	setOrientation(orientation: BarOrientation): void {
		if (this.#orientation === orientation) {
			return;
		}
		this.#orientation = orientation;
		this.#publishRegistrations();
	}

	/**
	 * Throw when the axes and the parts that read them do not fit: an `XAxis`
	 * domain or a `ReferenceLine x` on an x scale that is not linear or time; a
	 * `YAxis` domain that leaves out zero under a bar or an area; a right axis,
	 * series, or reference line on horizontal bars; a right-axis part with no
	 * `YAxis side="right"`; or a right-axis series with no left-axis series
	 * beside it, in a 3D plot, or in the left axis's stack. The Root's commit,
	 * the engine's ingest, and the engine's commit all check it, once every part
	 * has registered.
	 */
	assertAxes(options: {
		root: string;
		kind: SeriesMark;
		stacked: boolean;
		threeD: boolean;
		horizontal: boolean;
		/** The resolved x scale; `null` while `data` is empty and the scale is unknown. */
		xScale: XScaleKind | null;
	}): void {
		const { root, kind, stacked, threeD, horizontal, xScale } = options;
		// Why: a band or a point scale spaces its categories evenly, so a value between two has no place on it.
		invariant(
			(xScale !== "band" && xScale !== "point") ||
				(this.#xAxis?.domain == null &&
					[...this.#referenceLines.values()].every(({ spec }) => spec.x == null)),
			() => `An XAxis domain and a ReferenceLine x need a linear or time x scale inside ${root}.`,
		);
		const specs = this.seriesSpecs();
		// Why at runtime too: the types hold only for the family's own YAxis, and
		// a domain that leaves out zero cuts every bar or area on that side short.
		for (const side of ["left", "right"] as const) {
			const anchored =
				kind === "bar" ||
				kind === "area" ||
				specs.some((spec) => spec.yAxis === side && (spec.mark === "bar" || spec.mark === "area"));
			const [min, max] = this.#yAxes[side]?.domain ?? [];
			const log = this.#yAxes[side]?.scale != null;
			// Why: a stack adds values, and a log axis has no zero to grow from.
			// A scatter plot projects its own points.
			invariant(
				!log || (kind !== "scatter" && !(stacked && side === "left")),
				() => `${root} takes a YAxis scale only unstacked.`,
			);
			invariant(
				!anchored ||
					log ||
					((typeof min !== "number" || min <= 0) && (typeof max !== "number" || max >= 0)),
				() => `A bar or an area inside ${root} draws from zero, so its YAxis domain includes 0.`,
			);
		}
		const rightSeries = specs.some((spec) => spec.yAxis === "right");
		const rightLine = [...this.#referenceLines.values()].some(({ spec }) => spec.yAxis === "right");
		if (horizontal) {
			// Why: horizontal bars run their values along the bottom, so no value
			// axis has a right side.
			invariant(
				this.#yAxes.right == null,
				'BarChart.YAxis side="right" cannot be composed inside BarChart.Root with orientation="horizontal". Draw it over vertical bars.',
			);
			invariant(
				!rightSeries && !rightLine,
				'yAxis="right" cannot be set inside BarChart.Root with orientation="horizontal". Draw it over vertical bars.',
			);
		}
		if (!rightSeries && !rightLine) {
			return;
		}
		invariant(
			this.#yAxes.right != null,
			() => `A part with yAxis="right" needs a YAxis with side="right" inside ${root}.`,
		);
		if (!rightSeries) {
			return;
		}
		invariant(
			specs.some((spec) => spec.yAxis === "left"),
			() =>
				`${root} has a series on its right axis and none on its left. Bind a chart's only y axis to the left.`,
		);
		invariant(!threeD, () => `yAxis="right" needs a 2D ${root}: a 3D plot has one value axis.`);
		invariant(
			!stacked || !specs.some((spec) => spec.mark === kind && spec.yAxis === "right"),
			() =>
				`${root} stacks the series on its left axis. Draw a right-axis series as a line, or remove \`stacked\`.`,
		);
	}

	registerGrid(lines: GridLines | undefined): () => void {
		// Singleton parts: last registration wins. Cleanup compares the exact
		// registration object, never its value: an equal-valued duplicate part
		// unmounting must not clear the surviving registration.
		const registration = { lines };
		this.#grid = registration;
		this.#publishRegistrations();
		return () => {
			if (this.#grid === registration) {
				this.#grid = null;
				this.#publishRegistrations();
			}
		};
	}

	registerXAxis(spec: XAxisSpec): () => void {
		this.#xAxis = spec;
		this.#publishRegistrations();
		return () => {
			if (this.#xAxis === spec) {
				this.#xAxis = null;
				this.#publishRegistrations();
			}
		};
	}

	/**
	 * Register one `YAxis` part. Each part keeps the order it first mounted in,
	 * as a reference line does: a prop change re-registers it, and a fresh place
	 * would let it take the side from an override mounted after it.
	 */
	registerYAxis(side: YAxisSide, spec: YAxisSpec, id: string = side): () => void {
		const parts = this.#yAxisParts[side];
		const sequence = this.#yAxisSequenceById.get(id) ?? this.#nextSequence++;
		this.#yAxisSequenceById.set(id, sequence);
		parts.set(id, { spec, sequence });
		this.#publishYAxis(side);
		return () => {
			if (parts.get(id)?.spec === spec) {
				// Why the survivor: an override that unmounts hands the side back to
				// the axis still mounted, instead of leaving the side with none.
				parts.delete(id);
				this.#publishYAxis(side);
			}
		};
	}

	/** Publish the side's last-mounted `YAxis`, if it changed. */
	#publishYAxis(side: YAxisSide): void {
		let current: { spec: YAxisSpec; sequence: number } | null = null;
		for (const part of this.#yAxisParts[side].values()) {
			if (current == null || part.sequence > current.sequence) {
				current = part;
			}
		}
		const spec = current?.spec ?? null;
		if (this.#yAxes[side] !== spec) {
			// Why a new object: a published snapshot holds the old one.
			this.#yAxes = { ...this.#yAxes, [side]: spec };
			this.#publishRegistrations();
		}
	}

	registerReferenceLine(id: string, spec: ReferenceLineSpec): () => void {
		// A reference line keeps its first-seen paint position: prop changes
		// re-register (cleanup deletes, then this re-adds), and a fresh sequence
		// would reorder the lines under the survivors.
		const sequence = this.#referenceLineSequenceById.get(id) ?? this.#nextSequence++;
		this.#referenceLineSequenceById.set(id, sequence);
		this.#referenceLines.set(id, { spec, sequence });
		this.#publishRegistrations();
		return () => {
			if (this.#referenceLines.get(id)?.spec === spec) {
				this.#referenceLines.delete(id);
				this.#publishRegistrations();
			}
		};
	}

	registerEmptySlot(spec: EmptySlotSpec): () => void {
		// Singleton part: last registration wins.
		this.#emptySlot = spec;
		this.#markPainters.set("bar", spec.painter);
		this.#publishRegistrations();
		return () => {
			if (this.#emptySlot === spec) {
				this.#emptySlot = null;
				this.#publishRegistrations();
			}
		};
	}

	registerValueLabels(id: string, spec: ValueLabelsSpec): () => void {
		// A part keeps its first-seen place, so a prop change does not move it
		// past a part mounted after it.
		const sequence = this.#valueLabelSequenceById.get(id) ?? this.#nextSequence++;
		this.#valueLabelSequenceById.set(id, sequence);
		this.#valueLabels.set(id, { spec, sequence });
		this.#publishRegistrations();
		return () => {
			if (this.#valueLabels.get(id)?.spec === spec) {
				this.#valueLabels.delete(id);
				this.#publishRegistrations();
			}
		};
	}

	registerTrendLine(id: string, spec: TrendLineSpec): () => void {
		// A part keeps its first-seen place, so a prop change does not move it
		// past a part mounted after it.
		const sequence = this.#trendLineSequenceById.get(id) ?? this.#nextSequence++;
		this.#trendLineSequenceById.set(id, sequence);
		this.#trendLines.set(id, { spec, sequence });
		this.#publishRegistrations();
		return () => {
			if (this.#trendLines.get(id)?.spec === spec) {
				this.#trendLines.delete(id);
				this.#publishRegistrations();
			}
		};
	}

	registerTooltip(config: TooltipConfig): () => void {
		// Singleton part: last registration wins.
		this.#tooltip = config;
		this.#publishRegistrations("tooltip");
		return () => {
			if (this.#tooltip === config) {
				this.#tooltip = null;
				this.#publishRegistrations("tooltip");
			}
		};
	}

	/**
	 * Set the x title's text, or clear it with `null`. An equal text is a no-op,
	 * so an `AxisTitle` can call it after each commit. The last mounted title
	 * wins, and a clear hands the header to the title mounted before it.
	 */
	setXTitle(owner: string, text: string | null): void {
		const before = this.#xTitleText();
		if (text == null) {
			this.#xTitles.delete(owner);
		} else if (this.#xTitles.get(owner) !== text) {
			// Why delete first: an owner that mounts later wins, and a Map keeps
			// insertion order, so the last entry is the winner.
			this.#xTitles.delete(owner);
			this.#xTitles.set(owner, text);
		}
		if (this.#xTitleText() !== before) {
			this.#publishRegistrations("title");
		}
	}

	/** The text of the last mounted x title, `null` when none is mounted. */
	#xTitleText(): string | null {
		let text: string | null = null;
		for (const value of this.#xTitles.values()) {
			text = value;
		}
		return text;
	}

	/** Engine-side: publish the current hover/keyboard snapshot (or clear it). */
	publishHover(hover: HoverSnapshot | null): void {
		if (this.#hover === hover) {
			return;
		}
		this.#hover = hover;
		if (hover != null) {
			this.#hoverEver = true;
		}
		this.#snapshot = { ...this.#snapshot, hover };
		this.#emit();
	}

	/** Build display metadata for DOM consumers (legend, tooltip, data table). */
	seriesMeta(): SeriesMeta[] {
		const specs = this.seriesSpecs();
		return specs.map((spec) => {
			// A decorative chart paints the neutral fill and outranks `color`: the
			// values are not information, so nothing about the marks may read as a
			// series.
			const color = this.#decorative ? CHART_DECORATIVE_COLOR : cssSeriesColor(spec.color);
			const colorInput = this.#decorative ? CHART_DECORATIVE_COLOR : spec.color;
			return {
				dataKey: spec.dataKey,
				label: spec.label,
				mark: spec.mark,
				color,
				colorInput,
				shape: spec.shape,
				texture: spec.texture,
				lineStyle: spec.lineStyle,
				yAxis: spec.yAxis,
				levels: (spec.levels ?? []).map((level) => ({
					from: level.from,
					label: level.label,
					color: this.#decorative ? CHART_DECORATIVE_COLOR : cssSeriesColor(level.color),
				})),
			};
		});
	}

	#publishRegistrations(change: RegistrationChange = "presentation"): void {
		this.#snapshot = {
			// Why keep the old list on other changes: the legend and the data table
			// subscribe to `series` by identity, so an axis or tooltip registration
			// must not re-render them.
			series: change === "series" ? this.seriesMeta() : this.#snapshot.series,
			hover: this.#hover,
			grid: this.#grid,
			xAxis: this.#xAxis,
			yAxes: this.#yAxes,
			referenceLines: [...this.#referenceLines.values()]
				.toSorted((a, b) => a.sequence - b.sequence)
				.map((entry) => entry.spec),
			emptySlot: this.#emptySlot,
			// Why keep the old empty list: a chart without the part allocates nothing.
			valueLabels:
				this.#valueLabels.size === 0 && this.#snapshot.valueLabels.length === 0
					? this.#snapshot.valueLabels
					: [...this.#valueLabels.values()]
							.toSorted((a, b) => a.sequence - b.sequence)
							.map((entry) => entry.spec),
			trendLines:
				this.#trendLines.size === 0 && this.#snapshot.trendLines.length === 0
					? this.#snapshot.trendLines
					: [...this.#trendLines.values()]
							.toSorted((a, b) => a.sequence - b.sequence)
							.map((entry) => entry.spec),
			tooltip: this.#tooltip,
			orientation: this.#orientation,
			xTitle: this.#xTitleText(),
		};
		this.#emit();
		if (change === "series") {
			this.onSeriesChange?.();
		} else if (change === "presentation") {
			this.onPresentationChange?.();
		}
	}

	#emit(): void {
		for (const listener of this.#listeners) {
			listener();
		}
	}
}

export type {
	//,
	StoreSnapshot,
	TooltipConfig,
	TrendLineSpec,
	ValueLabelsSpec,
};
export {
	//,
	ChartStore,
};
