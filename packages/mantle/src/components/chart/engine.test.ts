import { logScale } from "./log-scale.js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import invariant from "tiny-invariant";
import { WORLD_LAND } from "../world-map/world-land.js";
import { createCanvasBackend } from "./canvas-backend.js";
import type { ScatterViewFactory } from "./scatter-engine.js";
import { createScatterView } from "./scatter-engine.js";
import { createColorResolver } from "./canvas-colors.js";
import { CHART_CHROME_CSS } from "./colors.js";
import { decimateColumns } from "./decimate.js";
import { paintEmptySlots } from "./empty-slot.js";
import { createSvgBackend } from "./svg-backend.js";
import type { EngineElements, HoverLayers } from "./engine.js";
import { ChartEngine } from "./engine.js";
import { GeoScene } from "./geo-view.js";
import type { PaintBackendFactory } from "./paint-backend.js";
import { ChartStore } from "./store.js";
import { createBarPainter } from "./bar-painter.js";
import { createLinePainter } from "./line-painter.js";
import type { MarkPainterFactory } from "./mark-painter.js";
import { VALUE_LABEL_HEADROOM, paintValueLabels } from "./value-labels.js";
import { ChaseTween, PER_DATUM_TWEEN_LIMIT, ValueTween } from "./tween.js";
import type { ChartDatumEvent, ChartOptions, SeriesMark, SeriesSpec, YDomain } from "./types.js";

// Why a spied module: happy-dom has no 2D context, so no paint reaches the
// canvas. `createColorResolver` runs once per color pass, and its call count is
// the one trace of when the engine resolves colors.
vi.mock("./canvas-colors.js", { spy: true });
// Why a spied module: a dense line paints the same path from kept columns and
// from a new pass over the rows, so the call count is the one trace of the pass.
vi.mock("./decimate.js", { spy: true });

/**
 * These tests drive `ChartEngine` directly, with a `ChartStore`, the canvas
 * backend, and hand-built overlay elements appended to the document, the way
 * the Root binding does. happy-dom returns no 2d context, so the canvas paint
 * path returns early;
 * ingest, tween retargeting, hover snapshots, and the DOM overlay still run.
 * A test that reads the painted marks mounts the SVG backend, which paints in
 * happy-dom.
 * A fake `ResizeObserver` gives the plot a size, because happy-dom's never
 * fires and a 0×0 plot projects every value onto one pixel.
 */

/** No test here reads an error message, so one set of names serves each chart kind. */
const TEST_NAMES = {
	root: "LineChart.Root",
	part: "LineChart.Line",
	keys: { x: "xKey", series: "dataKey" },
} as const;

type PlotSize = { width: number; height: number };
type ResizeCallback = (entries: Array<{ target: Element; contentRect: PlotSize }>) => void;

/** The `ResizeObserver` callbacks the engine registers, keyed by the observed element. */
const resizeCallbacks = new Map<Element, ResizeCallback>();

class FakeResizeObserver {
	/** Observers built since the last reset; the engines of one document share one. */
	static constructed = 0;
	#callback: ResizeCallback;

	constructor(callback: ResizeCallback) {
		this.#callback = callback;
		FakeResizeObserver.constructed += 1;
	}

	observe(target: Element): void {
		resizeCallbacks.set(target, this.#callback);
	}

	unobserve(): void {}

	disconnect(): void {}
}

/** The painter each public series part brings, as `useSeriesPrimitive` passes it. */
const PAINTERS: Partial<Record<SeriesMark, MarkPainterFactory>> = {
	bar: createBarPainter,
	line: createLinePainter,
	area: createLinePainter,
};

const register = (store: ChartStore, spec: SeriesSpec): (() => void) =>
	store.registerSeries(spec, PAINTERS[spec.mark]);

const makeSeries = (
	dataKey: string,
	mark: SeriesMark,
	overrides: Partial<SeriesSpec> = {},
): SeriesSpec => ({
	dataKey,
	label: dataKey,
	color: "blue",
	mark,
	curve: "linear",
	markers: false,
	connectNulls: false,
	shape: "circle",
	size: "md",
	texture: "solid",
	lineStyle: "solid",
	yAxis: "left",
	...overrides,
});

const baseOptions: ChartOptions = {
	xKey: "x",
	xScale: "linear",
	orientation: "vertical",
	zKey: null,
	sizeKey: null,
	dimensions: 3,
	stacked: false,
	animate: false,
};

type Mounted = {
	engine: ChartEngine;
	store: ChartStore;
	elements: ReturnType<typeof createElements>;
	/** The canvas the backend inserted into the plot. */
	canvas: HTMLCanvasElement;
	options: ChartOptions;
	/** Each registered series' unregister cleanup, by `dataKey`. */
	unregister: Map<string, () => void>;
};

const mounted: Mounted[] = [];

const createElements = (): EngineElements & { layers: HoverLayers } => {
	const document = window.document;
	const root = document.createElement("div");
	const plot = document.createElement("div");
	const crosshair = document.createElement("div");
	const band = document.createElement("div");
	const markers = document.createElement("div");
	const tooltip = document.createElement("div");
	plot.append(crosshair, band, markers, tooltip);
	root.append(plot);
	document.body.append(root);
	return { root, plot, tooltip, layers: { crosshair, band, markers } };
};

/** The hover layers of a mounted engine; every mount here is interactive. */
const hoverOf = (mount: Pick<Mounted, "elements">): HoverLayers => mount.elements.layers;

/**
 * Mount an engine the way one React commit does: series register first, then
 * options and rows land, the plot reports its size, and the Root flushes the
 * pending ingest.
 */
/** Deliver one plot size the way the resize observer does. */
const deliverResize = (mount: Pick<Mounted, "elements">, size: PlotSize): void => {
	const resize = resizeCallbacks.get(mount.elements.plot);
	if (resize == null) {
		throw new Error("expected the engine to observe the plot element");
	}
	resize([{ target: mount.elements.plot, contentRect: size }]);
};

const mountEngine = (config: {
	kind: SeriesMark;
	series: readonly SeriesSpec[];
	rows: readonly object[];
	options?: Partial<ChartOptions>;
	/** Fix the left axis's domain through a registered `YAxis`, which also draws it. */
	yDomain?: YDomain;
	/** Register a right `YAxis` with this domain before the first ingest. */
	rightYDomain?: YDomain;
	/** Register an `XAxis` with this domain before the engine exists. */
	xDomain?: [number, number];
	/** `null` leaves the plot unsized, as before the observer's first entry. */
	size?: PlotSize | null;
	/** The Root passes `false` and reports the real state through `setInView`. */
	inView?: boolean;
	/** The Root passes what its `visible` band knows and reports changes through `setOnScreen`. */
	onScreen?: boolean;
	/** The canvas backend paints nothing in happy-dom. Pass the SVG backend to read the painted marks. */
	backend?: PaintBackendFactory;
	/** The point view of a `"scatter"` engine. Pass a `GeoScene`'s `createView` for a world map. */
	scatter?: ScatterViewFactory;
	/** `false` mounts a static chart, as `mode="static"` does: no hover layers. */
	interactive?: boolean;
}): Mounted => {
	const store = new ChartStore();
	// Why before the engine: a dormant Root's parts register before it builds the engine.
	if (config.xDomain != null) {
		store.registerXAxis({ tickFormat: undefined, tickCount: undefined, domain: config.xDomain });
	}
	const elements = createElements();
	const engine = new ChartEngine({
		kind: config.kind,
		elements,
		store,
		backend: config.backend ?? createCanvasBackend,
		slotName: "chart",
		names: TEST_NAMES,
		scatter: config.scatter ?? createScatterView,
		createHoverLayers: config.interactive === false ? undefined : () => elements.layers,
		inView: config.inView,
		onScreen: config.onScreen,
	});
	const unregister = new Map(
		config.series.map((spec) => [spec.dataKey, register(store, spec)] as const),
	);
	const options: ChartOptions = { ...baseOptions, ...config.options };
	if (config.yDomain != null) {
		setYDomain({ store }, config.yDomain);
	}
	if (config.rightYDomain != null) {
		store.registerYAxis("right", {
			tickFormat: undefined,
			tickCount: undefined,
			domain: config.rightYDomain,
		});
	}
	engine.setOptions(options);
	engine.setRows(config.rows);
	// oxlint-disable-next-line eqeqeq -- Why: `null` skips the resize; `undefined` takes the default size.
	if (config.size !== null) {
		deliverResize({ elements }, config.size ?? { width: 400, height: 200 });
	}
	engine.flushIngest();
	const result = {
		engine,
		store,
		elements,
		options,
		unregister,
		get canvas(): HTMLCanvasElement {
			const canvas = elements.plot.querySelector("canvas");
			if (canvas == null) {
				throw new Error("expected the canvas backend to insert its canvas");
			}
			return canvas;
		},
	};
	mounted.push(result);
	return result;
};

/** Register a left `YAxis` that fixes the domain, as a re-render with a new `domain` does. */
const setYDomain = (mount: Pick<Mounted, "store">, domain: YDomain): void => {
	mount.store.registerYAxis("left", { tickFormat: undefined, tickCount: undefined, domain });
};

/**
 * Report a size for the tooltip the way the resize observer does. The engine
 * reads the tooltip's offset box, which happy-dom leaves at zero.
 */
const reportTooltipSize = (mount: Pick<Mounted, "elements">, size: PlotSize): void => {
	const { tooltip } = mount.elements;
	const resize = tooltip == null ? undefined : resizeCallbacks.get(tooltip);
	if (tooltip == null || resize == null) {
		throw new Error("expected the engine to observe the tooltip element");
	}
	vi.spyOn(tooltip, "offsetWidth", "get").mockReturnValue(size.width);
	vi.spyOn(tooltip, "offsetHeight", "get").mockReturnValue(size.height);
	resize([{ target: tooltip, contentRect: size }]);
};

/** One 60 Hz frame, in ms. */
const FRAME_MS = 16.67;

/**
 * Put the engine's clock and its animation frames under the test's control.
 * happy-dom runs a frame on a real timer, so a test that counts frames, or
 * that reads the first frame of a glide, steps them by hand. Call it before
 * the engine mounts.
 */
const installFrameClock = () => {
	let now = 1000;
	let nextHandle = 1;
	const requests = new Map<number, FrameRequestCallback>();
	vi.spyOn(performance, "now").mockImplementation(() => now);
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
		const handle = nextHandle;
		nextHandle += 1;
		requests.set(handle, callback);
		return handle;
	});
	vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
		requests.delete(handle);
	});
	/** Advance one frame and run the callbacks it holds. */
	const step = (): void => {
		now += FRAME_MS;
		const callbacks = [...requests.values()];
		requests.clear();
		for (const callback of callbacks) {
			callback(now);
		}
	};
	return {
		step,
		/** Whether an engine asked for another frame. */
		pending: (): boolean => requests.size > 0,
		/** Run frames until no engine asks for another. Returns how many ran. */
		settle: (): number => {
			let frames = 0;
			while (requests.size > 0) {
				if (frames >= 500) {
					throw new Error("expected the engine to stop asking for frames");
				}
				step();
				frames += 1;
			}
			return frames;
		},
	};
};

/** The `d` of every path the SVG surface holds, in paint order. */
const paintedPaths = (mount: Pick<Mounted, "elements">): string[] =>
	[...mount.elements.plot.querySelectorAll("svg path")].map((path) => path.getAttribute("d") ?? "");

const firstRows = [
	{ x: "GET", a: 40 },
	{ x: "POST", a: 80 },
];
// A new tallest bar: the bar values and the value domain both have somewhere to go.
const nextRows = [
	{ x: "GET", a: 70 },
	{ x: "POST", a: 20 },
];

/**
 * A bar engine with motion on that shows `firstRows`, and the `nextRows` frame
 * it must reach. Both are at rest, so a later frame runs the engine alone.
 */
const mountBars = (config: { inView?: boolean; onScreen?: boolean } = {}) => {
	const frames = installFrameClock();
	const series = [makeSeries("a", "bar")];
	const mount = mountEngine({
		kind: "bar",
		backend: createSvgBackend,
		series,
		rows: firstRows,
		options: { xScale: "band", animate: true },
		inView: config.inView,
		onScreen: config.onScreen,
	});
	const settled = mountEngine({
		kind: "bar",
		backend: createSvgBackend,
		series,
		rows: nextRows,
		options: { xScale: "band" },
	});
	frames.settle();
	return { frames, engine: mount.engine, painted: () => paintedPaths(mount), settled };
};

/** Parse `translate(Xpx, Ypx)` off a marker dot into plot-space coordinates. */
const dotPosition = (dot: Element): { x: number; y: number } => {
	if (!(dot instanceof HTMLElement)) {
		throw new Error("expected a marker dot element");
	}
	const match = /^translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)$/.exec(dot.style.transform);
	if (match?.[1] == null || match[2] == null) {
		throw new Error(`expected a positioned dot, got transform "${dot.style.transform}"`);
	}
	return { x: Number(match[1]), y: Number(match[2]) };
};

/**
 * Step the keyboard cursor onto the first datum and wait for the overlay
 * commit to place every marker dot. Returns the dots in series paint order;
 * the same elements keep their identity across later commits.
 */
const activateFirstDatum = async (mount: Mounted): Promise<Element[]> => {
	mount.engine.handleKeyDown("Home");
	await vi.waitFor(() => {
		const dots = [...hoverOf(mount).markers.children];
		expect(dots.length).toBeGreaterThan(0);
		for (const dot of dots) {
			expect(dot instanceof HTMLElement && dot.style.opacity).toBe("1");
		}
	});
	return [...hoverOf(mount).markers.children];
};

/**
 * Resolve after the next engine commit. The engine registers its frame before
 * this one, so exactly one commit runs in between: the assertion that follows
 * reads the first frame after a change, which a settled glide would hide.
 */
const afterNextCommit = (): Promise<void> =>
	new Promise((resolve) => {
		requestAnimationFrame(() => resolve());
	});

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

beforeEach(() => {
	FakeResizeObserver.constructed = 0;
	vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
	for (const mount of mounted) {
		mount.engine.destroy();
		mount.elements.root.remove();
	}
	mounted.length = 0;
	resizeCallbacks.clear();
});

describe("ChartEngine yDomain changes", () => {
	test("a yDomain change re-aims the value axis without re-reading the rows", () => {
		let reads = 0;
		const rows = Array.from(
			{ length: 50 },
			(_, index) =>
				new Proxy(
					{ x: index, a: index * 2 },
					{
						get(target, key, receiver): unknown {
							reads += 1;
							return Reflect.get(target, key, receiver);
						},
					},
				),
		);
		const mount = mountEngine({ kind: "line", series: [makeSeries("a", "line")], rows });
		const readsAfterIngest = reads;
		expect(readsAfterIngest).toBeGreaterThan(0);

		setYDomain(mount, [0, 1000]);
		mount.engine.flushIngest();

		expect(reads).toBe(readsAfterIngest);
	});

	test("a yDomain change moves the hover marker to the new projection", async () => {
		const rows = [
			{ x: 0, a: 50 },
			{ x: 1, a: 50 },
			{ x: 2, a: 50 },
		];
		const series = [makeSeries("a", "line")];
		const mount = mountEngine({ kind: "line", series, rows, yDomain: [0, 100] });
		const reference = mountEngine({ kind: "line", series, rows, yDomain: [0, 200] });
		const [dot] = await activateFirstDatum(mount);
		const [expected] = await activateFirstDatum(reference);
		if (dot == null || expected == null) {
			throw new Error("expected one marker dot per chart");
		}
		const beforeY = dotPosition(dot).y;
		expect(beforeY).not.toBe(dotPosition(expected).y);

		setYDomain(mount, [0, 200]);

		await vi.waitFor(() => {
			expect(dotPosition(dot).y).toBe(dotPosition(expected).y);
		});
	});

	test("a yDomain change drops the cached scatter hover pixel", async () => {
		const rows = [
			{ x: 0, a: 50 },
			{ x: 1, a: 50 },
			{ x: 2, a: 50 },
		];
		const series = [makeSeries("a", "scatter")];
		const mount = mountEngine({ kind: "scatter", series, rows, yDomain: [0, 100] });
		const reference = mountEngine({
			kind: "scatter",
			series,
			rows,
			yDomain: [0, 200],
		});
		const [dot] = await activateFirstDatum(mount);
		const [expected] = await activateFirstDatum(reference);
		if (dot == null || expected == null) {
			throw new Error("expected one marker dot per chart");
		}
		// A pointer hit caches the point's pixel; the keyboard path does not.
		const pixel = dotPosition(dot);
		mount.engine.handlePointerLeave();
		mount.engine.handlePointerMove(pixel.x, pixel.y);
		await vi.waitFor(() => {
			expect(mount.store.getSnapshot().hover?.index).toBe(0);
			expect(dotPosition(dot)).toEqual(pixel);
		});

		setYDomain(mount, [0, 200]);

		await vi.waitFor(() => {
			expect(dotPosition(dot).y).toBe(dotPosition(expected).y);
		});
		expect(dotPosition(dot).y).not.toBe(pixel.y);
	});
});

