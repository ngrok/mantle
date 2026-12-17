// oxlint-disable typescript/no-deprecated -- Why: these tests cover `DataTable.Row` `onClick`, which still ships until it is removed.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, type ReactNode, useMemo } from "react";
import invariant from "tiny-invariant";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import type { ButtonAppearance, ButtonIntent } from "../button/index.js";
import * as Empty from "../empty/empty-parts.js";
import * as DataTable from "./data-table-parts.js";
import {
	createColumnHelper,
	createExpandedRowModel,
	createPaginatedRowModel,
	createSortedRowModel,
	rowExpandingFeature,
	rowPaginationFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	tableFeatures,
	useTable,
} from "./index.js";

type Row = { id: string; name: string; email: string };

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Row>();
const columns = columnHelper.columns([
	columnHelper.accessor("name", {
		id: "name",
		header: () => <DataTable.Header>Name</DataTable.Header>,
		cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
	}),
	columnHelper.accessor("email", {
		id: "email",
		header: () => <DataTable.Header>Email</DataTable.Header>,
		cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
	}),
]);
const data: Row[] = [{ id: "row-1", name: "Alice", email: "alice@example.com" }];

// Why omit `renderExpanded`: its `row` parameter is typed against the generic
// constraint, and v9 rows are invariant in their features, so the spread cannot
// unify with the concrete row. This harness renders no detail panel.
function Harness(props: Omit<ComponentProps<typeof DataTable.Row>, "row" | "renderExpanded">) {
	const table = useTable({ features, data, columns });
	const row = table.getRowModel().rows[0];
	invariant(row, "Harness expected at least one row");
	return (
		<DataTable.Root table={table}>
			<DataTable.Body>
				<DataTable.Row data-testid="row" row={row} {...props} />
			</DataTable.Body>
		</DataTable.Root>
	);
}

// Why browser mode: the guard reads the live `Selection`, and only a real mouse
// drag proves that the browser fires `click` on the row after it selects text.
describe("DataTable.Row (browser): text selection", () => {
	test("a drag-select across the row's cells skips onClick; a click on unselected text runs it", async () => {
		const handleClick = vi.fn<() => void>();
		render(<Harness onClick={handleClick} />);
		const nameCell = screen.getByRole("cell", { name: "Alice" });

		// A real drag: mouse down on the name, move to the email, mouse up. The
		// browser selects the text between and fires `click` on the common
		// ancestor, the row.
		await userEvent.dragAndDrop(nameCell, screen.getByRole("cell", { name: "alice@example.com" }));

		expect(document.getSelection()?.isCollapsed).toBe(false);
		expect(handleClick).not.toHaveBeenCalled();

		// A click on selected text collapses the selection on mouseup, after the
		// browser has already decided the click, so that click only deselects.
		// Why aim at the selection: engines start a drag's selection at different
		// character edges, so the drag's start point can sit just outside it.
		const selected = document.getSelection()?.getRangeAt(0).getClientRects()[0];
		invariant(selected, "expected the drag to select text in the name cell");
		const cell = nameCell.getBoundingClientRect();
		await userEvent.click(nameCell, {
			position: {
				x: (selected.left + selected.right) / 2 - cell.left,
				y: (selected.top + selected.bottom) / 2 - cell.top,
			},
		});
		expect(document.getSelection()?.isCollapsed).toBe(true);
		expect(handleClick).not.toHaveBeenCalled();

		// With nothing selected, the same click runs the handler.
		await userEvent.click(nameCell);
		expect(handleClick).toHaveBeenCalledTimes(1);
	});

	test("a press on selected text with no click after it does not block a later click", async () => {
		const handleClick = vi.fn<() => void>();
		render(<Harness onClick={handleClick} />);
		const nameCell = screen.getByRole("cell", { name: "Alice" });
		await userEvent.dragAndDrop(nameCell, screen.getByRole("cell", { name: "alice@example.com" }));
		const selected = document.getSelection()?.getRangeAt(0).getClientRects()[0];
		invariant(selected, "expected the drag to select text in the name cell");
		const cell = nameCell.getBoundingClientRect();

		// A right click fires no `click`. Then the selection clears elsewhere, and
		// a keyboard or script click reaches the row with no press before it.
		await userEvent.click(nameCell, {
			button: "right",
			position: {
				x: (selected.left + selected.right) / 2 - cell.left,
				y: (selected.top + selected.bottom) / 2 - cell.top,
			},
		});
		document.getSelection()?.removeAllRanges();
		screen.getByTestId("row").click();

		expect(handleClick).toHaveBeenCalledTimes(1);
	});

	test("a selection anchored outside the row does not block onClick", () => {
		const handleClick = vi.fn<() => void>();
		render(
			<>
				<p>Elsewhere</p>
				<Harness onClick={handleClick} />
			</>,
		);
		document.getSelection()?.selectAllChildren(screen.getByText("Elsewhere"));

		// Synthesized on purpose: a real mousedown collapses the selection, and the
		// guard must ignore a selection that is not anchored in this row either way.
		fireEvent.click(screen.getByTestId("row"));
		expect(handleClick).toHaveBeenCalledTimes(1);
	});
});

