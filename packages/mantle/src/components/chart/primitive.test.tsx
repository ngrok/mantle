import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { StrictMode, Suspense, createContext, createRef, useContext, useState } from "react";
import type { Root } from "react-dom/client";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { createIntersectionObserverStub } from "../../test-utils/mock-intersection-observer.js";
import { findTranslatedFont, translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as AreaChart from "../area-chart/area-chart-parts.js";
import * as BarChart from "../bar-chart/bar-chart-parts.js";
import * as LineChart from "../line-chart/line-chart-parts.js";
import * as ScatterPlot from "../scatter-plot/scatter-plot-parts.js";
import * as WorldMap from "../world-map/world-map-parts.js";
import { ChartStore } from "./store.js";
import { ValueTween } from "./tween.js";
import type { HoverSnapshot, SeriesMeta } from "./types.js";
import { CanvasBarChartRoot } from "../../test-utils/canvas-chart-roots.js";

const data = [
	{ month: "January", desktop: 186, mobile: 80 },
	{ month: "February", desktop: 305, mobile: 200 },
	{ month: "March", desktop: 237, mobile: 120 },
];

describe("Tooltip registration", () => {
	const formatVisits = (value: number) => `${value} visits`;
	// A fresh element per call: `rerender` with the same element object bails
	// out before Root renders, which hides a re-registration.
	const chart = (tooltipProps: ComponentProps<typeof BarChart.Tooltip>) => (
		<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
			<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			<BarChart.Tooltip {...tooltipProps} />
		</BarChart.Root>
	);

	test("a re-render with unchanged props registers the tooltip once", () => {
		const registerTooltip = vi.spyOn(ChartStore.prototype, "registerTooltip");
		const { rerender } = render(chart({}));
		expect(registerTooltip).toHaveBeenCalledTimes(1);
		rerender(chart({}));
		rerender(chart({}));
		// Every registration publishes a new snapshot to each store subscriber, so
		// an unchanged part must stay quiet.
		expect(registerTooltip).toHaveBeenCalledTimes(1);
	});

	test("a changed formatter re-registers and the readout uses it", async () => {
		const user = userEvent.setup();
		const registerTooltip = vi.spyOn(ChartStore.prototype, "registerTooltip");
		const { rerender } = render(chart({}));
		rerender(chart({ valueFormat: formatVisits }));
		expect(registerTooltip).toHaveBeenCalledTimes(2);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = document.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("186 visits");
	});

	test("a changed div prop re-registers and reaches the tooltip element", async () => {
		const user = userEvent.setup();
		const registerTooltip = vi.spyOn(ChartStore.prototype, "registerTooltip");
		const { container, rerender } = render(chart({ id: "readout-before" }));
		// The surface mounts on the first keyboard step.
		await user.tab();
		await user.keyboard("{ArrowRight}");
		rerender(chart({ id: "readout-after" }));
		// Same keys, one different value: the shallow compare must read values.
		expect(registerTooltip).toHaveBeenCalledTimes(2);
		const tooltip = container.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip).toHaveAttribute("id", "readout-after");
	});

	test("a div prop added or removed on re-render re-registers and reaches the tooltip element", async () => {
		const user = userEvent.setup();
		const registerTooltip = vi.spyOn(ChartStore.prototype, "registerTooltip");
		const { container, rerender } = render(chart({}));
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = container.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip).not.toHaveAttribute("id");
		rerender(chart({ id: "readout" }));
		// The shallow compare walks the previous object's keys, so only the key
		// count sees a key the new object adds.
		expect(registerTooltip).toHaveBeenCalledTimes(2);
		expect(tooltip).toHaveAttribute("id", "readout");
		rerender(chart({}));
		expect(registerTooltip).toHaveBeenCalledTimes(3);
		expect(tooltip).not.toHaveAttribute("id");
	});
});

describe("hover subscriptions", () => {
	const rows = Array.from({ length: 20 }, (_, index) => ({
		month: `Month ${index}`,
		desktop: index * 10,
		mobile: index * 5,
		tablet: index * 2,
	}));

	test("a hover publish does not re-render the legend", async () => {
		const user = userEvent.setup();
		const legendItems = vi.fn<(series: SeriesMeta[]) => ReactNode>((series) =>
			series.map((entry) => <span key={entry.dataKey}>{entry.label}</span>),
		);
		const { container } = render(
			<BarChart.Root data={rows} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
				<BarChart.Legend>{legendItems}</BarChart.Legend>
			</BarChart.Root>,
		);
		const legend = container.querySelector('[data-slot="bar-chart-legend"]');
		expect(legend?.textContent).toBe("DesktopMobile");
		legendItems.mockClear();
		await user.tab();
		await user.keyboard("{ArrowRight}{Home}");
		const tooltip = document.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("Month 0");
		expect(legendItems).toHaveBeenCalledTimes(0);
	});
});