describe("ChartEngine hover sync", () => {
	test("places stacked dots on their upper boundaries", async () => {
		// Above `PER_DATUM_TWEEN_LIMIT`, painted values come from the stack, not a tween.
		const rows = Array.from({ length: 3000 }, (_, index) => ({ x: index, a: 10, b: 20, c: 30 }));
		const series = ["a", "b", "c"].map((key) => makeSeries(key, "area"));
		const mount = mountEngine({
			kind: "area",
			series,
			rows,
			options: { stacked: true },
			yDomain: [0, 100],
		});
		// The same three heights as unstacked values: 10, 10 + 20, 10 + 20 + 30.
		const reference = mountEngine({
			kind: "area",
			series: ["low", "mid", "high"].map((key) => makeSeries(key, "area")),
			rows: [
				{ x: 0, low: 10, mid: 30, high: 60 },
				{ x: 1, low: 10, mid: 30, high: 60 },
			],
			yDomain: [0, 100],
		});
		const dots = await activateFirstDatum(mount);
		const expected = await activateFirstDatum(reference);
		expect(dots.map((dot) => dotPosition(dot).y)).toEqual(
			expected.map((dot) => dotPosition(dot).y),
		);
	});

	/** Every element the engine moves to the active datum. */
	type Placed = HoverLayers & Pick<EngineElements, "tooltip">;

	test.each([
		{
			name: "the band of a vertical bar chart",
			kind: "bar",
			orientation: "vertical",
			pick: (placed: Placed) => placed.band,
		},
		{
			name: "the band of a horizontal bar chart",
			kind: "bar",
			orientation: "horizontal",
			pick: (placed: Placed) => placed.band,
		},
		{
			name: "the crosshair of a line chart",
			kind: "line",
			orientation: "vertical",
			pick: (placed: Placed) => placed.crosshair,
		},
		{
			name: "a marker dot of a line chart",
			kind: "line",
			orientation: "vertical",
			pick: (placed: Placed) => placed.markers.firstElementChild,
		},
		{
			name: "the marker dot of a scatter plot",
			kind: "scatter",
			orientation: "vertical",
			pick: (placed: Placed) => placed.markers.firstElementChild,
		},
		{
			name: "the tooltip",
			kind: "line",
			orientation: "vertical",
			pick: (placed: Placed) => placed.tooltip,
		},
	] as const)("the engine moves $name with a 2D transform", ({ kind, orientation, pick }) => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind,
			series: [makeSeries("a", kind)],
			rows: kind === "bar" ? firstRows : flatRows,
			options: { xScale: kind === "bar" ? "band" : "linear", orientation },
		});
		mount.engine.handleKeyDown("Home");
		frames.settle();
		const element = pick({ ...hoverOf(mount), tooltip: mount.elements.tooltip });
		// Why the function name: a 3D transform gives each element a compositor
		// layer of its own, and the inline style is the one trace of that here.
		expect(element instanceof HTMLElement ? element.style.transform : "").toMatch(/^translate\(/);
	});
});

/**
 * The x of the first category label on the first paint of a horizontal bar
 * chart. The labels end at the right edge of the gutter.
 */
const firstPaintLabelX = (categories: readonly string[]): number => {
	const mount = mountEngine({
		kind: "bar",
		backend: createSvgBackend,
		series: [makeSeries("a", "bar")],
		rows: categories.map((x, index) => ({ x, a: index + 1 })),
		options: { xScale: "band", orientation: "horizontal" },
	});
	mount.store.registerXAxis({ tickFormat: undefined, tickCount: undefined });
	mount.engine.commitNow();
	const label = [...mount.elements.plot.querySelectorAll("svg text")].find(
		(text) => text.textContent === categories[0],
	);
	if (label == null) {
		throw new Error(`expected the "${categories[0]}" label to paint`);
	}
	return Number(label.getAttribute("x"));
};

test("the first layout of a horizontal bar chart sizes the gutter for its category names", () => {
	const short = firstPaintLabelX(["a", "b", "c"]);
	const long = firstPaintLabelX([
		"us-east-1-production",
		"us-west-2-production",
		"eu-west-1-production",
	]);
	// A gutter sized for the row indexes is the same for both charts, and it
	// clips the long names.
	expect(long).toBeGreaterThan(short);
});

describe("ChartEngine tooltip placement", () => {
	/** A readout too wide for the room to the right of the last band, so its size shows in where it sits. */
	const READOUT = { width: 120, height: 80 };
	/** The surface with no rows in it: its padding and its border. */
	const EMPTY_BOX = { width: 20, height: 14 };

	/** A bar engine with the keyboard cursor on its last band, at rest. */
	const mountOnLastBand = () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: firstRows,
			options: { xScale: "band" },
		});
		const { tooltip } = mount.elements;
		if (tooltip == null) {
			throw new Error("expected the mount to hold a tooltip element");
		}
		mount.engine.handleKeyDown("End");
		frames.settle();
		return { frames, mount, tooltip };
	};

	test("a new readout size moves the tooltip on the next frame, not inside the observer callback", () => {
		const { frames, mount, tooltip } = mountOnLastBand();
		const unsized = tooltip.style.transform;

		reportTooltipSize(mount, READOUT);

		// A move inside the callback can add a scrollbar to an ancestor. That
		// resizes an observed box in the same observer pass: a loop error.
		expect(tooltip.style.transform).toBe(unsized);
		frames.settle();
		expect(tooltip.style.transform).not.toBe(unsized);
	});

	test("the first frame of the first readout sits where the size of its surface puts it", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: firstRows,
			options: { xScale: "band" },
		});
		const { tooltip } = mount.elements;
		if (tooltip == null) {
			throw new Error("expected the mount to hold a tooltip element");
		}
		// The surface holds its rows before the observer reports their size.
		vi.spyOn(tooltip, "offsetWidth", "get").mockReturnValue(READOUT.width);
		vi.spyOn(tooltip, "offsetHeight", "get").mockReturnValue(READOUT.height);

		mount.engine.handleKeyDown("End");
		frames.step();
		const firstFrame = tooltip.style.transform;
		reportTooltipSize(mount, READOUT);
		frames.settle();

		expect(firstFrame).toMatch(/^translate\(/);
		expect(firstFrame).toBe(tooltip.style.transform);
	});

	test("a dormant engine places its readout with no read of the surface size", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: firstRows,
			options: { xScale: "band" },
			inView: false,
		});
		const { tooltip } = mount.elements;
		if (tooltip == null) {
			throw new Error("expected the mount to hold a tooltip element");
		}
		// Why a spy: the read forces a layout, and a layout has no other trace here.
		const width = vi.spyOn(tooltip, "offsetWidth", "get");

		// A controlled index reaches a chart that is far from the viewport.
		mount.engine.setControlledActiveIndex(1);
		frames.settle();

		expect(tooltip.style.transform).toMatch(/^translate\(/);
		expect(width).toHaveBeenCalledTimes(0);
	});

	test("the empty box of an idle tooltip does not replace the size of the last readout", () => {
		const { frames, mount, tooltip } = mountOnLastBand();
		reportTooltipSize(mount, READOUT);
		frames.settle();
		const placed = tooltip.style.transform;
		mount.engine.handleKeyDown("Escape");
		frames.settle();
		// With no active datum the surface holds no rows, and the observer reports that box.
		reportTooltipSize(mount, EMPTY_BOX);

		mount.engine.handleKeyDown("End");
		frames.step();

		// The first frame of the next readout sits where the last one sat.
		expect(tooltip.style.transform).toBe(placed);
	});
});

describe("ChartEngine keyboard", () => {
	// Twenty rows, so a Page key moves two of them.
	const weekRows = Array.from({ length: 20 }, (_, index) => ({ x: `Week ${index}`, a: index + 1 }));

	/** A laid-out bar engine over `weekRows`, with no active datum. */
	const mountWeeks = (orientation: ChartOptions["orientation"]): Mounted => {
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: weekRows,
			options: { xScale: "band", orientation },
		});
		// Why a commit: until the first layout the plot has no width, and the
		// arrow stride is the whole set.
		mount.engine.commitNow();
		return mount;
	};

	/** Press `key`, and return the `data` index of the active datum after it. */
	const indexAfter = (mount: Mounted, key: string): number | null => {
		mount.engine.handleKeyDown(key);
		return mount.store.getSnapshot().hover?.index ?? null;
	};

	test("a horizontal bar chart moves down its categories with ArrowDown and Page Down, and up with ArrowUp and Page Up", () => {
		const mount = mountWeeks("horizontal");
		const keys = [
			"ArrowDown",
			"ArrowDown",
			"PageDown",
			"PageUp",
			"ArrowUp",
			"ArrowRight",
			"ArrowLeft",
		];
		// The categories run from the top down, so the first one is index 0.
		expect(keys.map((key) => indexAfter(mount, key))).toEqual([0, 1, 3, 1, 0, 1, 0]);
	});

	test("the arrow keys step a dense scatter plot one point at a time", () => {
		vi.stubGlobal("devicePixelRatio", 2);
		// 10,000 rows on a 600 px plot: a line this dense decimates, and its arrow keys stride 8 rows.
		const rows = Array.from({ length: 10_000 }, (_, index) => ({ x: index, a: index % 97 }));
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows,
			size: { width: 600, height: 300 },
		});
		mount.engine.commitNow();

		// A scatter plot paints every point, so the cursor must reach every point.
		expect([indexAfter(mount, "ArrowRight"), indexAfter(mount, "ArrowRight")]).toEqual([0, 1]);
	});

	test("a vertical chart leaves ArrowDown and ArrowUp to the page", () => {
		const mount = mountWeeks("vertical");
		expect(mount.engine.handleKeyDown("ArrowDown")).toBe(false);
		expect(mount.engine.handleKeyDown("ArrowUp")).toBe(false);
		expect(mount.store.getSnapshot().hover).toBeNull();
	});

	test("Escape with no active datum is not handled and asks for no frame", () => {
		const frames = installFrameClock();
		const mount = mountWeeks("vertical");
		frames.settle();

		expect(mount.engine.handleKeyDown("Escape")).toBe(false);

		// Nothing changed, so a frame for it syncs the same overlay again.
		expect(frames.pending()).toBe(false);
	});

	test("Space with no active datum is not handled", () => {
		const mount = mountWeeks("vertical");
		// A handled Space cannot scroll the page.
		expect(mount.engine.handleKeyDown(" ")).toBe(false);
	});

	test("a held Enter stays handled and activates the datum once", () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountWeeks("vertical");
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		mount.engine.handleKeyDown("Home");

		expect(mount.engine.handleKeyDown("Enter")).toBe(true);
		expect(mount.engine.handleKeyDown("Enter", { repeat: true })).toBe(true);

		expect(onDatumActivate).toHaveBeenCalledTimes(1);
		expect(onDatumActivate).toHaveBeenLastCalledWith(expect.objectContaining({ index: 0 }));
	});
});

describe("ChartEngine pointer activation", () => {
	test("a press on a bar chart whose controlled index stays on another datum activates the bar under the pointer", () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const rows = [
			{ x: "GET", a: 40, b: 10 },
			{ x: "POST", a: 80, b: 20 },
			{ x: "PUT", a: 60, b: 30 },
		];
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar"), makeSeries("b", "bar")],
			rows,
			options: { xScale: "band" },
		});
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// The consumer holds the index and does not follow the pointer.
		mount.engine.setControlledActiveIndex(2);
		mount.engine.commitNow();

		// Three bands share the 400 px plot, so x = 100 is in the right half of
		// the first band, on its second bar.
		mount.engine.handlePointerDown(100, 100);
		mount.engine.handlePointerUp(100, 100);

		expect(onDatumActivate).toHaveBeenCalledTimes(1);
		expect(onDatumActivate).toHaveBeenLastCalledWith(
			expect.objectContaining({ index: 0, xValue: "GET", datum: rows[0], dataKey: "b" }),
		);
	});

	test("a press on a scatter plot whose controlled index stays on another datum activates the point under the pointer", () => {
		const frames = installFrameClock();
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const rows = [
			{ x: 0, a: 10 },
			{ x: 1, a: 50 },
			{ x: 2, a: 90 },
		];
		const mount = mountEngine({ kind: "scatter", series: [makeSeries("a", "scatter")], rows });
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// The keyboard cursor puts the marker dot on the first point, which gives its pixel.
		mount.engine.handleKeyDown("Home");
		frames.settle();
		const [dot] = hoverOf(mount).markers.children;
		if (dot == null) {
			throw new Error("expected the marker dot of the first point");
		}
		const pixel = dotPosition(dot);
		mount.engine.setControlledActiveIndex(2);

		mount.engine.handlePointerDown(pixel.x, pixel.y);
		mount.engine.handlePointerUp(pixel.x, pixel.y);

		expect(onDatumActivate).toHaveBeenCalledTimes(1);
		expect(onDatumActivate).toHaveBeenLastCalledWith(
			expect.objectContaining({ index: 0, xValue: 0, datum: rows[0], dataKey: "a" }),
		);
	});
});

describe("ChartEngine enter reveals", () => {
	test("a series that unregisters drops its reveal and plays it again when it registers again", () => {
		// The reveal is canvas alpha, invisible without a 2d context. Its start,
		// `retarget([0], …)` on a plain one-element array, is the one call shape
		// no value tween (a `Float64Array` per row) makes.
		const retarget = vi.spyOn(ValueTween.prototype, "retarget");
		const revealStarts = (): number =>
			retarget.mock.calls.filter(
				([target]) => Array.isArray(target) && target.length === 1 && target[0] === 0,
			).length;
		const rows = [
			{ x: 0, a: 1, b: 2 },
			{ x: 1, a: 3, b: 4 },
		];
		const mount = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line"), makeSeries("b", "line")],
			rows,
		});
		expect(revealStarts()).toBe(2);

		// A prop change re-registers inside one commit, before the flush.
		mount.unregister.get("a")?.();
		mount.unregister.set("a", register(mount.store, makeSeries("a", "line", { markers: true })));
		mount.engine.flushIngest();
		expect(revealStarts()).toBe(2);

		// An unmount reaches the flush without the key.
		mount.unregister.get("a")?.();
		mount.engine.flushIngest();
		expect(revealStarts()).toBe(2);

		// A later mount enters again.
		mount.unregister.set("a", register(mount.store, makeSeries("a", "line")));
		mount.engine.flushIngest();
		expect(revealStarts()).toBe(3);
	});

	test("a category change during the bar enter keeps each grown bar on screen", () => {
		const frames = installFrameClock();
		const rows = ["A", "B", "C", "D"].map((x) => ({ x, a: 100 }));
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("a", "bar")],
			rows,
			options: { xScale: "band", animate: true },
			yDomain: [0, 100],
		});
		for (let frame = 0; frame < 12; frame++) {
			frames.step();
		}
		mount.engine.setRows(rows.slice(0, 2));
		mount.engine.flushIngest();
		frames.step();
		// A series paints as one path, with one subpath per bar. The last path is
		// the baseline that the `YAxis` draws.
		expect(paintedPaths(mount).slice(0, -1).join("").match(/M/g)).toHaveLength(2);
	});
});

describe("ChartEngine reveal on first sight", () => {
	const retarget = () => vi.spyOn(ValueTween.prototype, "retarget");
	/** Reveal plays: a one-element `[1]` target with a real duration; value tweens carry a `Float64Array`. */
	const revealPlays = (spy: ReturnType<typeof retarget>): number =>
		spy.mock.calls.filter(
			([target, options]) =>
				Array.isArray(target) && target.length === 1 && target[0] === 1 && options.duration > 0,
		).length;

	test("a dormant engine holds the enter reveal at zero until it is seen, then plays it once", async () => {
		const spy = retarget();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			inView: false,
			options: { animate: true },
		});
		// A reveal that plays at ingest finishes before a reader scrolls here.
		expect(revealPlays(spy)).toBe(0);
		mount.engine.setInView(true);
		await afterNextCommit();
		// The near band paints the frame; a reveal armed on entry plays one viewport early.
		expect(revealPlays(spy)).toBe(0);
		mount.engine.markSeen();
		expect(revealPlays(spy)).toBe(1);
		mount.engine.markSeen();
		expect(revealPlays(spy)).toBe(1);
	});

	test("an engine in view from the start reveals through its first ingest", () => {
		const spy = retarget();
		mountEngine({ kind: "line", series: lineSeries, rows: flatRows, options: { animate: true } });
		// A bare engine has no observer to mark it seen.
		expect(revealPlays(spy)).toBe(1);
	});

	test("a print of an unseen chart snaps the reveal to full", () => {
		const spy = retarget();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			inView: false,
			options: { animate: true },
		});
		mount.engine.paintForPrint();
		// A held reveal prints the axes and no marks.
		const snaps = spy.mock.calls.filter(
			([target, options]) =>
				Array.isArray(target) && target.length === 1 && target[0] === 1 && options.duration === 0,
		);
		expect(snaps).toHaveLength(1);
	});

	test("a dormant engine jumps its domain instead of gliding, and glides once in view", () => {
		const aim = vi.spyOn(ChaseTween.prototype, "aim");
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			inView: false,
			options: { animate: true },
		});
		mount.engine.setRows([
			{ x: 0, a: 10 },
			{ x: 1, a: 90 },
		]);
		mount.engine.flushIngest();
		// A glide aimed while dormant would start from the stale domain on entry.
		expect(aim).toHaveBeenCalledTimes(0);
		mount.engine.setInView(true);
		mount.engine.setRows([
			{ x: 0, a: 20 },
			{ x: 1, a: 80 },
		]);
		mount.engine.flushIngest();
		expect(aim).toHaveBeenCalledTimes(2);
	});
});

describe("ChartEngine reduced motion", () => {
	test("creates the media query once per engine and reads the live preference", async () => {
		const preference = { reduced: false };
		// `matches` is a live getter, as it is on a real `MediaQueryList`.
		const matchMedia = vi.fn<(query: string) => MediaQueryList>((query) => ({
			get matches() {
				return query === REDUCED_MOTION_QUERY && preference.reduced;
			},
			media: query,
			onchange: null,
			addEventListener: () => {},
			removeEventListener: () => {},
			// oxlint-disable-next-line typescript/no-deprecated -- Why: the `MediaQueryList` type still requires it.
			addListener: () => {},
			// oxlint-disable-next-line typescript/no-deprecated -- Why: the `MediaQueryList` type still requires it.
			removeListener: () => {},
			dispatchEvent: () => false,
		}));
		vi.stubGlobal("matchMedia", matchMedia);
		const reducedMotionQueries = (): number =>
			matchMedia.mock.calls.filter(([query]) => query === REDUCED_MOTION_QUERY).length;

		const rows = [
			{ x: 0, a: 50 },
			{ x: 1, a: 50 },
		];
		const series = [makeSeries("a", "line")];
		const mount = mountEngine({
			kind: "line",
			series,
			rows,
			options: { animate: true },
			yDomain: [0, 100],
		});
		const glideTarget = mountEngine({ kind: "line", series, rows, yDomain: [0, 200] });
		const snapTarget = mountEngine({ kind: "line", series, rows, yDomain: [0, 300] });
		const [dot] = await activateFirstDatum(mount);
		const [glideDot] = await activateFirstDatum(glideTarget);
		const [snapDot] = await activateFirstDatum(snapTarget);
		if (dot == null || glideDot == null || snapDot == null) {
			throw new Error("expected one marker dot per chart");
		}

		// Motion on: the axis glides, so the first frame is short of the target.
		setYDomain(mount, [0, 200]);
		await afterNextCommit();
		expect(dotPosition(dot).y).not.toBe(dotPosition(glideDot).y);

		// The preference flips on the cached list: the next change snaps.
		preference.reduced = true;
		setYDomain(mount, [0, 300]);
		await afterNextCommit();
		expect(dotPosition(dot).y).toBe(dotPosition(snapDot).y);

		// Only `mount` animates. `#tweenDuration` returns 0 on `animate: false`
		// before it asks for the query, so the two reference engines create none.
		expect(reducedMotionQueries()).toBe(1);
	});
});

