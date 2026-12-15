import { lowerBound } from "./hit-test.js";
import type { PaintContext, ResolvedPaint } from "./paint-backend.js";
import type { PlotRect } from "./renderer.js";
import { MARKER_RADIUS } from "./renderer.js";
import type { Scatter3d } from "./scatter-3d.js";
import { drawScatterPoints } from "./scatter-renderer.js";
import type { TrendLineSpec } from "./store.js";
import type { ChartDatum, PointShape, SeriesSpec, YAxisSide } from "./types.js";

/**
 * The scatter plot's part of the chart engine: the 2D paint and the hit test.
 * Only ScatterPlot passes {@link createScatterView} to its Root, so Bar, Line,
 * and Area charts load none of this code. The 3D camera, the projection, and
 * the cube frame live in `scatter-3d.ts`, which loads when a chart with a
 * `zKey` mounts (see {@link preloadScatter3d}), so a 2D scatter plot never
 * loads them.
 *
 * This module is internal shared implementation. The package does not export it.
 */

/** A linear map from data to CSS pixels: `pixel = value * k + b`. */
type Coefficients = { k: number; b: number };

/**
 * What a point view reads from the engine that owns it. Each member is a
 * function, so the view always reads the engine's current state.
 */
type ScatterHost = {
	plot: () => PlotRect;
	colors: () => ResolvedPaint | null;
	specs: () => readonly SeriesSpec[];
	rowCount: () => number;
	/** The x position of each row, ascending. The hit test searches it. */
	xs: () => Float64Array;
	zs: () => Float64Array;
	/** The ingested columns, by series index. A new array means a new ingest. */
	columns: () => readonly Float64Array[];
	/** The ingested column of one series, read by its key. */
	columnOf: (dataKey: string) => Float64Array | undefined;
	/** The values to paint this frame: the tweened column while a value tween runs. */
	paintedValues: (spec: SeriesSpec, seriesIndex: number) => Float64Array;
	/** The indexes of a column that hold a number. */
	definedIndexes: (values: Float64Array) => number[];
	/** A series' enter reveal opacity, from 0 to 1. */
	reveal: (dataKey: string) => number;
	shape: (dataKey: string) => PointShape;
	xCoefficients: () => Coefficients;
	/** The value-to-pixel coefficients of one y axis. */
	yCoefficients: (side: YAxisSide) => Coefficients;
	/** The tweened x and y domains, and the z domain from the last ingest. */
	domains: () => { x: [number, number]; y: [number, number]; z: [number, number] };
	xKey: () => string;
	zKey: () => string | null;
	/** `WorldMap` only: the row key of each point's size value. */
	sizeKey: () => string | null;
	is3d: () => boolean;
	/** Ask the engine for a repaint, such as when the 3D code finishes loading. */
	requestPaint: () => void;
	/** The consumer's row at a sorted row index. */
	sourceRow: (index: number) => ChartDatum | undefined;
	/** Whether a new point may animate: the chart was seen, it is on screen, and motion is on. */
	animates: () => boolean;
	/** Whether a grid part is composed. */
	grid: () => boolean;
	/** The composed `ScatterPlot.TrendLine` parts, in mount order. */
	trendLines: () => readonly TrendLineSpec[];
	/** The plot's offset inside the Root, for elements the Root positions over the plot. */
	plotOffset: () => { left: number; top: number };
};

/** The 3D frame's axis labels, painted after the marks clip is restored. */
type FrameLabels = {
	center: { x: number; y: number };
	axes: Array<{
		label: string;
		alpha: number;
		from: { x: number; y: number };
		to: { x: number; y: number };
	}>;
};

/** A point the pointer hit, with its CSS-pixel position. */
type ScatterHit = { seriesKey: string; index: number; screenX: number; screenY: number };

/**
 * What a pointer move did during a press: `"none"` when no 3D press is in
 * progress, `"held"` when the press has not moved past the drag threshold
 * yet, and `"rotated"` when it turned the camera.
 */
type DragMove = "none" | "held" | "rotated";

/**
 * What a pointer release ended: `"none"` when no 3D press was in progress,
 * `"tap"` for a press that never moved, and `"rotated"` for a drag.
 */
type DragEnd = "none" | "tap" | "rotated";

/** The pointer must land within this distance of a scatter point to hit it. */
const SCATTER_HIT_RADIUS = 24;

