import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Root } from "react-dom/client";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps, FocusEvent } from "react";
import { createRef, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { engageChart } from "../../test-utils/engage-chart.js";
import { createIntersectionObserverStub } from "../../test-utils/mock-intersection-observer.js";
import * as AreaChart from "../area-chart/area-chart-parts.js";
import * as BarChart from "../bar-chart/bar-chart-parts.js";
import type { ChartDatumEvent } from "./line-chart.js";
import { logScale } from "../chart/log-scale.js";
import * as LineChart from "./line-chart-parts.js";

// Keep the fixture under 4 rows: happy-dom never delivers a plot size, and a
// zero-width plot decimates 4+ rows, which widens the keyboard arrow stride to
// the whole set (a single ArrowRight would jump to the last datum).
const data = [
	{ time: new Date("2026-07-18T10:00:00Z"), p50: 120, p99: 480 },
	{ time: new Date("2026-07-18T10:01:00Z"), p50: 132, p99: 510 },
	{ time: new Date("2026-07-18T10:02:00Z"), p50: 101, p99: 460 },
];

const renderChart = (extraRootProps: Record<string, unknown> = {}) =>
	render(
		<LineChart.Root data={data} xKey="time" aria-label="Request latency" {...extraRootProps}>
			<LineChart.Grid />
			<LineChart.XAxis />
			<LineChart.YAxis />
			<LineChart.Line dataKey="p50" label="p50" color="blue" />
			<LineChart.Line dataKey="p99" label="p99" color="emerald" />
			<LineChart.ReferenceLine y={500} label="SLO" />
			<LineChart.Tooltip />
			<LineChart.Legend />
		</LineChart.Root>,
	);

describe("LineChart.Root", () => {
	test("renders a labelled chart image and interaction overlay", () => {
		renderChart();
		// The paint surface is decorative; the overlay is the single named element.
		expect(document.querySelector('[data-slot="line-chart-svg"]')).toHaveAttribute("aria-hidden");
		expect(screen.getByRole("application", { name: "Request latency" })).toBeInTheDocument();
	});

	test("forwards className, ref, and data-* props to the root element", () => {
		const ref = createRef<HTMLDivElement>();
		const { container } = render(
			<LineChart.Root
				data={data}
				xKey="time"
				aria-label="Request latency"
				className="custom-class"
				data-testid="chart-root"
				ref={ref}
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		const root = container.querySelector('[data-slot="line-chart"]');
		expect(root).toBeInTheDocument();
		expect(ref.current).toBe(root);
		// The consumer's className survives the merge onto the root.
		expect(root?.className).toContain("custom-class");
		expect(root?.getAttribute("data-testid")).toBe("chart-root");
	});

	test("renders the sr-only data table twin with a row per datum", () => {
		const { container } = renderChart();
		engageChart();
		const table = screen.getByRole("table");
		expect(table).toBeInTheDocument();
		// The twin is addressable by slot so agents can target it directly.
		const twin = container.querySelector('[data-slot="line-chart-data-table"]');
		expect(twin).toBeInTheDocument();
		expect(twin?.contains(table)).toBe(true);
		expect(screen.getByRole("columnheader", { name: "p50" })).toBeInTheDocument();
		expect(screen.getByRole("columnheader", { name: "p99" })).toBeInTheDocument();
		// Row headers are the default-formatted dates. The test scripts pin TZ=UTC
		// and LC_ALL=en_US.UTF-8, so "Jul" is deterministic here.
		const rowHeaders = screen.getAllByRole("rowheader");
		expect(rowHeaders).toHaveLength(3);
		for (const rowHeader of rowHeaders) {
			expect(rowHeader.textContent).toContain("Jul");
		}
		expect(screen.getByRole("cell", { name: "132" })).toBeInTheDocument();
	});

	test("the data table is bounded with a summarizing caption for large data", () => {
		const bigData = Array.from({ length: 500 }, (_, index) => ({
			time: new Date(Date.UTC(2026, 6, 1) + index * 60_000),
			p50: index,
		}));
		render(
			<LineChart.Root data={bigData} xKey="time" aria-label="Large chart">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		engageChart();
		expect(screen.getByRole("table")).toBeInTheDocument();
		expect(screen.getAllByRole("row")).toHaveLength(151); // header + 150 bounded rows
		expect(screen.getByText(/Showing the first 150 of 500 rows/)).toBeInTheDocument();
	});

	test("empty data renders without crashing and without a table", () => {
		render(
			<LineChart.Root data={[]} xKey="time" aria-label="Empty chart">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Empty chart" })).toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
	});

	test("a dataKey matching no row in non-empty data throws with the available keys", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Typo chart">
					<LineChart.Line dataKey="p95" label="p95" color="blue" />
				</LineChart.Root>,
			),
		).toThrow(/LineChart\.Line dataKey "p95" does not match any key.*time, p50, p99/);
	});

	test.each([
		{ name: "an XAxis domain", part: <LineChart.XAxis domain={[0, 1]} /> },
		{ name: "a ReferenceLine x", part: <LineChart.ReferenceLine x={1} /> },
	])("$name on a point scale throws", ({ part }) => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root
					data={[
						{ route: "/a", p50: 1 },
						{ route: "/b", p50: 2 },
					]}
					xKey="route"
					aria-label="Latency by route"
				>
					{part}
					<LineChart.Line dataKey="p50" color="blue" />
				</LineChart.Root>,
			),
		).toThrow(
			"An XAxis domain and a ReferenceLine x need a linear or time x scale inside LineChart.Root.",
		);
	});

	test("a ReferenceLine x over bars throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<BarChart.Root data={[{ month: "Jan", visits: 1 }]} xKey="month" aria-label="Visits">
					<BarChart.Bar dataKey="visits" color="blue" />
					<LineChart.ReferenceLine x={0} />
				</BarChart.Root>,
			),
		).toThrow(
			"An XAxis domain and a ReferenceLine x need a linear or time x scale inside BarChart.Root.",
		);
	});

	test.each([
		{ name: "no rows", rows: [] },
		{ name: "only rows with no x", rows: [{ time: null, p50: 1 }] },
	])("an XAxis domain waits for an x value to know the scale: $name", ({ rows }) => {
		render(
			<LineChart.Root data={rows} xKey="time" aria-label="Latency">
				<LineChart.XAxis domain={[0, 1]} />
				<LineChart.ReferenceLine x={0} />
				<LineChart.Line dataKey="p50" color="blue" />
			</LineChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Latency" })).toBeInTheDocument();
	});

	test("a right-axis line without a right axis throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Latency">
					<LineChart.YAxis />
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
					<LineChart.Line dataKey="p99" label="p99" color="emerald" yAxis="right" />
				</LineChart.Root>,
			),
		).toThrow('A part with yAxis="right" needs a YAxis with side="right" inside LineChart.Root.');
	});

	test("removing the right axis under a right-axis line throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const TwoAxes = ({ right }: { right: boolean }) => (
			<LineChart.Root data={data} xKey="time" aria-label="Latency">
				<LineChart.YAxis />
				{right && <LineChart.YAxis side="right" />}
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" yAxis="right" />
			</LineChart.Root>
		);
		const { rerender } = render(<TwoAxes right />);
		expect(() => rerender(<TwoAxes right={false} />)).toThrow(
			'A part with yAxis="right" needs a YAxis with side="right" inside LineChart.Root.',
		);
	});

	test("a right-axis area under a domain that leaves out zero throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Latency">
					<LineChart.YAxis />
					<LineChart.YAxis side="right" domain={[90, 100]} />
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
					<AreaChart.Area dataKey="p99" label="p99" color="emerald" yAxis="right" />
				</LineChart.Root>,
			),
		).toThrow(
			"A bar or an area inside LineChart.Root draws from zero, so its YAxis domain includes 0.",
		);
	});

	test("an override right axis that unmounts hands the side back", () => {
		const Chart = ({ compact }: { compact: boolean }) => (
			<LineChart.Root data={data} xKey="time" aria-label="Latency">
				<LineChart.YAxis />
				<LineChart.YAxis side="right" />
				{compact && <LineChart.YAxis side="right" tickCount={2} />}
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" yAxis="right" />
			</LineChart.Root>
		);
		const { rerender } = render(<Chart compact />);
		rerender(<Chart compact={false} />);
		expect(screen.getByRole("application", { name: "Latency" })).toBeInTheDocument();
	});

	test("a right-axis reference line without a right axis throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Latency">
					<LineChart.YAxis />
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
					<LineChart.ReferenceLine y={500} yAxis="right" />
				</LineChart.Root>,
			),
		).toThrow('A part with yAxis="right" needs a YAxis with side="right" inside LineChart.Root.');
	});

	test("the legend lists the left axis's keys first, then the right axis's", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Latency">
				<LineChart.YAxis />
				<LineChart.YAxis side="right" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" yAxis="right" />
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Legend />
			</LineChart.Root>,
		);
		const legend = document.querySelector('[data-slot="line-chart-legend"]');
		expect([...(legend?.children ?? [])].map((key) => key.textContent)).toEqual(["p50", "p99"]);
	});

	test("the description names the side of a log axis on a two-axis chart", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Latency">
				<LineChart.YAxis />
				<LineChart.YAxis side="right" scale={logScale} />
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" yAxis="right" />
			</LineChart.Root>,
		);
		expect(screen.getByRole("application", { name: "Latency" })).toHaveAccessibleDescription(
			/Series: p50, p99\. The right y axis uses a log scale\./,
		);
	});

	test("the overlay is described by the summary and the keys", () => {
		const { container } = renderChart();
		const overlay = screen.getByRole("application", { name: "Request latency" });
		// The fixture's dates carry a time of day, so the range reads with times.
		// The config pins TZ=UTC and en-US, so "Jul 18, 10:00 AM" is deterministic.
		expect(overlay).toHaveAccessibleDescription(
			/^Line chart with 3 data points from Jul 18, 10:00\sAM to Jul 18, 10:02\sAM\. Series: p50, p99\. Use the left and right arrow keys/,
		);
		const description = container.querySelector('[data-slot="line-chart-description"]');
		expect(overlay.getAttribute("aria-describedby")).toBe(description?.id);
	});
});