describe("ChartEngine x values", () => {
	test("a time scale publishes a Date per read, so a mutated event value never reaches the next snapshot", () => {
		const firstTime = new Date("2026-07-18T10:00:00Z");
		const firstEpoch = firstTime.getTime();
		const rows = [
			{ t: firstTime, a: 1 },
			{ t: new Date("2026-07-18T10:01:00Z"), a: 2 },
		];
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line")],
			rows,
			options: { xKey: "t", xScale: "time" },
		});
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });

		mount.engine.handleKeyDown("Home");
		expect(mount.store.getSnapshot().hover?.xValue).toEqual(firstTime);

		mount.engine.handleActivate(null, null);
		expect(onDatumActivate).toHaveBeenCalledTimes(1);
		expect(onDatumActivate).toHaveBeenLastCalledWith(
			expect.objectContaining({ index: 0, xValue: firstTime, dataKey: null }),
		);
		const activated = onDatumActivate.mock.calls[0]?.[0]?.xValue;
		if (!(activated instanceof Date)) {
			throw new Error("expected a Date xValue on a time scale");
		}

		activated.setTime(0);
		mount.engine.handleKeyDown("End");
		mount.engine.handleKeyDown("Home");
		// Compare against the captured instant, not the row's own `Date`: an
		// engine that hands out the row's `Date` by reference would rewrite
		// `firstTime` too, and `toEqual(firstTime)` would pass on the epoch.
		expect(mount.store.getSnapshot().hover?.xValue).toEqual(new Date(firstEpoch));
		expect(firstTime.getTime()).toBe(firstEpoch);
	});

	test("a linear scale publishes the number and a band scale the raw category", () => {
		const linear = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line")],
			rows: [
				{ x: 7, a: 1 },
				{ x: 9, a: 2 },
			],
		});
		linear.engine.handleKeyDown("End");
		expect(linear.store.getSnapshot().hover?.xValue).toBe(9);

		const band = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: [
				{ x: "GET", a: 1 },
				{ x: "POST", a: 2 },
			],
			options: { xScale: "band" },
		});
		band.engine.handleKeyDown("End");
		expect(band.store.getSnapshot().hover?.xValue).toBe("POST");
	});
});

/** Two flat samples: the first dot sits mid-plot, where a degenerate layout cannot put it. */
const flatRows = [
	{ x: 0, a: 50 },
	{ x: 1, a: 50 },
];
const lineSeries = [makeSeries("a", "line")];

describe("ChartEngine color resolution", () => {
	test("colors resolve once, on the first frame after the plot is sized", async () => {
		const resolves = vi.mocked(createColorResolver);
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows, size: null });
		await afterNextCommit();
		// An unsized plot paints nothing, so a pass there is wasted work.
		expect(resolves).toHaveBeenCalledTimes(0);

		deliverResize(mount, { width: 400, height: 200 });
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(1);

		// A later commit under the same theme, ratio, and orientation reuses the pass.
		mount.engine.setRows([...flatRows]);
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(1);
	});

	test("an engine out of view resolves no colors and requests no context until it enters", async () => {
		const resolves = vi.mocked(createColorResolver);
		const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows, inView: false });
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(0);
		// A context created in the constructor would show up here.
		expect(getContext.mock.contexts).not.toContain(mount.canvas);

		mount.engine.setInView(true);
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(1);
		expect(getContext.mock.contexts).toContain(mount.canvas);
	});

	test("releasing the backing stores clears the canvas and the next in-view frame paints again", async () => {
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows });
		await afterNextCommit();
		// Why a tick spy: with no 2D context, the domain tweens' tick is the paint
		// branch's one observable call, and no other path ticks them.
		const tick = vi.spyOn(ChaseTween.prototype, "tick");
		mount.engine.setInView(false);
		// happy-dom never sizes the canvas, so a painted bitmap is set by hand.
		mount.canvas.width = 800;
		mount.canvas.height = 400;
		mount.engine.releaseBackingStores();
		expect(mount.canvas.width).toBe(0);
		expect(mount.canvas.height).toBe(0);

		// A release that forgets to mark the repaint leaves the entry with nothing to do.
		mount.engine.setInView(true);
		await afterNextCommit();
		expect(tick.mock.calls.length).toBeGreaterThan(0);
	});

	test("a dormant engine still positions the overlay for the keyboard cursor", async () => {
		const dormant = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			inView: false,
			yDomain: [0, 100],
		});
		const reference = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			yDomain: [0, 100],
		});
		const [dot] = await activateFirstDatum(dormant);
		const [expected] = await activateFirstDatum(reference);
		if (dot == null || expected == null) {
			throw new Error("expected one marker dot per chart");
		}
		// A dormant commit that skips layout projects onto a zero-height plot.
		expect(dotPosition(dot)).toEqual(dotPosition(expected));
		expect(hoverOf(dormant).crosshair.style.opacity).toBe("1");
	});
});

describe("ChartEngine resize observation", () => {
	/** A line of 4,000 rows on the SVG backend, which decimates at each plot width these tests use. */
	const mountDenseLine = (size: PlotSize) =>
		mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: lineSeries,
			rows: Array.from({ length: 4000 }, (_, index) => ({
				x: index,
				a: 50 + 40 * Math.sin(index / 7),
			})),
			size,
		});

	test("every engine in a document reports through one observer, and each gets its own size", () => {
		// Why out of view: an engine in view also observes its tooltip, and that
		// observer is its own by design.
		const first = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			size: null,
			inView: false,
		});
		const second = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: flatRows,
			size: null,
			inView: false,
		});
		// A per-engine observer would construct two.
		expect(FakeResizeObserver.constructed).toBe(1);
		const measureFirst = vi
			.spyOn(first.elements.plot, "getBoundingClientRect")
			.mockReturnValue(new DOMRect(0, 0, 400, 200));
		const measureSecond = vi
			.spyOn(second.elements.plot, "getBoundingClientRect")
			.mockReturnValue(new DOMRect(0, 0, 300, 150));
		deliverResize(second, { width: 300, height: 150 });
		// Only the second engine took the size, so a print measures the first
		// plot and not the second. A dispatch to every handler would size both.
		first.engine.paintForPrint();
		second.engine.paintForPrint();
		expect(measureFirst).toHaveBeenCalledTimes(1);
		expect(measureSecond).toHaveBeenCalledTimes(0);
	});

	test("a dense line samples its marks at the new width after a resize", () => {
		const frames = installFrameClock();
		// 4,000 rows are 48 rows per pixel column on an 84 px plot and 22 on a 184 px plot, so both lines decimate.
		const mount = mountDenseLine({ width: 100, height: 100 });
		const wide = mountDenseLine({ width: 200, height: 100 });
		frames.settle();
		expect(paintedPaths(mount)).not.toEqual(paintedPaths(wide));

		deliverResize(mount, { width: 200, height: 100 });
		frames.settle();

		// Columns kept from the old width draw the whole line in the left half of the plot.
		expect(paintedPaths(mount)).toEqual(paintedPaths(wide));
	});

	test("a height-only resize of a dense line reads no row again", () => {
		const frames = installFrameClock();
		const mount = mountDenseLine({ width: 100, height: 100 });
		frames.settle();
		const before = paintedPaths(mount);
		const passes = vi.mocked(decimateColumns).mock.calls.length;
		// Guards the count below: a line that never decimates reads no row either.
		expect(passes).toBeGreaterThan(0);

		deliverResize(mount, { width: 100, height: 160 });
		frames.settle();

		// Guards the setup: the taller plot paints a new path, so the frame ran.
		expect(paintedPaths(mount)).not.toEqual(before);
		expect(vi.mocked(decimateColumns).mock.calls.length - passes).toBe(0);
	});
});

describe("ChartEngine printing", () => {
	test("a print paints a dormant chart synchronously and its end releases it", async () => {
		const resolves = vi.mocked(createColorResolver);
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows, inView: false });
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(0);

		mount.engine.paintForPrint();
		// No frame runs before the print snapshot, so a listener that only
		// schedules prints a blank chart.
		expect(resolves).toHaveBeenCalledTimes(1);

		mount.canvas.width = 800;
		mount.canvas.height = 400;
		mount.engine.afterPrint();
		expect(mount.canvas.width).toBe(0);
	});

	test("the end of a print keeps the canvas of a chart in view", () => {
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows });
		mount.canvas.width = 800;
		mount.canvas.height = 400;
		mount.engine.paintForPrint();
		mount.engine.afterPrint();
		expect(mount.canvas.width).toBe(800);
	});

	test("a print before the first resize delivery resolves colors once", async () => {
		vi.stubGlobal("devicePixelRatio", 2);
		const resolves = vi.mocked(createColorResolver);
		const mount = mountEngine({ kind: "line", series: lineSeries, rows: flatRows, size: null });
		vi.spyOn(mount.elements.plot, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 0, 400, 200),
		);
		mount.engine.paintForPrint();
		expect(resolves).toHaveBeenCalledTimes(1);

		// The observer's first entry carries the same size and ratio the print
		// used. An engine that seeds its ratio at 1 re-signs the cache here.
		deliverResize(mount, { width: 400, height: 200 });
		await afterNextCommit();
		expect(resolves).toHaveBeenCalledTimes(1);
	});

	test("a print of a chart that never painted draws its tick labels and gridlines at full alpha", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: lineSeries,
			rows: flatRows,
			inView: false,
			options: { animate: true },
		});
		mount.store.registerYAxis("left", {
			tickFormat: undefined,
			tickCount: undefined,
			domain: undefined,
		});
		mount.store.registerGrid(undefined);

		mount.engine.paintForPrint();

		const svg = mount.elements.plot.querySelector("svg");
		const labels = [...(svg?.querySelectorAll("text") ?? [])];
		const gridlines = [...(svg?.querySelectorAll("path") ?? [])].filter(
			(path) => path.style.getPropertyValue("stroke") === CHART_CHROME_CSS.grid,
		);
		expect(labels.length).toBeGreaterThan(0);
		expect(gridlines.length).toBeGreaterThan(0);
		// The SVG surface writes no opacity for an alpha of 1. A label that fades
		// in takes one 50 ms step before the snapshot and prints at 0.41.
		const alphas = [...labels, ...gridlines].map((mark) => {
			const opacity = mark.style.getPropertyValue("opacity");
			return opacity === "" ? 1 : Number(opacity);
		});
		expect([...new Set(alphas)]).toEqual([1]);
	});

	test("a print in the middle of a glide paints the frame the glide ends on", () => {
		const { frames, engine, painted, settled } = mountBars();
		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		engine.paintForPrint();

		// No frame runs before the print snapshot, so a glide left in flight prints mid-way.
		expect(painted()).toEqual(paintedPaths(settled));
	});

	test("a print paints an update that has not reached a frame yet, settled", () => {
		const { engine, painted, settled } = mountBars();
		engine.setRows(nextRows);

		engine.paintForPrint();

		// The print ingests the new rows, so the motion that the ingest starts must settle in the print too.
		expect(painted()).toEqual(paintedPaths(settled));
	});

	test("an engine in view but off screen paints a data update during a print settled, in one frame", () => {
		const { frames, engine, painted, settled } = mountBars({ onScreen: false });
		engine.paintForPrint();

		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		// A print lets a chart that is off screen paint. It does not let that chart glide.
		expect(painted()).toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(false);
	});

	test("a dormant engine that takes a data update during a print enters view settled, in one frame", () => {
		const { frames, engine, painted, settled } = mountBars({ inView: false });
		engine.paintForPrint();
		engine.setRows(nextRows);
		engine.flushIngest();
		engine.afterPrint();
		frames.settle();

		engine.setInView(true);
		frames.step();

		// When the chart enters view, a glide left in flight at the end of the print plays.
		expect(painted()).toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(false);
	});
});

describe("ChartEngine device pixel ratio", () => {
	/**
	 * Set the device pixel ratio, and return the function that changes it the
	 * way a zoom does. Why a fake query: happy-dom's `matchMedia` never fires
	 * `change`.
	 */
	const stubRatio = (ratio: number): ((next: number) => void) => {
		const listeners: Array<() => void> = [];
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: false,
			media: query,
			addEventListener: (_type: string, listener: () => void) => {
				listeners.push(listener);
			},
			removeEventListener: () => {},
		}));
		vi.stubGlobal("devicePixelRatio", ratio);
		return (next) => {
			vi.stubGlobal("devicePixelRatio", next);
			// Why splice: each listener re-arms the watch, which adds a listener.
			for (const listener of listeners.splice(0)) {
				listener();
			}
		};
	};

	test("an SVG chart samples its marks at the new ratio after a zoom", async () => {
		const setRatio = stubRatio(1);
		const store = new ChartStore();
		const elements = createElements();
		const engine = new ChartEngine({
			kind: "line",
			elements,
			store,
			backend: createSvgBackend,
			slotName: "chart",
			names: TEST_NAMES,
		});
		register(store, makeSeries("y", "line"));
		engine.setOptions({ ...baseOptions, xKey: "x" });
		engine.setRows(
			Array.from({ length: 4000 }, (_, index) => ({ x: index, y: 50 + 40 * Math.sin(index / 7) })),
		);
		deliverResize({ elements }, { width: 100, height: 100 });
		engine.flushIngest();
		engine.commitNow();
		const commands = (): number =>
			(elements.plot.querySelector("svg path[d]")?.getAttribute("d") ?? "").match(/[ML]/g)
				?.length ?? 0;
		const atOne = commands();
		expect(atOne).toBeGreaterThan(0);

		// A zoom changes the ratio and not the plot's CSS size, so no resize arrives.
		setRatio(2);
		await afterNextCommit();
		expect(commands()).toBeGreaterThan(atOne);
		engine.destroy();
		elements.root.remove();
	});

	test("a zoom that keeps the device-pixel columns of a dense line reads no row again", () => {
		const setRatio = stubRatio(1);
		const frames = installFrameClock();
		const mountAt = (width: number) =>
			mountEngine({
				kind: "line",
				backend: createSvgBackend,
				series: lineSeries,
				rows: Array.from({ length: 4000 }, (_, index) => ({
					x: index,
					a: 50 + 40 * Math.sin(index / 7),
				})),
				size: { width, height: 100 },
			});
		// An 88 px plot at a ratio of 1 has 88 columns: an interactive line with no axis keeps 6 px on each side for the hover dot.
		const mount = mountAt(100);
		frames.settle();
		const passes = vi.mocked(decimateColumns).mock.calls.length;
		// Guards the count below: a line that never decimates reads no row either.
		expect(passes).toBeGreaterThan(0);

		// A 44 px plot at a ratio of 2 has 88 columns again.
		setRatio(2);
		deliverResize(mount, { width: 56, height: 100 });
		frames.settle();
		const zoomPasses = vi.mocked(decimateColumns).mock.calls.length - passes;

		// The kept columns paint what a chart mounted at the new size and ratio paints.
		const fresh = mountAt(56);
		frames.settle();
		expect(paintedPaths(mount)).toEqual(paintedPaths(fresh));
		expect(zoomPasses).toBe(0);
	});
});

describe("ChartEngine font loads", () => {
	/** happy-dom has no `FontFaceSet`. This one lets a test fire `loadingdone`. */
	const installFonts = (): EventTarget => {
		const fonts = new EventTarget();
		Object.defineProperty(document, "fonts", { configurable: true, value: fonts });
		return fonts;
	};

	afterEach(() => {
		Reflect.deleteProperty(document, "fonts");
	});

	test("a chart that draws no text asks for no frame when a font loads", () => {
		const fonts = installFonts();
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: firstRows,
			options: { xScale: "band" },
		});
		// A reference line with no label draws a rule and no text.
		mount.store.registerReferenceLine("limit", {
			y: 60,
			label: undefined,
			color: undefined,
			yAxis: "left",
		});
		frames.settle();

		fonts.dispatchEvent(new Event("loadingdone"));

		expect(frames.pending()).toBe(false);
	});

	test.each([
		{
			name: "an axis",
			kind: "bar",
			options: { xScale: "band" },
			compose: (store: ChartStore) => {
				store.registerYAxis("left", {
					tickFormat: undefined,
					tickCount: undefined,
					domain: undefined,
				});
			},
		},
		{
			name: "a reference line with a label",
			kind: "bar",
			options: { xScale: "band" },
			compose: (store: ChartStore) => {
				store.registerReferenceLine("limit", {
					y: 60,
					label: "Limit",
					color: undefined,
					yAxis: "left",
				});
			},
		},
		{
			name: "a 3D frame",
			kind: "scatter",
			options: { xKey: "a", zKey: "a" },
			compose: () => {},
		},
	] as const)("a chart with $name repaints when a font loads", ({ kind, options, compose }) => {
		const fonts = installFonts();
		const frames = installFrameClock();
		const mount = mountEngine({ kind, series: [makeSeries("a", kind)], rows: firstRows, options });
		compose(mount.store);
		frames.settle();

		fonts.dispatchEvent(new Event("loadingdone"));

		// The widths it measured are stale, and a canvas holds the old glyphs.
		expect(frames.pending()).toBe(true);
	});
});