/** The radius of a `size="sm"` point, in CSS pixels. */
const SMALL_POINT_RADIUS = 2;

/** A 3D press must move this many CSS pixels before it rotates the camera. */
const DRAG_THRESHOLD = 3;

/**
 * The smallest alpha that can change a canvas pixel: half of one 8-bit step.
 * A series whose reveal is under it draws nothing.
 */
const MIN_VISIBLE_ALPHA = 1 / 510;

/**
 * The wait before each repaint that a view asks for after a failed 3D load.
 * The waits grow, so a server that is down gets few requests.
 */
const LOAD_RETRY_DELAYS_MS = [1_000, 4_000, 16_000] as const;

/** The 3D class once its module has loaded. Every scatter view on the page shares it. */
let scatter3dClass: typeof Scatter3d | null = null;
let scatter3dLoad: Promise<typeof Scatter3d> | null = null;

/**
 * Start to load the 3D code, once for the page. A failed load reports its
 * error once and clears the promise, so the next call tries again.
 *
 * Why at mount: a dormant chart builds its engine at print, and the print
 * snapshot cannot wait for an import. A chart that loads the code when it
 * mounts has it before any paint.
 *
 * @example
 * ```ts
 * useEffect(() => {
 * 	if (zKey != null) {
 * 		preloadScatter3d().catch(() => {
 * 			// `preloadScatter3d` reported the failure. The first 3D paint loads the code again.
 * 		});
 * 	}
 * }, [zKey]);
 * ```
 */
const preloadScatter3d = (): Promise<typeof Scatter3d> => {
	scatter3dLoad ??= import("./scatter-3d.js").then(
		(module) => {
			scatter3dClass = module.Scatter3d;
			return module.Scatter3d;
		},
		(error: unknown) => {
			scatter3dLoad = null;
			// Why here: every view awaits this one promise, so a report from each
			// view repeats one failure. `reportError` sends it to the page's error handlers.
			reportError(error);
			throw error;
		},
	);
	return scatter3dLoad;
};

/**
 * What the engine calls on the view that paints and hit tests its points: the
 * scatter plot's {@link ScatterView}, or the world map's view. The engine
 * calls each method once per frame or once per event, never once per point.
 * The one exception is `plots`: a key step calls it for each row it passes.
 * A view leaves out a member it has no use for, and the engine takes the
 * default: the 3D camera members for the map, `plots` and `radiusAt` for the
 * scatter plot.
 */
type PointView = {
	/**
	 * `"geo"` paints a world map: the engine draws no axes, grid lines, or
	 * reference lines, and keeps the x and y domains fixed.
	 */
	readonly kind: "scatter" | "geo";
	setDimensions?(dimensions: 1 | 2 | 3, options: { glide: boolean }): void;
	settle(dimensions: 1 | 2 | 3): void;
	/** Advance the view's own motion. Returns `true` while it still moves. */
	tick(now: number): boolean;
	/** The engine ingested new rows. */
	resetProjection(): void;
	pressAt?(cssX: number, cssY: number): boolean;
	dragTo?(cssX: number, cssY: number): DragMove;
	release?(): DragEnd;
	paint(ctx: PaintContext): FrameLabels | null;
	paintLabels?(ctx: PaintContext, labels: FrameLabels): void;
	hitAt(cssX: number, cssY: number): ScatterHit | null;
	/** The screen position of a row's point: the point of `seriesKey` when given. */
	screenFor(index: number, seriesKey: string | null): { x: number; y: number } | null;
	/** Whether the plot shows a point for a row. The keyboard skips a row with none. When omitted, each row is a stop. */
	plots?(index: number): boolean;
	/** The radius of the point at a sorted row index, which sizes the hover dot. When omitted, the marker radius. */
	radiusAt?(index: number): number;
};

/**
 * The scatter state one engine owns. The engine calls it once per frame to
 * paint and once per pointer event to hit test, never once per point.
 */