describe("LineChart.Root engagement", () => {
	/** An observer that never reports the chart in view, so only focus can engage it. */
	const neverInView = () => {
		const stub = createIntersectionObserverStub({ intersecting: false });
		vi.stubGlobal("IntersectionObserver", stub.Observer);
		return stub;
	};

	const rootOf = (container: HTMLElement): Element | null =>
		container.querySelector('[data-slot="line-chart"]');

	const plotOf = (container: HTMLElement): Element => {
		const plot = container.querySelector('[data-slot="line-chart-plot"]');
		if (plot == null) {
			throw new Error("expected the chart plot to render");
		}
		return plot;
	};

	test("a chart the observer has not reached mounts no data table but keeps its live region", () => {
		neverInView();
		const { container } = renderChart();
		expect(rootOf(container)).not.toHaveAttribute("data-engaged");
		// The sibling table test above proves this query finds a mounted table.
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		// A live region that mounts with its first message is not announced.
		expect(screen.getByRole("status")).toBeInTheDocument();
	});

	test("focus engages the chart before the first key", async () => {
		neverInView();
		const user = userEvent.setup();
		const { container } = renderChart();
		await user.tab();
		// A discrete event flushes the latch, so the table exists before any key.
		expect(screen.getByRole("table")).toBeInTheDocument();
		expect(rootOf(container)).toHaveAttribute("data-engaged");
		await user.keyboard("{ArrowRight}");
		const status = screen.getByRole("status");
		await vi.waitFor(() => {
			expect(status.textContent).toContain("p50: 120");
		});
	});

	test("entering the viewport paints but mounts no data table; focus mounts it and leaving keeps it", () => {
		const stub = neverInView();
		const { container } = renderChart();
		const plot = plotOf(container);
		act(() => {
			stub.enter(plot);
		});
		// A list of sparklines in view must not hold a table per cell.
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		expect(rootOf(container)).not.toHaveAttribute("data-engaged");
		engageChart();
		expect(screen.getByRole("table")).toBeInTheDocument();
		act(() => {
			stub.leave(plot);
		});
		// A latch that follows visibility would unmount the table under a reader.
		expect(screen.getByRole("table")).toBeInTheDocument();
		expect(rootOf(container)).toHaveAttribute("data-engaged");
	});

	test("a consumer data-engaged never overrides the latch", () => {
		neverInView();
		const { container } = renderChart({ "data-engaged": "" });
		// A spread after the latch would let a wider props object lie about it.
		expect(rootOf(container)).not.toHaveAttribute("data-engaged");
	});

	test("a consumer onFocus runs once and focus still engages the chart", async () => {
		neverInView();
		const user = userEvent.setup();
		const onFocus = vi.fn<(event: FocusEvent<HTMLDivElement>) => void>();
		const { container } = renderChart({ onFocus });
		await user.tab();
		expect(onFocus).toHaveBeenCalledTimes(1);
		expect(onFocus).toHaveBeenLastCalledWith(expect.objectContaining({ type: "focus" }));
		expect(rootOf(container)).toHaveAttribute("data-engaged");
	});
});

