import { render } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

type Row = { id: string; name: string };

const rows: Row[] = [
	{ id: "row-1", name: "web-1" },
	{ id: "row-2", name: "web-2" },
];

/**
 * Renders a table of two rows from a fresh module. Why fresh: the warning shows once for each
 * page, so each test needs its own copy of the module state.
 */
async function renderTable({ onClick, withLink }: { onClick?: () => void; withLink: boolean }) {
	const { DataTable, createColumnHelper, tableFeatures, useTable } = await import("./index.js");
	const features = tableFeatures({});
	const columnHelper = createColumnHelper<typeof features, Row>();
	const columns = columnHelper.columns([
		columnHelper.accessor("name", {
			header: () => <DataTable.Header>Name</DataTable.Header>,
			cell: (props) => (
				<DataTable.Cell>
					{withLink ? <a href={`/rows/${props.row.id}`}>{props.getValue()}</a> : props.getValue()}
				</DataTable.Cell>
			),
		}),
	]);
	function Harness() {
		const table = useTable({ features, data: rows, columns, getRowId: (row) => row.id });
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
}

beforeEach(() => {
	vi.resetModules();
});

test("warns once when clickable rows hold no focusable control", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: false });

	expect(warn).toHaveBeenCalledTimes(1);
	expect(warn.mock.calls[0]?.[0]).toContain(
		"DataTable.Row has an `onClick` but no focusable control",
	);
});

test("does not warn when each clickable row holds a link", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: true });

	expect(warn).not.toHaveBeenCalled();
});

test("does not warn for rows that do not click", async () => {
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ withLink: false });

	expect(warn).not.toHaveBeenCalled();
});

test("does not warn in a production build", async () => {
	vi.stubEnv("NODE_ENV", "production");
	const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

	await renderTable({ onClick: () => {}, withLink: false });

	expect(warn).not.toHaveBeenCalled();
});
