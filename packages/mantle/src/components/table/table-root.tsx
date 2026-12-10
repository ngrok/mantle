"use client";

import type { ComponentProps, ComponentRef } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * The `<Table.Root>` is the root container element for all `Table`s.
 * It draws the border and rounded corners, and scrolls wide content
 * horizontally with a fading scroll edge.
 *
 * Must be used as the parent of a `<Table.Element>`.
 *
 * @example
 * ```tsx
 * <Table.Root>
 *   <Table.Element>
 *     <Table.Caption>A list of your recent invoices.</Table.Caption>
 *     <Table.Head>
 *       <Table.Row>
 *         <Table.Header width="fit">Invoice</Table.Header>
 *         <Table.Header width="fit">Status</Table.Header>
 *         <Table.Header>Method</Table.Header>
 *         <Table.Header width="fit" className="text-right">Amount</Table.Header>
 *       </Table.Row>
 *     </Table.Head>
 *     <Table.Body>
 *       {invoices.map((invoice) => (
 *         <Table.Row key={invoice.invoice}>
 *           <Table.Cell width="fit" className="font-medium">{invoice.invoice}</Table.Cell>
 *           <Table.Cell width="fit">{invoice.paymentStatus}</Table.Cell>
 *           <Table.Cell>{invoice.paymentMethod}</Table.Cell>
 *           <Table.Cell width="fit" className="text-right">{invoice.totalAmount}</Table.Cell>
 *         </Table.Row>
 *       ))}
 *     </Table.Body>
 *     <Table.Foot>
 *       <Table.Row>
 *         <Table.Cell colSpan={3}>Total</Table.Cell>
 *         <Table.Cell width="fit" className="text-right">$2,500.00</Table.Cell>
 *       </Table.Row>
 *     </Table.Foot>
 *   </Table.Element>
 * </Table.Root>
 * ```
 *
 * @example
 * Paginated, with the count line and a page-size select:
 * ```tsx
 * import {
 *   CursorPagination,
 *   PaginationRange,
 *   getOffsetPaginatedSlice,
 *   useOffsetPagination,
 * } from "@ngrok/mantle/pagination";
 * import { Table } from "@ngrok/mantle/table";
 *
 * function InvoicesTable({ invoices }: { invoices: Invoice[] }) {
 *   const pagination = useOffsetPagination({ listSize: invoices.length, pageSize: 20 });
 *   const pageInvoices = getOffsetPaginatedSlice(invoices, pagination);
 *
 *   return (
 *     <div className="flex flex-col gap-4">
 *       <Table.Root>
 *         <Table.Element>
 *           <Table.Head>
 *             <Table.Row>
 *               <Table.Header width="fit">Invoice</Table.Header>
 *               <Table.Header width="fit" className="text-right">Amount</Table.Header>
 *             </Table.Row>
 *           </Table.Head>
 *           <Table.Body>
 *             {pageInvoices.map((invoice) => (
 *               <Table.Row key={invoice.invoice}>
 *                 <Table.Cell>{invoice.invoice}</Table.Cell>
 *                 <Table.Cell width="fit" className="text-right">{invoice.totalAmount}</Table.Cell>
 *               </Table.Row>
 *             ))}
 *           </Table.Body>
 *         </Table.Element>
 *       </Table.Root>
 *       <CursorPagination.Root
 *         className="flex flex-wrap justify-between"
 *         pageSize={pagination.pageSize}
 *         onChangePageSize={pagination.setPageSize}
 *       >
 *         <PaginationRange
 *           offset={pagination.offset}
 *           pageSize={pagination.pageSize}
 *           total={invoices.length}
 *           noun={{ singular: "invoice", plural: "invoices" }}
 *         />
 *         <div className="flex items-center gap-2">
 *           <CursorPagination.PageSizeSelect />
 *           <CursorPagination.Buttons
 *             hasPreviousPage={pagination.hasPreviousPage}
 *             hasNextPage={pagination.hasNextPage}
 *             onPreviousPage={pagination.previousPage}
 *             onNextPage={pagination.nextPage}
 *           />
 *         </div>
 *       </CursorPagination.Root>
 *     </div>
 *   );
 * }
 * ```
 *
 * `ref` lands on the inner scroll container, so a consumer can read or set its
 * scroll position. Every other prop lands on the outer element.
 *
 * Data attributes it stamps on the outer element, for your own CSS to target:
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-x-overflow` | present while it overflows | Presence-only. The content is wider than the container. |
 * | `data-x-scroll-end` | present at the right edge | Presence-only. An overflowing container is scrolled to its right edge. |
 * | `data-sticky-active` | present while it overflows, short of the end | Presence-only. `DataTable`'s pinned action column keys its shadow off it through `group-data-sticky-active/table:`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/table#tableroot
 */
const Root = ({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithDataSlot) => {
	const horizontalOverflow = useHorizontalOverflowObserver<ComponentRef<"div">>();
	const scrollContainerRef = useComposedRefs(horizontalOverflow.ref, ref);

	return (
		<div
			data-slot={joinDataSlot(dataSlot, "table")}
			className={cx(
				"group/table relative w-full overflow-hidden rounded-xl border border-card bg-white dark:bg-gray-100",
				className,
			)}
			data-sticky-active={
				horizontalOverflow.state.hasOverflow && !horizontalOverflow.state.scrolledToEnd
					? ""
					: undefined
			}
			data-x-overflow={horizontalOverflow.state.hasOverflow ? "" : undefined}
			data-x-scroll-end={
				horizontalOverflow.state.hasOverflow && horizontalOverflow.state.scrolledToEnd
					? ""
					: undefined
			}
			{...props}
		>
			<div
				className={cx(
					"scrollbar scroll-fade-x overflow-x-auto overflow-y-clip overscroll-x-none",
					// The edge fade is driven by the `scroll-fade-x` utility (a CSS
					// scroll-driven animation). When the table contains a sticky right column
					// (e.g., DataTable.ActionCell / DataTable.ActionHeader), suppress the
					// container's right-side fade so the pinned column stays fully opaque. The
					// pinned column draws its own left-side gradient for the scroll-under
					// effect.
					"has-data-mantle-table-sticky-right:[--_fade-right:black]",
				)}
				ref={scrollContainerRef}
			>
				{children}
			</div>
		</div>
	);
};

const isElement = (node: Node): node is Element => node.nodeType === Node.ELEMENT_NODE;

/** Whether an added or removed node is a table or holds one. */
const holdsTable = (node: Node) =>
	// Why `isElement` and not `instanceof Element`: a node in an iframe comes from another realm.
	isElement(node) && (node.localName === "table" || node.querySelector("table") != null);

/**
 * A custom hook that observes the horizontal overflow of an element and determines
 * if it has overflow and if it is scrolled to the end.
 *
 * @private
 */
function useHorizontalOverflowObserver<T extends HTMLElement>() {
	const ref = useRef<T | null>(null);
	const [state, setState] = useState({ hasOverflow: false, scrolledToEnd: false });

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) {
			return;
		}

		let frameId = 0;

		const checkState = () => {
			const hasOverflow = element.scrollWidth > element.clientWidth;
			const scrolledToEnd =
				Math.abs(element.scrollWidth - element.scrollLeft - element.clientWidth) < 1;

			setState((previous) =>
				previous.hasOverflow === hasOverflow && previous.scrolledToEnd === scrolledToEnd
					? previous
					: { hasOverflow, scrolledToEnd },
			);
		};

		// Coalesce rapid-fire scroll events into a single layout read per
		// animation frame to avoid redundant work.
		const scheduleCheck = () => {
			if (frameId === 0) {
				frameId = requestAnimationFrame(() => {
					frameId = 0;
					checkState();
				});
			}
		};

		// Why the observer does the first read: inside this effect, a `scrollWidth`
		// read forces a layout of the whole table during React's commit. `observe()`
		// delivers one notification after the browser's own layout, so the same read
		// there costs nothing. Observer callbacks run before paint, so `flushSync`
		// lands the new attributes in the first painted frame.
		const resizeObserver = new ResizeObserver(() => {
			flushSync(checkState);
		});
		resizeObserver.observe(element);
		// Why the tables too: a wider table changes the scroll width but not the size
		// of the scroll container. A sync after each added or removed element picks up
		// a table that replaced another one, and lets the old table go.
		const tables = new Set<HTMLTableElement>();
		const syncTables = () => {
			for (const table of tables) {
				if (!element.contains(table)) {
					resizeObserver.unobserve(table);
					tables.delete(table);
				}
			}
			for (const table of element.querySelectorAll("table")) {
				if (!tables.has(table)) {
					resizeObserver.observe(table);
					tables.add(table);
				}
			}
		};
		syncTables();

		// Why watch for added elements and `hidden`: WebKit can skip the rendering
		// step after a change outside the visible area, so the resize observer does
		// not report it. A fixed-layout table can also grow its scroll width and keep
		// its size. A text edit adds only a text node, so it costs no layout read.
		const mutations =
			typeof MutationObserver === "function" && typeof requestAnimationFrame === "function"
				? new MutationObserver((records) => {
						const added = records.some((record) => Array.from(record.addedNodes).some(isElement));
						// Why only a table change: a row update must not scan every row again.
						if (
							records.some((record) =>
								[...record.addedNodes, ...record.removedNodes].some(holdsTable),
							)
						) {
							syncTables();
						}
						if (added || records.some((record) => record.type === "attributes")) {
							scheduleCheck();
						}
					})
				: undefined;
		mutations?.observe(element, {
			attributeFilter: ["hidden"],
			childList: true,
			subtree: true,
		});

		element.addEventListener("scroll", scheduleCheck, { passive: true });

		return () => {
			cancelAnimationFrame(frameId);
			mutations?.disconnect();
			resizeObserver.disconnect();
			element.removeEventListener("scroll", scheduleCheck);
		};
	}, []);

	return { ref, state };
}

export {
	//,
	Root,
};