describe("LineChart machine-readable data table", () => {
	test("date row headers expose exact ISO timestamps via <time dateTime>", () => {
		renderChart();
		engageChart();
		// Agents scrape the exact timestamp from the attribute; AT still reads
		// the display-formatted text content.
		const [firstRowHeader] = screen.getAllByRole("rowheader");
		const time = firstRowHeader?.querySelector("time");
		expect(time).not.toBeNull();
		expect(time?.getAttribute("datetime")).toBe("2026-07-18T10:00:00.000Z");
	});

	test("value cells expose the raw number via data-value alongside locale-formatted text", () => {
		render(
			<LineChart.Root
				data={[{ time: new Date("2026-07-18T10:00:00Z"), p50: 1284.5 }]}
				xKey="time"
				aria-label="Request latency"
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		engageChart();
		const cell = screen.getByRole("cell", { name: "1,284.5" });
		expect(cell.getAttribute("data-value")).toBe("1284.5");
	});

	test("null cells render an em dash and carry no data-value", () => {
		render(
			<LineChart.Root
				data={[{ time: new Date("2026-07-18T10:00:00Z"), p50: null }]}
				xKey="time"
				aria-label="Request latency"
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		engageChart();
		const cell = screen.getByRole("cell", { name: "—" });
		expect(cell.hasAttribute("data-value")).toBe(false);
	});
});

describe("LineChart.CopyButton", () => {
	test("copies the chart data as a machine-stable markdown table", async () => {
		const user = userEvent.setup();
		const onCopy = vi.fn<(value: string) => void>();
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" />
				<LineChart.CopyButton onCopy={onCopy} />
			</LineChart.Root>,
		);
		await user.click(screen.getByRole("button", { name: "Copy data as Markdown" }));
		await vi.waitFor(() => {
			expect(onCopy).toHaveBeenCalledExactlyOnceWith(
				[
					"| time | p50 | p99 |",
					"| --- | --- | --- |",
					"| 2026-07-18T10:00:00.000Z | 120 | 480 |",
					"| 2026-07-18T10:01:00.000Z | 132 | 510 |",
					"| 2026-07-18T10:02:00.000Z | 101 | 460 |",
				].join("\n"),
			);
		});
	});

	test("copies the current rows after a data update, not the mount-time rows", async () => {
		const user = userEvent.setup();
		const onCopy = vi.fn<(value: string) => void>();
		const { rerender } = render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.CopyButton onCopy={onCopy} />
			</LineChart.Root>,
		);
		rerender(
			<LineChart.Root
				data={[{ time: new Date("2026-07-18T11:00:00Z"), p50: 777 }]}
				xKey="time"
				aria-label="Request latency"
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.CopyButton onCopy={onCopy} />
			</LineChart.Root>,
		);
		await user.click(screen.getByRole("button", { name: "Copy data as Markdown" }));
		await vi.waitFor(() => {
			expect(onCopy).toHaveBeenCalledExactlyOnceWith(
				["| time | p50 |", "| --- | --- |", "| 2026-07-18T11:00:00.000Z | 777 |"].join("\n"),
			);
		});
	});

	test("uses the label prop as the accessible name", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.CopyButton label="Copy latency data" />
			</LineChart.Root>,
		);
		expect(screen.getByRole("button", { name: "Copy latency data" })).toBeInTheDocument();
	});

	test("announces 'Copied' through one live region shared by every copy button", async () => {
		const user = userEvent.setup();
		render(
			<>
				{["Request latency", "Error rate"].map((label) => (
					<LineChart.Root key={label} data={data} xKey="time" aria-label={label}>
						<LineChart.Line dataKey="p50" label="p50" color="blue" />
						<LineChart.CopyButton />
					</LineChart.Root>
				))}
			</>,
		);
		// Why the slot: each chart's keyboard announcer is another `role="status"`.
		const [status, ...rest] = document.body.querySelectorAll(
			':scope > [data-slot="shared-status"]',
		);
		expect(rest).toHaveLength(0);
		expect(status).toHaveTextContent("");

		const buttons = screen.getAllByRole("button", { name: "Copy data as Markdown" });
		await user.click(buttons.at(-1) as HTMLElement);

		await vi.waitFor(() => {
			expect(status).toHaveTextContent("Copied");
		});
	});

	test("rendered outside Root throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<LineChart.CopyButton />)).toThrow(
			/LineChart\.CopyButton must be composed inside LineChart\.Root/,
		);
	});
});