describe("ChartEngine on-screen motion", () => {
	test("an engine in view but off screen paints a data update settled, in one frame", () => {
		const { frames, engine, painted, settled } = mountBars({ onScreen: false });

		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		expect(painted()).toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(false);
	});

	test("an engine on screen glides to a data update", () => {
		const { frames, engine, painted, settled } = mountBars();

		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		expect(painted()).not.toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(true);
	});

	test("an engine that leaves the screen in the middle of a glide settles in one more frame", () => {
		const { frames, engine, painted, settled } = mountBars();
		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		engine.setOnScreen(false);
		frames.step();

		expect(painted()).toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(false);
	});

	test("an engine that leaves the screen before the first frame of a glide paints the settled frame", () => {
		const { frames, engine, painted, settled } = mountBars();
		engine.setRows(nextRows);
		engine.flushIngest();

		engine.setOnScreen(false);
		frames.step();

		expect(painted()).toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(false);
	});

	test("an engine at rest asks for no frame when it leaves the screen", () => {
		const { frames, engine } = mountBars();

		engine.setOnScreen(false);

		expect(frames.pending()).toBe(false);
	});

	test("an engine that comes back on screen glides to its next update", () => {
		const { frames, engine, painted, settled } = mountBars({ onScreen: false });

		engine.setOnScreen(true);
		engine.setRows(nextRows);
		engine.flushIngest();
		frames.step();

		expect(painted()).not.toEqual(paintedPaths(settled));
		expect(frames.pending()).toBe(true);
	});

	/** A bar engine with motion on, and the same chart at rest with no motion. */
	const mountPair = (config: {
		series: readonly SeriesSpec[];
		inView?: boolean;
		onScreen?: boolean;
	}) => {
		const frames = installFrameClock();
		const rows = [
			{ x: "GET", a: 40, b: 10 },
			{ x: "POST", a: 80, b: 30 },
		];
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: config.series,
			rows,
			options: { xScale: "band", animate: true },
			inView: config.inView,
			onScreen: config.onScreen,
		});
		const atRest = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("a", "bar"), makeSeries("b", "bar")],
			rows,
			options: { xScale: "band" },
		});
		return { frames, mount, atRest };
	};

	test("a series that registers while the engine is off screen appears settled, in one frame", () => {
		const { frames, mount, atRest } = mountPair({ series: [makeSeries("a", "bar")] });
		frames.settle();
		mount.engine.setOnScreen(false);

		// A top-N chart swaps in a series key.
		register(mount.store, makeSeries("b", "bar"));
		mount.engine.flushIngest();
		frames.step();

		expect(paintedPaths(mount)).toEqual(paintedPaths(atRest));
		expect(frames.pending()).toBe(false);
	});

	test("an engine that is marked seen while off screen shows its marks settled, in one frame", () => {
		const { frames, mount, atRest } = mountPair({
			series: [makeSeries("a", "bar"), makeSeries("b", "bar")],
			inView: false,
			onScreen: false,
		});
		mount.engine.setInView(true);
		frames.settle();

		// The Root marks a rebuilt engine seen when its chart was on screen before.
		mount.engine.markSeen();
		frames.step();

		expect(paintedPaths(mount)).toEqual(paintedPaths(atRest));
		expect(frames.pending()).toBe(false);
	});

	// Why the frames: happy-dom paints no canvas, so the frames a pulse asks for are its one trace.
	test.each([
		{ where: "on screen", onScreen: true, pulses: true },
		{ where: "in view but off screen", onScreen: false, pulses: false },
	])(
		"a world map $where asks for another frame after rows add a place: $pulses",
		({ onScreen, pulses }) => {
			const frames = installFrameClock();
			const paris = { x: 2.35, a: 48.86 };
			const mount = mountEngine({
				kind: "scatter",
				scatter: new GeoScene(WORLD_LAND, null).createView,
				series: [makeSeries("a", "scatter")],
				rows: [paris],
				options: { animate: true },
				onScreen,
			});
			frames.settle();

			mount.engine.setRows([paris, { x: 139.69, a: 35.69 }]);
			mount.engine.flushIngest();
			frames.step();

			expect(frames.pending()).toBe(pulses);
		},
	);
});

describe("ChartEngine value tweens on a world map", () => {
	test("a point that changes series at a place its new series has repaints once", () => {
		const frames = installFrameClock();
		// Two agents in Frankfurt: one in series a, one in series b.
		const other = { x: 8.68, a: null, b: 50.11 };
		const mount = mountEngine({
			kind: "scatter",
			scatter: new GeoScene(WORLD_LAND, null).createView,
			series: [makeSeries("a", "scatter"), makeSeries("b", "scatter")],
			rows: [{ x: 8.68, a: 50.11, b: null }, other],
			options: { animate: true },
		});
		frames.settle();

		// The first agent moves to series b. No place is new, so no pulse runs.
		mount.engine.setRows([{ x: 8.68, a: null, b: 50.11 }, other]);
		mount.engine.flushIngest();
		frames.step();

		// Why no more frames: the view paints the columns, so a value tween would repaint equal frames.
		expect(frames.pending()).toBe(false);
	});
});

describe("ChartEngine keyboard on a world map region", () => {
	test("a page step past the last point the region shows lands on that point", () => {
		const frames = installFrameClock();
		// 100 rows from 180° W, 3.6° apart. The region shows rows 50 to 58: 0° to 28.8° E.
		const rows = Array.from({ length: 100 }, (_unused, index) => ({
			x: -180 + index * 3.6,
			a: 48,
		}));
		const mount = mountEngine({
			kind: "scatter",
			scatter: new GeoScene(WORLD_LAND, { west: 0, south: 44, east: 30, north: 52 }).createView,
			series: [makeSeries("a", "scatter")],
			rows,
		});
		frames.settle();
		const press = (key: string): number | null => {
			mount.engine.handleKeyDown(key);
			return mount.store.getSnapshot().hover?.index ?? null;
		};

		expect(press("Home")).toBe(50);
		// A page is 10 rows, and row 60 is outside the region.
		expect(press("PageUp")).toBe(58);
		expect(press("PageDown")).toBe(50);
	});
});

describe("ChartEngine domain chase", () => {
	test.each([
		// Half a pixel of the 20 px axis is 2.5 units, more than the whole journey.
		{ orientation: "vertical", ratio: 1, frames: 1 },
		// Half a pixel of the 320 px axis is 0.16 units: 0.84^11 is the first power under it.
		{ orientation: "horizontal", ratio: 1, frames: 11 },
		// Half a device pixel is 0.08 units at a ratio of 2: 0.84^15 is the first power under it.
		{ orientation: "horizontal", ratio: 2, frames: 15 },
	] as const)(
		"a $orientation bar chart at a pixel ratio of $ratio ends a 1-unit value chase in $frames frames",
		({ orientation, ratio, frames: expected }) => {
			vi.stubGlobal("devicePixelRatio", ratio);
			const frames = installFrameClock();
			const mount = mountEngine({
				kind: "bar",
				series: [makeSeries("a", "bar")],
				rows: [
					{ x: "GET", a: 50 },
					{ x: "POST", a: 80 },
				],
				options: { xScale: "band", orientation, animate: true },
				yDomain: [0, 100],
				// The value axis is the 20 px height when vertical and the 320 px width when horizontal.
				size: { width: 320, height: 20 },
			});
			frames.settle();

			setYDomain(mount, [0, 101]);

			// The journey's own threshold, 0.1% of it, needs 40 frames on every plot.
			expect(frames.settle()).toBe(expected);
		},
	);

	test("an x-domain chase under half a device pixel of the plot width settles in one frame", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: [
				{ x: 0, a: 50 },
				{ x: 100, a: 50 },
			],
			options: { animate: true },
		});
		frames.settle();

		// The last x moves by a thousandth of a unit: 0.004 px of the 384 px plot.
		mount.engine.setRows([
			{ x: 0, a: 50 },
			{ x: 100.001, a: 50 },
		]);
		mount.engine.flushIngest();

		expect(frames.settle()).toBe(1);
	});

	test("a bar chart that gains a category does not chase its x domain", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			series: [makeSeries("a", "bar")],
			rows: [
				{ x: "GET", a: 80 },
				{ x: "POST", a: 50 },
			],
			options: { xScale: "band", animate: true },
		});
		frames.settle();

		// The tallest bar stays, so the value domain stays. The band layout
		// places every bar, so a chase of the x domain paints the same frame again.
		mount.engine.setRows([
			{ x: "GET", a: 80 },
			{ x: "POST", a: 50 },
			{ x: "PUT", a: 60 },
		]);
		mount.engine.flushIngest();

		expect(frames.settle()).toBe(1);
	});

	test("a line on a point scale that gains a category does not chase its x domain", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: [
				{ x: "GET", a: 80 },
				{ x: "POST", a: 50 },
			],
			options: { xScale: "point", animate: true },
		});
		frames.settle();

		// The new value is between the other two, so the value domain stays.
		mount.engine.setRows([
			{ x: "GET", a: 80 },
			{ x: "POST", a: 50 },
			{ x: "PUT", a: 60 },
		]);
		mount.engine.flushIngest();

		// Why one frame: the point layout places each point, so a chase of the x domain paints the same frame again.
		expect(frames.settle()).toBe(1);
	});

	test("a decimated line on a point scale that gains categories chases its x domain", () => {
		const frames = installFrameClock();
		const rowsOf = (count: number) =>
			Array.from({ length: count }, (_, index) => ({
				x: `Bucket ${index}`,
				a: 50 + 40 * Math.sin(index / 7),
			}));
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: lineSeries,
			rows: rowsOf(2000),
			// Why a fixed domain: only the x domain can move, so one frame shows whether it chases.
			options: { xScale: "point", animate: true },
			yDomain: [0, 100],
			// 2,000 rows on an 84 px plot is 24 rows per pixel column, so the line decimates.
			size: { width: 100, height: 200 },
		});
		frames.settle();

		// Half a pixel of the plot is 12 rows, so 400 more rows give the chase somewhere to go.
		mount.engine.setRows(rowsOf(2400));
		mount.engine.flushIngest();
		frames.step();
		const firstFrame = paintedPaths(mount);
		frames.settle();

		// A decimated line reads the x domain for its columns, so its first frame is part of the way there.
		expect(firstFrame).not.toEqual(paintedPaths(mount));
	});
});

describe("ChartEngine motion on a chart that cannot paint", () => {
	/** One flat row at each x. Each row also holds a value for a second series. */
	const rowsAt = (...xs: number[]) => xs.map((x) => ({ x, a: 50, b: 50 }));

	type MotionCase = {
		motion: string;
		rows: readonly object[];
		/** Start the motion on a line chart at rest. */
		start: (mount: Mounted, frames: ReturnType<typeof installFrameClock>) => void;
	};

	// Why a plot with no size: the engine asks for no paint context there, so each row also
	// holds the case of a canvas that has none.
	test.each<MotionCase>([
		{
			motion: "the enter reveal of a new series",
			rows: rowsAt(0, 1),
			start: ({ engine, store }) => {
				register(store, makeSeries("b", "line"));
				engine.flushIngest();
			},
		},
		{
			motion: "a value tween",
			rows: rowsAt(0, 1),
			start: ({ engine }) => {
				engine.setRows([
					{ x: 0, a: 20 },
					{ x: 1, a: 80 },
				]);
				engine.flushIngest();
			},
		},
		{
			motion: "a value chase",
			rows: rowsAt(0, 1),
			start: (mount) => {
				setYDomain(mount, [0, 200]);
			},
		},
		{
			motion: "an x chase",
			rows: rowsAt(0, 100),
			start: ({ engine }) => {
				engine.setRows(rowsAt(0, 200));
				engine.flushIngest();
			},
		},
		{
			motion: "a stream glide",
			rows: rowsAt(0, 1, 2),
			start: ({ engine }, frames) => {
				// Two window slides 100 ms apart make a stream, and the second one glides.
				engine.setRows(rowsAt(1, 2, 3));
				engine.flushIngest();
				for (let frame = 0; frame < 6; frame++) {
					frames.step();
				}
				engine.setRows(rowsAt(2, 3, 4));
				engine.flushIngest();
			},
		},
	])("$motion goes idle on a plot with no size", ({ rows, start }) => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows,
			options: { animate: true },
			yDomain: [0, 100],
			// The plot of a chart in a collapsed panel has no size, so no frame can paint it.
			size: null,
			// Why off screen at mount: the first series then enters with no reveal, so each motion runs alone.
			onScreen: false,
		});
		mount.engine.setOnScreen(true);
		frames.settle();

		start(mount, frames);

		// Why the frames: a chart that cannot paint shows nothing, so the frames it asks for are
		// the one trace of its motion. If the chart never goes idle, `settle` throws.
		expect(frames.settle()).toBeGreaterThan(1);
	});
});

describe("ChartEngine category changes", () => {
	const barSeries = [makeSeries("a", "bar")];
	// Why a fixed domain: only the bar values can move, so one frame shows whether they tween.
	const bandOptions: Partial<ChartOptions> = { xScale: "band", animate: true };

	test("a window that slides by one category paints the settled bars on the first frame", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: barSeries,
			rows: [
				{ x: "09:00", a: 10 },
				{ x: "09:01", a: 40 },
				{ x: "09:02", a: 90 },
			],
			options: bandOptions,
			yDomain: [0, 100],
		});
		frames.settle();
		const before = paintedPaths(mount);

		mount.engine.setRows([
			{ x: "09:01", a: 40 },
			{ x: "09:02", a: 90 },
			{ x: "09:03", a: 20 },
		]);
		mount.engine.flushIngest();
		frames.step();
		const firstFrame = paintedPaths(mount);
		frames.settle();

		expect(firstFrame).not.toEqual(before);
		// A tween by index paints each bar on its way to its neighbor's value.
		expect(firstFrame).toEqual(paintedPaths(mount));
	});

	test("a line on a point scale whose window slides by one category paints the settled line on the first frame", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [
				{ x: "09:00", a: 10 },
				{ x: "09:01", a: 40 },
				{ x: "09:02", a: 90 },
			],
			options: { xScale: "point", animate: true },
			yDomain: [0, 100],
		});
		frames.settle();
		const before = paintedPaths(mount);

		mount.engine.setRows([
			{ x: "09:01", a: 40 },
			{ x: "09:02", a: 90 },
			{ x: "09:03", a: 20 },
		]);
		mount.engine.flushIngest();
		frames.step();
		const firstFrame = paintedPaths(mount);
		frames.settle();

		expect(firstFrame).not.toEqual(before);
		expect(firstFrame).toEqual(paintedPaths(mount));
	});

	type Category = string | number | Date;

	test.each([
		{ name: "equal strings", category: (minute: number): Category => `09:0${minute}` },
		{
			name: "equal times on new Date objects",
			category: (minute: number): Category => new Date(Date.UTC(2026, 6, 18, 9, minute)),
		},
		// `NaN` is not equal to itself, and an invalid `Date` has a time of `NaN`.
		{
			name: "numbers with a NaN in them",
			category: (minute: number): Category => (minute === 1 ? Number.NaN : minute),
		},
		{
			name: "dates with an invalid Date in them",
			category: (minute: number): Category =>
				minute === 1 ? new Date("not a date") : new Date(Date.UTC(2026, 6, 18, 9, minute)),
		},
	])("the same categories as $name tween their bars to new values", ({ category }) => {
		const frames = installFrameClock();
		const rowsOf = (values: readonly number[]) =>
			values.map((a, minute) => ({ x: category(minute), a }));
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: barSeries,
			rows: rowsOf([10, 40, 90]),
			options: bandOptions,
			yDomain: [0, 100],
		});
		frames.settle();

		mount.engine.setRows(rowsOf([30, 60, 20]));
		mount.engine.flushIngest();
		frames.step();
		const firstFrame = paintedPaths(mount);
		frames.settle();

		expect(firstFrame).not.toEqual(paintedPaths(mount));
	});
});