const sortableFeatures = tableFeatures({
	rowSortingFeature,
	sortedRowModel: createSortedRowModel(),
	sortFns: { alphanumeric: sortFn_alphanumeric },
});
const sortableColumnHelper = createColumnHelper<typeof sortableFeatures, Row>();

// Why inline CSS: the browser project loads no Tailwind, so the two text
// utilities the mute gate chooses between are bare classes until these rules
// define them.
const HEADER_STYLE = `
.text-muted { color: rgb(1, 2, 3); }
.text-danger-600 { color: rgb(4, 5, 6); }
`;

type SortableHeaderHarnessProps = {
	appearance?: ButtonAppearance;
	intent?: ButtonIntent;
};

function SortableHeaderHarness({ appearance, intent }: SortableHeaderHarnessProps) {
	const sortableColumns = useMemo(
		() =>
			sortableColumnHelper.columns([
				sortableColumnHelper.accessor("name", {
					id: "name",
					header: (props) => (
						<DataTable.Header column={props.column}>
							<DataTable.HeaderSortButton
								column={props.column}
								sortingMode="alphanumeric"
								appearance={appearance}
								intent={intent}
							>
								Name
							</DataTable.HeaderSortButton>
						</DataTable.Header>
					),
					cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
				}),
			]),
		[appearance, intent],
	);
	const table = useTable({ features: sortableFeatures, data, columns: sortableColumns });
	return (
		<DataTable.Root table={table}>
			<DataTable.Head />
			<DataTable.Body>
				{table.getRowModel().rows.map((row) => (
					<DataTable.Row key={row.id} row={row} />
				))}
			</DataTable.Body>
		</DataTable.Root>
	);
}

