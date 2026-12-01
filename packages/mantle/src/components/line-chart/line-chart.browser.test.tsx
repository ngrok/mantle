"use client";

import { render, waitFor } from "@testing-library/react";
import { CanvasLineChartRoot } from "../../test-utils/canvas-chart-roots.js";
import { findChartCanvas } from "../../test-utils/find-chart-canvas.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import * as LineChart from "./line-chart-parts.js";

/**
 * Real-browser geometry tests for the three series props whose entire effect is
 * canvas ink: `connectNulls`, `curve`, and `markers`. happy-dom's
 * `getContext("2d")` is null, so the renderer never runs there and unit tests
 * can only observe the tooltip's text; the path shape is only assertable
 * against real pixels.
 *
 * Chart tokens and the chart's structural layout are inlined instead of
 * importing the mantle stylesheet so the test stays hermetic (mirrors
 * bar-chart.browser.test.tsx).
 */
const STYLE = `
:root {
	--color-chart-blue: #3e6ff4;
	--color-chart-neutral: #737373;
	--border-color-card-muted: #e5e5e5;
	--border-color-card: #d4d4d4;
	--text-color-muted: #717171;
	--color-neutral-500: #737373;
	--background-color-card: #ffffff;
	--background-color-popover: #ffffff;
	--border-color-popover: #d4d4d4;
}
.sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip: rect(0, 0, 0, 0);
}
[data-slot="line-chart"] {
	display: flex;
	flex-direction: column;
	width: 100%;
	height: 100%;
}
[data-slot="line-chart-plot"] {
	position: relative;
	flex: 1;
	min-height: 0;
	width: 100%;
}
[data-slot="line-chart-plot"] > canvas,
[data-slot="line-chart-plot"] > [tabindex] {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
}
`;

let styleElement: HTMLStyleElement;

