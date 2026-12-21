/**
 * Re-exports for the Data Table component.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table
 */

import * as DataTableParts from "./data-table-parts.js";

export * from "@tanstack/react-table";

export { expandedRowId } from "./expanded-row-id.js";

/**
 * Use `DataTable` for INTERACTIVE tabular data: sorting, filtering, pagination,
 * row selection, expandable rows (a detail panel or sub-rows), and server-side
 * or client-side data. Built on TanStack Table; the consumer MUST construct a
 * `useTable` instance from `@tanstack/react-table` and pass it to
 * `DataTable.Root` via the `table` prop.
 * Every TanStack export (`useTable`, `tableFeatures`, `createColumnHelper`, the
 * `*Feature` objects, the `create*RowModel` factories, the `sortFn_*` and `filterFn_*` comparators,
 * …) is re-exported from `@ngrok/mantle/data-table` so a single import covers
 * both the wrapper components and the TanStack helpers.
 *
 * For STATIC, layout-driven tables (read-only data dumps, simple key/value
 * displays, plain markup tables with no interactivity), use `Table` instead.
 *
 * **Large lists.** Each rendered row costs mount and layout time, so a table
 * that renders every row of a large list blocks input while it mounts:
 * - Paginate a list that can grow past 100 rows, and show 100 rows or fewer on
 *   a page. Register `rowPaginationFeature` and compose `CursorPagination` with
 *   `PaginationRange` under the table, as the docs page's paginated example shows.
 * - Search and filter the whole list, not the current page. The count line
 *   reads `getRowCount()`, which counts every row the filter keeps.
 * - Keep `autoResetPageIndex` at its default, so a new filter, sort, or data
 *   set returns the table to its first page.
 * - Paginate before you virtualize. A page of 100 rows mounts fast, and the
 *   browser's find in page still sees every row on it.
 *
 * @useWhen Show rows of application data that the user sorts, filters, pages through, selects, or
 * expands with a row button into a detail panel or sub-rows.
 *
 * @siblings
 * - `Table`: the data is static, with no sorting, filtering, pagination, selection, or row expansion.
 * - `DescriptionList`: one record shows as label and value pairs.
 *
 * @do Register the features in `tableFeatures`, once at module scope, with the row model of each
 * feature that has one and runs on the client, such as `sortedRowModel` for `rowSortingFeature`.
 * Type the columns with `createColumnHelper<typeof features, Row>()`, and wrap the list in
 * `columnHelper.columns([...])`.
 * @do Wrap each body cell in `DataTable.Cell` and each header in `DataTable.Header`, except where
 * `DataTable.ActionCell`, `ControlCell`, `ActionHeader`, or `ExpandHeader` is already the cell. For
 * a sortable column, put `DataTable.HeaderSortButton` with a `sortingMode` inside the header, and
 * pass both the same `column`.
 * @do Key each `DataTable.Row` with `row.id`. When `rows.length` is `0`, render a
 * `DataTable.EmptyRow` in `DataTable.Body`.
 * @do Pass one `DataTable.RowAnchor` as the child of `DataTable.Row` for a row that opens a record,
 * with a plain `href` or `asChild` and your router's `Link`, as with `Anchor`. Pass one
 * `DataTable.RowButton` for a row that runs an action, such as opening a sheet. Name the record in
 * its `aria-label`. The row puts it in its first data cell.
 * @do Put an action column last, with `columnHelper.display`, `DataTable.ActionHeader`, and
 * `DataTable.ActionCell`.
 * @dont Pass `columns` with `dataSource` or `rows` and let the table render the rows, as Ant Design
 * `Table` and MUI `DataGrid` do. Pass a `useTable` instance to `DataTable.Root` as `table`, and
 * render one `DataTable.Row` for each row.
 * @dont Write TanStack Table v8 code, such as `useReactTable`, `getCoreRowModel()`, or
 * `table.getState()`, or add `@tanstack/react-table` yourself. `@ngrok/mantle/data-table`
 * re-exports v9: `useTable`, `tableFeatures`, the `create*RowModel` factories, and `table.state`.
 * @dont Register a sorting, filtering, or paging feature without its row model when the table does
 * that work on the client, such as `rowSortingFeature` alone. The sort icon toggles and the rows
 * never reorder. Add `sortedRowModel: createSortedRowModel()` and `sortFns`.
 * @dont Render a raw `<td>` or `<th>`, or a plain `<button>` that calls `column.toggleSorting()` in a
 * header. A raw cell skips the mantle styling, a raw `<th>` skips `aria-sort`, and a plain button
 * skips the sort icon.
 * @dont Put `onClick` with `navigate()`, `tabIndex`, or `role="button"` on a `<tr>`, as many React
 * table examples teach. A keyboard cannot run it, and the browser shows no URL for it. Pass a
 * `DataTable.RowAnchor` or a `DataTable.RowButton` to `DataTable.Row`.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table
 *
 * @example
 * Composition:
 * ```
 * DataTable.Root
 * ├── DataTable.Head
 * │   └── DataTable.Row
 * │       ├── DataTable.ExpandHeader
 * │       ├── DataTable.Header
 * │       │   └── DataTable.HeaderSortButton
 * │       └── DataTable.ActionHeader
 * └── DataTable.Body
 *     ├── DataTable.Row
 *     │   ├── DataTable.RowAnchor | DataTable.RowButton
 *     │   ├── DataTable.ControlCell
 *     │   │   └── DataTable.RowExpandButton
 *     │   ├── DataTable.Cell
 *     │   └── DataTable.ActionCell
 *     ├── DataTable.ExpandedRow
 *     └── DataTable.EmptyRow
 * ```
 *
 * @example
 * A minimal, read-only table with a single sortable column:
 * ```tsx
 * import {
 *   DataTable,
 *   createColumnHelper,
 *   createSortedRowModel,
 *   rowSortingFeature,
 *   sortFn_alphanumeric,
 *   sortFn_datetime,
 *   sortFn_text,
 *   tableFeatures,
 *   useTable,
 * } from "@ngrok/mantle/data-table";
 *
 * type Row = { id: string; name: string };
 *
 * // Register only the features the table uses. Auto-sort resolves the
 * // `alphanumeric`, `text`, and `datetime` comparators by name, so register those three.
 * const features = tableFeatures({
 *   rowSortingFeature,
 *   sortedRowModel: createSortedRowModel(),
 *   sortFns: {
 *     alphanumeric: sortFn_alphanumeric,
 *     datetime: sortFn_datetime,
 *     text: sortFn_text,
 *   },
 * });
 *
 * const columnHelper = createColumnHelper<typeof features, Row>();
 * const columns = columnHelper.columns([
 *   columnHelper.accessor("name", {
 *     id: "name",
 *     header: (props) => (
 *       <DataTable.Header column={props.column}>
 *         <DataTable.HeaderSortButton column={props.column} sortingMode="alphanumeric">
 *           Name
 *         </DataTable.HeaderSortButton>
 *       </DataTable.Header>
 *     ),
 *     cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
 *   }),
 * ]);
 *
 * function MyTable({ data }: { data: Row[] }) {
 *   const table = useTable({ features, data, columns });
 *   const rows = table.getRowModel().rows;
 *
 *   return (
 *     <DataTable.Root table={table}>
 *       <DataTable.Head />
 *       <DataTable.Body>
 *         {rows.length > 0
 *           ? rows.map((row) => <DataTable.Row key={row.id} row={row} />)
 *           : <DataTable.EmptyRow>No results.</DataTable.EmptyRow>}
 *       </DataTable.Body>
 *     </DataTable.Root>
 *   );
 * }
 * ```
 */
const DataTable = DataTableParts;

export {
	//,
	DataTable,
};

export type {
	//,
	DataTableColumnMeta,
} from "./types.js";