// Why browser mode: the mute is a class tailwind-merge weighs against the tone
// class, so only the computed color shows which one survived the merge.
describe("DataTable.HeaderSortButton (browser): muted header text", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(() => {
		styleElement = document.createElement("style");
		styleElement.textContent = HEADER_STYLE;
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test("mutes the default ghost + neutral header", () => {
		render(<SortableHeaderHarness />);
		const button = screen.getByRole("button", { name: "Name" });
		expect(getComputedStyle(button).color).toBe("rgb(1, 2, 3)");
	});

	test("keeps a danger intent's tone instead of muting it", () => {
		render(<SortableHeaderHarness appearance="outlined" intent="danger" />);
		const button = screen.getByRole("button", { name: "Name" });
		expect(getComputedStyle(button).color).toBe("rgb(4, 5, 6)");
	});
});

type TreeRow = { id: string; name: string; subRows?: TreeRow[] };

const treeFeatures = tableFeatures({
	rowExpandingFeature,
	expandedRowModel: createExpandedRowModel(),
});
const treeColumnHelper = createColumnHelper<typeof treeFeatures, TreeRow>();
const treeColumns = treeColumnHelper.columns([
	treeColumnHelper.display({
		id: "expander",
		cell: (props) => (
			<DataTable.ControlCell>
				<DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
			</DataTable.ControlCell>
		),
	}),
	treeColumnHelper.accessor("name", {
		id: "name",
		cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
	}),
]);
const twoParents: TreeRow[] = [
	{
		id: "a",
		name: "a",
		subRows: [
			{ id: "a-1", name: "a-1" },
			{ id: "a-2", name: "a-2" },
		],
	},
	{
		id: "b",
		name: "b",
		subRows: [
			{ id: "b-1", name: "b-1" },
			{ id: "b-2", name: "b-2" },
		],
	},
	{ id: "tail", name: "tail" },
];

type TreeHarnessProps = {
	data: TreeRow[];
	/** Render a detail panel for each row, and select no state in `useTable`. */
	withPanelsAndNoState?: boolean;
};

function TreeHarness({ data, withPanelsAndNoState = false }: TreeHarnessProps) {
	const table = useTable(
		{
			features: treeFeatures,
			data,
			columns: treeColumns,
			getRowCanExpand: withPanelsAndNoState ? () => true : undefined,
			getSubRows: (row) => row.subRows,
			getRowId: (row) => row.id,
		},
		// A selector that leaves out the expanded state: `DataTable.Root` and this
		// component do not render again when a row expands.
		withPanelsAndNoState ? () => null : undefined,
	);
	return (
		<DataTable.Root table={table}>
			<DataTable.Body>
				{table.getRowModel().rows.map((row) => (
					<DataTable.Row
						key={row.id}
						row={row}
						renderExpanded={withPanelsAndNoState ? () => <span>Panel</span> : undefined}
					/>
				))}
			</DataTable.Body>
		</DataTable.Root>
	);
}

// Why inline CSS: the browser project loads no Tailwind. A tall panel gives its
// slide a long distance.
const ROW_STYLE = `[data-expanded-content] > td { height: 40px; }`;

function rowOf(text: string): HTMLTableRowElement {
	const row = screen.getByText(text).closest("tr");
	invariant(row, `expected a row for ${text}`);
	return row;
}

/** The offset the row that holds `text` shows at, `translate` included. */
function shownTop(text: string): number {
	return rowOf(text).getBoundingClientRect().top;
}

/** Whether the row that holds `text` has stopped sliding. */
function isSettled(text: string): boolean {
	return rowOf(text).getAnimations().length === 0;
}

/**
 * Stop each slide where it is, so a read before and after a commit compares one instant.
 * Why set `currentTime`: `pause()` on a running slide waits for the next frame. Until
 * then, a read in a later task sees the slide further on. Setting the time holds it at once.
 */
function pauseSlides(): void {
	for (const animation of document.getAnimations()) {
		const time = animation.currentTime;
		animation.pause();
		animation.currentTime = time;
	}
}

/**
 * Stop each slide at its first frame. Why not read at once: WebKit can run a
 * frame of the slide between the commit and the read.
 */
function rewindSlides(): void {
	for (const animation of document.getAnimations()) {
		animation.pause();
		animation.currentTime = 0;
	}
}

/** Run each slide to its end. */
function finishSlides(): void {
	for (const animation of document.getAnimations()) {
		animation.finish();
	}
}

/** Click a toggle and run the commit and its slide setup, but no frame. */
async function clickToggle(name: string): Promise<void> {
	const button = screen.getByRole("button", { name });
	await act(async () => {
		button.click();
	});
}

describe("DataTable row motion (browser)", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(() => {
		styleElement = document.createElement("style");
		styleElement.textContent = ROW_STYLE;
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test("slides the rows below a detail panel when no render of the root follows the expand", async () => {
		render(
			<TreeHarness
				data={[
					{ id: "a", name: "a" },
					{ id: "tail", name: "tail" },
				]}
				withPanelsAndNoState
			/>,
		);
		const startTop = shownTop("tail");

		await clickToggle("Show details for a");

		// The panel is in the layout, but the row below starts where it was.
		expect(screen.getByText("Panel")).toBeInTheDocument();
		rewindSlides();
		expect(shownTop("tail")).toBeCloseTo(startTop, 0);
		finishSlides();
		expect(isSettled("tail")).toBe(true);
		expect(shownTop("tail")).toBeGreaterThan(startTop + 40);
	});

	test("continues a slide from where the row shows when a second row expands", async () => {
		render(<TreeHarness data={twoParents} />);
		const startTop = shownTop("tail");
		await clickToggle("Expand a");
		pauseSlides();
		for (const animation of rowOf("tail").getAnimations()) {
			animation.currentTime = 30;
		}
		const midTop = shownTop("tail");
		expect(midTop).toBeGreaterThan(startTop);

		await clickToggle("Expand b");
		// Why rewind only the new slide: WebKit can run a frame of it before the
		// read, and the first slide stays paused where the test put it.
		for (const animation of document.getAnimations()) {
			if (animation.playState === "running") {
				animation.pause();
				animation.currentTime = 0;
			}
		}

		expect(shownTop("tail")).toBeCloseTo(midTop, 0);
		finishSlides();
		expect(isSettled("tail")).toBe(true);
	});

	test("keeps the rows below in place when a collapse commits during another", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<TreeHarness data={twoParents} />);
		const endTop = shownTop("tail");
		await clickToggle("Expand a");
		await clickToggle("Expand b");
		finishSlides();

		await clickToggle("Collapse a");
		await act(() => vi.advanceTimersByTimeAsync(100));
		await clickToggle("Collapse b");
		pauseSlides();
		const shownBefore = { b: shownTop("b"), tail: shownTop("tail") };
		// Run to the first collapse's commit only.
		await act(() => vi.advanceTimersByTimeAsync(100));
		// Why rewind the new slides: WebKit can run frames of them before the read.
		for (const animation of document.getAnimations()) {
			if (animation.playState !== "paused") {
				animation.pause();
				animation.currentTime = 0;
			}
		}

		expect(screen.queryByText("a-1")).not.toBeInTheDocument();
		expect(screen.getByText("b-1")).toBeInTheDocument();
		expect(shownTop("b")).toBeCloseTo(shownBefore.b, 0);
		expect(shownTop("tail")).toBeCloseTo(shownBefore.tail, 0);

		await act(() => vi.advanceTimersByTimeAsync(100));
		finishSlides();
		expect(screen.queryByText("b-1")).not.toBeInTheDocument();
		expect(isSettled("tail")).toBe(true);
		expect(shownTop("tail")).toBeCloseTo(endTop, 0);
	});
});

