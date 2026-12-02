"use client";

import type { ComponentProps, ComponentRef, RefCallback } from "react";
import { createContext, useCallback, useContext, useLayoutEffect, useRef } from "react";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * Lets each `Table.Element` add itself to its `Table.Root`'s `ResizeObserver`.
 *
 * @private
 */
const ObserveContentContext = createContext<RefCallback<HTMLTableElement> | undefined>(undefined);

/**
 * The scroll container inside `Table.Root`. It stamps `data-x-overflow`,
 * `data-x-scroll-end`, and `data-sticky-active` on its parent, the outer
 * element of `Table.Root`, so that `Root` itself stays server code.
 *
 * @private
 */
const ScrollContainer = ({ children, ref }: Pick<ComponentProps<"div">, "children" | "ref">) => {
	const horizontalOverflow = useHorizontalOverflowObserver<ComponentRef<"div">>();
	const scrollContainerRef = useComposedRefs(horizontalOverflow.ref, ref);

	return (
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
			<ObserveContentContext value={horizontalOverflow.observeContent}>
				{children}
			</ObserveContentContext>
		</div>
	);
};

/**
 * The `<Table.Element>` is a structured way to display data in rows and columns. The API
 * matches the HTML `<table>` element 1:1.
 *
 * Tradeoff: with 2 to 24 header cells, the table lays out as a CSS grid. When
 * the table is the first item on a page, VoiceOver in Safari starts on the
 * first header cell, not on the table. WebKit puts each grid cell on its own
 * text line, and no CSS changes this. With content before the table, VoiceOver
 * reads it the same as a table with `display: table`.
 *
 * Permitted content in this order:
 * 1. optional: `<Table.Caption>`
 * 2. 0 or more: `<colgroup>` elements
 * 3. optional: `<Table.Head>`
 * 4. either one of the following:
 *    - 0 or more: `<Table.Body>`
 *    - 0 or more: `<Table.Row>`
 * 5. optional: `<Table.Foot>`
 *
 * @description
 * Establishes a table formatting context. Elements inside the `<Table.Element>`
 * generate rectangular boxes. Each box occupies a number of table cells
 * according to the following rules:
 *   1. The row boxes fill the table in the source code order from top to bottom.
 *      Each row box occupies one row of cells.
 *   2. A row group box occupies one or more row boxes.
 *   3. Column boxes are placed next to each other in source code order.
 *      Depending on the value of the dir attribute, the columns are laid in
 *      left-to-right or right-to-left direction. A column box occupies one or
 *      more columns of table cells.
 *   4. A column group box occupies one or more column boxes.
 *   5. A cell box may span over multiple rows and columns. User agents trim
 *      cells to fit in the available number of rows and columns.
 * Table cells do have padding. Boxes that make up a table do not have margins.
 * For more in depth information, see the [MDN documentation](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/table).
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
 * @see https://mantle.ngrok.com/components/data-display/table#tableelement
 */
const Element = ({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	...props
}: ComponentProps<"table"> & WithDataSlot) => {
	const observeContent = useContext(ObserveContentContext);
	const composedRef = useComposedRefs(ref, observeContent);

	return (
		<table
			data-slot={joinDataSlot(dataSlot, "table-element")}
			// oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Why: the grid layout changes `display`, and a browser can drop the table semantics of such an element; an explicit role keeps them.
			role="table"
			ref={composedRef}
			className={cx(
				"table-auto border-separate border-spacing-0 caption-bottom w-full min-w-min text-left",
				gridLayoutClassName,
				gridColumnCountClassName,
				className,
			)}
			{...props}
		>
			{children}
		</table>
	);
};

/**
 * The column layout of the table. With the browser's table layout, a column
 * gets spare width in proportion to its content, so the column with the
 * longest values takes most of the row. A CSS grid with one `auto` track for
 * each column gives each column an equal share of the spare width. A last
 * column of `DataTable.ActionHeader` and a first column of
 * `DataTable.ControlCell` get a `min-content` track, so they stay as narrow
 * as their controls. No script measures the table.
 *
 * The grid needs the number of tracks: `gridColumnCountClassName` counts the
 * cells of the last header row. A table with no `<thead>`, with more than 24
 * columns, or with a spanning cell in that row keeps the table layout. The row groups and
 * rows read `--_table-display` and become subgrids only in the grid layout.
 * The reset of each property keeps a nested table from taking its parent's
 * grid.
 */
const gridLayoutClassName = cx(
	"[--_table-columns:initial] [--_table-display:initial]",
	"[display:var(--_table-display,table)] grid-cols-[repeat(var(--_table-columns),auto)]",
	// oxlint-disable-next-line mantle/no-structural-combinator -- Why: the `:has()` tests this table's own header row, so it reruns only when that row changes.
	"has-[>thead>tr:last-child>:nth-child(2)]:not-has-[>thead>tr:last-child>:nth-child(25)]:not-has-[>thead>tr:last-child>[aria-colspan]]:[--_table-display:grid]",
	// A control column (a row checkbox or expand toggle) first, an action column last, or both.
	// oxlint-disable-next-line mantle/no-structural-combinator -- Why: as above, for the header row and the first body row.
	"has-[>thead>tr:last-child>[data-slot~=data-table-action-header]:last-child]:grid-cols-[repeat(calc(var(--_table-columns)-1),auto)_min-content]",
	// oxlint-disable-next-line mantle/no-structural-combinator -- Why: as above.
	"has-[>thead>tr:last-child>[data-slot~=data-table-expand-header]:first-child,>tbody>tr:first-child>[data-slot~=data-table-control-cell]:first-child]:grid-cols-[min-content_repeat(calc(var(--_table-columns)-1),auto)]",
	// oxlint-disable-next-line mantle/no-structural-combinator -- Why: as above.
	"has-[>thead>tr:last-child>[data-slot~=data-table-action-header]:last-child]:has-[>thead>tr:last-child>[data-slot~=data-table-expand-header]:first-child,>tbody>tr:first-child>[data-slot~=data-table-control-cell]:first-child]:grid-cols-[min-content_repeat(calc(var(--_table-columns)-2),auto)_min-content]",
);