describe("LineChart data slots", () => {
	// Every row is public API: a rename breaks consumer CSS, and nothing else in
	// the suite would notice.
	test.each([
		["line-chart", "DIV"],
		["line-chart-plot", "DIV"],
		["line-chart-svg", "svg"],
		["line-chart-crosshair", "DIV"],
		["line-chart-hover-band", "DIV"],
		["line-chart-markers", "DIV"],
		["line-chart-tooltip", "DIV"],
		["line-chart-legend", "DIV"],
		["line-chart-description", "SPAN"],
		["line-chart-data-table", "DIV"],
	])("%s lands on a %s", async (slot, tagName) => {
		const user = userEvent.setup();
		const { container } = renderChart();
		engageChart();
		// The tooltip surface mounts on the first hover or keyboard step.
		await user.keyboard("{ArrowRight}");
		const element = container.querySelector(`[data-slot="${slot}"]`);
		expect(element).toBeInTheDocument();
		expect(element?.tagName).toBe(tagName);
	});

	test("the three hover layers arrive in the plot on the first step and stay hidden from assistive tech", async () => {
		const user = userEvent.setup();
		const { container } = renderChart();
		const plot = container.querySelector('[data-slot="line-chart-plot"]');
		const layers = ["line-chart-crosshair", "line-chart-hover-band", "line-chart-markers"];
		// A chart nobody points at holds no hover layers.
		for (const slot of layers) {
			expect(container.querySelector(`[data-slot="${slot}"]`)).toBeNull();
		}
		engageChart();
		await user.keyboard("{ArrowRight}");
		for (const slot of layers) {
			const layer = container.querySelector(`[data-slot="${slot}"]`);
			expect(plot?.contains(layer ?? null)).toBe(true);
			expect(layer).toHaveAttribute("aria-hidden", "true");
		}
	});
});

test("a LineChart part rendered outside Root throws", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	expect(() => render(<LineChart.Line dataKey="p50" color="emerald" />)).toThrow(
		/LineChart\.Line must be composed inside LineChart\.Root/,
	);
});

test("a BarChart.Bar composed inside LineChart.Root throws", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	expect(() =>
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Cross-family chart">
				<BarChart.Bar dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		),
	).toThrow(
		/BarChart\.Bar cannot be composed inside LineChart\.Root\. A bar needs a slot for each category, which only BarChart\.Root has\./,
	);
});

describe("LineChart.Legend", () => {
	test("renders series labels with color keys for multi-series charts", () => {
		const { container } = renderChart();
		const legend = container.querySelector('[data-slot="line-chart-legend"]');
		expect(legend).toBeInTheDocument();
		expect(legend?.textContent).toContain("p50");
		expect(legend?.textContent).toContain("p99");
	});

	test("renders nothing for a single series (the title already names it)", () => {
		const { container } = render(
			<LineChart.Root data={data} xKey="time" aria-label="p50 latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Legend />
			</LineChart.Root>,
		);
		expect(container.querySelector('[data-slot="line-chart-legend"]')).not.toBeInTheDocument();
	});

	test("supports a render-prop for custom legends", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" />
				<LineChart.Legend>
					{(series) => series.map((entry) => <span key={entry.dataKey}>custom {entry.label}</span>)}
				</LineChart.Legend>
			</LineChart.Root>,
		);
		expect(screen.getByText("custom p50")).toBeInTheDocument();
		expect(screen.getByText("custom p99")).toBeInTheDocument();
	});

	test("legend keys wear each series' glyph on the stroke", () => {
		// Regression: line keys were bare strokes, so `shape` (the redundant
		// encoding alongside color) never reached the legend.
		const { container } = render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" shape="triangle" color="emerald" />
				<LineChart.Legend />
			</LineChart.Root>,
		);
		const legend = container.querySelector('[data-slot="line-chart-legend"]');
		const swatches = legend == null ? [] : [...legend.querySelectorAll("span[data-shape]")];
		expect(swatches.map((swatch) => swatch.getAttribute("data-shape"))).toEqual([
			"circle",
			"triangle",
		]);
	});
});

