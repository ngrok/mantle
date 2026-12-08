/**
 * Re-exports for the Pagination component family: `CursorPagination`'s parts
 * for cursor paging, `useOffsetPagination` for offset paging, and
 * `PaginationRange` for the count line of a list whose total is known.
 *
 * @useWhen Move through paged data one page at a time, with a cursor or an offset.
 *
 * @do Pass `pageSize` and `onChangePageSize` to `CursorPagination.Root` when the page size lives in
 * the URL or must survive a refetch. Else pass `defaultPageSize`. Never pass both.
 * @do Put a `PaginationRange` beside offset controls, with the `offset` of the page, the `pageSize`,
 * and the `total` of the filtered list.
 * @dont Look for a numbered pager, such as MUI `<Pagination count page>` or Ant Design
 * `<Pagination total current>`. Use `CursorPagination` for cursor data, and `useOffsetPagination`
 * with your own `Button` parts for offset data.
 * @dont Invent a page count or a total for cursor data, as a numbered pager needs. A cursor gives no
 * total or offset. Show a `PaginationRange` only when the response also returns both.
 * @dont Set a page size that is not in `pageSizes`, such as `defaultPageSize={25}` with the default
 * list. `CursorPagination.PageSizeSelect` throws, so pass `pageSizes` that hold it.
 * @dont Add a second `role="status"` element for the load. Pass `total={null}` and a
 * `loadingLabel` to the one `PaginationRange`, and keep it mounted.
 *
 * @see https://mantle.ngrok.com/components/navigation/pagination
 */

import * as CursorPaginationParts from "./cursor-pagination-parts.js";

/**
 * A pagination component for use with cursor-based pagination.
 *
 * Cursor-based pagination is a way of loading data in chunks by using a cursor
 * from the last item on the current page to know where to start the next set,
 * making sure nothing is missed or repeated. Like a linked list, but for chunks
 * of data. It doesn't let you jump to a specific page or know how many total pages
 * there are, but it's more efficient for large or real-time data sets.
 *
 * @see https://mantle.ngrok.com/components/navigation/pagination
 *
 * @example
 * Composition:
 * ```
 * CursorPagination.Root
 * ├── CursorPagination.PageSizeSelect
 * ├── CursorPagination.PageSizeValue
 * └── CursorPagination.Buttons
 * ```
 *
 * @example
 * ```tsx
 * <CursorPagination.Root defaultPageSize={10}>
 *   <CursorPagination.Buttons
 *     hasNextPage={hasNext}
 *     hasPreviousPage={hasPrevious}
 *     onNextPage={handleNext}
 *     onPreviousPage={handlePrevious}
 *   />
 *   <CursorPagination.PageSizeSelect />
 * </CursorPagination.Root>
 * ```
 */
const CursorPagination = CursorPaginationParts;

export {
	//,
	CursorPagination,
};

export {
	//,
	PaginationRange,
} from "./pagination-range.js";

export { getOffsetPaginatedSlice } from "./offset-paginated-slice.js";
export { useOffsetPagination } from "./use-offset-pagination.js";

export type {
	//,
	CursorButtonsProps,
	CursorPageSizeSelectProps,
	CursorPageSizeValueProps,
	CursorPaginationProps,
} from "./cursor-pagination.js";

export type {
	//,
	PaginationNoun,
	PaginationRangeProps,
} from "./pagination-range.js";

export type {
	//,
	OffsetPaginationState,
	UseOffsetPaginationProps,
} from "./use-offset-pagination.js";