beforeAll(() => {
	styleElement = document.createElement("style");
	styleElement.textContent = STYLE;
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

/** Per-device-column ink statistics for the series stroke. */
type ColumnInk = {
	/** How many pixels in the column carry the series color. */
	count: number;
	/** The stroke's vertical center in the column, `NaN` when the column is empty. */
	meanY: number;
};

/**
 * Scan the painted canvas column by column for chart-1 (#3e6ff4) ink. Reading
 * back through a second getContext("2d") returns the same live context the
 * engine paints with. Working in device columns keeps every assertion below
 * independent of devicePixelRatio and of the plot's axis padding.
 */
const scanInk = (canvas: HTMLCanvasElement): ColumnInk[] => {
	const context = canvas.getContext("2d");
	if (context == null || canvas.width === 0 || canvas.height === 0) {
		return [];
	}
	const image = context.getImageData(0, 0, canvas.width, canvas.height);
	const columns: ColumnInk[] = [];
	for (let x = 0; x < canvas.width; x++) {
		let count = 0;
		let sumY = 0;
		for (let y = 0; y < canvas.height; y++) {
			const offset = (y * canvas.width + x) * 4;
			const red = image.data[offset] ?? 0;
			const blue = image.data[offset + 2] ?? 0;
			const alpha = image.data[offset + 3] ?? 0;
			// chart-1 is blue-dominant; grid lines, axis text and the surface ring
			// around markers are all neutral, so they never match.
			if (alpha > 200 && blue > 200 && blue > red + 80) {
				count += 1;
				sumY += y;
			}
		}
		columns.push({ count, meanY: count === 0 ? Number.NaN : sumY / count });
	}
	return columns;
};

const totalInk = (columns: ColumnInk[]): number =>
	columns.reduce((sum, column) => sum + column.count, 0);

/** The first and last device columns carrying series ink. */
const inkSpan = (columns: ColumnInk[]): { first: number; last: number } => {
	let first = -1;
	let last = -1;
	for (let x = 0; x < columns.length; x++) {
		if ((columns[x]?.count ?? 0) > 0) {
			if (first < 0) {
				first = x;
			}
			last = x;
		}
	}
	return { first, last };
};

/**
 * The widest run of ink-free columns strictly inside the painted span (the
 * signature of a broken path). A continuous stroke leaves none.
 */
const widestInteriorGap = (columns: ColumnInk[]): number => {
	const { first, last } = inkSpan(columns);
	if (first < 0) {
		return 0;
	}
	let widest = 0;
	let run = 0;
	for (let x = first; x <= last; x++) {
		if ((columns[x]?.count ?? 0) === 0) {
			run += 1;
			widest = Math.max(widest, run);
		} else {
			run = 0;
		}
	}
	return widest;
};

/** The stroke's vertical center at a fraction across the painted span. */
const strokeYAt = (columns: ColumnInk[], fraction: number): number => {
	const { first, last } = inkSpan(columns);
	if (first < 0) {
		throw new Error("expected the series stroke to paint");
	}
	const x = Math.round(first + (last - first) * fraction);
	const meanY = columns[x]?.meanY ?? Number.NaN;
	if (Number.isNaN(meanY)) {
		throw new Error(`expected stroke ink at ${Math.round(fraction * 100)}% across the span`);
	}
	return meanY;
};

const gappy = [
	{ attempt: 0, latency: 120 },
	{ attempt: 1, latency: 132 },
	{ attempt: 2, latency: null },
	{ attempt: 3, latency: 140 },
	{ attempt: 4, latency: 150 },
];

const renderGappy = (connectNulls: boolean) =>
	render(
		<div style={{ width: 600, height: 300 }}>
			<CanvasLineChartRoot data={gappy} xKey="attempt" animate={false} aria-label="Latency">
				<LineChart.Line
					dataKey="latency"
					label="Latency"
					color="blue"
					connectNulls={connectNulls}
				/>
			</CanvasLineChartRoot>
		</div>,
	);

describe("LineChart connectNulls", () => {
	test("a mid-series null breaks the stroke by default", async () => {
		const { container } = renderGappy(false);
		const canvas = await findChartCanvas(container);
		await waitFor(() => {
			const columns = scanInk(canvas);
			expect(totalInk(columns)).toBeGreaterThan(200);
			// The null sits at the middle of five samples, so the missing segments
			// swallow roughly half the width.
			expect(widestInteriorGap(columns)).toBeGreaterThan(canvas.width * 0.2);
		});
	});

	test("connectNulls joins the stroke straight across the gap", async () => {
		const { container } = renderGappy(true);
		const canvas = await findChartCanvas(container);
		await waitFor(() => {
			const columns = scanInk(canvas);
			expect(totalInk(columns)).toBeGreaterThan(200);
			expect(widestInteriorGap(columns)).toBeLessThanOrEqual(1);
		});
	});
});

describe("LineChart curve", () => {
	const ramp = [
		{ attempt: 0, latency: 100 },
		{ attempt: 1, latency: 300 },
	];

	const renderRamp = (curve: "linear" | "step") =>
		render(
			<div style={{ width: 600, height: 300 }}>
				<CanvasLineChartRoot data={ramp} xKey="attempt" animate={false} aria-label="Latency">
					<LineChart.Line dataKey="latency" label="Latency" color="blue" curve={curve} />
				</CanvasLineChartRoot>
			</div>,
		);

	test("the default linear curve interpolates between samples", async () => {
		const { container } = renderRamp("linear");
		const canvas = await findChartCanvas(container);
		await waitFor(() => {
			expect(totalInk(scanInk(canvas))).toBeGreaterThan(100);
		});
		const columns = scanInk(canvas);
		// The value rises, so the stroke climbs (y shrinks) at every step across.
		expect(strokeYAt(columns, 0.2)).toBeGreaterThan(strokeYAt(columns, 0.4) + 5);
		expect(strokeYAt(columns, 0.4)).toBeGreaterThan(strokeYAt(columns, 0.6) + 5);
	});

	test("step holds each sample's value until the transition instead of interpolating", async () => {
		const { container } = renderRamp("step");
		const canvas = await findChartCanvas(container);
		await waitFor(() => {
			expect(totalInk(scanInk(canvas))).toBeGreaterThan(100);
		});
		const columns = scanInk(canvas);
		// Flat at the first sample's value, flat at the second's, and a real rise
		// between the two plateaus.
		expect(Math.abs(strokeYAt(columns, 0.2) - strokeYAt(columns, 0.4))).toBeLessThan(3);
		expect(Math.abs(strokeYAt(columns, 0.6) - strokeYAt(columns, 0.8))).toBeLessThan(3);
		expect(strokeYAt(columns, 0.2) - strokeYAt(columns, 0.8)).toBeGreaterThan(canvas.height * 0.3);
	});
});

describe("LineChart markers", () => {
	const samples = [
		{ attempt: 0, latency: 180 },
		{ attempt: 1, latency: 200 },
		{ attempt: 2, latency: 190 },
		{ attempt: 3, latency: 210 },
		{ attempt: 4, latency: 195 },
	];

	const renderSamples = (markers: boolean) =>
		render(
			<div style={{ width: 600, height: 300 }}>
				<CanvasLineChartRoot data={samples} xKey="attempt" animate={false} aria-label="Latency">
					<LineChart.Line dataKey="latency" label="Latency" color="blue" markers={markers} />
				</CanvasLineChartRoot>
			</div>,
		);

	test("markers thicken the stroke into dots at each sample", async () => {
		const plain = renderSamples(false);
		const dotted = renderSamples(true);
		const plainCanvas = await findChartCanvas(plain.container);
		const dottedCanvas = await findChartCanvas(dotted.container);
		const thickestColumn = (canvas: HTMLCanvasElement): number =>
			scanInk(canvas).reduce((thickest, column) => Math.max(thickest, column.count), 0);
		await waitFor(() => {
			expect(thickestColumn(plainCanvas)).toBeGreaterThan(0);
			// A marker dot's diameter dwarfs the stroke's thickness at its center.
			expect(thickestColumn(dottedCanvas)).toBeGreaterThan(thickestColumn(plainCanvas) * 1.5);
		});
	});
});

describe("LineChart.ValueLabels", () => {
	// The weekly costs of the blog chart these labels replace.
	const weeklyCosts = [
		{ week: "Apr 20", costUsd: 40.52 },
		{ week: "Apr 27", costUsd: 187.26 },
		{ week: "May 4", costUsd: 83.42 },
		{ week: "May 11", costUsd: 248.87 },
		{ week: "May 18", costUsd: 436.61 },
		{ week: "May 25", costUsd: 241.53 },
		{ week: "Jun 1", costUsd: 670.91 },
		{ week: "Jun 8", costUsd: 613.95 },
		{ week: "Jun 15", costUsd: 1_811.64 },
	];
	const usd = new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
		maximumFractionDigits: 0,
	});
	const formatUsd = (value: number) => usd.format(value);

	/** Paint the chart on its SVG surface at `width`, and return the painted texts. */
	const paintedTexts = async (width: number, labels = true): Promise<SVGTextElement[]> => {
		const { container } = render(
			<div style={{ width, height: 240 }}>
				<LineChart.Root data={weeklyCosts} xKey="week" animate={false} aria-label="Cost">
					<LineChart.XAxis />
					<LineChart.Line dataKey="costUsd" label="Cost" markers color="blue" />
					{labels && <LineChart.ValueLabels dataKey="costUsd" format={formatUsd} />}
				</LineChart.Root>
			</div>,
		);
		await waitFor(() => {
			expect(container.querySelector("svg path[d]")).not.toBeNull();
		});
		return [...container.querySelectorAll<SVGTextElement>("svg text")];
	};

	const valueTexts = (texts: SVGTextElement[]) =>
		texts.map((text) => text.textContent ?? "").filter((text) => text.startsWith("$"));

	test("a wide chart labels every point with the formatted value", async () => {
		expect(valueTexts(await paintedTexts(640))).toEqual([
			"$41",
			"$187",
			"$83",
			"$249",
			"$437",
			"$242",
			"$671",
			"$614",
			"$1,812",
		]);
	});

	test("a narrow chart keeps every other label and the last", async () => {
		expect(valueTexts(await paintedTexts(240))).toEqual(["$41", "$83", "$437", "$671", "$1,812"]);
	});

	test("the label of the highest point stays inside the surface", async () => {
		const texts = await paintedTexts(640);
		const top = texts.find((text) => text.textContent === "$1,812");
		expect(top).toBeDefined();
		// Why the box: without headroom, the top point sits at the plot's top
		// padding, and its label paints above the surface.
		expect(top?.getBBox().y).toBeGreaterThanOrEqual(0);
	});

	test("a chart without the part paints no value labels", async () => {
		const texts = await paintedTexts(640, false);
		expect(texts.length).toBeGreaterThan(0);
		expect(valueTexts(texts)).toEqual([]);
	});
});