describe("LineChart keyboard interaction", () => {
	test("arrow keys step the active datum and render the tooltip readout with the formatted date", async () => {
		const user = userEvent.setup();
		renderChart();
		const overlay = screen.getByRole("application");
		await user.tab();
		expect(overlay).toHaveFocus();
		await user.keyboard("{ArrowRight}");
		// The tooltip readout shows the first datum: the default-formatted date
		// label (short month, e.g. "Jul") and both series.
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("Jul");
		expect(tooltip?.textContent).toContain("p50");
		expect(tooltip?.textContent).toContain("120");
		await user.keyboard("{ArrowRight}");
		expect(tooltip?.textContent).toContain("132");
		await user.keyboard("{End}");
		expect(tooltip?.textContent).toContain("101");
		await user.keyboard("{Home}");
		expect(tooltip?.textContent).toContain("120");
	});

	test("keyboard stepping announces the datum politely", async () => {
		const user = userEvent.setup();
		renderChart();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const status = await screen.findByRole("status");
		await vi.waitFor(() => {
			expect(status.textContent).toContain("Jul");
			expect(status.textContent).toContain("p50: 120");
		});
	});

	test("unsorted time rows are sorted at ingest so ArrowRight lands on the earliest timestamp", async () => {
		const user = userEvent.setup();
		const unsorted = [
			{ time: new Date("2026-07-18T10:02:00Z"), p50: 333 },
			{ time: new Date("2026-07-18T10:00:00Z"), p50: 111 },
			{ time: new Date("2026-07-18T10:01:00Z"), p50: 222 },
		];
		render(
			<LineChart.Root data={unsorted} xKey="time" aria-label="Unsorted latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		// The engine's contract is the sorted view: index 0 is the earliest
		// timestamp's row (111), not the first row passed (333).
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("111");
		expect(tooltip?.textContent).not.toContain("333");
		await user.keyboard("{ArrowRight}");
		expect(tooltip?.textContent).toContain("222");
	});

	test("unsorted rows with a tied x keep their data order, and a row with no x drops", async () => {
		const user = userEvent.setup();
		const unsorted = [
			{ time: new Date("2026-07-18T10:01:00Z"), p50: 222 },
			{ time: new Date("2026-07-18T10:00:00Z"), p50: 111 },
			{ time: null, p50: 999 },
			{ time: new Date("2026-07-18T10:00:00Z"), p50: 112 },
		];
		render(
			<LineChart.Root data={unsorted} xKey="time" aria-label="Unsorted latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		// The tooltip mounts on the first step.
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("111");
		await user.keyboard("{ArrowRight}");
		expect(tooltip?.textContent).toContain("112");
		await user.keyboard("{ArrowRight}");
		expect(tooltip?.textContent).toContain("222");
		// The last step stays on the last row: the row with no x has no position.
		await user.keyboard("{ArrowRight}");
		expect(tooltip?.textContent).toContain("222");
		expect(tooltip?.textContent).not.toContain("999");
	});

	test("Escape clears the active datum", async () => {
		const user = userEvent.setup();
		renderChart();
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("120");
		await user.keyboard("{Escape}");
		expect(tooltip?.textContent).toBe("");
	});

	test("Enter activates the current datum with its row", async () => {
		const user = userEvent.setup();
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		renderChart({ onDatumActivate });
		await user.tab();
		await user.keyboard("{ArrowRight}{Enter}");
		expect(onDatumActivate).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				index: 0,
				xValue: new Date("2026-07-18T10:00:00Z"),
				datum: data[0],
				dataKey: null,
			}),
		);
	});

	test("onActiveIndexChange reports keyboard movement once per step", async () => {
		const user = userEvent.setup();
		const onActiveIndexChange = vi.fn<(index: number | null) => void>();
		renderChart({ onActiveIndexChange });
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
		expect(onActiveIndexChange).toHaveBeenLastCalledWith(0);
		await user.keyboard("{ArrowRight}");
		expect(onActiveIndexChange).toHaveBeenCalledTimes(2);
		expect(onActiveIndexChange).toHaveBeenLastCalledWith(1);
	});
});

describe("LineChart.Tooltip customization", () => {
	test("valueFormat, labelFormat, and footer customize the readout", async () => {
		const user = userEvent.setup();
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Tooltip
					labelFormat={(value) =>
						value instanceof Date ? `Time: ${value.toISOString()}` : String(value)
					}
					valueFormat={(value) => `${value}ms`}
					footer="Click to view logs"
				/>
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("Time: 2026-07-18T10:00:00.000Z");
		expect(tooltip?.textContent).toContain("120ms");
		expect(tooltip?.textContent).toContain("Click to view logs");
	});

	test("the render-prop children replaces the readout entirely", async () => {
		const user = userEvent.setup();
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Tooltip>
					{(snapshot) => <strong>{`Custom readout for index ${snapshot.index}`}</strong>}
				</LineChart.Tooltip>
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		expect(screen.getByText("Custom readout for index 0")).toBeInTheDocument();
	});

	test("null values render as an em dash, never zero", async () => {
		const user = userEvent.setup();
		const gappy = [
			{ time: new Date("2026-07-18T10:00:00Z"), p50: 120, p99: null },
			{ time: new Date("2026-07-18T10:01:00Z"), p50: 132, p99: 510 },
		];
		render(
			<LineChart.Root data={gappy} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.Line dataKey="p99" label="p99" color="emerald" />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("—");
		expect(tooltip?.textContent).not.toContain("p990");
	});

	test("a mid-series gap ingests without crashing and still reads as an em dash", async () => {
		// The stroke's shape is canvas ink, so line-chart.browser.test.tsx asserts
		// `connectNulls` against real pixels. This covers the ingest and readout
		// path: a NaN column in the middle of a series must not poison the tooltip.
		const user = userEvent.setup();
		const gappy = [
			{ time: new Date("2026-07-18T10:00:00Z"), p50: 120 },
			{ time: new Date("2026-07-18T10:01:00Z"), p50: null },
			{ time: new Date("2026-07-18T10:02:00Z"), p50: 140 },
		];
		render(
			<LineChart.Root data={gappy} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" connectNulls color="blue" />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{ArrowRight}{ArrowRight}");
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("—");
		expect(tooltip?.textContent).not.toContain("p500");
	});
});

test("swapping data and a series dataKey in the same commit does not crash", () => {
	// Regression: the series re-registration used to trigger an ingest
	// against the PREVIOUS commit's rows (child effects run before the
	// parent's), so the dataKey fail-fast threw even though the new data
	// contains the new key.
	const memRows = [
		{ time: new Date("2026-07-18T10:00:00Z"), mem: 61 },
		{ time: new Date("2026-07-18T10:01:00Z"), mem: 66 },
	];
	const cpuRows = [
		{ time: new Date("2026-07-18T10:00:00Z"), cpu: 12 },
		{ time: new Date("2026-07-18T10:01:00Z"), cpu: 19 },
	];
	const { rerender } = render(
		<LineChart.Root data={memRows} xKey="time" aria-label="Usage">
			<LineChart.Line dataKey="mem" label="mem" color="blue" />
		</LineChart.Root>,
	);
	engageChart();
	expect(screen.getByRole("columnheader", { name: "mem" })).toBeInTheDocument();
	rerender(
		<LineChart.Root data={cpuRows} xKey="time" aria-label="Usage">
			<LineChart.Line dataKey="cpu" label="cpu" color="blue" />
		</LineChart.Root>,
	);
	expect(screen.getByRole("columnheader", { name: "cpu" })).toBeInTheDocument();
	expect(screen.getByRole("cell", { name: "19" })).toBeInTheDocument();
});

describe("LineChart public index space", () => {
	// The consumer's rows arrive newest-first; the engine sorts ascending
	// internally, but every public index must address THEIR array.
	const unsorted = [
		{ time: new Date("2026-07-18T10:02:00Z"), p50: 333 },
		{ time: new Date("2026-07-18T10:00:00Z"), p50: 111 },
		{ time: new Date("2026-07-18T10:01:00Z"), p50: 222 },
	];

	test("activation and index callbacks report indexes into the consumer's data array", async () => {
		const user = userEvent.setup();
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		const onActiveIndexChange = vi.fn<(index: number | null) => void>();
		render(
			<LineChart.Root
				data={unsorted}
				xKey="time"
				aria-label="Unsorted latency"
				onDatumActivate={onDatumActivate}
				onActiveIndexChange={onActiveIndexChange}
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		await user.tab();
		// Home = the earliest timestamp = the consumer's SECOND row.
		await user.keyboard("{Home}{Enter}");
		expect(onActiveIndexChange).toHaveBeenCalledExactlyOnceWith(1);
		expect(onDatumActivate).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ index: 1, datum: unsorted[1] }),
		);
	});

	test("a controlled activeIndex addresses the consumer's data array for unsorted rows", () => {
		render(
			<LineChart.Root data={unsorted} xKey="time" aria-label="Unsorted latency" activeIndex={1}>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		// data[1] is the 111 row regardless of the engine's internal sort.
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("111");
		expect(tooltip?.textContent).not.toContain("333");
	});
});