describe("ChartEngine per-datum tweens", () => {
	test.each([
		{
			stacked: false,
			rows: [
				{ x: "GET", a: 40 },
				{ x: "POST", a: 80 },
			],
		},
		{
			stacked: true,
			rows: [
				{ x: "GET", a: 40, b: 10 },
				{ x: "POST", a: 80, b: 10 },
			],
		},
	])(
		"bars of each level color keep one rounded far end (stacked: $stacked)",
		({ stacked, rows }) => {
			installFrameClock();
			const levels = [
				{ from: Number.NEGATIVE_INFINITY, label: "OK", color: "emerald" as const },
				{ from: 50, label: "High", color: "red" as const },
			];
			const leveled = makeSeries("a", "bar", { levels });
			const series = stacked ? [makeSeries("b", "bar", { color: "amber" }), leveled] : [leveled];
			const mount = mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series,
				rows,
				yDomain: [0, 100],
				options: { xScale: "band", stacked },
			});
			mount.engine.commitNow();
			// Why two arcs on each leveled path: each pool paints one bar here, and a
			// bar rounds its two corners at the far end and none at the base.
			const arcs = paintedPaths(mount)
				.filter((path) => path.includes("A"))
				.map((path) => path.match(/A/g)?.length);
			expect(arcs).toEqual([2, 2]);
		},
	);

	test("a stack whose top segment tweens to zero rounds only that segment until it stops painting", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("a", "bar"), makeSeries("b", "bar", { color: "amber" })],
			rows: [{ x: "GET", a: 10, b: 10 }],
			yDomain: [0, 20],
			options: { xScale: "band", stacked: true, animate: true },
		});
		frames.settle();
		mount.engine.setRows([{ x: "GET", a: 10, b: 0 }]);
		mount.engine.flushIngest();
		frames.step();
		// Why one arc path: `b` still paints mid-tween, so it keeps the cap. A cap
		// read from the target stack also rounds `a` at the seam under `b`.
		const capped = paintedPaths(mount).filter((path) => path.includes("A"));
		expect(capped).toHaveLength(1);
		frames.settle();
		// Settled, `b` paints nothing and `a` tops the column.
		expect(paintedPaths(mount).filter((path) => path.includes("A"))).toHaveLength(1);
	});

	/** `count` rows on a fixed x vector, with values that follow `phase`. */
	const waveRows = (count: number, phase: number) =>
		Array.from({ length: count }, (_, index) => ({
			x: index,
			a: 50 + 40 * Math.sin(index / 7 + phase),
		}));

	test.each([
		{ rows: PER_DATUM_TWEEN_LIMIT, copies: 1 },
		{ rows: PER_DATUM_TWEEN_LIMIT + 1, copies: 0 },
	])(
		"an ingest of $rows rows copies $copies series columns into a value tween",
		({ rows, copies }) => {
			// Why a spy: above the limit no paint reads a value tween, so its copies of
			// the column are memory with no other trace. A reveal retargets a plain array.
			const retarget = vi.spyOn(ValueTween.prototype, "retarget");
			mountEngine({ kind: "line", series: lineSeries, rows: waveRows(rows, 0) });
			const columnCopies = retarget.mock.calls.filter(([target]) => target instanceof Float64Array);
			expect(columnCopies).toHaveLength(copies);
		},
	);

	test("above the limit, an update on the same x vector paints the new columns in one frame", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: lineSeries,
			rows: waveRows(PER_DATUM_TWEEN_LIMIT + 1, 0),
			options: { animate: true },
			yDomain: [0, 100],
			// Wide enough that the line does not decimate: under 3 rows per pixel column.
			size: { width: 1000, height: 200 },
		});
		frames.settle();
		const before = paintedPaths(mount);

		mount.engine.setRows(waveRows(PER_DATUM_TWEEN_LIMIT + 1, 1));
		mount.engine.flushIngest();
		frames.step();

		expect(paintedPaths(mount)).not.toEqual(before);
		expect(frames.pending()).toBe(false);
	});

	test("a dense scatter plot under the limit tweens its points after an update on the same x vector", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows: waveRows(2000, 0),
			options: { animate: true },
			yDomain: [0, 100],
			// 24 rows per pixel column decimate a line. A scatter draws every point.
			size: { width: 100, height: 200 },
		});
		frames.settle();

		mount.engine.setRows(waveRows(2000, 1));
		mount.engine.flushIngest();
		frames.step();

		expect(frames.pending()).toBe(true);
	});

	test("a decimated chart under the limit asks for no tween frame after an update on the same x vector", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: waveRows(2000, 0),
			options: { animate: true },
			yDomain: [0, 100],
			// 2,000 rows on an 84 px plot is 24 rows per pixel column, so the line decimates.
			size: { width: 100, height: 200 },
		});
		frames.settle();

		mount.engine.setRows(waveRows(2000, 1));
		mount.engine.flushIngest();
		frames.step();

		// The decimated paint reads the settled column, so a value tween only repeats that frame.
		expect(frames.pending()).toBe(false);
	});

	test("a dense line paints its new values after an update on the same x vector", () => {
		const frames = installFrameClock();
		const mountWith = (phase: number) =>
			mountEngine({
				kind: "line",
				backend: createSvgBackend,
				series: lineSeries,
				rows: waveRows(4000, phase),
				yDomain: [0, 100],
				size: { width: 100, height: 100 },
			});
		const mount = mountWith(0);
		const fresh = mountWith(1);
		frames.settle();
		expect(paintedPaths(mount)).not.toEqual(paintedPaths(fresh));

		mount.engine.setRows(waveRows(4000, 1));
		mount.engine.flushIngest();
		frames.settle();

		// The key of the kept columns holds no value, so only the clear at ingest drops the old ones.
		expect(paintedPaths(mount)).toEqual(paintedPaths(fresh));
	});

	test("an update with equal values after a value tween ends starts no tween", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			series: lineSeries,
			rows: [
				{ x: 0, a: 12.3 },
				{ x: 1, a: 45.6 },
			],
			// Why a fixed domain: only the values can move, so each frame comes from a value tween.
			options: { animate: true },
			yDomain: [0, 100],
		});
		frames.settle();
		// Why these decimals: `12.3 + (45.6 - 12.3)` is `45.599999999999994`, so a tween that
		// ends on its own arithmetic holds a value one rounding step from its target.
		const next = [
			{ x: 0, a: 45.6 },
			{ x: 1, a: 12.3 },
		];
		mount.engine.setRows(next);
		mount.engine.flushIngest();
		// Why more than one frame: this update must play a tween, or the next one tests nothing.
		expect(frames.settle()).toBeGreaterThan(1);

		// A poll returns the same rows in a new array.
		mount.engine.setRows([...next]);
		mount.engine.flushIngest();

		// Why one frame: the new array asks for one paint, and a tween to equal values paints that frame again.
		expect(frames.settle()).toBe(1);
	});
});

describe("ChartEngine right y axis", () => {
	const rows = [0, 1, 2, 3, 4].map((x) => ({ x, small: x * 2.5, big: x * 325 }));
	const mountTwoAxes = (): Mounted =>
		mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line"), makeSeries("big", "line", { yAxis: "right" })],
			rows,
			yDomain: ["auto", "auto"],
			rightYDomain: ["auto", "auto"],
		});
	/** The painted labels of one gutter: `"end"` anchors the left, `"start"` the right. */
	const labels = (mount: Mounted, anchor: "end" | "start"): Array<{ text: string; y: string }> =>
		[...mount.elements.plot.querySelectorAll("svg text")]
			.filter(
				(text) =>
					text instanceof SVGElement && text.style.getPropertyValue("text-anchor") === anchor,
			)
			.map((text) => ({ text: text.textContent ?? "", y: text.getAttribute("y") ?? "" }));

	test("a right-axis series paints against its own scale", async () => {
		const mount = mountTwoAxes();
		const dots = () => [...hoverOf(mount).markers.children].map(dotPosition);
		mount.engine.handleKeyDown("Home");
		await vi.waitFor(() => {
			expect(hoverOf(mount).markers.children).toHaveLength(2);
		});
		const [bottom] = dots();
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			expect(dots()[0]?.y).not.toBe(bottom?.y);
		});
		const [top, big] = dots();
		const height = (bottom?.y ?? Number.NaN) - (top?.y ?? Number.NaN);

		// Why 0.13: 10 tops the left axis, and 1,300 sits 1 - 1,300 / 1,500 of the
		// way down the right one. On one shared scale, 10 would sit at the bottom.
		expect(height).toBeGreaterThan(0);
		expect(((big?.y ?? Number.NaN) - (top?.y ?? Number.NaN)) / height).toBeCloseTo(0.133);
	});

	test("the right axis labels the left grid lines with round values", () => {
		const mount = mountTwoAxes();
		mount.engine.commitNow();
		const left = labels(mount, "end");
		const right = labels(mount, "start");

		// Why 300: 1,300 over the left's 5 steps needs 260 a step. A 1/2/5 step
		// of 500 would leave the top 40% empty; ticks of their own would step by
		// 200 to 1,400 and miss the left grid lines.
		expect(right.map((label) => label.text)).toEqual(["0", "300", "600", "900", "1,200", "1,500"]);
		expect(right.map((label) => label.y)).toEqual(left.map((label) => label.y));
	});

	test("a right axis that carries only a reference line takes its domain", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line")],
			rows,
			yDomain: ["auto", "auto"],
			rightYDomain: [0, 1000],
		});
		mount.engine.commitNow();

		// Why: with no right-axis series, the right axis still labels its own
		// fixed range instead of a 0–1 fallback.
		expect(
			labels(mount, "start")
				.map((label) => label.text)
				.at(-1),
		).toBe("1,000");
	});

	test("an aligned right axis keeps its tick count and whole numbers", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line"), makeSeries("big", "line", { yAxis: "right" })],
			rows: [0, 1, 2, 3, 4].map((x) => ({ x, small: x * 2.5, big: x })),
			yDomain: [0, 10],
			rightYDomain: [0, 5],
		});
		mount.store.registerYAxis("right", { tickFormat: undefined, tickCount: 2, domain: [0, 5] });
		mount.engine.commitNow();
		const right = labels(mount, "start").map((label) => label.text);

		// Why: the left ticks 0, 2, 4, … map to 0, 1, 2, … on the right, more than
		// `tickCount={2}` allows; with the left at 0, 5, 10 they would map to 2.5.
		expect(right.length).toBeLessThanOrEqual(2);
		expect(right.every((text) => !text.includes("."))).toBe(true);
	});

	test("a resized right axis labels each tick at its own value", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line"), makeSeries("big", "line", { yAxis: "right" })],
			rows: [0, 1].map((x) => ({ x, small: x * 10, big: 0.2 + x })),
			yDomain: [0, 10],
			rightYDomain: [0.2, 1.2],
			size: { width: 400, height: 300 },
		});
		mount.store.registerYAxis("right", {
			tickFormat: (value, { defaultLabel }) => `${value}=${defaultLabel}`,
			tickCount: undefined,
			domain: [0.2, 1.2],
		});
		deliverResize(mount, { width: 400, height: 80 });
		mount.engine.commitNow();
		const right = labels(mount, "start").map((label) => label.text.split("="));

		// Why: a short plot thins the left grid to a step of 5, which maps to
		// 0.2 and 1.2 on a step of 1; their default labels would read 0 and 1.
		expect(right.length).toBeGreaterThan(1);
		for (const [value, text] of right) {
			expect(Number(text)).toBe(Number(value));
		}
	});

	test("an aligned right axis hands tickFormat whole counts", () => {
		const values: number[] = [];
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line"), makeSeries("big", "line", { yAxis: "right" })],
			rows: [0, 1].map((x) => ({ x, small: 0.1 + x * 0.1, big: x * 10 })),
			yDomain: [0.1, 0.2],
			rightYDomain: [0, "auto"],
		});
		mount.store.registerYAxis("right", {
			tickFormat: (value) => {
				values.push(value);
				return String(value);
			},
			tickCount: undefined,
			domain: [0, "auto"],
		});
		mount.engine.commitNow();

		// Why: a projection from 0.1-step left ticks leaves float error, such as
		// 4.000000000000002.
		expect(values.length).toBeGreaterThan(0);
		expect(values.every((value) => Number.isInteger(value))).toBe(true);
	});

	test("an aligned right axis far from zero hands tickFormat exact steps", () => {
		const values: number[] = [];
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line"), makeSeries("big", "line", { yAxis: "right" })],
			rows: [0, 1].map((x) => ({ x, small: x * 10, big: 300_000 + x * 1.3 })),
			yDomain: [0, 10],
			rightYDomain: ["auto", "auto"],
		});
		mount.store.registerYAxis("right", {
			tickFormat: (value) => {
				values.push(value);
				return String(value);
			},
			tickCount: undefined,
			domain: ["auto", "auto"],
		});
		mount.engine.commitNow();

		// Why 300,000: the projected step of 0.3 carries float error that grows
		// with the value, and a snap to that step keeps the error.
		expect(labels(mount, "start").map((label) => label.text)).toEqual([
			"300000",
			"300000.3",
			"300000.6",
			"300000.9",
			"300001.2",
			"300001.5",
		]);
		expect(values.at(-1)).toBe(300_001.5);
	});

	test("a reference-only right axis labels a range between whole numbers", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("small", "line")],
			rows,
			yDomain: [0, 10],
			rightYDomain: [0.1, 0.9],
		});
		mount.engine.commitNow();

		// Why: no right series holds counts, so its ticks may be fractions.
		expect(labels(mount, "start").length).toBeGreaterThan(1);
	});

	test("a pointer on a right-axis bar selects the bar, not the area under it", async () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [
				makeSeries("under", "area", { color: "amber" }),
				makeSeries("bar", "bar", { color: "emerald", yAxis: "right" }),
			],
			rows: [
				{ x: "GET", under: 25, bar: 8.5 },
				{ x: "POST", under: 25, bar: 8.5 },
			],
			yDomain: [0, 100],
			rightYDomain: [0, 10],
			options: { xScale: "band" },
		});
		const [dot] = await activateFirstDatum(mount);
		invariant(dot != null, "expected the area's hover dot");
		mount.engine.commitNow();
		const four = labels(mount, "start").find((label) => label.text === "4");
		invariant(four != null, "expected the right axis to label 4");
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// Why 4: the pointer sits inside the bar, which reaches 8.5 of 10, and
		// nearer the area's edge (25 of 100) than the bar's top. Read on the left
		// axis, the bar would reach 8.5 of 100 and miss the pointer.
		mount.engine.handleActivate(dotPosition(dot).x - 4, Number(four.y));

		expect(onDatumActivate).toHaveBeenLastCalledWith(expect.objectContaining({ dataKey: "bar" }));
	});
});

describe("ChartEngine series of more than one mark", () => {
	const weeks = [
		{ x: "Apr 20", added: 17, removed: -5, total: 12 },
		{ x: "Apr 27", added: 15, removed: -6, total: 21 },
		{ x: "May 4", added: 6, removed: -1, total: 26 },
	];
	const bars = [
		makeSeries("added", "bar", { color: "emerald" }),
		makeSeries("removed", "bar", { color: "pink" }),
	];
	const mountWeeks = (
		series: readonly SeriesSpec[],
		options: Partial<ChartOptions> = {},
		yDomain: YDomain = [-10, 30],
	): Mounted =>
		mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series,
			rows: weeks,
			options: { xScale: "band", ...options },
			yDomain,
		});
	/** Paint each chart to rest, and return the paths of its marks. */
	const paintAll = (...mounts: Mounted[]): string[][] => {
		frames.settle();
		// Why drop the last path: it is the baseline that the `YAxis` draws.
		return mounts.map((mount) => paintedPaths(mount).slice(0, -1));
	};
	let frames: ReturnType<typeof installFrameClock>;

	test("a line over stacked bars draws at its own values, after the bars", () => {
		frames = installFrameClock();
		const [mixed = [], barsAlone = [], lineAlone = []] = paintAll(
			mountWeeks([...bars, makeSeries("total", "line", { color: "amber" })], { stacked: true }),
			mountWeeks(bars, { stacked: true }),
			mountWeeks([makeSeries("total", "line", { color: "amber" })], { stacked: true }),
		);
		expect(lineAlone).toHaveLength(1);

		// Why equal paths: a line that joined the pile would move up by the
		// added bar, and the bars would not change.
		expect(mixed.at(-1)).toBe(lineAlone.at(-1));
		expect(mixed.slice(0, barsAlone.length)).toEqual(barsAlone);
	});

	test("a line beside grouped bars takes no group slot", () => {
		frames = installFrameClock();
		const [mixed = [], barsAlone = []] = paintAll(
			mountWeeks([...bars, makeSeries("total", "line", { color: "amber" })]),
			mountWeeks(bars),
		);
		expect(barsAlone).toHaveLength(2);

		// Why equal paths: with a third slot for the line, each bar would narrow.
		expect(mixed.slice(0, barsAlone.length)).toEqual(barsAlone);
	});

	test("an area over bars paints under them", () => {
		const area = makeSeries("total", "area", { color: "amber" });
		frames = installFrameClock();
		const [mixed = [], areaAlone = []] = paintAll(mountWeeks([...bars, area]), mountWeeks([area]));
		expect(areaAlone.length).toBeGreaterThan(0);

		expect(mixed[0]).toBe(areaAlone[0]);
	});

	test("a bar chart whose only series is a line outlines an empty slot at a finite width", () => {
		frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("total", "line", { color: "amber" })],
			rows: [
				{ x: "Apr 20", total: 12 },
				{ x: "Apr 27", total: null },
			],
			yDomain: [0, 30],
			options: { xScale: "band" },
		});
		mount.engine.commitNow();
		frames.settle();
		const withoutSlot = paintedPaths(mount);
		mount.store.registerEmptySlot({
			label: "No reading",
			paint: paintEmptySlots,
			painter: createBarPainter,
		});
		mount.engine.commitNow();
		frames.settle();
		const paths = paintedPaths(mount);
		// Why: the part brings the bar painter, which places the slots, though no bar registers.
		expect(paths.length).toBe(withoutSlot.length + 1);
		// Why: with zero bar slots, the slot width divides by zero.
		expect(paths.join(" ")).not.toMatch(/NaN|Infinity/);
	});

	test("a pointer on a bar over an area's edge selects the bar", async () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [
				makeSeries("under", "area", { color: "amber" }),
				makeSeries("bar", "bar", { color: "emerald" }),
			],
			rows: [
				{ x: "GET", under: 25, bar: 85 },
				{ x: "POST", under: 25, bar: 85 },
			],
			yDomain: [0, 100],
			options: { xScale: "band" },
		});
		const [dot] = await activateFirstDatum(mount);
		invariant(dot != null, "expected the area's hover dot");
		const edge = dotPosition(dot);
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// Why: the bar paints over the area, so a click on the bar is the bar's.
		mount.engine.handleActivate(edge.x - 4, edge.y);

		expect(onDatumActivate).toHaveBeenLastCalledWith(expect.objectContaining({ dataKey: "bar" }));
	});

	test("a pointer on an area's edge above grouped bars selects the area", async () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [
				makeSeries("b", "bar", { color: "emerald" }),
				makeSeries("a", "bar", { color: "pink" }),
				makeSeries("c", "area", { color: "amber" }),
			],
			rows: [
				{ x: "GET", b: 20, a: 10, c: 80 },
				{ x: "POST", b: 20, a: 10, c: 80 },
			],
			yDomain: [0, 100],
			options: { xScale: "band" },
		});
		const [dot] = await activateFirstDatum(mount);
		invariant(dot != null, "expected the area's hover dot");
		const edge = dotPosition(dot);
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// Why: the grouped bars end far below the area's edge, so no bar contains the pointer.
		mount.engine.handleActivate(edge.x + 4, edge.y);

		expect(onDatumActivate).toHaveBeenLastCalledWith(expect.objectContaining({ dataKey: "c" }));
	});

	test("a line its entrance has not drawn yet leaves a click to the bar", () => {
		frames = installFrameClock();
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("bar", "bar", { color: "emerald" })],
			rows: [
				{ x: "GET", bar: 90, line: 60 },
				{ x: "POST", bar: 90, line: 60 },
				{ x: "PUT", bar: 90, line: 60 },
			],
			yDomain: [0, 100],
			options: { xScale: "band", animate: true },
		});
		frames.settle();
		register(mount.store, makeSeries("line", "line", { color: "amber" }));
		mount.engine.flushIngest();
		frames.step();
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// Why the last band at the line's value: one frame into its sweep, the line ends near the left edge.
		mount.engine.handleActivate(340, 80);

		expect(onDatumActivate).toHaveBeenLastCalledWith(expect.objectContaining({ dataKey: "bar" }));
	});

	test("a line whose key ends in a boundary name leaves the stacked bar's height alone", () => {
		frames = installFrameClock();
		const rows = [
			{ x: "GET", count: 2, "count:upper": 8 },
			{ x: "POST", count: 2, "count:upper": 8 },
		];
		const bar = makeSeries("count", "bar", { color: "emerald" });
		const [mixed = [], barAlone = []] = paintAll(
			mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series: [bar, makeSeries("count:upper", "line", { color: "amber" })],
				rows,
				yDomain: [0, 10],
				options: { xScale: "band", stacked: true },
			}),
			mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series: [bar],
				rows,
				yDomain: [0, 10],
				options: { xScale: "band", stacked: true },
			}),
		);

		expect(mixed[0]).toBe(barAlone[0]);
	});

	test("a line that enters leaves a stacked bar's glide where it is", () => {
		frames = installFrameClock();
		const first = [{ x: "GET", a: 40, b: 50 }];
		const next = [{ x: "GET", a: -40, b: 50, line: 1 }];
		const mountGlide = () =>
			mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series: [
					makeSeries("a", "bar", { color: "emerald" }),
					makeSeries("b", "bar", { color: "pink" }),
				],
				rows: first,
				yDomain: [-100, 100],
				options: { xScale: "band", stacked: true, animate: true },
			});
		const withLine = mountGlide();
		const without = mountGlide();
		frames.settle();
		register(withLine.store, makeSeries("line", "line", { color: "amber" }));
		withLine.engine.setRows(next);
		withLine.engine.flushIngest();
		without.engine.setRows(next);
		without.engine.flushIngest();
		frames.step();

		// Why the first frame: a stack rebuilt from in-flight boundaries jumps there.
		expect(paintedPaths(withLine).slice(0, 2)).toEqual(paintedPaths(without).slice(0, 2));
	});

	test("the value axis holds a line that runs far above the stacked bars", async () => {
		const mount = mountWeeks(
			[...bars, makeSeries("total", "line", { color: "amber" })],
			{ stacked: true },
			["auto", "auto"],
		);
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			expect(hoverOf(mount).markers.children).toHaveLength(1);
		});
		const [dot] = hoverOf(mount).markers.children;
		invariant(dot != null, "expected the line's hover dot");
		// Why inside the plot: a domain of the stack alone tops out at 17, and
		// the line's 26 would land above the plot's top edge.
		expect(dotPosition(dot).y).toBeGreaterThanOrEqual(0);
	});

	test("a pointer near the line selects the line, and a pointer on a bar selects the bar", async () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const mount = mountWeeks([...bars, makeSeries("total", "line", { color: "amber" })]);
		const [dot] = await activateFirstDatum(mount);
		invariant(dot != null, "expected the line's hover dot");
		const line = dotPosition(dot);
		mount.engine.setCallbacks({ onDatumActivate, onActiveIndexChange: null });
		// The dot sits on the line at the band center, between the two bars, so
		// 15 px left of it is on the added bar. 30 px below the line is clear of it.
		mount.engine.handleActivate(line.x - 15, line.y + 3);
		mount.engine.handleActivate(line.x - 15, line.y + 30);

		expect(onDatumActivate.mock.calls.map(([event]) => event.dataKey)).toEqual(["total", "added"]);
	});
});