// Why module scope: new data on each render resets the expanded state.
const panelRows: TreeRow[] = [
	{ id: "a", name: "a" },
	{ id: "tail", name: "tail" },
];

/** A headed table with one detail panel, and content after it. */
function PanelHarness() {
	const table = useTable({
		features: treeFeatures,
		data: panelRows,
		columns: treeColumns,
		getRowCanExpand: () => true,
		getRowId: (row) => row.id,
	});
	return (
		<>
			<DataTable.Root table={table}>
				<DataTable.Head />
				<DataTable.Body>
					{table.getRowModel().rows.map((row) => (
						<DataTable.Row
							key={row.id}
							row={row}
							renderExpanded={() => <div style={{ height: 200 }}>Panel</div>}
						/>
					))}
				</DataTable.Body>
			</DataTable.Root>
			<p>After</p>
		</>
	);
}

const manyRows: TreeRow[] = Array.from({ length: 15 }, (_, index) => ({
	id: `p${index}`,
	name: `p${index}`,
}));

/** A table that shows `panelRows` or, on page 1, `manyRows` in a new body. */
function PagedHarness({
	page,
	splitTail = false,
	keyByOpen = false,
}: {
	page: 0 | 1;
	splitTail?: boolean;
	/** Give the first body a new key when row `a` opens or closes. */
	keyByOpen?: boolean;
}) {
	const table = useTable({
		features: treeFeatures,
		data: page === 0 ? panelRows : manyRows,
		columns: treeColumns,
		getRowCanExpand: () => true,
		getRowId: (row) => row.id,
	});
	const rows = table.getRowModel().rows;
	const renderRow = (row: (typeof rows)[number]) => (
		<DataTable.Row
			key={row.id}
			row={row}
			renderExpanded={() => <div style={{ height: 200 }}>Panel</div>}
		/>
	);
	return (
		<DataTable.Root table={table}>
			<DataTable.Head />
			<DataTable.Body key={keyByOpen ? String(table.getRow("a", true)?.getIsExpanded()) : page}>
				{rows.slice(0, splitTail ? 1 : undefined).map(renderRow)}
			</DataTable.Body>
			{splitTail && <DataTable.Body>{rows.slice(1).map(renderRow)}</DataTable.Body>}
		</DataTable.Root>
	);
}

const pagedFeatures = tableFeatures({
	rowExpandingFeature,
	rowPaginationFeature,
	expandedRowModel: createExpandedRowModel(),
	paginatedRowModel: createPaginatedRowModel(),
});
const pagedColumnHelper = createColumnHelper<typeof pagedFeatures, TreeRow>();
const pagedColumns = pagedColumnHelper.columns([
	pagedColumnHelper.display({
		id: "expander",
		cell: (props) => (
			<DataTable.ControlCell>
				<DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
			</DataTable.ControlCell>
		),
	}),
	pagedColumnHelper.accessor("name", {
		id: "name",
		cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
	}),
]);

const pagedRows: TreeRow[] = [
	{
		id: "a",
		name: "a",
		subRows: [
			{ id: "a-1", name: "a-1" },
			{ id: "a-2", name: "a-2" },
		],
	},
	...["b", "c", "d", "e"].map((id) => ({ id, name: id })),
];

/** A paginated table: a collapse pulls rows from the next page onto this one. */
function PaginatedHarness() {
	const table = useTable({
		features: pagedFeatures,
		data: pagedRows,
		columns: pagedColumns,
		getSubRows: (row) => row.subRows,
		getRowId: (row) => row.id,
		initialState: { expanded: { a: true }, pagination: { pageIndex: 0, pageSize: 4 } },
	});
	return (
		<DataTable.Root table={table}>
			<DataTable.Body>
				{table.getRowModel().rows.map((row) => (
					<DataTable.Row key={row.id} row={row} />
				))}
			</DataTable.Body>
		</DataTable.Root>
	);
}