describe("LineChart pointer activation", () => {
	test("a pointer released over the chart activates only when the press began on it", () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		renderChart({ onDatumActivate });
		const overlay = screen.getByRole("application");
		// Down began elsewhere (text selection, a press on the legend): the
		// release over the plot must not activate.
		fireEvent.pointerMove(overlay);
		fireEvent.pointerUp(overlay);
		expect(onDatumActivate).not.toHaveBeenCalled();
		// A real press on the overlay still activates.
		fireEvent.pointerDown(overlay);
		fireEvent.pointerUp(overlay);
		expect(onDatumActivate).toHaveBeenCalledTimes(1);
	});

	test("leaving the plot mid-press cancels activation (drag away to cancel)", () => {
		const onDatumActivate = vi.fn<(event: ChartDatumEvent) => void>();
		renderChart({ onDatumActivate });
		const overlay = screen.getByRole("application");
		fireEvent.pointerDown(overlay);
		fireEvent.pointerLeave(overlay);
		fireEvent.pointerUp(overlay);
		expect(onDatumActivate).not.toHaveBeenCalled();
	});
});

describe("LineChart degenerate x data", () => {
	test("x values that cannot live on the requested scale throw instead of rendering a blank chart", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root
					data={[
						{ time: "1", p50: 1 },
						{ time: "2", p50: 2 },
					]}
					xKey="time"
					xScale="linear"
					aria-label="Numeric strings"
				>
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>,
			),
		).toThrow(/LineChart\.Root could not read any "time" values as numbers/);
	});

	test("an xKey matching no row throws with the available keys", () => {
		// Loosely-typed rows (API responses) evade the compile-time xKey check,
		// which is exactly the hole the runtime invariant backstops.
		const untypedRows: Array<Record<string, unknown>> = data;
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={untypedRows} xKey="tme" xScale="time" aria-label="Typo chart">
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>,
			),
		).toThrow(/LineChart\.Root xKey "tme" does not match any key.*time, p50, p99/);
	});

	test("an Infinity value renders as a gap instead of blanking the chart", async () => {
		const user = userEvent.setup();
		render(
			<LineChart.Root
				data={[
					{ time: new Date("2026-07-18T10:00:00Z"), p50: 120 },
					{ time: new Date("2026-07-18T10:01:00Z"), p50: Number.POSITIVE_INFINITY },
				]}
				xKey="time"
				aria-label="Rate"
			>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		await user.tab();
		await user.keyboard("{End}");
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("—");
		await user.keyboard("{Home}");
		expect(tooltip?.textContent).toContain("120");
	});
});

test("the midnight sample in an hourly series keeps its time of day", () => {
	// Granularity is a dataset property: the local-midnight sample inside an
	// hourly series must not collapse to a bare date while its neighbors
	// carry times. Local-time constructors keep this TZ-agnostic.
	const hourly = [
		{ time: new Date(2026, 6, 17, 23, 0), p50: 1 },
		{ time: new Date(2026, 6, 18, 0, 0), p50: 2 },
	];
	render(
		<LineChart.Root data={hourly} xKey="time" aria-label="Hourly latency">
			<LineChart.Line dataKey="p50" label="p50" color="blue" />
		</LineChart.Root>,
	);
	engageChart();
	const rowHeaders = screen.getAllByRole("rowheader");
	expect(rowHeaders[1]?.textContent).toMatch(/12:00\sAM/);
});

describe("LineChart controlled activeIndex", () => {
	test("a controlled activeIndex drives the tooltip readout", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency" activeIndex={1}>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("Jul");
		expect(tooltip?.textContent).toContain("132");
	});

	test("activeIndex null renders no readout", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency" activeIndex={null}>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		// The surface mounts on the first active datum, so none means no surface.
		expect(document.querySelector('[data-slot="line-chart-tooltip"]')).toBeNull();
	});

	test("keyboard stepping on a controlled chart still announces politely", async () => {
		// Regression: the controlled echo used to republish with a
		// pointer-flavored snapshot, silencing the aria-live announcer.
		const ControlledChart = () => {
			const [active, setActive] = useState<number | null>(null);
			return (
				<LineChart.Root
					data={data}
					xKey="time"
					aria-label="Controlled latency"
					activeIndex={active}
					onActiveIndexChange={setActive}
				>
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
				</LineChart.Root>
			);
		};
		const user = userEvent.setup();
		render(<ControlledChart />);
		await user.tab();
		await user.keyboard("{ArrowRight}");
		const status = await screen.findByRole("status");
		await vi.waitFor(() => {
			expect(status.textContent).toContain("p50: 120");
		});
	});

	test("removing the activeIndex prop clears the readout instead of freezing it", () => {
		// Regression: leaving controlled mode used to resurrect the stale
		// pre-controlled index while the tooltip kept the controlled snapshot.
		const { rerender } = render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency" activeIndex={1}>
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
		expect(tooltip?.textContent).toContain("132");
		rerender(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);
		expect(tooltip?.textContent).toBe("");
	});
});