describe("ChartEngine log y axis", () => {
	/** Register a left `YAxis` with a log scale, as a re-render with `scale="log"` does. */
	const setLog = (mount: Pick<Mounted, "store">, domain?: YDomain): void => {
		mount.store.registerYAxis("left", {
			tickFormat: undefined,
			tickCount: undefined,
			domain,
			scale: logScale,
		});
	};
	/** The y of each vertex of the first painted path, top to bottom of the plot. */
	const vertexYs = (mount: Pick<Mounted, "elements">): number[] =>
		[...(paintedPaths(mount)[0] ?? "").matchAll(/[ML]\s*[-\d.e]+[ ,]([-\d.e]+)/g)].map((match) =>
			Number(match[1]),
		);
	const leftLabels = (mount: Mounted): string[] =>
		[...mount.elements.plot.querySelectorAll("svg text")]
			.filter(
				(text) =>
					text instanceof SVGElement && text.style.getPropertyValue("text-anchor") === "end",
			)
			.map((text) => text.textContent ?? "");

	test("spaces each power of ten evenly and labels the decades", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [1, 10, 100, 1000].map((a, x) => ({ x, a })),
			size: { width: 400, height: 300 },
		});
		setLog(mount);
		mount.engine.commitNow();
		const ys = vertexYs(mount);

		// Why: on a linear axis 1, 10, and 100 sit near the bottom, 900 apart from 1000.
		expect(ys).toHaveLength(4);
		const gaps = ys.slice(1).map((y, index) => (ys[index] ?? 0) - y);
		for (const gap of gaps) {
			expect(gap).toBeCloseTo(gaps[0] ?? 0, 6);
		}
		// Why 0.1: the floor sits one decade below the smallest value, so it keeps a length.
		expect(leftLabels(mount)).toEqual(["0.1", "1", "10", "100", "1K"]);
	});

	test("draws no mark for a value at or below zero, and the readout keeps it", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [5, 0, 50, -3, 500].map((a, x) => ({ x, a })),
		});
		setLog(mount);
		mount.engine.commitNow();

		// Why: 0 and -3 break the line into three single points, so no segment joins them.
		expect((paintedPaths(mount)[0] ?? "").match(/L/g) ?? []).toHaveLength(0);
		mount.engine.handleKeyDown("Home");
		mount.engine.handleKeyDown("ArrowRight");
		expect(mount.store.getSnapshot().hover?.points[0]?.value).toBe(0);
	});

	test("keeps a positive domain end and fits a zero minimum to the data", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [30, 4000].map((a, x) => ({ x, a })),
			size: { width: 400, height: 300 },
		});
		setLog(mount, [0, 100_000]);
		mount.engine.commitNow();

		// Why: the auto minimum is a full decade below 30, and the fixed maximum holds.
		expect(leftLabels(mount)).toEqual(["1", "10", "100", "1K", "10K", "100K"]);
	});

	test("a switch back to linear paints the raw values again", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [1, 10, 100, 1000].map((a, x) => ({ x, a })),
			size: { width: 400, height: 300 },
		});
		setLog(mount);
		mount.engine.commitNow();
		mount.store.registerYAxis("left", {
			tickFormat: undefined,
			tickCount: undefined,
			domain: undefined,
		});
		mount.engine.flushIngest();
		mount.engine.commitNow();
		const ys = vertexYs(mount);

		// Why: linear 1 → 10 is 9 units and 100 → 1000 is 900, so the gaps differ 100 times.
		const low = (ys[0] ?? 0) - (ys[1] ?? 0);
		const high = (ys[2] ?? 0) - (ys[3] ?? 0);
		expect(high / low).toBeCloseTo(100, 0);
		expect(leftLabels(mount)).not.toContain("1K");
	});

	const linearAxis = (mount: Pick<Mounted, "store">): void => {
		mount.store.registerYAxis("left", {
			tickFormat: undefined,
			tickCount: undefined,
			domain: undefined,
		});
	};
	const decades = [1, 10, 100, 1000].map((a, x) => ({ x, a }));
	const mountLine = () =>
		mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: decades,
			size: { width: 400, height: 300 },
			options: { animate: true },
		});

	test("a switch to linear glides each mark from its log height and settles on the linear one", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		setLog(mount);
		mount.engine.markSeen();
		frames.settle();
		const logYs = vertexYs(mount);
		linearAxis(mount);
		mount.engine.flushIngest();
		frames.step();
		const firstFrame = vertexYs(mount);
		const count = frames.settle();
		const target = mountLine();
		linearAxis(target);
		target.engine.flushIngest();
		target.engine.commitNow();

		// Why: a jump would paint the linear heights on the first frame; a glide
		// from the wrong start would leave the first frame far from both.
		expect(firstFrame).not.toEqual(vertexYs(target));
		expect(Math.abs((firstFrame[0] ?? 0) - (logYs[0] ?? 0))).toBeLessThan(
			Math.abs((firstFrame[0] ?? 0) - (vertexYs(target)[0] ?? 0)),
		);
		// Why a count: the glide is a motion, so it must end.
		expect(count).toBeGreaterThan(1);
		expect(vertexYs(mount).map(Math.round)).toEqual(vertexYs(target).map(Math.round));
	});

	test("under reduced motion a switch to linear jumps to the linear heights", () => {
		vi.stubGlobal(
			"matchMedia",
			(query: string) =>
				({
					matches: query === REDUCED_MOTION_QUERY,
					media: query,
					addEventListener: () => {},
					removeEventListener: () => {},
				}) as unknown as MediaQueryList,
		);
		const mount = mountLine();
		setLog(mount);
		mount.engine.markSeen();
		mount.engine.commitNow();
		linearAxis(mount);
		mount.engine.flushIngest();
		mount.engine.commitNow();
		const target = mountLine();
		linearAxis(target);
		target.engine.flushIngest();
		target.engine.commitNow();

		expect(vertexYs(mount)).toEqual(vertexYs(target));
	});

	test("a zero bar on a log axis is a reading, not an empty slot", () => {
		const paths = (value: number | null): number => {
			const mount = mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series: [makeSeries("a", "bar")],
				rows: [
					{ x: "a", a: 100 },
					{ x: "b", a: value },
				],
				options: { xScale: "band" },
			});
			setLog(mount);
			mount.store.registerEmptySlot({
				label: "No reading",
				paint: paintEmptySlots,
				painter: createBarPainter,
			});
			mount.engine.flushIngest();
			mount.engine.commitNow();
			return paintedPaths(mount).length;
		};

		// Why: a missing row paints the outline; a 0 has no bar and no outline.
		expect(paths(0)).toBeLessThan(paths(null));
	});

	test("a horizontal log axis with no tick count paints its decades", () => {
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("a", "bar")],
			rows: [
				{ x: "a", a: 5 },
				{ x: "b", a: 5000 },
			],
			options: { xScale: "band", orientation: "horizontal" },
		});
		setLog(mount);
		mount.engine.flushIngest();
		mount.engine.commitNow();
		const texts = [...mount.elements.plot.querySelectorAll("svg text")].map(
			(text) => text.textContent,
		);

		// Why: an unbounded tick count once gave a stride of 0, and the loop never ended.
		expect(texts).toEqual(expect.arrayContaining(["1", "10", "100", "1K", "10K"]));
	});

	test("an append that lowers the automatic floor keeps unchanged readings in place", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [100, 100, 100].map((a, x) => ({ x, a })),
			size: { width: 400, height: 300 },
			options: { animate: true },
		});
		setLog(mount);
		mount.engine.markSeen();
		frames.settle();
		const settled = vertexYs(mount);
		mount.engine.setRows([100, 100, 1].map((a, x) => ({ x, a })));
		mount.engine.flushIngest();
		frames.step();

		// Why: 1 moves the floor from 10 to 0.1, and the readings at 100 stay at
		// the top; a domain that glides from the old floor painted them far above it.
		expect(vertexYs(mount)[0]).toBeCloseTo(settled[0] ?? 0, 3);
		frames.settle();
		expect(vertexYs(mount)[0]).toBeCloseTo(settled[0] ?? 0, 3);
	});

	test("draws a reference line at a fixed log maximum", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [1, 26].map((a, x) => ({ x, a })),
			size: { width: 400, height: 200 },
		});
		setLog(mount, [1, 26]);
		mount.store.registerReferenceLine("slo", {
			y: 26,
			label: "SLO",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.flushIngest();
		mount.engine.commitNow();

		// Why: the projection of 26 lands a hair above the plot top, which a strict cull drops.
		const texts = [...mount.elements.plot.querySelectorAll("svg text")].map(
			(text) => text.textContent,
		);
		expect(texts).toContain("SLO");
	});

	test("leaves out a reference line just past a fixed linear maximum", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [20, 60].map((a, x) => ({ x, a })),
			size: { width: 400, height: 200 },
		});
		mount.store.registerYAxis("left", {
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 100],
		});
		mount.store.registerReferenceLine("over", {
			y: 100.2,
			label: "Over limit",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.flushIngest();
		mount.engine.commitNow();

		const texts = [...mount.elements.plot.querySelectorAll("svg text")].map(
			(text) => text.textContent,
		);
		expect(texts).not.toContain("Over limit");
	});

	test("a log axis on a stacked chart throws", () => {
		expect(() => {
			const mount = mountEngine({
				kind: "bar",
				backend: createSvgBackend,
				series: [makeSeries("a", "bar")],
				rows: [{ x: "a", a: 1 }],
				options: { xScale: "band", stacked: true },
			});
			setLog(mount);
			mount.engine.flushIngest();
		}).toThrow(/YAxis scale only unstacked/);
	});
});