/** A table whose parent keeps panel `a` open: it ignores each change to `expanded`. */
function VetoHarness() {
	const table = useTable({
		features: treeFeatures,
		data: panelRows,
		columns: treeColumns,
		getRowCanExpand: () => true,
		getRowId: (row) => row.id,
		state: { expanded: { a: true } },
		onExpandedChange: () => {},
	});
	return (
		<DataTable.Root table={table}>
			<DataTable.Body>
				{table.getRowModel().rows.map((row) => (
					<DataTable.Row
						key={row.id}
						row={row}
						renderExpanded={() => <div style={{ height: 200 }}>Panel</div>}
					/>
				))}
			</DataTable.Body>
		</DataTable.Root>
	);
}

const headedColumns = treeColumnHelper.columns([
	treeColumnHelper.display({
		id: "expander",
		header: () => <DataTable.ExpandHeader />,
		cell: (props) => (
			<DataTable.ControlCell>
				<DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
			</DataTable.ControlCell>
		),
	}),
	...(["name", "id"] as const).map((key) =>
		treeColumnHelper.accessor(key, {
			id: key,
			header: () => <DataTable.Header>{key}</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
	),
]);

const wideChildRows: TreeRow[] = [
	{
		id: "a",
		name: "a",
		subRows: [{ id: "a-1", name: "a sub-row whose name is much wider than any top-level row" }],
	},
	{ id: "tail", name: "tail" },
];

/** A headed table whose sub-row is wider than each top-level row. */
function WideSubRowHarness() {
	const table = useTable({
		features: treeFeatures,
		data: wideChildRows,
		columns: headedColumns,
		getSubRows: (row) => row.subRows,
		getRowId: (row) => row.id,
	});
	return (
		<div style={{ width: 600 }}>
			<DataTable.Root table={table}>
				<DataTable.Head />
				<DataTable.Body>
					{table.getRowModel().rows.map((row) => (
						<DataTable.Row key={row.id} row={row} />
					))}
				</DataTable.Body>
			</DataTable.Root>
		</div>
	);
}

// Why the shipped CSS: `Table.Root` clips with `overflow-hidden`, and the head
// selects the grid layout, so the geometry needs the real classes.
describe("DataTable collapse (browser): the table resizes with its rows", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(async () => {
		styleElement = document.createElement("style");
		styleElement.textContent = [
			"*, ::before, ::after { box-sizing: border-box; }",
			await commands.tailwindCss([
				"./data-table.tsx",
				"../table/table.tsx",
				"../table/table-root.tsx",
			]),
		].join("\n");
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test("shrinks the table with the rows, fades the panel, and moves nothing at the commit", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<PanelHarness />);
		const box = () => screen.getByRole("table").closest("[data-slot~='data-table']");
		const emptyBelowRows = () =>
			(box()?.getBoundingClientRect().bottom ?? 0) - rowOf("tail").getBoundingClientRect().bottom;
		const afterTop = () => screen.getByText("After").getBoundingClientRect().top;
		const closedAfterTop = afterTop();
		const restingSpace = emptyBelowRows();
		await clickToggle("Show details for a");
		finishSlides();
		const openAfterTop = afterTop();
		expect(openAfterTop).toBeGreaterThan(closedAfterTop + 150);

		await clickToggle("Hide details for a");
		const panel = screen.getByText("Panel").closest("tr");
		invariant(panel, "expected the panel row");
		pauseSlides();
		for (const animation of document.getAnimations()) {
			animation.currentTime = 30;
		}

		// Mid-collapse, the box ends at the last row, and the content after it moves up with it.
		// Why 2px: the row slide rounds each row to a whole pixel. Without the resize, the
		// space is the panel's height.
		expect(Math.abs(emptyBelowRows() - restingSpace)).toBeLessThan(2);
		expect(afterTop()).toBeLessThan(openAfterTop - 10);
		expect(afterTop()).toBeGreaterThan(closedAfterTop);
		// The panel fades; it does not vanish at once.
		expect(Number(getComputedStyle(panel).opacity)).toBeGreaterThan(0);

		// Run the slide to its end, where the box holds until the commit.
		for (const animation of document.getAnimations()) {
			animation.currentTime = 200;
		}
		const shownAfterTop = afterTop();
		await act(() => vi.advanceTimersByTimeAsync(200));
		// The commit moves nothing.
		expect(screen.queryByText("Panel")).not.toBeInTheDocument();
		expect(afterTop()).toBeCloseTo(shownAfterTop, 0);
		expect(afterTop()).toBeCloseTo(closedAfterTop, 0);
	});

	test("releases the height when a new body replaces the collapsing one", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const { rerender } = render(<PagedHarness page={0} />);
		await clickToggle("Show details for a");
		finishSlides();
		await clickToggle("Hide details for a");
		await act(() => vi.advanceTimersByTimeAsync(50));
		rerender(<PagedHarness page={1} />);
		await act(() => vi.advanceTimersByTimeAsync(300));
		finishSlides();

		const box = screen.getByRole("table").closest("[data-slot~='data-table']");
		invariant(box instanceof HTMLElement, "expected the table's box");
		expect(box.getAnimations()).toHaveLength(0);
		expect(rowOf("p14").getBoundingClientRect().bottom).toBeLessThanOrEqual(
			box.getBoundingClientRect().bottom,
		);
	});

	test("releases the height when the collapse commit itself replaces the body", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<PagedHarness page={0} keyByOpen />);
		await clickToggle("Show details for a");
		finishSlides();
		await clickToggle("Hide details for a");
		await act(() => vi.advanceTimersByTimeAsync(300));
		finishSlides();
		await clickToggle("Show details for a");
		finishSlides();

		const box = screen.getByRole("table").closest("[data-slot~='data-table']");
		invariant(box instanceof HTMLElement, "expected the table's box");
		expect(box.getAnimations()).toHaveLength(0);
		expect(rowOf("tail").getBoundingClientRect().bottom).toBeLessThanOrEqual(
			box.getBoundingClientRect().bottom,
		);
	});

	test("releases the slide of a later body when a new body replaces the collapsing one", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const { rerender } = render(<PagedHarness page={0} splitTail />);
		await clickToggle("Show details for a");
		finishSlides();
		await clickToggle("Hide details for a");
		await act(() => vi.advanceTimersByTimeAsync(50));
		rerender(<PagedHarness page={1} splitTail />);
		await act(() => vi.advanceTimersByTimeAsync(300));
		finishSlides();

		const [first, second] = screen.getByRole("table").querySelectorAll("tbody");
		invariant(first && second, "expected two bodies");
		expect(second.getAnimations()).toHaveLength(0);
		expect(second.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			first.getBoundingClientRect().bottom - 1,
		);
	});

	test("lets the box go back to its layout height when the collapse never commits", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<VetoHarness />);
		await clickToggle("Hide details for a");
		await act(() => vi.advanceTimersByTimeAsync(300));
		finishSlides();

		const box = screen.getByRole("table").closest("[data-slot~='data-table']");
		invariant(box instanceof HTMLElement, "expected the table's box");
		expect(screen.getByText("Panel")).toBeInTheDocument();
		expect(box.getAnimations()).toHaveLength(0);
		expect(rowOf("tail").getAnimations()).toHaveLength(0);
		expect(rowOf("tail").getBoundingClientRect().bottom).toBeLessThanOrEqual(
			box.getBoundingClientRect().bottom,
		);
	});

	test("keeps the height of a paginated table whose page refills on a collapse", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<PaginatedHarness />);
		const box = screen.getByRole("table").closest("[data-slot~='data-table']");
		invariant(box instanceof HTMLElement, "expected the table's box");
		const openHeight = box.getBoundingClientRect().height;

		await clickToggle("Collapse a");
		pauseSlides();
		for (const animation of document.getAnimations()) {
			animation.currentTime = 100;
		}
		expect(box.getBoundingClientRect().height).toBeCloseTo(openHeight, 0);
		await act(() => vi.advanceTimersByTimeAsync(300));
		finishSlides();
		// The page refilled: `c` and `d` took the slots of `a-1` and `a-2`.
		expect(screen.getByText("d")).toBeInTheDocument();
		expect(box.getBoundingClientRect().height).toBeCloseTo(openHeight, 0);
	});

	test("keeps each column in place when a wider sub-row opens", async () => {
		render(<WideSubRowHarness />);
		const columnEdges = () =>
			screen.getAllByRole("columnheader").map((header) => header.getBoundingClientRect().left);
		const closed = columnEdges();

		await clickToggle("Expand a");
		finishSlides();

		expect(screen.getByText(/much wider/)).toBeInTheDocument();
		const open = columnEdges();
		for (const [index, left] of closed.entries()) {
			expect(open[index]).toBeCloseTo(left, 0);
		}
	});

	test("slides a later body with the rows, so the box does not clip it", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		render(<PagedHarness page={0} splitTail />);
		const box = screen.getByRole("table").closest("[data-slot~='data-table']");
		invariant(box instanceof HTMLElement, "expected the table's box");
		const restingSpace =
			box.getBoundingClientRect().bottom - rowOf("tail").getBoundingClientRect().bottom;
		await clickToggle("Show details for a");
		finishSlides();

		await clickToggle("Hide details for a");
		pauseSlides();
		for (const animation of document.getAnimations()) {
			animation.currentTime = 100;
		}
		const space = box.getBoundingClientRect().bottom - rowOf("tail").getBoundingClientRect().bottom;
		expect(Math.abs(space - restingSpace)).toBeLessThan(2);
	});
});