class ScatterView implements PointView {
	readonly kind = "scatter";
	readonly #host: ScatterHost;
	/** The 3D state, once its module has loaded. */
	#three: Scatter3d | null = null;
	#loading = false;
	/** How many waits of {@link LOAD_RETRY_DELAYS_MS} the view used since the last press or ingest. */
	#retryCount = 0;
	/** The pending repaint that tries a failed 3D load again. */
	#retryTimer: ReturnType<typeof setTimeout> | null = null;
	/** A 3D press that began while the module loaded; it moves to the 3D state when it arrives. */
	#pendingPress: { x: number; y: number; moved: boolean } | null = null;
	/** The latest dimension count, for the 3D state created after it arrived. */
	#dimensions: 1 | 2 | 3 = 3;
	/** The defined indexes of each series, kept until the next ingest. */
	#indexes: {
		columns: readonly Float64Array[];
		specs: readonly SeriesSpec[];
		indexes: number[][];
		total: number;
	} | null = null;

	constructor(host: ScatterHost) {
		this.#host = host;
	}

	/**
	 * The 3D state, or `null` while its module loads. The first call starts
	 * the load if no chart started it yet, and the engine repaints when it
	 * finishes.
	 */
	#load3d(): Scatter3d | null {
		if (this.#three == null && scatter3dClass != null) {
			this.#three = new scatter3dClass(this.#host, this.#dimensions);
			this.#restartRetries();
			const press = this.#pendingPress;
			this.#pendingPress = null;
			if (press != null) {
				this.#three.press(press);
			}
		}
		if (this.#three != null || this.#loading) {
			return this.#three;
		}
		this.#loading = true;
		void this.#import3d();
		return null;
	}

	async #import3d(): Promise<void> {
		try {
			await preloadScatter3d();
		} catch {
			// `preloadScatter3d` reported the failure. The next 3D paint tries the
			// load again, and an idle chart gets that paint from the retry.
			this.#loading = false;
			this.#scheduleRetry();
			return;
		}
		this.#loading = false;
		this.#load3d();
		this.#host.requestPaint();
	}

	/**
	 * Ask for one repaint after the next wait in {@link LOAD_RETRY_DELAYS_MS}.
	 * That paint tries the 3D load again. After the last wait the view asks for
	 * no more. A press or an ingest starts the waits again.
	 */
	#scheduleRetry(): void {
		const delay = LOAD_RETRY_DELAYS_MS[this.#retryCount];
		// Why keep a pending retry: a paint of an animation can fail before the
		// retry runs, and that failure must not use up a wait.
		if (delay == null || this.#retryTimer != null) {
			return;
		}
		this.#retryCount += 1;
		this.#retryTimer = setTimeout(() => {
			this.#retryTimer = null;
			this.#host.requestPaint();
		}, delay);
	}

	/** Drop the pending retry, and start the waits from the first one. */
	#restartRetries(): void {
		if (this.#retryTimer != null) {
			clearTimeout(this.#retryTimer);
			this.#retryTimer = null;
		}
		this.#retryCount = 0;
	}

	/**
	 * Aim the camera and the collapse at a new dimension count. With `glide`
	 * off (before the first paint, or under reduced motion), they jump.
	 */
	setDimensions(dimensions: 1 | 2 | 3, options: { glide: boolean }): void {
		this.#dimensions = dimensions;
		this.#three?.setDimensions(dimensions, options);
	}

	/**
	 * Finish the camera glide and the dimensions morph at their targets. A
	 * camera at rest keeps the view that a drag gave it.
	 */
	settle(dimensions: 1 | 2 | 3): void {
		this.#dimensions = dimensions;
		this.#three?.settle(dimensions);
	}

	/** Advance the camera and the morph. Returns `true` while either still moves. */
	tick(now: number): boolean {
		return this.#three?.tick(now) ?? false;
	}

	/**
	 * Drop the projected points: a new ingest projects every point again. New
	 * data also starts the retries of a failed 3D load again.
	 */
	resetProjection(): void {
		this.#restartRetries();
		this.#three?.resetProjection();
	}

	/** Start a press. In 3D the press may become a rotation drag. Returns whether it did. */
	pressAt(cssX: number, cssY: number): boolean {
		if (!this.#host.is3d()) {
			return false;
		}
		this.#restartRetries();
		const three = this.#load3d();
		if (three == null) {
			// Why keep it: a drag that starts before the module arrives must still
			// rotate, and must not end as a tap that activates a datum.
			this.#pendingPress = { x: cssX, y: cssY, moved: false };
		} else {
			three.press({ x: cssX, y: cssY, moved: false });
		}
		return true;
	}

	/** Follow a pointer move during a 3D press: past the threshold it turns the camera. */
	dragTo(cssX: number, cssY: number): DragMove {
		const press = this.#pendingPress;
		if (press != null) {
			press.moved ||= Math.abs(cssX - press.x) + Math.abs(cssY - press.y) > DRAG_THRESHOLD;
			return "held";
		}
		return this.#three?.dragTo(cssX, cssY) ?? "none";
	}

	/** End a press, or cancel it when the pointer leaves. */
	release(): DragEnd {
		const press = this.#pendingPress;
		if (press != null) {
			this.#pendingPress = null;
			return press.moved ? "rotated" : "tap";
		}
		return this.#three?.release() ?? "none";
	}

	/**
	 * Paint the point cloud. Returns the 3D frame's axis labels, which the
	 * engine paints through {@link paintLabels} after it restores the marks clip.
	 */
	paint(ctx: PaintContext): FrameLabels | null {
		const host = this.#host;
		const colors = host.colors();
		const specs = host.specs();
		if (colors == null || host.rowCount() === 0 || specs.length === 0) {
			return null;
		}
		if (host.is3d()) {
			return this.#load3d()?.paint(ctx, colors, specs) ?? null;
		}
		const xCo = host.xCoefficients();
		const xs = host.xs();
		// Degradation tiers count PAINTED points: sparse all-pairs data (each row
		// populating one series) must not inflate the count by the series factor.
		// Why a cache: a value tween keeps a gap a gap (`ValueTween` paints a NaN
		// end as NaN), so the defined indexes follow the columns, which change only
		// at ingest.
		const columns = host.columns();
		let cached = this.#indexes;
		if (cached == null || cached.columns !== columns || cached.specs !== specs) {
			const indexes = specs.map((_spec, seriesIndex) =>
				host.definedIndexes(columns[seriesIndex] ?? new Float64Array(0)),
			);
			cached = {
				columns,
				specs,
				indexes,
				total: indexes.reduce((sum, list) => sum + list.length, 0),
			};
			this.#indexes = cached;
		}
		const seriesIndexes = cached.indexes;
		const totalPointCount = cached.total;
		const xAt = (index: number) => (xs[index] ?? 0) * xCo.k + xCo.b;
		specs.forEach((spec, seriesIndex) => {
			const reveal = host.reveal(spec.dataKey);
			// Why skip: a chart nobody has seen holds its reveal at 0. Each point
			// there costs its canvas calls and changes no pixel.
			if (reveal < MIN_VISIBLE_ALPHA) {
				return;
			}
			const values = host.paintedValues(spec, seriesIndex);
			const yCo = host.yCoefficients(spec.yAxis);
			ctx.save();
			ctx.globalAlpha = reveal;
			// Why no ring on a small point: a 2px ring covers most of a 2px dot.
			const small = spec.size === "sm";
			drawScatterPoints(ctx, {
				color: colors.series.get(spec.dataKey) ?? "currentColor",
				surface: colors.chrome.surface,
				shape: host.shape(spec.dataKey),
				totalPointCount,
				ring: !small,
				indexes: seriesIndexes[seriesIndex] ?? [],
				xAt,
				yAt: (index) => (values[index] ?? 0) * yCo.k + yCo.b,
				radiusAt: () => (small ? SMALL_POINT_RADIUS : MARKER_RADIUS),
			});
			ctx.restore();
		});
		// Why after every series: a fit line reads over each cloud, also over a later series.
		for (const trend of host.trendLines()) {
			const seriesIndex = specs.findIndex((spec) => spec.dataKey === trend.dataKey);
			const spec = specs[seriesIndex];
			const reveal = spec == null ? 0 : host.reveal(spec.dataKey);
			if (spec == null || reveal < MIN_VISIBLE_ALPHA) {
				continue;
			}
			const yCo = host.yCoefficients(spec.yAxis);
			ctx.save();
			ctx.globalAlpha = reveal;
			trend.paint(ctx, {
				xs,
				values: host.paintedValues(spec, seriesIndex),
				indexes: seriesIndexes[seriesIndex] ?? [],
				xAt: (x) => x * xCo.k + xCo.b,
				yAt: (y) => y * yCo.k + yCo.b,
				color: colors.series.get(spec.dataKey) ?? "currentColor",
			});
			ctx.restore();
		}
		return null;
	}

	/** Paint the 3D frame's axis labels outside the marks clip, so edge labels stay whole. */
	paintLabels(ctx: PaintContext, labels: FrameLabels): void {
		this.#three?.paintLabels(ctx, labels);
	}

	/**
	 * The nearest point within {@link SCATTER_HIT_RADIUS} of the pointer: 2D
	 * from the columns, 3D from the projected buffers.
	 */
	hitAt(cssX: number, cssY: number): ScatterHit | null {
		const host = this.#host;
		if (host.is3d()) {
			return this.#three?.hitAt(cssX, cssY, SCATTER_HIT_RADIUS) ?? null;
		}
		const specs = host.specs();
		let bestDistance = SCATTER_HIT_RADIUS * SCATTER_HIT_RADIUS;
		let best: ScatterHit | null = null;
		const xCo = host.xCoefficients();
		const xs = host.xs();
		const rowCount = host.rowCount();
		const screenXAt = (index: number): number => (xs[index] ?? 0) * xCo.k + xCo.b;
		// Why a window: `xs` ascends, so with a positive `k` the rows within the
		// radius in x are one run. The search and the scan share `screenXAt`, so
		// they round each pixel the same way and agree on the rows at the edges.
		const ascending = xCo.k > 0;
		const start = ascending
			? lowerBound(rowCount, (index) => screenXAt(index) - cssX <= -SCATTER_HIT_RADIUS)
			: 0;
		const end = ascending
			? lowerBound(rowCount, (index) => screenXAt(index) - cssX < SCATTER_HIT_RADIUS)
			: rowCount;
		for (const spec of specs) {
			const values = host.columnOf(spec.dataKey);
			if (values == null) {
				continue;
			}
			const yCo = host.yCoefficients(spec.yAxis);
			for (let index = start; index < end; index++) {
				const value = values[index] ?? Number.NaN;
				if (Number.isNaN(value)) {
					continue;
				}
				const screenX = screenXAt(index);
				const screenY = value * yCo.k + yCo.b;
				const deltaX = screenX - cssX;
				const deltaY = screenY - cssY;
				const distance = deltaX * deltaX + deltaY * deltaY;
				if (distance < bestDistance) {
					bestDistance = distance;
					best = { seriesKey: spec.dataKey, index, screenX, screenY };
				}
			}
		}
		return best;
	}

	/**
	 * The screen position for a datum reached without a pointer (keyboard
	 * stepping, a controlled `activeIndex`, a reprojected hover): the active
	 * series, else the row's first populated series, through the projection in
	 * 3D.
	 */
	screenFor(index: number, seriesKey: string | null): { x: number; y: number } | null {
		const host = this.#host;
		if (host.is3d()) {
			return this.#three?.screenFor(index, seriesKey) ?? null;
		}
		const xCo = host.xCoefficients();
		const specs = host.specs();
		// Why the active series first: a hover names one point, and the row's
		// first point can sit on the other axis.
		const active = specs.find((spec) => spec.dataKey === seriesKey);
		for (const spec of active == null ? specs : [active, ...specs]) {
			const value = host.columnOf(spec.dataKey)?.[index] ?? Number.NaN;
			if (!Number.isNaN(value)) {
				const yCo = host.yCoefficients(spec.yAxis);
				return { x: (host.xs()[index] ?? 0) * xCo.k + xCo.b, y: value * yCo.k + yCo.b };
			}
		}
		return null;
	}
}

/**
 * Build the scatter view for one engine. ScatterPlot passes this function to
 * its Root; the other families pass nothing.
 *
 * @example
 * ```ts
 * const engine = new ChartEngine({ kind: "scatter", scatter: createScatterView, ...rest });
 * ```
 */
const createScatterView = (host: ScatterHost): ScatterView => new ScatterView(host);

/** Builds the point view an engine owns; see {@link createScatterView}. */
type ScatterViewFactory = (host: ScatterHost) => PointView;

export type {
	//,
	DragEnd,
	DragMove,
	FrameLabels,
	PointView,
	ScatterHit,
	ScatterHost,
	ScatterView,
	ScatterViewFactory,
};

export {
	//,
	createScatterView,
	DRAG_THRESHOLD,
	MIN_VISIBLE_ALPHA,
	preloadScatter3d,
};