describe("ChartEngine x domain", () => {
	/** Rows at x = 0..10 whose value is their x. */
	const rows = Array.from({ length: 11 }, (_, x) => ({ x, a: x }));
	const setXDomain = (mount: Pick<Mounted, "store">, domain: [number, number]): void => {
		mount.store.registerXAxis({ tickFormat: undefined, tickCount: undefined, domain });
	};
	/** The x of each vertex of the first painted path. */
	const vertexXs = (mount: Pick<Mounted, "elements">): number[] =>
		[...(paintedPaths(mount)[0] ?? "").matchAll(/[ML]\s*([-\d.e]+)[ ,]/g)].map((match) =>
			Number(match[1]),
		);
	const mountLine = (config: { rows?: readonly object[]; animate?: boolean } = {}): Mounted =>
		mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: config.rows ?? rows,
			options: { xScale: "linear", animate: config.animate ?? false },
			size: { width: 400, height: 200 },
		});

	test("an x reference line paints at its value on the line, and not past a fixed end", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		setXDomain(mount, [2.4, 5.6]);
		mount.store.registerReferenceLine("zero", { x: 4, label: "Zero", color: undefined });
		mount.store.registerReferenceLine("late", { x: 8, label: "Late", color: undefined });
		frames.settle();

		const texts = [...mount.elements.plot.querySelectorAll("svg text")].map(
			(text) => text.textContent,
		);
		expect(texts).toContain("Zero");
		// Why: 8 is past the fixed maximum, so its line would strike the label strip.
		expect(texts).not.toContain("Late");
		// Why 3: the path starts two rows before the first row inside the domain, at row 1.
		const lineX = vertexXs(mount)[3];
		const vertical = paintedPaths(mount).find((d) => {
			const match = /^M\s*([-\d.e]+)[ ,]([-\d.e]+)\s*L\s*([-\d.e]+)[ ,]/.exec(d);
			return (
				match != null && match[1] === match[3] && Math.abs(Number(match[1]) - (lineX ?? 0)) < 1
			);
		});
		expect(vertical).toBeDefined();
	});

	test("a zoom paints no exiting label inside the plot after its tick leaves", () => {
		const frames = installFrameClock();
		const mount = mountLine({
			animate: true,
			rows: Array.from({ length: 11 }, (_, index) => ({ x: index * 100, a: index })),
		});
		mount.store.registerXAxis({ tickFormat: undefined, tickCount: 5, domain: [0, 1000] });
		frames.settle();
		setXDomain(mount, [0, 100]);
		frames.step();
		frames.step();

		// Why 800: two frames into the zoom, its tick sits past the right edge.
		// An inward clamp would paint it at the edge, as a value inside the range.
		const eight = [...mount.elements.plot.querySelectorAll("svg text")].find(
			(text) => text.textContent === "800",
		);
		expect(eight == null || Number(eight.getAttribute("x")) > 400).toBe(true);
	});

	test("hover and the keys stop at the rows inside a fixed x domain", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		setXDomain(mount, [2.4, 5.6]);
		frames.settle();

		mount.engine.handleKeyDown("Home");
		expect(mount.store.getSnapshot().hover?.index).toBe(3);
		mount.engine.handleKeyDown("End");
		expect(mount.store.getSnapshot().hover?.index).toBe(5);
		mount.engine.handleKeyDown("ArrowRight");
		expect(mount.store.getSnapshot().hover?.index).toBe(5);
		// Why the left edge: the row nearest it, at x = 2, is clipped.
		mount.engine.handlePointerMove(0, 100);
		expect(mount.store.getSnapshot().hover?.index).toBe(3);
	});

	test("a dense line zoomed to a few rows paints one unbroken stroke", () => {
		const frames = installFrameClock();
		// Why 4000 rows: past 4 rows for each of the 400 columns, the full line decimates.
		const mount = mountLine({ rows: Array.from({ length: 4000 }, (_, x) => ({ x, a: x % 7 })) });
		setXDomain(mount, [0, 99]);
		frames.settle();

		// Why one move: 100 rows over 400 columns leave empty columns, which a decimated paint draws as gaps.
		expect(paintedPaths(mount)[0]?.match(/M/g)).toHaveLength(1);
		// Why 102: the 100 rows inside, and the two past the right end that a curve reads.
		expect(vertexXs(mount)).toHaveLength(102);
	});

	test("a zoom out draws no exiting x label over another label", () => {
		const frames = installFrameClock();
		// Why half steps: an axis over whole x values ticks no fraction, and the
		// narrow domain needs fractional labels to fade out.
		const mount = mountLine({
			animate: true,
			rows: Array.from({ length: 21 }, (_, index) => ({ x: index / 2, a: index })),
		});
		mount.store.registerXAxis({ tickFormat: undefined, tickCount: undefined, domain: [4, 5] });
		frames.settle();

		const texts = (): string[] =>
			[...mount.elements.plot.querySelectorAll("svg text")].map((text) => text.textContent ?? "");
		// Why off the half steps: the new domain's own ticks during the chase land on them.
		const oldOnly = new Set(texts().filter((text) => !Number.isInteger(Number(text) * 2)));
		expect(oldOnly.size).toBeGreaterThan(0);

		setXDomain(mount, [0, 10]);
		let exiting = 0;
		for (let frame = 0; frame < 12; frame++) {
			frames.step();
			const xs = [...mount.elements.plot.querySelectorAll("svg text")]
				.filter(
					(text) =>
						text instanceof SVGElement && text.style.getPropertyValue("text-anchor") === "middle",
				)
				.map((text) => Number(text.getAttribute("x")))
				.toSorted((a, b) => a - b);
			exiting = Math.max(exiting, texts().filter((text) => oldOnly.has(text)).length);
			// Why 12px: the gap between two of these short labels, which no two labels may share.
			for (let index = 1; index < xs.length; index++) {
				expect((xs[index] ?? 0) - (xs[index - 1] ?? 0)).toBeGreaterThanOrEqual(12);
			}
		}
		// Why: a label only the old domain has still fades out where it has room.
		expect(exiting).toBeGreaterThan(0);
	});

	test("a new x domain jumps under reduced motion", () => {
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === REDUCED_MOTION_QUERY,
			media: query,
			onchange: null,
			addEventListener: () => {},
			removeEventListener: () => {},
			// oxlint-disable-next-line typescript/no-deprecated -- Why: the `MediaQueryList` type still requires it.
			addListener: () => {},
			// oxlint-disable-next-line typescript/no-deprecated -- Why: the `MediaQueryList` type still requires it.
			removeListener: () => {},
			dispatchEvent: () => false,
		}));
		const frames = installFrameClock();
		const mount = mountLine({ animate: true });
		frames.settle();
		const reference = mountLine();
		setXDomain(reference, [0, 5]);
		frames.settle();

		setXDomain(mount, [0, 5]);
		frames.step();

		expect(vertexXs(mount)[5]).toBeCloseTo(vertexXs(reference)[5] ?? 0, 3);
	});

	test("a zoom that clips the active row hides it, and the keys start inside the domain", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		frames.settle();
		mount.engine.handleKeyDown("End");
		expect(mount.store.getSnapshot().hover?.index).toBe(10);

		setXDomain(mount, [2.4, 5.6]);
		frames.settle();

		expect(mount.store.getSnapshot().hover).toBeNull();
		mount.engine.handleKeyDown("ArrowLeft");
		expect(mount.store.getSnapshot().hover?.index).toBe(5);
	});

	test("a zoom that glides back over the active row shows it again", () => {
		const frames = installFrameClock();
		const mount = mountLine({ animate: true });
		frames.settle();
		mount.engine.handleKeyDown("End");
		setXDomain(mount, [3, 6]);
		frames.settle();
		expect(mount.store.getSnapshot().hover).toBeNull();

		setXDomain(mount, [0, 10]);
		frames.settle();

		expect(mount.store.getSnapshot().hover?.index).toBe(10);
	});

	test("a zoom that snaps off screen shows the active row again", () => {
		const frames = installFrameClock();
		const mount = mountLine({ animate: true });
		frames.settle();
		mount.engine.handleKeyDown("End");
		setXDomain(mount, [3, 6]);
		frames.settle();
		setXDomain(mount, [0, 10]);
		frames.step();

		mount.engine.setOnScreen(false);
		mount.engine.setOnScreen(true);
		frames.settle();

		expect(mount.store.getSnapshot().hover?.index).toBe(10);
	});

	test("a row that a zoom shows again is no keyboard step", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		frames.settle();
		mount.engine.handleKeyDown("End");
		expect(mount.store.getSnapshot().hover?.viaKeyboard).toBe(true);

		setXDomain(mount, [3, 6]);
		frames.settle();
		setXDomain(mount, [0, 10]);
		frames.settle();

		// Why: the announcer reads only a keyboard step.
		expect(mount.store.getSnapshot().hover).toMatchObject({ index: 10, viaKeyboard: false });
	});

	test("a pointer leave clears a controlled row that a zoom clipped", () => {
		const frames = installFrameClock();
		const mount = mountLine();
		const changes: (number | null)[] = [];
		mount.engine.setCallbacks({
			onDatumActivate: null,
			onActiveIndexChange: (index) => changes.push(index),
		});
		mount.engine.setControlledActiveIndex(10);
		setXDomain(mount, [3, 6]);
		frames.settle();

		mount.engine.handlePointerLeave();

		expect(changes).toEqual([null]);
	});

	test("the keys stay inside the old domain while it glides back to the data", () => {
		const frames = installFrameClock();
		const mount = mountLine({ animate: true });
		setXDomain(mount, [4.4, 5.6]);
		frames.settle();

		mount.store.registerXAxis({ tickFormat: undefined, tickCount: undefined, domain: undefined });
		frames.step();

		// Why: one frame of the glide still clips the rows at 0 and at 10.
		mount.engine.handleKeyDown("Home");
		expect(mount.store.getSnapshot().hover?.index).toBeGreaterThan(0);
		frames.settle();
		mount.engine.handleKeyDown("Home");
		expect(mount.store.getSnapshot().hover?.index).toBe(0);
	});

	test("an x reference line on a point scale throws when it registers after the mount", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [
				{ x: "a", a: 1 },
				{ x: "b", a: 2 },
			],
			options: { xScale: "point" },
		});
		frames.settle();

		mount.store.registerReferenceLine("zero", { x: 0, label: undefined, color: undefined });

		expect(() => frames.settle()).toThrow(/need a linear or time x scale/);
	});

	test.each([
		{ scale: "linear", start: 0, far: 1_000_000 },
		// Why a year of epoch milliseconds: the journey is 3e10 times the 1ms target span.
		{ scale: "time", start: Date.UTC(2026, 0, 1), far: Date.UTC(2026, 0, 1) + 366 * 86_400_000 },
	] as const)(
		"a deep $scale zoom ends at its target with no jump in the last frame",
		({ scale, start, far }) => {
			const frames = installFrameClock();
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				series: [makeSeries("a", "line")],
				rows: [start, start + 1, far].map((x) => ({ x: scale === "time" ? new Date(x) : x, a: 1 })),
				options: { xScale: scale, animate: true },
				size: { width: 400, height: 200 },
			});
			frames.settle();

			setXDomain(mount, [start, start + 1]);
			let previous = vertexXs(mount)[1] ?? 0;
			let largest = 0;
			while (frames.pending()) {
				frames.step();
				const now = vertexXs(mount)[1] ?? 0;
				largest = Math.max(largest, Math.abs(now - previous));
				previous = now;
			}

			expect(previous).toBe(392);
			// Why 100px: a chase that stops short of a domain a million times smaller
			// snaps the point across the 384px plot in one frame; an eased chase moves
			// it about 21px at most.
			expect(largest).toBeLessThan(100);
		},
	);

	test("removing a domain that was set before the first data restores the data extent", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [0, 2, 4, 6].map((x) => ({ x, a: x })),
			options: { xScale: "linear", animate: false },
			xDomain: [2, 4],
			size: { width: 400, height: 200 },
		});
		frames.settle();
		mount.store.registerXAxis({ tickFormat: undefined, tickCount: undefined, domain: undefined });
		frames.settle();

		const xs = vertexXs(mount);
		expect([xs[0], xs.at(-1)]).toEqual([8, 392]);
	});

	test("a row just past a fixed maximum paints no spike in the last column", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [
				...Array.from({ length: 1001 }, (_, index) => ({ x: index / 1000, a: 0 })),
				{ x: 1.001, a: 100 },
			],
			options: { xScale: "linear" },
			yDomain: [0, 100],
			size: { width: 100, height: 200 },
		});
		setXDomain(mount, [0, 1]);
		frames.settle();

		// Why the bottom: every row inside the domain is 0; only the clipped row is 100.
		const ys = [...(paintedPaths(mount)[0] ?? "").matchAll(/[ML]\s*[-\d.e]+[ ,]([-\d.e]+)/g)].map(
			(match) => Number(match[1]),
		);
		expect(ys.length).toBeGreaterThan(0);
		expect(Math.min(...ys)).toBe(Math.max(...ys));
	});

	test("a fixed minimum stays put when the data ends at or before it", () => {
		const frames = installFrameClock();
		const mount = mountLine({ rows: [-0.25, 0, 0.25].map((x) => ({ x, a: 1 })) });
		mount.store.registerXAxis({
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0.25, "auto"],
		});
		frames.settle();

		mount.engine.handleKeyDown("Home");
		expect(mount.store.getSnapshot().hover?.index).toBe(2);
	});

	test("a new x domain glides to its target", () => {
		const frames = installFrameClock();
		const mount = mountLine({ animate: true });
		frames.settle();
		const reference = mountLine();
		setXDomain(reference, [0, 5]);
		frames.settle();
		const target = vertexXs(reference)[5];

		setXDomain(mount, [0, 5]);
		frames.step();
		expect(vertexXs(mount)[5]).not.toBeCloseTo(target ?? 0, 1);
		expect(frames.settle()).toBeGreaterThan(1);
		expect(vertexXs(mount)[5]).toBeCloseTo(target ?? 0, 3);
	});

	test("a fixed end paints with no data, and follows a new domain", () => {
		const frames = installFrameClock();
		const mount = mountLine({ rows: [] });
		mount.store.registerXAxis({
			tickFormat: undefined,
			tickCount: undefined,
			domain: [100, "auto"],
		});
		mount.store.registerReferenceLine("start", { x: 100, label: "Start", color: undefined });
		frames.settle();
		const texts = (): string[] =>
			[...mount.elements.plot.querySelectorAll("svg text")].map((text) => text.textContent ?? "");
		expect(texts()).toContain("Start");

		setXDomain(mount, [200, 300]);
		frames.settle();

		expect(texts()).not.toContain("Start");
		expect(texts()).toContain("300");
	});

	test("a row just past a fixed end takes no value label from the last row inside", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [
				{ x: 0, a: 99 },
				{ x: 10, a: 111 },
				{ x: 10.001, a: 999 },
			],
			options: { xScale: "linear", animate: false },
			xDomain: [0, 10],
			size: { width: 400, height: 200 },
		});
		mount.store.registerValueLabels("a", {
			dataKey: "a",
			format: String,
			paint: paintValueLabels,
			headroom: VALUE_LABEL_HEADROOM,
		});
		frames.settle();

		const texts = [...mount.elements.plot.querySelectorAll("svg text")].map(
			(text) => text.textContent,
		);
		expect(texts).toContain("111");
		expect(texts).not.toContain("999");
	});

	test("duplicate rows past the domain leave the monotone curve as it is", () => {
		const draw = (points: readonly (readonly [number, number])[]): string | undefined => {
			const frames = installFrameClock();
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				series: [makeSeries("a", "line", { curve: "monotone" })],
				rows: points.map(([x, a]) => ({ x, a })),
				options: { xScale: "linear", animate: false },
				xDomain: [1, 9],
				size: { width: 400, height: 200 },
			});
			frames.settle();
			return paintedPaths(mount)[0];
		};
		const single = draw([
			[-1, 10],
			[0, 0],
			[10, 10],
			[11, 0],
		]);
		expect(single).toMatch(/C/);
		expect(
			draw([
				[-1, 10],
				[0, 0],
				[0, 0],
				[10, 10],
				[10, 10],
				[11, 0],
			]),
		).toBe(single);
		// Why: two heights at one x are two points, and the curve reads both.
		expect(
			draw([
				[0, 5],
				[0, 0],
				[10, 10],
			]),
		).toMatch(/C/);
	});
});