describe("Tooltip consumer ref", () => {
	const latency = [
		{ time: new Date("2026-07-18T10:00:00Z"), p50: 120 },
		{ time: new Date("2026-07-18T10:01:00Z"), p50: 132 },
	];

	test("an object ref holds the tooltip element and resets to null on unmount", async () => {
		const user = userEvent.setup();
		const ref = createRef<HTMLDivElement>();
		const { container, unmount } = render(
			<LineChart.Root data={latency} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Tooltip ref={ref} />
			</LineChart.Root>,
		);
		// The surface mounts on the first keyboard step.
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = container.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip).toBeInTheDocument();
		expect(ref.current).toBe(tooltip);
		unmount();
		expect(ref.current).toBeNull();
	});

	test("a callback ref receives the element once and its cleanup runs once on unmount", async () => {
		const user = userEvent.setup();
		const cleanup = vi.fn<() => void>();
		const callbackRef = vi.fn<(node: HTMLDivElement | null) => () => void>(() => cleanup);
		const { container, unmount } = render(
			<LineChart.Root data={latency} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Tooltip ref={callbackRef} />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = container.querySelector('[data-slot="line-chart-tooltip"]');
		expect(callbackRef).toHaveBeenCalledTimes(1);
		expect(callbackRef).toHaveBeenLastCalledWith(tooltip);
		expect(cleanup).toHaveBeenCalledTimes(0);
		unmount();
		// React 19 ref-cleanup semantics: the cleanup runs, and the ref is never
		// called again with `null`.
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(callbackRef).toHaveBeenCalledTimes(1);
	});
});

test("a CopyButton consumer onClick that prevents default cancels the copy", async () => {
	const user = userEvent.setup();
	const onCopy = vi.fn<(value: string) => void>();
	const onClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>((event) => {
		event.preventDefault();
	});
	render(
		<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
			<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			<BarChart.CopyButton onClick={onClick} onCopy={onCopy} />
		</BarChart.Root>,
	);
	const button = screen.getByRole("button", { name: "Copy data as Markdown" });
	// Why the slot: the keyboard announcer is a second `role="status"` span.
	const status = document.body.querySelector(':scope > [data-slot="shared-status"]');
	expect(status).toHaveAttribute("role", "status");
	await user.click(button);
	expect(onClick).toHaveBeenCalledTimes(1);
	expect(onClick).toHaveBeenLastCalledWith(expect.objectContaining({ defaultPrevented: true }));
	expect(onCopy).toHaveBeenCalledTimes(0);
	expect(status).toBeEmptyDOMElement();
});

describe("Tooltip and Legend after browser translation", () => {
	// The natural minimal custom readout: a fragment whose children are bare text.
	const readout = (hover: HoverSnapshot) => (
		<>
			{hover.xValue}: {hover.points[0]?.value}
		</>
	);

	test("clearing the point cursor removes a translated custom readout", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Tooltip>{readout}</BarChart.Tooltip>
			</BarChart.Root>,
		);

		await user.tab();
		await user.keyboard("{ArrowRight}");

		const tooltip = container.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip?.querySelector('[data-slot="bar-chart-tooltip-label"]')).toHaveTextContent(
			"January: 186",
		);

		translateTextNodes(container);
		// Guards the step below: a helper that silently no-ops would leave the
		// last assertion green whether or not the label div does its job.
		expect(tooltip).toHaveTextContent("[January-es]");

		// Escape clears the point cursor, the engine publishes `hover: null`, and
		// React removes the label div instead of the readout's own text nodes.
		await user.keyboard("{Escape}");
		expect(tooltip).toBeEmptyDOMElement();
	});

	test("the default readout renders no label slot", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Tooltip />
			</BarChart.Root>,
		);

		await user.tab();
		await user.keyboard("{ArrowRight}");

		const tooltip = container.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip).toHaveTextContent("January");
		expect(tooltip?.querySelector('[data-slot="bar-chart-tooltip-label"]')).not.toBeInTheDocument();
	});

	test("a custom legend renders inside a label slot", () => {
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
				<BarChart.Legend>{(series) => series.map((item) => item.label).join(", ")}</BarChart.Legend>
			</BarChart.Root>,
		);

		const label = container.querySelector('[data-slot="bar-chart-legend-label"]');
		expect(label).toHaveTextContent("Desktop, Mobile");
		expect(label?.parentElement).toHaveAttribute("data-slot", "bar-chart-legend");
	});

	test("the default legend renders no label slot", () => {
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
				<BarChart.Legend />
			</BarChart.Root>,
		);

		expect(container.querySelector('[data-slot="bar-chart-legend"]')).toHaveTextContent("Desktop");
		expect(container.querySelector('[data-slot="bar-chart-legend-label"]')).not.toBeInTheDocument();
	});

	test("dropping a translated custom legend for the default one removes the label div", () => {
		// A fragment of bare text is the natural minimal custom legend. It is also
		// the shape that throws: a fragment owns no host node, so React removes
		// each text node on its own rather than resetting one parent's text.
		function Chart({ custom }: { custom: boolean }) {
			return (
				<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
					<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
					{custom ? (
						<BarChart.Legend>
							{(series) => (
								<>
									{series[0]?.label} and {series[1]?.label}
								</>
							)}
						</BarChart.Legend>
					) : (
						<BarChart.Legend />
					)}
				</BarChart.Root>
			);
		}
		const { container, rerender } = render(<Chart custom />);

		const legend = container.querySelector('[data-slot="bar-chart-legend"]');
		translateTextNodes(container);
		// Guards the step below: a helper that silently no-ops would leave the last
		// assertion green whether or not the label div does its job.
		expect(legend).toHaveTextContent("[Desktop-es]");

		// The custom readout goes away and the default rows mount. React removes
		// the label div instead of the readout's own reparented text nodes.
		rerender(<Chart custom={false} />);

		expect(container.querySelector('[data-slot="bar-chart-legend-label"]')).not.toBeInTheDocument();
		expect(legend).toHaveTextContent("Desktop");
		if (legend == null) {
			throw new Error("expected the legend element");
		}
		expect(findTranslatedFont(legend)).toBeNull();
	});
});