/**
 * Sets `--_table-columns` to the number of cells in the last header row, for 2
 * to 24 columns. Why literal classes: Tailwind generates only the classes it
 * finds in the source.
 */
// oxlint-disable-next-line mantle/no-structural-combinator -- Why: the `:has()` tests this table's own header row, so it reruns only when that row changes.
const gridColumnCountClassName =
	"has-[>thead>tr:last-child>:nth-child(2):last-child]:[--_table-columns:2] has-[>thead>tr:last-child>:nth-child(3):last-child]:[--_table-columns:3] has-[>thead>tr:last-child>:nth-child(4):last-child]:[--_table-columns:4] has-[>thead>tr:last-child>:nth-child(5):last-child]:[--_table-columns:5] has-[>thead>tr:last-child>:nth-child(6):last-child]:[--_table-columns:6] has-[>thead>tr:last-child>:nth-child(7):last-child]:[--_table-columns:7] has-[>thead>tr:last-child>:nth-child(8):last-child]:[--_table-columns:8] has-[>thead>tr:last-child>:nth-child(9):last-child]:[--_table-columns:9] has-[>thead>tr:last-child>:nth-child(10):last-child]:[--_table-columns:10] has-[>thead>tr:last-child>:nth-child(11):last-child]:[--_table-columns:11] has-[>thead>tr:last-child>:nth-child(12):last-child]:[--_table-columns:12] has-[>thead>tr:last-child>:nth-child(13):last-child]:[--_table-columns:13] has-[>thead>tr:last-child>:nth-child(14):last-child]:[--_table-columns:14] has-[>thead>tr:last-child>:nth-child(15):last-child]:[--_table-columns:15] has-[>thead>tr:last-child>:nth-child(16):last-child]:[--_table-columns:16] has-[>thead>tr:last-child>:nth-child(17):last-child]:[--_table-columns:17] has-[>thead>tr:last-child>:nth-child(18):last-child]:[--_table-columns:18] has-[>thead>tr:last-child>:nth-child(19):last-child]:[--_table-columns:19] has-[>thead>tr:last-child>:nth-child(20):last-child]:[--_table-columns:20] has-[>thead>tr:last-child>:nth-child(21):last-child]:[--_table-columns:21] has-[>thead>tr:last-child>:nth-child(22):last-child]:[--_table-columns:22] has-[>thead>tr:last-child>:nth-child(23):last-child]:[--_table-columns:23] has-[>thead>tr:last-child>:nth-child(24):last-child]:[--_table-columns:24]";

/**
 * Observes the horizontal overflow of an element, and stamps on its parent
 * whether it overflows and whether it is scrolled to the end.
 *
 * @private
 */
function useHorizontalOverflowObserver<T extends HTMLElement>() {
	const ref = useRef<T | null>(null);
	const observerRef = useRef<ResizeObserver | null>(null);

	// Why a set: a table mounts before the effect makes the observer, and a table
	// can sit inside a wrapper or replace another one later.
	const tablesRef = useRef(new Set<HTMLTableElement>());
	const observeContent = useCallback((content: HTMLTableElement | null) => {
		if (content == null) {
			return;
		}
		tablesRef.current.add(content);
		observerRef.current?.observe(content);
		return () => {
			tablesRef.current.delete(content);
			observerRef.current?.unobserve(content);
		};
	}, []);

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

			// Why the DOM, not state: `Table.Root` renders the parent as server code, and
			// React never sets these attributes, so a write here sticks.
			const root = element.parentElement;
			root?.toggleAttribute("data-x-overflow", hasOverflow);
			root?.toggleAttribute("data-x-scroll-end", hasOverflow && scrolledToEnd);
			root?.toggleAttribute("data-sticky-active", hasOverflow && !scrolledToEnd);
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
		// there costs nothing. Observer callbacks run before paint, so the
		// attributes land in the first painted frame.
		const resizeObserver = new ResizeObserver(checkState);
		resizeObserver.observe(element);
		// Why the tables too: a wider table changes the scroll width but not the size
		// of the scroll container.
		for (const table of tablesRef.current) {
			resizeObserver.observe(table);
		}
		observerRef.current = resizeObserver;

		element.addEventListener("scroll", scheduleCheck, { passive: true });

		return () => {
			cancelAnimationFrame(frameId);
			observerRef.current = null;
			resizeObserver.disconnect();
			element.removeEventListener("scroll", scheduleCheck);
			// Why: React can reuse the parent for other content after this unmounts, and
			// it does not know about these attributes.
			const root = element.parentElement;
			root?.removeAttribute("data-x-overflow");
			root?.removeAttribute("data-x-scroll-end");
			root?.removeAttribute("data-sticky-active");
		};
	}, []);

	return { observeContent, ref };
}

export {
	//,
	Element,
	ScrollContainer,
};
