import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Row = { id: string; name: string; port: string };

const rows: Row[] = [
	{ id: "row-1", name: "web-1", port: "80" },
	{ id: "row-2", name: "web-2", port: "443" },
];

const WARNING = "DataTable.Row has an `onClick` but no focusable control";

/**
 * Renders a table of two rows from a fresh module and returns its table. Why fresh: the warning
 * shows once for each page, so each test needs its own copy of the module state.
 */
async function renderTable({
	control,
	onClick,
	withLink,
}: {
	control?: ReactNode;
	onClick?: () => void;
	withLink: boolean;
}) {
	const { DataTable, columnVisibilityFeature, createColumnHelper, tableFeatures, useTable } =
		await import("./index.js");
	const features = tableFeatures({ columnVisibilityFeature });
	const columnHelper = createColumnHelper<typeof features, Row>();
	const columns = columnHelper.columns([
		columnHelper.display({
			id: "control",
			header: () => <DataTable.Header />,
			cell: () => <DataTable.ControlCell>{control}</DataTable.ControlCell>,
		}),
		columnHelper.accessor("name", {
			header: () => <DataTable.Header>Name</DataTable.Header>,
			cell: (props) => (
				<DataTable.Cell>
					{withLink ? <a href={`/rows/${props.row.id}`}>{props.getValue()}</a> : props.getValue()}
				</DataTable.Cell>
			),
		}),
		columnHelper.accessor("port", {
			header: () => <DataTable.Header>Port</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
	]);
	const tables: ReturnType<typeof useTable<typeof features, Row>>[] = [];
	function Harness() {
		const table = useTable({ features, data: rows, columns, getRowId: (row) => row.id });
		tables.push(table);
		return (
			<DataTable.Root table={table}>
				<DataTable.Body>
					{table.getRowModel().rows.map((row) => (
						<DataTable.Row key={row.id} onClick={onClick} row={row} />
					))}
				</DataTable.Body>
			</DataTable.Root>
		);
	}
	render(<Harness />);
	const [table] = tables;
	if (table == null) {
		throw new Error("The harness did not render a table.");
	}
	return table;
}

/** Delivers the row's mutation records, then runs the check that waits one task after them. */
async function settle() {
	await act(async () => {
		await Promise.resolve();
		vi.runOnlyPendingTimers();
	});
}

beforeEach(() => {
	vi.resetModules();
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

test("warns once when clickable rows hold no focusable control", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: false });

	await settle();
	await settle();
	expect(warn).toHaveBeenCalledTimes(1);
	expect(warn.mock.calls[0]?.[0]).toContain(WARNING);
});

test("does not warn when each clickable row holds a link", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: true });
	await settle();

	expect(warn).not.toHaveBeenCalled();
});

test("warns when the only controls are disabled or are the row's own", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({
		control: (
			<>
				<input type="checkbox" aria-label="Select" />
				<button type="button" disabled>
					Debug
				</button>
			</>
		),
		onClick: () => {},
		withLink: false,
	});

	await settle();
	expect(warn).toHaveBeenCalledTimes(1);
});

test("warns when a column change hides the row's only link", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	const table = await renderTable({ onClick: () => {}, withLink: true });
	await settle();
	expect(warn).not.toHaveBeenCalled();

	act(() => table.setColumnVisibility({ name: false }));

	await settle();
	expect(warn).toHaveBeenCalledTimes(1);
});

test("does not warn for rows that do not click", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ withLink: false });
	await settle();

	expect(warn).not.toHaveBeenCalled();
});

test("does not warn in a production build", async () => {
	vi.stubEnv("NODE_ENV", "production");
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: false });
	await settle();

	expect(warn).not.toHaveBeenCalled();
});