describe("server render", () => {
	/**
	 * Render as a server does: with no `document`. Why: the tests run in
	 * happy-dom, and a chart reads a missing `document` as a server render.
	 */
	const serverHTML = (element: ReactNode): string => {
		vi.stubGlobal("document", undefined);
		try {
			return renderToString(element);
		} finally {
			vi.unstubAllGlobals();
		}
	};

	const latency = [
		{ time: new Date("2026-07-18T10:00:00Z"), p50: 120, p99: 480 },
		{ time: new Date("2026-07-18T10:01:00Z"), p50: 132, p99: 510 },
	];
	const visitors = [
		{ month: "January", desktop: 186, mobile: 80 },
		{ month: "February", desktop: 305, mobile: 200 },
	];
	const regions = [
		{ latency: 12, regionA: 840 },
		{ latency: 28, regionA: 590 },
	];
	const agents = [
		{ name: "sfo-edge-1", longitude: -122.42, online: 37.77 },
		{ name: "fra-edge-1", longitude: 8.68, online: 50.11 },
	];

	// Each family, with the cells its server table must hold: the series
	// headers and the formatted values.
	const families = [
		{
			family: "LineChart",
			chart: (
				<LineChart.Root data={latency} xKey="time" aria-label="Request latency">
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
					<LineChart.Line dataKey="p99" label="p99" color="red" />
					<LineChart.Legend />
				</LineChart.Root>
			),
			caption: "Request latency: chart data.",
			cells: ["p50", "p99", "120", "510"],
		},
		{
			family: "AreaChart",
			chart: (
				<AreaChart.Root data={latency} xKey="time" aria-label="Request latency">
					<AreaChart.Area dataKey="p99" label="Slowest" color="blue" />
				</AreaChart.Root>
			),
			caption: "Request latency: chart data.",
			cells: ["Slowest", "480", "510"],
		},
		{
			family: "BarChart",
			chart: (
				<BarChart.Root data={visitors} xKey="month" aria-label="Visitors by month">
					{/* Before the series, so the server and the hydration pass both list none. */}
					<BarChart.Legend />
					<BarChart.Bar dataKey="desktop" label="Desktop">
						<BarChart.Level label="Normal" color="blue" />
						<BarChart.Level from={300} label="Busy" color="red" />
					</BarChart.Bar>
				</BarChart.Root>
			),
			caption: "Visitors by month: chart data.",
			cells: ["Desktop", "January", "186 (Normal)", "305 (Busy)"],
		},
		{
			family: "ScatterPlot",
			chart: (
				<ScatterPlot.Root data={regions} xKey="latency" aria-label="Latency by region">
					<ScatterPlot.Point dataKey="regionA" label="Region A" color="blue" />
				</ScatterPlot.Root>
			),
			caption: "Latency by region: chart data.",
			cells: ["Region A", "840", "590"],
		},
		{
			family: "WorldMap",
			chart: (
				<WorldMap.Root
					data={agents}
					longitudeKey="longitude"
					labelKey="name"
					aria-label="Agents by location"
				>
					<WorldMap.Point latitudeKey="online" label="Online" color="blue" />
				</WorldMap.Root>
			),
			caption: "Agents by location: map data.",
			cells: ["sfo-edge-1", "Online", "37.77", "50.11"],
		},
	];

	/** The text of each header and data cell of the chart's data table, in document order. */
	const tableCells = (container: ParentNode): string[] =>
		[...container.querySelectorAll('[data-slot$="-data-table"] :is(th, td)')].map(
			(cell) => cell.textContent ?? "",
		);

	test.each(families)(
		"the server markup of $family holds its data table with the series and values",
		({ chart, caption, cells }) => {
			const markup = document.createElement("div");
			markup.innerHTML = serverHTML(chart);
			expect(markup.querySelector("caption")?.textContent).toBe(caption);
			expect(tableCells(markup)).toEqual(expect.arrayContaining(cells));
			// The server table needs no focus, so the chart still reads as dormant.
			expect(markup.querySelector("[data-engaged]")).toBeNull();
		},
	);

	test.each(families)(
		"hydrating the server markup of $family reports no mismatch and keeps the table text",
		({ chart }) => {
			const container = document.createElement("div");
			container.innerHTML = serverHTML(chart);
			const serverCells = tableCells(container);
			expect(serverCells).not.toEqual([]);
			document.body.append(container);
			const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
			const onRecoverableError = vi.fn<(error: unknown) => void>();

			let root: Root | undefined;
			act(() => {
				root = hydrateRoot(container, chart, { onRecoverableError });
			});

			expect(onRecoverableError).toHaveBeenCalledTimes(0);
			expect(consoleError).toHaveBeenCalledTimes(0);
			expect(tableCells(container)).toEqual(serverCells);

			act(() => {
				root?.unmount();
			});
			container.remove();
		},
	);

	test("a row whose values differ between the server and the client does not fail hydration", () => {
		// Why: a date built in local time holds another instant on a server in
		// another time zone, and the whole page must not render again for it.
		const chart = (hour: number, requests: number) => (
			<LineChart.Root
				data={[{ time: new Date(Date.UTC(2026, 6, 18, hour)), requests }]}
				xKey="time"
				aria-label="Requests"
			>
				<LineChart.Line dataKey="requests" label="Requests" color="blue" />
			</LineChart.Root>
		);
		const container = document.createElement("div");
		container.innerHTML = serverHTML(chart(5, 12));
		document.body.append(container);
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();

		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, chart(10, 3400), { onRecoverableError });
		});

		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		// Why: the client table reads the client rows, text and raw values alike.
		expect(container.querySelector("time")).toHaveAttribute("dateTime", "2026-07-18T10:00:00.000Z");
		expect(container.querySelector("td[data-value]")).toHaveAttribute("data-value", "3400");
		expect(tableCells(container)).toContain("3,400");

		act(() => {
			root?.unmount();
		});
		container.remove();
	});

	/** Hydrates `client` over the server markup of `server`, and returns the recoverable errors. */
	const hydrateOver = (server: ReactNode, client: ReactNode) => {
		const container = document.createElement("div");
		container.innerHTML = serverHTML(server);
		document.body.append(container);
		const onRecoverableError = vi.fn<(error: unknown) => void>();
		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, client, { onRecoverableError });
		});
		return {
			container,
			onRecoverableError,
			cleanup: () => {
				act(() => {
					root?.unmount();
				});
				container.remove();
			},
		};
	};

	test("a series inside a Suspense boundary hydrates the server table with no mismatch", () => {
		// Why: React can hydrate the table before the boundary, so the client
		// table must not depend on the order in which the parts hydrate.
		const chart = (
			<LineChart.Root data={[{ time: 1, a: 23 }]} xKey="time" aria-label="Traffic">
				<Suspense fallback={null}>
					<LineChart.Line dataKey="a" label="Requests" color="blue" />
				</Suspense>
			</LineChart.Root>
		);
		expect(serverHTML(chart)).toContain("Requests");
		const { container, onRecoverableError, cleanup } = hydrateOver(chart, chart);
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(tableCells(container)).toEqual(["time", "Requests", "1", "23"]);
		cleanup();
	});

	test("a Level in a Suspense fallback that clashes with the content does not fail the server render", () => {
		const pending = new Promise<never>(() => {});
		const Wait = (): null => {
			throw pending;
		};
		const html = serverHTML(
			<BarChart.Root data={[{ month: "January", requests: 42 }]} xKey="month" aria-label="Requests">
				<BarChart.Bar dataKey="requests" label="Requests">
					<BarChart.Level label="OK" color="blue" />
					<Suspense fallback={<BarChart.Level from={40} label="Elevated" color="blue" />}>
						<BarChart.Level from={40} label="High" color="red" />
						<Wait />
					</Suspense>
				</BarChart.Bar>
			</BarChart.Root>,
		);
		expect(html).toContain("<table>");
	});

	test("a chart inside a List mounts no table before focus, and one on focus", async () => {
		render(
			<LineChart.List>
				<LineChart.Root data={latency} xKey="time" aria-label="Request latency">
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>
			</LineChart.List>,
		);
		expect(screen.queryByRole("table")).toBeNull();
		await userEvent.setup().tab();
		expect(await screen.findByRole("table")).toBeInTheDocument();
	});

	test("a row whose cells change shape between the server and the client hydrates", () => {
		const chart = (requests: number | null) => (
			<BarChart.Root data={[{ month: "January", requests }]} xKey="month" aria-label="Requests">
				<BarChart.Bar dataKey="requests" label="Requests" color="blue" />
				<BarChart.EmptySlot label="Offline" />
			</BarChart.Root>
		);
		// Why: the server table reads an EmptySlot label, which registers in a layout effect on the client.
		expect(
			tableCells(new DOMParser().parseFromString(serverHTML(chart(null)), "text/html")),
		).toContain("Offline");
		const { container, onRecoverableError, cleanup } = hydrateOver(chart(12), chart(null));
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(tableCells(container)).toContain("Offline");
		cleanup();
	});

	test("the server description holds a plain count, and the date range waits for hydration", () => {
		const html = serverHTML(families[0]?.chart);
		expect(html).toContain("<span>Line chart with 2 data points.</span>");
		expect(html).toContain('role="status"');
		// The paint surface and the hover layers are engine-owned and arrive at activation.
		expect(html).not.toContain("line-chart-svg");
		expect(html).not.toContain("line-chart-tooltip");
		const markup = document.createElement("div");
		markup.innerHTML = html;
		const overlay = markup.querySelector('[role="application"]');
		const description = markup.querySelector('[data-slot="line-chart-description"]');
		expect(description?.id).toBe(overlay?.getAttribute("aria-describedby"));
		expect(description?.textContent).not.toContain("Jul 18");
	});

	test("hydrating the server markup then describes the range and the series", async () => {
		const chart = families[0]?.chart;
		const container = document.createElement("div");
		container.innerHTML = serverHTML(chart);
		document.body.append(container);

		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, chart);
		});

		expect(
			await screen.findByRole("application", { description: /from Jul 18.*Series: p50, p99/ }),
		).toBeInTheDocument();

		act(() => {
			root?.unmount();
		});
		container.remove();
	});

	test("a chart inside a List keeps its table behind focus on the server", () => {
		const html = serverHTML(
			<LineChart.List>
				<LineChart.Root data={latency} xKey="time" aria-label="Request latency">
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>
			</LineChart.List>,
		);
		expect(html).toContain("line-chart-description");
		expect(html).not.toContain("<table");
	});

	test("a static chart renders no table on the server", () => {
		const html = serverHTML(
			<LineChart.Root data={latency} xKey="time" mode="static" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		expect(html).toContain("line-chart-description");
		expect(html).not.toContain("<table");
	});
});