const wideColumns = columnHelper.columns(
	(["name", "email"] as const).map((key) =>
		columnHelper.accessor(key, {
			id: key,
			header: () => <DataTable.Header style={{ minWidth: 400 }}>{key}</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
	),
);

// Why a long title: it wraps when capped, which changes the scroller's height.
const longTitle =
	"No results match the current filters. Try a different name or change the date range.";

type EmptyHarnessProps = { children: ReactNode; className?: string; width?: number };

function WideEmptyHarness({ children, className, width = 300 }: EmptyHarnessProps) {
	const table = useTable({ features, data: [], columns: wideColumns });
	return (
		<div style={{ width }}>
			<DataTable.Root table={table}>
				<DataTable.Head />
				<DataTable.Body>
					<DataTable.EmptyRow className={className}>{children}</DataTable.EmptyRow>
				</DataTable.Body>
			</DataTable.Root>
		</div>
	);
}

/** A table with short headers in a grid track sized to its content. */
function AutoTrackHarness({ width }: { width: number }) {
	const table = useTable({ features, data: [], columns });
	return (
		<div style={{ display: "grid", gridTemplateColumns: "auto 1fr", width }}>
			<DataTable.Root table={table}>
				<DataTable.Head />
				<DataTable.Body>
					<DataTable.EmptyRow>
						<Empty.Root>
							<Empty.Title>{longTitle}</Empty.Title>
						</Empty.Root>
					</DataTable.EmptyRow>
				</DataTable.Body>
			</DataTable.Root>
			<div />
		</div>
	);
}

/** The table's scroll container: the parent of the `<table>`. */
function getScroller() {
	const scroller = screen.getByRole("table").parentElement;
	invariant(scroller, "expected the table's scroll container");
	return scroller;
}

/** Waits two frames, so each observer update has run. */
function settle() {
	return new Promise((resolve) => {
		requestAnimationFrame(() => requestAnimationFrame(resolve));
	});
}

// Why browser mode: the centering depends on real layout, sticky positioning,
// and the sizes a `ResizeObserver` reports.
describe("DataTable.EmptyRow (browser): a table wider than its container", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(async () => {
		styleElement = document.createElement("style");
		styleElement.textContent = [
			"*, ::before, ::after { box-sizing: border-box; }",
			".no-cell-padding > td { padding: 0; }",
			await commands.tailwindCss([
				"./data-table.tsx",
				"../table/table.tsx",
				"../table/table-root.tsx",
				"../empty/empty.tsx",
			]),
		].join("\n");
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test("centers the empty state in the visible width at each scroll position and width", async () => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);
		window.addEventListener("error", onError);
		const emptyState = (
			<Empty.Root>
				<Empty.Title>{longTitle}</Empty.Title>
			</Empty.Root>
		);
		const { rerender } = render(<WideEmptyHarness>{emptyState}</WideEmptyHarness>);
		const titleElement = screen.getByText(longTitle);
		const scroller = getScroller();
		// Guard: the table must overflow, or the test cannot tell the two centers apart.
		expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth + 100);

		const centerOf = (rect: DOMRect) => rect.left + rect.width / 2;
		const offCenter = () =>
			Math.abs(
				centerOf(titleElement.getBoundingClientRect()) - centerOf(scroller.getBoundingClientRect()),
			);
		await expect.poll(offCenter).toBeLessThan(2);

		scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth;
		expect(scroller.scrollLeft).toBeGreaterThan(100);
		await expect.poll(offCenter).toBeLessThan(2);

		rerender(<WideEmptyHarness width={180}>{emptyState}</WideEmptyHarness>);
		await expect.poll(offCenter).toBeLessThan(2);

		await settle();
		window.removeEventListener("error", onError);
		expect(errors).toEqual([]);
	});

	test("keeps each part of content wider than the view reachable, after an in-place change", async () => {
		const { rerender } = render(<WideEmptyHarness>No results.</WideEmptyHarness>);
		await settle();
		// Why `flex-end`: content that overflows toward the start is not in `scrollWidth`.
		rerender(
			<WideEmptyHarness>
				<div style={{ display: "flex", justifyContent: "flex-end" }}>
					<button type="button">Back</button>
					<span style={{ minWidth: 420, flexShrink: 0 }}>Wide</span>
					<button type="button">Retry</button>
				</div>
			</WideEmptyHarness>,
		);
		await settle();
		const scroller = getScroller();

		scroller.scrollLeft = 0;
		expect(
			screen.getByRole("button", { name: "Back" }).getBoundingClientRect().left,
		).toBeGreaterThanOrEqual(scroller.getBoundingClientRect().left);

		scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth;
		expect(
			screen.getByRole("button", { name: "Retry" }).getBoundingClientRect().right,
		).toBeLessThanOrEqual(scroller.getBoundingClientRect().right);
	});

	test("unsticks content that grows wider in place at the same height", async () => {
		const line = (text: string) => (
			<div style={{ whiteSpace: "nowrap" }}>
				{text}
				<button type="button">Retry</button>
			</div>
		);
		const { rerender } = render(<WideEmptyHarness>{line("No results.")}</WideEmptyHarness>);
		await settle();
		rerender(<WideEmptyHarness>{line("No results. ".repeat(40))}</WideEmptyHarness>);
		const scroller = getScroller();

		await expect
			.poll(() => {
				scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth;
				return (
					screen.getByRole("button", { name: "Retry" }).getBoundingClientRect().right -
					scroller.getBoundingClientRect().right
				);
			})
			.toBeLessThanOrEqual(0);
	});

	// Why two widths: at 680px, the centered actions overflow each side of the
	// content, and the end side alone fits the cap.
	test.each([560, 680])("keeps empty actions wider than a %ipx view reachable", async (width) => {
		render(
			<WideEmptyHarness width={width}>
				<Empty.Root>
					<Empty.Title>No results</Empty.Title>
					<Empty.Actions>
						<button type="button" style={{ width: 64, flexShrink: 0 }}>
							Back
						</button>
						<span style={{ width: 624, flexShrink: 0 }} />
						<button type="button" style={{ width: 64, flexShrink: 0 }}>
							Retry
						</button>
					</Empty.Actions>
				</Empty.Root>
			</WideEmptyHarness>,
		);
		await settle();
		const scroller = getScroller();

		scroller.scrollLeft = 0;
		expect(
			screen.getByRole("button", { name: "Back" }).getBoundingClientRect().left,
		).toBeGreaterThanOrEqual(scroller.getBoundingClientRect().left);
	});

	test("keeps a scrolled ancestor's scroll position when the content changes", async () => {
		// Why no scroll anchoring: it can hide a lost offset, and WebKit has none.
		// Why a margin: it collapses outside the content unless the content holds it.
		const { container } = render(
			<div style={{ height: 120, overflowY: "auto", overflowAnchor: "none" }}>
				<WideEmptyHarness>
					<Empty.Root style={{ marginBottom: 32 }}>
						<Empty.Title>{longTitle}</Empty.Title>
					</Empty.Root>
				</WideEmptyHarness>
			</div>,
		);
		await settle();
		const panel = container.firstElementChild;
		invariant(panel, "expected the scrolled panel");
		panel.scrollTop = panel.scrollHeight;
		// Guard: the panel must scroll far enough that a shorter row clamps it.
		expect(panel.scrollTop).toBeGreaterThan(20);
		const scrollTop = panel.scrollTop;

		// Why a new child: the MutationObserver then measures the content again.
		screen.getByText(longTitle).append(document.createElement("span"));
		await settle();

		expect(panel.scrollTop).toBe(scrollTop);
	});

	test("sticks at the cell's own padding, not a fixed inset", () => {
		render(<WideEmptyHarness className="no-cell-padding">No results.</WideEmptyHarness>);
		const scroller = getScroller();
		const range = document.createRange();
		range.selectNodeContents(screen.getByText("No results."));

		scroller.scrollLeft = 200;
		expect(range.getBoundingClientRect().left).toBeCloseTo(
			scroller.getBoundingClientRect().left,
			0,
		);
	});

	test("lets a table in a content-sized track grow with its container", async () => {
		const { rerender } = render(<AutoTrackHarness width={300} />);
		await settle();
		rerender(<AutoTrackHarness width={900} />);
		await settle();

		expect(getScroller().clientWidth).toBeGreaterThan(400);
	});
});