/**
 * How many separate runs of chart-1 columns the stroke paints, left to right.
 * Why a looser test than `scanInk`: a 2px dot at one device pixel per CSS pixel
 * antialiases under its alpha bound.
 */
const inkRuns = (canvas: HTMLCanvasElement): number => {
	const context = canvas.getContext("2d");
	if (context == null) {
		return 0;
	}
	const image = context.getImageData(0, 0, canvas.width, canvas.height);
	const inked = Array.from({ length: canvas.width }, (_, x) => {
		for (let y = 0; y < canvas.height; y++) {
			const offset = (y * canvas.width + x) * 4;
			const red = image.data[offset] ?? 0;
			const blue = image.data[offset + 2] ?? 0;
			if ((image.data[offset + 3] ?? 0) > 64 && blue > red + 40) {
				return true;
			}
		}
		return false;
	});
	return inked.filter((ink, x) => ink && !inked[x - 1]).length;
};

const flat = Array.from({ length: 3 }, (_, attempt) => ({ attempt, latency: 100 }));

const renderFlat = (lineStyle: "solid" | "dashed" | "dotted") =>
	render(
		<div style={{ width: 600, height: 300 }}>
			<CanvasLineChartRoot data={flat} xKey="attempt" animate={false} aria-label="Latency">
				<LineChart.Line dataKey="latency" label="Latency" color="blue" lineStyle={lineStyle} />
			</CanvasLineChartRoot>
		</div>,
	);