/** The bar chart's default paint surface, which the engine inserts at activation. */
const SURFACE = '[data-slot="bar-chart-svg"]';

describe("activation outside React", () => {
	test("a dormant chart is a shell: no paint surface, no hover layers, no tooltip surface", async () => {
		// A stub that never reports intersection keeps the chart dormant.
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Visitors by month" })).toBeInTheDocument();
		for (const slot of ["svg", "crosshair", "hover-band", "markers", "tooltip"]) {
			expect(container.querySelector(`[data-slot="bar-chart-${slot}"]`)).toBeNull();
		}
		const plot = container.querySelector('[data-slot="bar-chart-plot"]');
		if (!(plot instanceof HTMLElement)) {
			throw new Error("expected the plot to render");
		}
		act(() => {
			stub.enter(plot);
		});
		expect(plot.firstElementChild).toHaveAttribute("data-slot", "bar-chart-svg");
		// An active chart makes its hover layers on the first step, not before.
		expect(container.querySelector('[data-slot="bar-chart-hover-band"]')).toBeNull();
		const user = userEvent.setup();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		// The surface sits under the overlay, and the layers come after both.
		expect(plot.firstElementChild).toHaveAttribute("data-slot", "bar-chart-svg");
		for (const slot of ["crosshair", "hover-band", "markers"]) {
			const layer = container.querySelector(`[data-slot="bar-chart-${slot}"]`);
			expect(plot.contains(layer)).toBe(true);
			const position = screen.getByRole("application").compareDocumentPosition(layer ?? plot);
			expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		}
	});

	test("a dormant chart still throws a dataKey typo in its mount commit", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		expect(() =>
			render(
				<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
					<BarChart.Bar dataKey="visits" label="Visits" color="blue" />
				</BarChart.Root>,
			),
		).toThrow(
			'BarChart.Bar dataKey "visits" does not match any key in the provided data. Available keys: month, desktop, mobile.',
		);
	});

	test("a dormant chart that is not a world map does not check a size key", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		// A spread from a wider object can carry a key that only `WorldMap.Root` reads.
		const shared = { sizeKey: "weight" };
		render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month" {...shared}>
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Visitors by month" })).toBeInTheDocument();
	});

	test("a dormant chart checks new series keys again when the joined keys read the same", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		const rows = [{ x: "1", "a|b": 1, c: 2 }];
		const chart = (keys: readonly [string, string]) => (
			<BarChart.Root data={rows} xKey="x" aria-label="Demo">
				<BarChart.Bar dataKey={keys[0]} color="blue" />
				<BarChart.Bar dataKey={keys[1]} color="emerald" />
			</BarChart.Root>
		);
		const { rerender } = render(chart(["a|b", "c"]));
		// Why the same rows: a new data array runs the check for any key change.
		expect(() => rerender(chart(["a", "b|c"]))).toThrow(
			'BarChart.Bar dataKey "a" does not match any key in the provided data.',
		);
	});

	test("a dataKey typo lists the keys of every row, not only the first", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		expect(() =>
			render(
				<BarChart.Root
					data={[
						{ x: "1", a: 1 },
						{ x: "2", a: 2, b: 9 },
					]}
					xKey="x"
					aria-label="Demo"
				>
					<BarChart.Bar dataKey="typo" color="blue" />
				</BarChart.Root>,
			),
		).toThrow("Available keys: x, a, b.");
	});

	test("a dormant chart with no plottable row renders empty instead of throwing on a series key", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		// The engine reads series columns from the rows with a finite x alone, and
		// this row has none, so it plots nothing and checks no series key.
		render(
			<LineChart.Root data={[{ t: null }]} xKey="t" xScale="time" aria-label="Latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Latency" })).toHaveAccessibleDescription(
			/^Line chart with no data\./,
		);
	});

	test("a dormant chart throws a series key that only a dropped row carries", () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		// The engine would throw this in the observer task that activates the
		// chart, outside every error boundary.
		expect(() =>
			render(
				<LineChart.Root
					data={[
						{ t: null, p50: 1 },
						{ t: new Date("2026-07-18T10:00:00Z"), p99: 2 },
					]}
					xKey="t"
					xScale="time"
					aria-label="Latency"
				>
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>,
			),
		).toThrow('LineChart.Line dataKey "p50" does not match any key in the provided data.');
	});

	test("a chart that leaves the near band before its slice runs never activates", async () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		// Why a stepped clock: every activation then overspends the slice budget,
		// so a slice runs one chart and the rest wait for a later flush, the
		// window in which a chart can scroll away.
		let clock = 0;
		vi.spyOn(performance, "now").mockImplementation(() => (clock += 5));
		const names = ["First", "Second", "Third", "Fourth", "Fifth"];
		const { container } = render(
			<>
				{names.map((name) => (
					<BarChart.Root key={name} data={data} xKey="month" aria-label={name}>
						<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
					</BarChart.Root>
				))}
			</>,
		);
		const plots = [...container.querySelectorAll('[data-slot="bar-chart-plot"]')];
		const fourth = plots[3];
		const fifth = plots[4];
		if (plots.length !== 5 || fourth == null || fifth == null) {
			throw new Error("expected five plots");
		}
		act(() => {
			stub.enter(...plots);
		});
		// The delivery ran the first chart; the last two are still queued.
		expect(plots[0]?.querySelector(SURFACE)).toBeInTheDocument();
		expect(fourth.querySelector(SURFACE)).toBeNull();
		act(() => {
			stub.leave(fourth);
		});
		// The fifth chart's surface proves the queue ran on after the exit.
		await waitFor(() => expect(fifth.querySelector(SURFACE)).toBeInTheDocument());
		expect(fourth.querySelector(SURFACE)).toBeNull();
	});

	test("focus paints a canvas chart beyond the far band, and blur releases its canvas", async () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		const user = userEvent.setup();
		const { container } = render(
			<>
				<CanvasBarChartRoot data={data} xKey="month" aria-label="Visitors by month">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				</CanvasBarChartRoot>
				<button type="button">After</button>
			</>,
		);
		expect(container.querySelector("canvas")).toBeNull();
		await user.tab();
		const canvas = await waitFor(() => {
			const element = container.querySelector("canvas");
			expect(element).toBeInTheDocument();
			return element;
		});
		if (!(canvas instanceof HTMLCanvasElement)) {
			throw new Error("expected focus to activate the chart");
		}
		// happy-dom paints nothing, so the test stands in for the paint: a bitmap
		// the blur must drop, because the observer never reported the chart near.
		canvas.width = 800;
		canvas.height = 400;
		await user.tab();
		expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
		expect(canvas.width).toBe(0);
	});

	test("blur keeps the canvas of a chart inside the far band", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<>
				<CanvasBarChartRoot data={data} xKey="month" aria-label="Visitors by month">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				</CanvasBarChartRoot>
				<button type="button">After</button>
			</>,
		);
		const canvas = await waitFor(() => {
			const element = container.querySelector("canvas");
			expect(element).toBeInTheDocument();
			return element;
		});
		if (!(canvas instanceof HTMLCanvasElement)) {
			throw new Error("expected the chart to activate at mount");
		}
		await user.tab();
		canvas.width = 800;
		canvas.height = 400;
		await user.tab();
		expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
		expect(canvas.width).toBe(800);
	});

	test("unmounting removes the engine-owned layers with the Root", () => {
		const { container, unmount } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		expect(container.querySelector(SURFACE)).toBeInTheDocument();
		unmount();
		expect(document.querySelector(SURFACE)).toBeNull();
	});
});