describe("ChartEngine sparkline", () => {
	/** The `[x, y]` of each `M` or `L` vertex of a painted path. */
	const vertices = (path: string | undefined): Array<[number, number]> =>
		[...(path ?? "").matchAll(/[ML]\s*([-\d.e]+)[ ,]([-\d.e]+)/g)].map((match) => [
			Number(match[1]),
			Number(match[2]),
		]);
	/** The paths that draw a marker: a fill traced with arcs. */
	const markerPaths = (mount: Pick<Mounted, "elements">): string[] =>
		paintedPaths(mount).filter((path) => path.includes("A"));
	const texts = (mount: Pick<Mounted, "elements">): string[] =>
		[...mount.elements.plot.querySelectorAll("svg text")].map((text) => text.textContent ?? "");

	test("a reference line above the data widens the y domain, so it paints", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [20, 60].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 400, height: 200 },
		});
		mount.store.registerReferenceLine("limit", {
			y: 100,
			label: "Limit",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		expect(texts(mount)).toContain("Limit");
	});

	test("a reference line below a bar chart's data widens the domain under zero", () => {
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "bar")],
			rows: [20, 60].map((a, x) => ({ x: String(x), a })),
			options: { xScale: "band", animate: false },
			size: { width: 400, height: 200 },
		});
		mount.store.registerReferenceLine("floor", {
			y: -40,
			label: "Floor",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		expect(texts(mount)).toContain("Floor");
	});

	test("a right-axis reference line above the data stays inside the aligned right domain", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("left", "line"), makeSeries("right", "line", { yAxis: "right" })],
			rows: [
				{ x: 0, left: 0, right: 0 },
				{ x: 1, left: 10, right: 1300 },
			],
			options: { animate: false },
			yDomain: ["auto", "auto"],
			rightYDomain: ["auto", "auto"],
			size: { width: 400, height: 200 },
		});
		mount.store.registerReferenceLine("cap", {
			y: 2000,
			label: "Cap",
			color: undefined,
			yAxis: "right",
		});
		mount.engine.commitNow();

		expect(texts(mount)).toContain("Cap");
	});

	test("a reference line that is not finite leaves the domain to the data", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [100, 150].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 100, height: 24 },
		});
		mount.store.registerReferenceLine("broken", {
			y: Number.NaN,
			label: undefined,
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		// Why: a `NaN` end would place every vertex at `NaN` and paint nothing.
		expect(vertices(paintedPaths(mount)[0]).every(([x, y]) => Number.isFinite(x + y))).toBe(true);
		expect(vertices(paintedPaths(mount)[0])).toHaveLength(2);
	});

	test("a chart with no rows keeps each reference line in its range", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [],
			options: { animate: false },
			size: { width: 400, height: 200 },
		});
		for (const [id, y] of [
			["Half", 0.5],
			["Limit", 100],
		] as const) {
			mount.store.registerReferenceLine(id, { y, label: id, color: undefined, yAxis: "left" });
		}
		mount.engine.commitNow();

		expect(texts(mount)).toEqual(expect.arrayContaining(["Half", "Limit"]));
	});

	test("markers=last on a negative band of a stack marks the far end of the band", () => {
		const mount = mountEngine({
			kind: "area",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "area", { markers: "last" })],
			rows: [-1, -10].map((a, x) => ({ x, a })),
			options: { animate: false, stacked: true },
			size: { width: 100, height: 24 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [-10, 0],
		});
		mount.engine.commitNow();

		// Why this y: the plot runs from 5 to 19 inside the marker's reach, and
		// -10 is the bottom of a domain from -10 to 0. The arc starts at the center's y.
		const [start] = vertices(markerPaths(mount)[0]);
		expect(start?.[1]).toBeCloseTo(19, 1);
	});

	test("an empty chart keeps a fixed minimum below its maximum and leaves out a reference under it", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [],
			options: { animate: false },
			yDomain: [100, "auto"],
			size: { width: 400, height: 200 },
		});
		mount.store.registerReferenceLine("limit", {
			y: 20,
			label: "Limit",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		expect(texts(mount)).not.toContain("Limit");
		const ticks = texts(mount).map((text) => Number(text.replaceAll(",", "")));
		expect(ticks.length).toBeGreaterThan(0);
		expect(Math.min(...ticks)).toBe(100);
	});

	test("an end dot past a fixed maximum does not paint", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: "last" })],
			rows: [140, 140].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 100, height: 24 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 100],
		});
		mount.engine.commitNow();

		expect(markerPaths(mount)).toEqual([]);
	});

	test("markers={true} on a dense line takes no room, so a short chart keeps its line", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: true, shape: "star" })],
			rows: Array.from({ length: 30 }, (_, x) => ({ x, a: x })),
			options: { animate: false },
			size: { width: 100, height: 14 },
		});
		mount.engine.commitNow();

		// Why 1: the stroke's half width is the only inset, so the line starts at x = 1.
		expect(vertices(paintedPaths(mount)[0])[0]?.[0]).toBe(1);
	});

	test("a hidden YAxis fixes the domain and draws no labels and no gutter", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [100, 150].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 100, height: 24 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 200],
		});
		mount.engine.commitNow();

		// Why these numbers: no gutter and no padding past half the 2px stroke
		// leave a plot from (1, 1) to (99, 23), so 100 of 200 sits at its middle,
		// y = 12, and 150 a quarter of the way down, y = 6.5.
		expect(vertices(paintedPaths(mount)[0])).toEqual([
			[1, 12],
			[99, 6.5],
		]);
		expect(texts(mount)).toEqual([]);
	});

	test("a drawn YAxis keeps its gutter and its padding", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [100, 150].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [0, 200],
			size: { width: 100, height: 100 },
		});
		mount.engine.commitNow();

		const [first] = vertices(paintedPaths(mount)[0]);
		expect(first?.[0]).toBeGreaterThan(8);
		expect(texts(mount)).toContain("200");
	});

	test.each([
		{ name: "a line", mark: "line" as const, rowCount: 40 },
		{ name: "a decimated line", mark: "line" as const, rowCount: 2000 },
		{ name: "an area", mark: "area" as const, rowCount: 40 },
	])(
		'$name with markers="last" marks its last value at any density, and no other row',
		({ mark, rowCount }) => {
			const rows = Array.from({ length: rowCount }, (_, x) => ({
				x,
				a: x === rowCount - 1 ? null : x + 1,
			}));
			const mount = mountEngine({
				kind: mark,
				backend: createSvgBackend,
				interactive: false,
				series: [makeSeries("a", mark, { markers: "last" })],
				rows,
				options: { animate: false },
				size: { width: 100, height: 24 },
			});
			mount.store.registerYAxis("left", {
				hidden: true,
				tickFormat: undefined,
				tickCount: undefined,
				domain: [0, rowCount],
			});
			mount.engine.commitNow();

			// Why two paths: the dot's fill and its ring, at one row.
			const markers = markerPaths(mount);
			expect(markers).toHaveLength(2);
			// Why this x: the plot runs from 5 to 95, inside the marker's 4px
			// radius and half its 2px ring. The last row has no value, so the dot
			// sits one row step left of 95, and its arc starts 4px right of it.
			const [start] = vertices(markers[0]);
			expect(start?.[0]).toBeCloseTo(95 - 90 / (rowCount - 1) + 4, 1);
		},
	);

	test.each([
		{ name: 'markers="last"', markers: "last" as const },
		{ name: "markers={true}", markers: true },
	])("$name on a chart with a y axis keeps the end dot whole", ({ markers }) => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers })],
			rows: [20, 60].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [0, 100],
			size: { width: 200, height: 100 },
		});
		mount.engine.commitNow();

		// Why the ring's own clip: the line paints under a tighter clip. The ring's
		// arc starts at the dot's right edge, and its 2px stroke reaches 1px past it.
		// The plot ends at 192, so the last dot's arc starts at 196.
		const ring = [...mount.elements.plot.querySelectorAll("svg path")].findLast((path) =>
			path.getAttribute("d")?.includes("A"),
		);
		const clipID = ring?.getAttribute("clip-path")?.match(/#([^)]+)/)?.[1] ?? "";
		const clip = mount.elements.plot.querySelector(`[id="${clipID}"] rect`);
		const clipRight = Number(clip?.getAttribute("x")) + Number(clip?.getAttribute("width"));
		// Why the largest x: `markers={true}` traces every dot in one path.
		const right = Math.max(...vertices(ring?.getAttribute("d") ?? undefined).map(([x]) => x));
		expect(right).toBe(196);
		expect(clipRight).toBeGreaterThanOrEqual(right + 1);
	});

	test.each([
		{ markers: true, value: 104 },
		{ markers: true, value: 100.5 },
		{ markers: true, value: -1 },
		{ markers: "last" as const, value: 100.5 },
		{ markers: "last" as const, value: -1 },
	])(
		"markers=$markers paints no dot for $value past a fixed [0, 100] on a chart with a y axis",
		({ markers, value }) => {
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				interactive: false,
				series: [makeSeries("a", "line", { markers })],
				rows: [value, value].map((a, x) => ({ x, a })),
				options: { animate: false },
				yDomain: [0, 100],
				size: { width: 200, height: 100 },
			});
			mount.engine.commitNow();

			expect(markerPaths(mount)).toEqual([]);
		},
	);

	test("markers={true} on a time axis marks a row at the domain end", () => {
		const t = Date.UTC(2026, 11, 10);
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: true, shape: "star" })],
			rows: [
				{ x: t, a: 30 },
				{ x: t + 10_000, a: 60 },
			],
			options: { animate: false, xScale: "time" },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 100],
		});
		mount.engine.commitNow();

		// Why the moves: the star fill after the line traces each dot from its own move.
		expect(paintedPaths(mount)[1]?.match(/M/g)).toHaveLength(2);
	});

	test('markers="last" marks a value at the end of a large fixed domain', () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: "last", shape: "plus" })],
			rows: [1e9, 1e9 + 1].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [1e9, 1e9 + 1],
		});
		mount.engine.commitNow();

		// Why more than one: the line paints, and the plus paints after it.
		expect(paintedPaths(mount).length).toBeGreaterThan(1);
	});

	test.each([
		{ hidden: true, domain: ["auto", 100] as YDomain, values: [110, 120] },
		{ hidden: false, domain: ["auto", 100] as YDomain, values: [110, 120] },
		{ hidden: true, domain: [100, "auto"] as YDomain, values: [80, 90] },
		{ hidden: false, domain: [100, "auto"] as YDomain, values: [80, 90] },
	])(
		"a YAxis with hidden=$hidden and domain=$domain over $values paints no last dot",
		({ hidden, domain, values }) => {
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				interactive: false,
				series: [makeSeries("a", "line", { markers: "last" })],
				rows: values.map((a, x) => ({ x, a })),
				options: { animate: false },
				size: { width: 200, height: 100 },
			});
			mount.store.registerYAxis("left", {
				hidden,
				tickFormat: undefined,
				tickCount: undefined,
				domain,
			});
			mount.engine.commitNow();

			// Why: the free end met the fixed end, so every value projected to the middle.
			expect(markerPaths(mount)).toEqual([]);
		},
	);

	test.each([
		{ domain: ["auto", 1e16] as YDomain, values: [1e16 + 20, 1e16 + 40], edge: 5 },
		{ domain: [1e16, "auto"] as YDomain, values: [1e16 - 20, 1e16 - 40], edge: 95 },
	])(
		"a YAxis with domain=$domain keeps a value past its large fixed end at the edge",
		({ domain, values, edge }) => {
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				interactive: false,
				series: [makeSeries("a", "line", { markers: "last" })],
				rows: values.map((a, x) => ({ x, a })),
				options: { animate: false },
				size: { width: 200, height: 100 },
			});
			mount.store.registerYAxis("left", {
				hidden: true,
				tickFormat: undefined,
				tickCount: undefined,
				domain,
			});
			mount.engine.commitNow();

			// Why the edge, not mid-plot: 20 past 1e16 is far under a pixel, so the
			// dot draws at the limit. A collapsed domain drew it at y = 50.
			expect(markerPaths(mount)).toHaveLength(2);
			for (const path of markerPaths(mount)) {
				expect(vertices(path)[0]?.[1]).toBeCloseTo(edge, 0);
			}
		},
	);

	test("the active dot hides for a value past a fixed end, so it stays inside the chart", async () => {
		const mount = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line")],
			rows: [80, 90].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [100, "auto"],
			size: { width: 200, height: 100 },
		});
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("none");
		});
	});

	test("the active point of a 2D scatter plot hides for a value past a fixed end", async () => {
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows: [80, 90].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [100, "auto"],
			size: { width: 200, height: 100 },
		});
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("none");
		});
	});

	test('a YAxis with domain={["auto", 1e-9]} paints no dot for values above the cap', () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: "last" })],
			rows: [2e-9, 3e-9].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: ["auto", 1e-9],
		});
		mount.engine.commitNow();

		expect(markerPaths(mount)).toEqual([]);
	});

	test("an empty chart with a flat fixed y domain paints only the reference line at its value", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [],
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 0],
		});
		for (const y of [0, 100]) {
			mount.store.registerReferenceLine(`limit-${y}`, {
				y,
				label: `Limit ${y}`,
				color: undefined,
				yAxis: "left",
			});
		}
		mount.engine.commitNow();

		expect(texts(mount)).toEqual(["Limit 0"]);
	});

	test('an empty chart with domain={[1.1, "auto"]} keeps a tick and a gridline while it waits for data', () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [],
			options: { animate: false },
			yDomain: [1.1, "auto"],
			size: { width: 400, height: 200 },
		});
		mount.store.registerGrid(undefined);
		mount.engine.commitNow();

		// Why: an empty chart labels whole numbers, and a domain of 1.1 to 1.65 holds none.
		expect(texts(mount)).toContain("2");
	});

	test("a chart too short to draw its y axis settles a new y domain as fast as a tall chart", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [
				{ x: 10, a: 10 },
				{ x: 20, a: 20 },
			],
			options: { animate: true },
			yDomain: [10, 20],
			xDomain: [10, 20],
			size: { width: 400, height: 32 },
		});
		frames.settle();
		setYDomain(mount, [0, 20]);

		// Why the bound: a plot with no height has no pixel to settle on, and the
		// chase ran for thousands of frames.
		expect(frames.settle()).toBeLessThan(100);
	});

	test("the active point of a scatter plot with hidden axes shows where the point paints in the padding", async () => {
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows: [50, 100.5, 50].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 200 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 100],
		});
		mount.engine.commitNow();
		mount.engine.handlePointerMove(100, 7);
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("");
		});
	});

	test("the active dot on a time axis shows at the last row when its x rounds past the plot edge", async () => {
		const mount = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line", { markers: "last" })],
			rows: [
				{ x: 1760000000000, a: 10 },
				{ x: 1760000000001, a: 12 },
			],
			options: { animate: false, xScale: "time" },
			size: { width: 200.046875, height: 100 },
		});
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("");
		});
	});

	test("a scatter point that a pointer hits mid-glide hides once the glide moves it off the plot", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows: [80, 90].map((a, x) => ({ x, a })),
			options: { animate: true },
			yDomain: [80, 90],
			size: { width: 200, height: 100 },
		});
		frames.settle();
		setYDomain(mount, [100, "auto"]);
		frames.step();
		mount.engine.handleKeyDown("End");
		frames.step();
		const [dot] = hoverOf(mount).markers.children;
		if (dot == null) {
			throw new Error("expected the active dot of the last point");
		}
		const pixel = dotPosition(dot);
		mount.engine.handlePointerMove(pixel.x, pixel.y);
		frames.settle();

		expect(dot instanceof HTMLElement && dot.style.display).toBe("none");
	});

	test("a zoom paints no exiting y label within a line of a held one", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			series: [makeSeries("a", "line")],
			rows: [110, 120].map((a, x) => ({ x, a })),
			options: { animate: true },
			yDomain: ["auto", 100],
			size: { width: 200, height: 100 },
		});
		frames.settle();
		mount.engine.setRows([0, 120].map((a, x) => ({ x, a })));
		mount.engine.flushIngest();
		for (let frame = 0; frame < 30; frame++) {
			frames.step();
			const ys = [...mount.elements.plot.querySelectorAll("svg text")]
				.map((text) => Number(text.getAttribute("y")))
				.toSorted((a, b) => a - b);
			for (let index = 1; index < ys.length; index++) {
				expect((ys[index] ?? 0) - (ys[index - 1] ?? 0)).toBeGreaterThanOrEqual(11);
			}
		}
	});

	test.each([
		{ domain: [Number.MAX_VALUE, "auto"] as YDomain, values: [1.7976931348623155e308, 0] },
		{ domain: ["auto", -Number.MAX_VALUE] as YDomain, values: [-1.7976931348623155e308, 0] },
	])(
		"a YAxis with domain=$domain keeps data past its fixed end off the middle",
		({ domain, values }) => {
			const mount = mountEngine({
				kind: "line",
				backend: createSvgBackend,
				interactive: false,
				series: [makeSeries("a", "line", { markers: "last" })],
				rows: values.map((a, x) => ({ x, a })),
				options: { animate: false },
				size: { width: 200, height: 100 },
			});
			mount.store.registerYAxis("left", {
				hidden: true,
				tickFormat: undefined,
				tickCount: undefined,
				domain,
			});
			mount.engine.commitNow();

			for (const [, y] of vertices(paintedPaths(mount)[0])) {
				expect(Math.abs(y - 50)).toBeGreaterThan(30);
			}
			expect(markerPaths(mount)).toEqual([]);
		},
	);

	test("a zoom on horizontal bars paints no exiting value label on top of a held one", () => {
		const frames = installFrameClock();
		const mount = mountEngine({
			kind: "bar",
			backend: createSvgBackend,
			series: [makeSeries("a", "bar")],
			rows: [1, 2].map((a, x) => ({ x: String(x), a })),
			options: { animate: true, xScale: "band", orientation: "horizontal" },
			yDomain: ["auto", 0],
			size: { width: 200, height: 100 },
		});
		frames.settle();
		mount.engine.setRows([-1000, 2].map((a, x) => ({ x: String(x), a })));
		mount.engine.flushIngest();
		for (let frame = 0; frame < 30; frame++) {
			frames.step();
			const labels = [...mount.elements.plot.querySelectorAll("svg text")].filter(
				(text) =>
					text.getAttribute("y") ===
					mount.elements.plot.querySelector("svg text")?.getAttribute("y"),
			);
			const xs = labels.map((text) => Number(text.getAttribute("x"))).toSorted((a, b) => a - b);
			for (let index = 1; index < xs.length; index++) {
				expect((xs[index] ?? 0) - (xs[index - 1] ?? 0)).toBeGreaterThan(4);
			}
		}
	});

	test("a YAxis domain at an extreme end paints no NaN and never recurses", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [0, -Number.MAX_VALUE].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: ["auto", -Number.MAX_VALUE],
		});
		mount.store.registerReferenceLine("floor", {
			y: -Number.MAX_VALUE,
			label: "Floor",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();
		// Why no label check: a domain one step wide at the largest number cannot project within a pixel.
		expect(paintedPaths(mount).join("")).not.toContain("NaN");

		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [Number.MIN_VALUE, "auto"],
		});
		mount.engine.setRows([0, Number.MIN_VALUE].map((a, x) => ({ x, a })));
		mount.engine.flushIngest();
		expect(() => mount.engine.commitNow()).not.toThrow();
	});

	test("a reference line past a wide fixed end does not paint", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [1e16 + 20, 1e16 + 40].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: ["auto", 1e16],
		});
		mount.store.registerReferenceLine("outside", {
			y: 1e16 + 1e7,
			label: "Outside",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		expect(texts(mount)).toEqual([]);
	});

	test("the active point of a 2D scatter plot shows at a time endpoint that rounds past the plot edge", async () => {
		const mount = mountEngine({
			kind: "scatter",
			series: [makeSeries("a", "scatter")],
			rows: [
				{ x: 1760000000000, a: 10 },
				{ x: 1760000000001, a: 12 },
			],
			options: { animate: false, xScale: "time" },
			size: { width: 200.046875, height: 100 },
		});
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("");
		});
	});

	test('a constant series with domain={[7, "auto"]} keeps the niced maximum of main', () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [7, 7].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [7, "auto"],
			size: { width: 200, height: 200 },
		});
		mount.engine.commitNow();

		expect(texts(mount)).toContain("12");
	});

	test("a reference line at a fixed end that rounds off its value still paints", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [0, 0.1].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [0, 0.3],
		});
		mount.store.registerReferenceLine("limit", {
			y: 0.1 + 0.2,
			label: "Limit",
			color: undefined,
			yAxis: "left",
		});
		mount.engine.commitNow();

		expect(texts(mount)).toEqual(["Limit"]);
	});

	test('a YAxis with domain={[1.7e308, "auto"]} keeps a value below its minimum off the plot', () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line", { markers: "last" })],
			rows: [0, 0.75 * Number.MAX_VALUE].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [1.7e308, "auto"],
		});
		mount.engine.commitNow();

		expect(markerPaths(mount)).toEqual([]);
	});

	test("the active dot hides for a value well past a narrow domain around a large number", async () => {
		const mount = mountEngine({
			kind: "line",
			series: [makeSeries("a", "line")],
			rows: [1e16, 1e16 + 6].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [1e16, 1e16 + 4],
			size: { width: 200, height: 100 },
		});
		mount.engine.handleKeyDown("End");
		await vi.waitFor(() => {
			const [dot] = hoverOf(mount).markers.children;
			expect(dot instanceof HTMLElement && dot.style.transform).toMatch(/^translate\(/);
			expect(dot instanceof HTMLElement && dot.style.display).toBe("none");
		});
	});

	test("a YAxis with both ends fixed to one value keeps them, so a flat line stays mid-plot", () => {
		const mount = mountEngine({
			kind: "line",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "line")],
			rows: [100, 100].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 200, height: 100 },
		});
		mount.store.registerYAxis("left", {
			hidden: true,
			tickFormat: undefined,
			tickCount: undefined,
			domain: [100, 100],
		});
		mount.engine.commitNow();

		expect(vertices(paintedPaths(mount)[0])[0]?.[1]).toBeCloseTo(50, 0);
	});

	test("a scatter plot with a y axis clips its points to the plot", () => {
		const mount = mountEngine({
			kind: "scatter",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "scatter")],
			rows: [0, 10].map((a, x) => ({ x, a })),
			options: { animate: false },
			yDomain: [0, 10],
			size: { width: 200, height: 100 },
		});
		mount.engine.commitNow();

		// Why 8: a framed plot starts below its 8px padding, and a scatter clip has no inset.
		const clip = mount.elements.plot.querySelector("clipPath rect");
		expect(clip?.getAttribute("y")).toBe("8");
	});

	test("a scatter plot with no axis clips its marks to the whole surface, so an edge point stays whole", () => {
		const mount = mountEngine({
			kind: "scatter",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "scatter")],
			rows: [0, 10].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 100, height: 24 },
		});
		mount.engine.commitNow();

		const clip = mount.elements.plot.querySelector("clipPath rect");
		expect(clip?.getAttribute("x")).toBe("0");
		expect(clip?.getAttribute("y")).toBe("0");
	});

	test("small points take only their own room, so a short scatter plot keeps its marks", () => {
		const mount = mountEngine({
			kind: "scatter",
			backend: createSvgBackend,
			interactive: false,
			series: [makeSeries("a", "scatter", { size: "sm" })],
			rows: [0, 10].map((a, x) => ({ x, a })),
			options: { animate: false },
			size: { width: 100, height: 10 },
		});
		mount.engine.commitNow();

		// Why the path: the full 5px inset on each edge leaves a 10px plot no height to paint in.
		expect(paintedPaths(mount).join("")).not.toBe("");
	});
});