test("rows with unparseable timestamps are dropped without blanking the chart or crashing the tooltip", async () => {
	// Regression: a NaN epoch used to poison the x domain into NaN (blank
	// chart) and crash Intl date formatting in the tooltip on hover.
	const user = userEvent.setup();
	const gappyRows = [
		{ time: new Date("2026-07-18T10:00:00Z"), p50: 111 },
		{ time: null, p50: 999 },
		{ time: new Date("2026-07-18T10:01:00Z"), p50: 222 },
	];
	render(
		<LineChart.Root data={gappyRows} xKey="time" xScale="time" aria-label="Latency">
			<LineChart.Line dataKey="p50" label="p50" color="blue" />
		</LineChart.Root>,
	);
	await user.tab();
	await user.keyboard("{Home}");
	const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
	expect(tooltip?.textContent).toContain("111");
	await user.keyboard("{End}");
	expect(tooltip?.textContent).toContain("222");
	// The invalid row is unreachable by stepping: only two positions exist.
	await user.keyboard("{Home}{ArrowRight}");
	expect(tooltip?.textContent).toContain("222");
});

describe("LineChart decorative mode", () => {
	const renderDecorative = () =>
		render(
			<LineChart.Root data={data} xKey="time" mode="decorative">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
			</LineChart.Root>,
		);

	test("hides the visualization from assistive tech and needs no accessible name", () => {
		const { container } = renderDecorative();
		expect(container.querySelector('[data-slot="line-chart"]')).toHaveAttribute(
			"aria-hidden",
			"true",
		);
		// Decorative preserves the rendering; it only strips interaction + a11y.
		expect(container.querySelector('[data-slot="line-chart-svg"]')).toBeInTheDocument();
	});

	test("is inert: no interaction overlay, description, tab stop, data table, or live region", () => {
		const { container } = renderDecorative();
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
		// The description belongs to the overlay; the slot test above finds it on an interactive chart.
		expect(container.querySelector('[data-slot="line-chart-description"]')).not.toBeInTheDocument();
		// No overlay means nothing can engage it, so the latch stays off the element.
		expect(container.querySelector('[data-slot="line-chart"]')).not.toHaveAttribute("data-engaged");
		expect(container.querySelector("[tabindex]")).not.toBeInTheDocument();
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});
});

test("an AreaChart.Area composes inside LineChart.Root, and the readout lists both series", async () => {
	const user = userEvent.setup();
	render(
		<LineChart.Root data={data} xKey="time" aria-label="Latency with its band">
			<AreaChart.Area dataKey="p99" label="p99" color="blue" />
			<LineChart.Line dataKey="p50" label="p50" color="emerald" />
			<LineChart.Tooltip />
		</LineChart.Root>,
	);
	await user.tab();
	await user.keyboard("{ArrowRight}");
	const tooltip = document.querySelector('[data-slot="line-chart-tooltip"]');
	expect(tooltip?.textContent).toContain("p99480");
	expect(tooltip?.textContent).toContain("p50120");
});