describe("tooltip surface latch", () => {
	test("a Root that turns decorative unmounts its tooltip surface", async () => {
		const user = userEvent.setup();
		const { container, rerender } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Tooltip />
			</BarChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBeInTheDocument();
		rerender(
			<BarChart.Root data={data} xKey="month" mode="decorative">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Tooltip />
			</BarChart.Root>,
		);
		// The latch stays set, so only the decorative contract can drop the surface.
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBeNull();
	});

	test("the surface mounts on the first keyboard step, positions through the engine, and stays after Escape", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBeNull();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = container.querySelector('[data-slot="bar-chart-tooltip"]');
		expect(tooltip).toBeInTheDocument();
		expect(tooltip).toHaveTextContent("186");
		// The engine took the surface over: it reveals it with an inline opacity.
		expect(tooltip).toHaveStyle({ opacity: "1" });
		await user.keyboard("{Escape}");
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBe(tooltip);
		expect(tooltip).toHaveStyle({ opacity: "0" });
	});
});

describe("static mode", () => {
	const sparkline = (extra?: ReactNode) => (
		<BarChart.Root data={data} xKey="month" mode="static" aria-label="Visitors by month">
			<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			{extra}
		</BarChart.Root>
	);

	test("the plot is a named image, described without the keyboard sentence, with no Tab stop", () => {
		const { container } = render(sparkline());
		const image = screen.getByRole("img", { name: "Visitors by month" });
		expect(image).toHaveAttribute("data-slot", "bar-chart-plot");
		expect(image).toHaveAccessibleDescription(
			"Bar chart with 3 categories from January to March. Series: Desktop.",
		);
		expect(screen.queryByRole("application")).toBeNull();
		expect(container.querySelector("[tabindex]")).toBeNull();
		expect(container.querySelector('[data-slot="bar-chart"]')).not.toHaveAttribute("data-engaged");
		// The plot holds the surface alone: without an overlay the hover layers are dead DOM.
		expect(container.querySelector(SURFACE)).toBeInTheDocument();
		for (const slot of ["crosshair", "hover-band", "markers"]) {
			expect(container.querySelector(`[data-slot="bar-chart-${slot}"]`)).toBeNull();
		}
	});

	test("a Root that turns interactive paints again at once and hovers on its first step", async () => {
		const { container, rerender } = render(sparkline());
		rerender(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		// The mode change rebuilds the engine in the same commit, with no new
		// visibility report to wait for.
		expect(container.querySelector(SURFACE)).toBeInTheDocument();
		const user = userEvent.setup();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(container.querySelector('[data-slot="bar-chart-hover-band"]')).toHaveStyle({
			opacity: "1",
		});
	});

	test("a static chart keeps its palette", () => {
		// Two series: a single-series chart renders no legend to read a swatch from.
		const { container } = render(
			sparkline(
				<>
					<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
					<BarChart.Legend />
				</>,
			),
		);
		const swatches = [
			...container.querySelectorAll<HTMLElement>(
				'[data-slot="bar-chart-legend"] span[data-texture]',
			),
		];
		expect(swatches.map((swatch) => swatch.style.backgroundColor)).toEqual([
			"var(--color-chart-blue)",
			"var(--color-chart-emerald)",
		]);
	});

	test("focus on a composed part engages no table, and a Tooltip part mounts no surface", async () => {
		const user = userEvent.setup();
		const { container } = render(
			sparkline(
				<>
					<BarChart.Tooltip />
					<BarChart.CopyButton />
				</>,
			),
		);
		await user.tab();
		expect(screen.getByRole("button")).toHaveFocus();
		expect(screen.queryByRole("table")).toBeNull();
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBeNull();
	});

	test("a static chart plays no reveal unless `animate` asks for one", () => {
		const retarget = vi.spyOn(ValueTween.prototype, "retarget");
		const reveals = () =>
			retarget.mock.calls.filter(
				([target, options]) =>
					Array.isArray(target) && target[0] === 1 && (options?.duration ?? 0) > 0,
			).length;
		const { unmount } = render(sparkline());
		expect(reveals()).toBe(0);
		unmount();
		render(
			<BarChart.Root data={data} xKey="month" mode="static" animate aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		expect(reveals()).toBe(1);
	});
});

describe("description series sentence", () => {
	const Toggle = ({ children }: { children: ReactNode }) => {
		const [shown, setShown] = useState(false);
		return (
			<>
				<button type="button" onClick={() => setShown(true)}>
					Show mobile
				</button>
				{shown && children}
			</>
		);
	};

	test("the overlay's accessible description names the series and the keys, and the span stays in the reading order", () => {
		render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
			</BarChart.Root>,
		);
		const overlay = screen.getByRole("application", { name: "Visitors by month" });
		expect(overlay).toHaveAccessibleDescription(
			/^Bar chart with 3 categories from January to March\. Series: Desktop, Mobile\. Use the left and right arrow keys/,
		);
		// Browse mode reads the description as page content, so it is never `hidden`.
		const description = document.querySelector('[data-slot="bar-chart-description"]');
		expect(description).not.toHaveAttribute("hidden");
	});

	test("a series part that registers from a child's state updates the description without a Root render", async () => {
		const user = userEvent.setup();
		render(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				<Toggle>
					<BarChart.Bar dataKey="mobile" label="Mobile" color="emerald" />
				</Toggle>
			</BarChart.Root>,
		);
		const overlay = screen.getByRole("application", { name: "Visitors by month" });
		expect(overlay).toHaveAccessibleDescription(/Series: Desktop\. Use/);
		await user.click(screen.getByRole("button", { name: "Show mobile" }));
		expect(overlay).toHaveAccessibleDescription(/Series: Desktop, Mobile\. Use/);
	});

	test("a Root that turns interactive after a decorative render describes its series", () => {
		const { rerender } = render(
			<BarChart.Root data={data} xKey="month" mode="decorative">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		rerender(
			<BarChart.Root data={data} xKey="month" aria-label="Visitors by month">
				<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
			</BarChart.Root>,
		);
		// The description span mounts with the overlay, so the writer binds to it
		// here and not to the span the decorative render never had.
		expect(
			screen.getByRole("application", { name: "Visitors by month" }),
		).toHaveAccessibleDescription(/Series: Desktop\. Use/);
	});
});

describe("data-table caption", () => {
	test("an aria-labelledby that names an ancestor of the chart resolves without the table text", async () => {
		const user = userEvent.setup();
		render(
			<section id="visitors-card">
				<h2>Visitors</h2>
				<BarChart.Root data={data} xKey="month" aria-labelledby="visitors-card">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				</BarChart.Root>
			</section>,
		);
		// Focus mounts the table, whose caption sits inside the named ancestor.
		await user.tab();
		const caption = document.querySelector('[data-slot="bar-chart-data-table"] caption');
		expect(caption?.textContent).toMatch(/^Visitors/);
		expect(caption?.textContent).not.toContain("chart data: chart data");
	});
});

describe("List", () => {
	const renderList = () =>
		render(
			<BarChart.List>
				{["Ingress", "Egress"].map((name) => (
					<BarChart.Root key={name} data={data} xKey="month" aria-label={name}>
						<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
					</BarChart.Root>
				))}
			</BarChart.List>,
		);

	/** The plot of the chart named `name`. */
	const plotOf = (name: string): HTMLElement => {
		const plot = screen.getByRole("application", { name }).parentElement;
		if (!(plot instanceof HTMLElement)) {
			throw new Error(`expected the "${name}" chart to render its plot`);
		}
		return plot;
	};

	test("its charts share one live region, which reads the step a reader took", async () => {
		const user = userEvent.setup();
		const { container } = renderList();
		// A region per chart would count three: the list's and one in each chart.
		expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
		const region = screen.getByRole("status");
		await user.tab();
		await user.keyboard("{ArrowRight}");
		// The announcement waits out a short debounce, so the wait names the text.
		await waitFor(() => expect(region).toHaveTextContent("January. Desktop: 186"));
		await user.tab();
		await user.keyboard("{End}");
		await waitFor(() => expect(region).toHaveTextContent("March. Desktop: 237"));
	});

	test("each chart shows its own readout in its own plot", async () => {
		const user = userEvent.setup();
		const { container } = renderList();
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toBeNull();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const ingress = plotOf("Ingress").querySelector('[data-slot="bar-chart-tooltip"]');
		expect(ingress).toHaveTextContent("186");
		expect(ingress).toHaveStyle({ opacity: "1" });

		await user.tab();
		await user.keyboard("{End}");
		const egress = plotOf("Egress").querySelector('[data-slot="bar-chart-tooltip"]');
		expect(egress).toHaveTextContent("237");
		expect(egress).toHaveStyle({ opacity: "1" });
		// The chart a reader left hides its readout.
		expect(ingress).toHaveStyle({ opacity: "0" });
	});

	test("a StrictMode double mount keeps one live region that announces", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<StrictMode>
				<BarChart.List>
					<BarChart.Root data={data} xKey="month" aria-label="Ingress">
						<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
					</BarChart.Root>
				</BarChart.List>
			</StrictMode>,
		);
		expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		await waitFor(() =>
			expect(screen.getByRole("status")).toHaveTextContent("January. Desktop: 186"),
		);
	});

	test("a chart that turns static takes its announcement out of the shared region", async () => {
		const Single = ({ mode }: { mode: "interactive" | "static" }) => (
			<BarChart.List>
				<BarChart.Root data={data} xKey="month" mode={mode} aria-label="Ingress">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				</BarChart.Root>
			</BarChart.List>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Single mode="interactive" />);
		const region = screen.getByRole("status");
		await user.tab();
		await user.keyboard("{End}");
		await waitFor(() => expect(region).toHaveTextContent("March. Desktop: 237"));
		rerender(<Single mode="static" />);
		expect(region).toBeEmptyDOMElement();
	});

	test("the list wrapper and its items wrapper carry the family's slots", () => {
		const { container } = renderList();
		const list = container.firstElementChild;
		expect(list).toHaveAttribute("data-slot", "bar-chart-list");
		expect(list?.firstElementChild).toHaveAttribute("data-slot", "bar-chart-list-items");
		expect(
			screen
				.getByRole("application", { name: "Ingress" })
				.closest('[data-slot="bar-chart-list-items"]'),
		).not.toBeNull();
	});

	test("a translated text child swaps to an element without a crash", async () => {
		const Swap = () => {
			const [loaded, setLoaded] = useState(false);
			return (
				<>
					<button type="button" onClick={() => setLoaded(true)}>
						Load
					</button>
					<BarChart.List>{loaded ? <span>Loaded</span> : "Loading charts"}</BarChart.List>
				</>
			);
		};
		const user = userEvent.setup();
		const { container } = render(<Swap />);
		translateTextNodes(container);
		// Guards the step below: a helper that silently no-ops would leave the
		// swap green whether or not the items wrapper does its job.
		expect(findTranslatedFont(container)).not.toBeNull();
		await user.click(screen.getByRole("button"));
		expect(screen.getByText("Loaded")).toBeInTheDocument();
	});

	test("a tooltip render prop reads the context around its own chart", async () => {
		const Region = createContext("none");
		const RegionName = () => <>{useContext(Region)}</>;
		const user = userEvent.setup();
		const { container } = render(
			<BarChart.List>
				<Region.Provider value="eu-west">
					<BarChart.Root data={data} xKey="month" aria-label="Ingress">
						<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
						<BarChart.Tooltip>{() => <RegionName />}</BarChart.Tooltip>
					</BarChart.Root>
				</Region.Provider>
			</BarChart.List>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(container.querySelector('[data-slot="bar-chart-tooltip"]')).toHaveTextContent("eu-west");
	});

	test("a chart that unmounts takes its announcement out of the shared region", async () => {
		const Pair = ({ egress }: { egress: boolean }) => (
			<BarChart.List>
				<BarChart.Root data={data} xKey="month" aria-label="Ingress">
					<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
				</BarChart.Root>
				{egress && (
					<BarChart.Root data={data} xKey="month" aria-label="Egress">
						<BarChart.Bar dataKey="desktop" label="Desktop" color="blue" />
					</BarChart.Root>
				)}
			</BarChart.List>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Pair egress />);
		const region = screen.getByRole("status");
		await user.tab();
		await user.tab();
		await user.keyboard("{End}");
		await waitFor(() => expect(region).toHaveTextContent("March. Desktop: 237"));
		rerender(<Pair egress={false} />);
		expect(region).toBeEmptyDOMElement();
	});
});