describe("LineChart lineStyle", () => {
	test("a solid line paints one unbroken run", async () => {
		const { container } = renderFlat("solid");
		const canvas = await findChartCanvas(container);
		await waitFor(() => expect(inkRuns(canvas)).toBeGreaterThan(0));
		expect(inkRuns(canvas)).toBe(1);
	});

	test("a dotted line breaks into more runs than a dashed one", async () => {
		const dashed = renderFlat("dashed");
		const dashedCanvas = await findChartCanvas(dashed.container);
		await waitFor(() => expect(inkRuns(dashedCanvas)).toBeGreaterThan(0));
		const dashedRuns = inkRuns(dashedCanvas);
		dashed.unmount();
		const dotted = renderFlat("dotted");
		const dottedCanvas = await findChartCanvas(dotted.container);
		await waitFor(() => expect(inkRuns(dottedCanvas)).toBeGreaterThan(0));
		// Why these bounds: a dash repeats every 10 CSS px and a dot every 6, so a
		// line about 550px wide paints about 55 dashes and about 90 dots.
		expect(dashedRuns).toBeGreaterThan(40);
		expect(inkRuns(dottedCanvas)).toBeGreaterThan(dashedRuns * 1.4);
	});
});

describe("LineChart.XAxis", () => {
	test("the last tick label stays inside the surface", async () => {
		const { container } = render(
			<div style={{ width: 400, height: 240 }}>
				<LineChart.Root
					data={[
						{ size: 100, count: 3 },
						{ size: 1_000, count: 9 },
					]}
					xKey="size"
					xScale="linear"
					animate={false}
					aria-label="Outliers"
				>
					<LineChart.XAxis domain={[100, 1_000]} />
					<LineChart.Line dataKey="count" label="Count" color="blue" />
				</LineChart.Root>
			</div>,
		);
		await waitFor(() => {
			expect(container.querySelector("svg path[d]")).not.toBeNull();
		});
		const last = [...container.querySelectorAll<SVGTextElement>("svg text")].find(
			(text) => text.textContent === "1,000",
		);
		expect(last).toBeDefined();
		// Why the box: the tick sits 8px inside the right edge, so a centered
		// label paints half its width past the surface, about 8px. Why 1px of
		// slack: the engine places text by its advance width, and a glyph's ink
		// box can pass it by a fraction of a pixel.
		const box = last?.getBBox();
		expect((box?.x ?? Number.NaN) + (box?.width ?? Number.NaN)).toBeLessThanOrEqual(401);
	});
});