describe("LineChart.AxisTitle", () => {
	test("a hidden YAxis that overrides a titled YAxis on its side throws, as the server would render the title", () => {
		// Why the client: the server cannot see the override, which is why it throws.
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Request latency">
					<LineChart.Line dataKey="p50" label="p50" color="blue" />
					<LineChart.YAxis>
						<LineChart.AxisTitle>Latency</LineChart.AxisTitle>
					</LineChart.YAxis>
					<LineChart.YAxis hidden />
				</LineChart.Root>,
			),
		).toThrow(/Set `hidden` on the titled YAxis/);
	});

	test("a titled YAxis that turns hidden off shows its title", () => {
		const chart = (hidden: boolean) => (
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.YAxis hidden={hidden}>
					<LineChart.AxisTitle>Latency</LineChart.AxisTitle>
				</LineChart.YAxis>
			</LineChart.Root>
		);
		const { rerender, container } = render(chart(true));
		rerender(chart(false));
		expect(container.querySelector('[data-slot="line-chart-axis-title"]')?.textContent).toBe(
			"Latency",
		);
	});

	test("the x title heads the data table's x column, and a y title heads nothing", () => {
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.YAxis>
					<LineChart.AxisTitle>Latency</LineChart.AxisTitle>
				</LineChart.YAxis>
				<LineChart.XAxis>
					<LineChart.AxisTitle>
						Time <abbr title="Coordinated Universal Time">UTC</abbr>
					</LineChart.AxisTitle>
				</LineChart.XAxis>
			</LineChart.Root>,
		);
		engageChart();
		const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
		expect(headers).toEqual(["Time UTC", "p50"]);
	});

	test("the x column falls back to the xKey when the x title unmounts", () => {
		const chart = (title: boolean) => (
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					{title && <LineChart.AxisTitle>When</LineChart.AxisTitle>}
				</LineChart.XAxis>
			</LineChart.Root>
		);
		const { rerender } = render(chart(true));
		engageChart();
		expect(screen.getByRole("columnheader", { name: "When" })).toBeInTheDocument();
		rerender(chart(false));
		expect(screen.getByRole("columnheader", { name: "time" })).toBeInTheDocument();
	});

	test("renders visible text with its slot and axis, and an asChild element keeps them", () => {
		const { container } = render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					<LineChart.AxisTitle>Time</LineChart.AxisTitle>
				</LineChart.XAxis>
				<LineChart.YAxis side="right">
					<LineChart.AxisTitle asChild>
						<h3>Errors</h3>
					</LineChart.AxisTitle>
				</LineChart.YAxis>
			</LineChart.Root>,
		);
		const titles = [...container.querySelectorAll('[data-slot="line-chart-axis-title"]')];
		expect(
			titles.map((title) => [title.tagName, title.getAttribute("data-axis"), title.textContent]),
		).toEqual([
			["DIV", "x", "Time"],
			["H3", "y", "Errors"],
		]);
	});

	test("the table header reads the title's text, not a copy of its controls or props", () => {
		// An asChild target spreads the props it gets, as `Slot` requires.
		const Label = ({ text, ...props }: ComponentProps<"span"> & { text: string }) => (
			<span {...props}>{text}</span>
		);
		const chart = (title: string) => (
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					<LineChart.AxisTitle asChild>
						<Label text={title} />
					</LineChart.AxisTitle>
				</LineChart.XAxis>
				<LineChart.YAxis>
					<LineChart.AxisTitle>
						Latency <button type="button">Switch units</button>
					</LineChart.AxisTitle>
				</LineChart.YAxis>
			</LineChart.Root>
		);
		const { rerender } = render(chart("Time"));
		engageChart();
		expect(screen.getByRole("columnheader", { name: "Time" })).toBeInTheDocument();
		// The y title's button stays the one control; the table copies no title.
		expect(screen.getAllByRole("button", { name: "Switch units" })).toHaveLength(1);
		rerender(chart("When"));
		expect(screen.getByRole("columnheader", { name: "When" })).toBeInTheDocument();
	});

	test("the server renders each 2D title and no 3D title, and hydrates with no mismatch", () => {
		const chart = (
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					<LineChart.AxisTitle>Time</LineChart.AxisTitle>
				</LineChart.XAxis>
				<LineChart.YAxis>
					<LineChart.AxisTitle>Latency</LineChart.AxisTitle>
				</LineChart.YAxis>
			</LineChart.Root>
		);
		const html = renderToString(chart);
		const container = document.createElement("div");
		container.innerHTML = html;
		const titles = [...container.querySelectorAll("[data-axis]")];
		expect(titles.map((title) => [title.getAttribute("data-axis"), title.textContent])).toEqual([
			["x", "Time"],
			["y", "Latency"],
		]);
		// Why the class: the server reserves the tick band, so the title does not move.
		expect(titles[1]?.className).toContain("mb-[24px]");
		document.body.append(container);
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();
		let root: Root | undefined;
		act(() => {
			root = hydrateRoot(container, chart, { onRecoverableError });
		});
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);
		act(() => {
			root?.unmount();
		});
		container.remove();
	});

	test("removing the winning x title hands the header to the title still mounted", () => {
		const chart = (both: boolean) => (
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					<>
						<LineChart.AxisTitle key="time">Time</LineChart.AxisTitle>
						{both && <LineChart.AxisTitle key="date">Date</LineChart.AxisTitle>}
					</>
				</LineChart.XAxis>
			</LineChart.Root>
		);
		const { rerender } = render(chart(true));
		engageChart();
		expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();
		rerender(chart(false));
		expect(screen.getByRole("columnheader", { name: "Time" })).toBeInTheDocument();
	});

	test("an override that unmounts on its own hands the header back to the title still mounted", () => {
		let hide = () => {};
		const Override = () => {
			const [shown, setShown] = useState(true);
			hide = () => setShown(false);
			return shown && <LineChart.AxisTitle>Date</LineChart.AxisTitle>;
		};
		render(
			<LineChart.Root data={data} xKey="time" aria-label="Request latency">
				<LineChart.Line dataKey="p50" label="p50" color="blue" />
				<LineChart.XAxis>
					<>
						<LineChart.AxisTitle>Time</LineChart.AxisTitle>
						<Override />
					</>
				</LineChart.XAxis>
			</LineChart.Root>,
		);
		engageChart();
		expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();
		act(() => hide());
		expect(screen.getByRole("columnheader", { name: "Time" })).toBeInTheDocument();
	});

	test("throws outside an axis", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<LineChart.Root data={data} xKey="time" aria-label="Request latency">
					<LineChart.AxisTitle>Time</LineChart.AxisTitle>
				</LineChart.Root>,
			),
		).toThrow(/LineChart\.AxisTitle must be composed inside LineChart\.XAxis or LineChart\.YAxis/);
	});
});

/**
 * Type-level contracts, owned by `pnpm typecheck` and not by a `test()`. A
 * `@ts-expect-error` that compiles is the assertion.
 *
 * A reference line takes `x` or `y`, never both, and `yAxis` places only a
 * `y`. A time axis takes a `Date` domain. A bar chart's axis and reference
 * line take no x value.
 */
export function xDomainTypeContracts() {
	return (
		<>
			<LineChart.XAxis domain={[new Date("2026-07-18T10:00:00Z"), "auto"]} />
			<LineChart.ReferenceLine x={new Date("2026-07-18T10:01:00Z")} label="Deploy" />
			{/* @ts-expect-error -- a line marks one axis */}
			<LineChart.ReferenceLine x={0} y={1} />
			{/* @ts-expect-error -- `yAxis` places a `y` */}
			<LineChart.ReferenceLine x={0} yAxis="right" />
			{/* @ts-expect-error -- a band axis has no place between its categories */}
			<BarChart.XAxis domain={[0, 1]} />
			{/* @ts-expect-error -- a band axis has no place between its categories */}
			<BarChart.ReferenceLine x={0} />
		</>
	);
}
