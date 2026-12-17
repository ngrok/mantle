"use client";

// Why `Subscribe` boundaries: TanStack Table v9 keeps its core `row`, `column`,
// and `header` objects referentially stable and reads state through their
// methods. A compiled part that receives only those objects as props memoizes
// on the stable prop, so it never calls the method again and serves stale
// state. Per TanStack's React Compiler guide, each such part (`Header`, `Row`,
// `HeaderSortButton`, `RowExpandButton`, `ExpandedRow`) reads the changing
// state inside a `Subscribe` render function, which the store re-runs when
// the selected value changes. Each selector also closes over the table
// options (`useTableOptions`), so a consumer render that passes new options
// re-runs the part as well. Parts that read the React-facing `table` from
// context need no boundary: `useTable` returns a new value with each state
// change the consumer's selector includes and with each new options object.
import { MinusBoldIcon } from "@ngrok/mantle-icons/MinusBold";
import { PlusBoldIcon } from "@ngrok/mantle-icons/PlusBold";
import {
	type CellData,
	type Column,
	type Column_RowSorting,
	type Row as TableRow,
	type RowData,
	type Row_RowExpanding,
	type StockFeatures,
	Subscribe,
	type Table as TableInstance,
	type TableFeatures,
	callMemoOrStaticFn,
	flexRender,
} from "@tanstack/react-table";
import {
	column_getIsSorted,
	row_getIsExpanded,
	row_getVisibleCells,
	table_getVisibleLeafColumns,
} from "@tanstack/react-table/static-functions";
import {
	type ComponentProps,
	Fragment,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import invariant from "tiny-invariant";
import type { SelfClosingWithAsChild } from "../../types/as-child.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import { getPrefersReducedMotion } from "../../hooks/use-prefers-reduced-motion.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { SortingMode } from "../../utils/sorting/direction.js";
import { Button, type ButtonAppearance } from "../button/button.js";
import {
	IconButton,
	type IconButtonAppearance,
	type IconButtonIntent,
} from "../button/icon-button.js";
import type { ButtonIntent } from "../button/intents.js";
import type { SvgAttributes } from "../icon/types.js";
import { SortIcon } from "../icons/sort.js";
import {
	OverlayLinkLink,
	type OverlayLinkLinkProps,
	overlayControlsClassName,
	overlayTargetClassName,
} from "../overlay-link/overlay-link.js";
import { Slot } from "../slot/index.js";
import { sandboxedOnClickProps } from "../sandboxed-on-click/sandboxed-on-click-props.js";
import * as Table from "../table/table-parts.js";
import { expandedRowId } from "./expanded-row-id.js";
import { getNextSortDirection, resolveColumnWidth } from "./helpers.js";
import type { SortDirection } from "./types.js";

/**
 * The table features a sortable column needs. `DataTable.HeaderSortButton`
 * calls the column's sorting API, which exists only when the table registers
 * `rowSortingFeature`.
 */
type SortableTableFeatures = Pick<StockFeatures, "rowSortingFeature">;

/**
 * The table features an expandable row needs. `DataTable.RowExpandButton`
 * calls the row's expansion API, which exists only when the table registers
 * `rowExpandingFeature`.
 */
type ExpandableTableFeatures = Pick<StockFeatures, "rowExpandingFeature">;

// Why the intersections: TypeScript cannot resolve a feature method on
// `Column<TFeatures, …>` or `Row<TFeatures, …>` while `TFeatures` is generic,
// even under the constraint above. The intersection names the feature API so
// the body can call it; the constraint puts the feature in the signature and
// in the first line of a consumer's error. The alias omits `TableFeatures &`
// on purpose: with it, `Column<SortableTableFeatures, …>` claims every optional
// feature and the error's last line names faceting instead of sorting.
// See decisions/2026-09-10-data-table-tanstack-v9-feature-typing.md.

/** A column from a table that registers `rowSortingFeature`. */
type SortableColumn<
	TFeatures extends SortableTableFeatures,
	TData extends RowData,
	TValue extends CellData,
> = Column<TFeatures, TData, TValue> & Column_RowSorting<TFeatures, TData>;

/** A row from a table that registers `rowExpandingFeature`. */
type ExpandableRow<TFeatures extends ExpandableTableFeatures, TData extends RowData> = TableRow<
	TFeatures,
	TData
> &
	Row_RowExpanding;

type DataTableContextShape<TFeatures extends TableFeatures, TData extends RowData> = {
	table: TableInstance<TFeatures, TData>;
};

// oxlint-disable-next-line @typescript-eslint/no-explicit-any -- React context cannot preserve these generics across provider boundaries.
const DataTableContext = createContext<DataTableContextShape<any, any> | null>(null);

/**
 * The options the consumer passed to `useTable` on its latest render, or
 * `undefined` outside `DataTable.Root`. Only the identity matters.
 *
 * Why: a part that receives a stable `row` or `column` also reads options
 * through it (a column's `cell` definition, `getRowCanExpand`, `enableSorting`),
 * and a consumer render can change them while the row and the store state stay
 * the same. `useSelector` caches by selector identity, so a selector that
 * closes over these options re-runs on that render.
 */
function useTableOptions(): unknown {
	return useContext(DataTableContext)?.table.options;
}

/**
 * @private
 */
function useDataTableContext<
	TFeatures extends TableFeatures = TableFeatures,
	TData extends RowData = RowData,
>() {
	const context = useContext(DataTableContext);

	invariant(context, "DataTable parts must be rendered inside DataTable.Root.");

	return context as DataTableContextShape<TFeatures, TData>;
}

/**
 * The easing of the rows that slide when a row expands or collapses. Keep it
 * equal to mantle's `--ease-out-strong` theme value; `@theme inline` emits no
 * CSS variable to read it from.
 */
const easeOutStrong = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * How long the rows below an expanding or collapsing row slide. A collapse
 * commits when its slide ends. Keep it equal to `duration-200` in
 * `expandMotionClassName`.
 */
const rowSlideMs = 200;

/**
 * How long a collapsed table's box holds its end height after the slide,
 * until the collapse commits. The commit replaces the hold with the layout.
 */
const collapseHoldMs = 100;

/** A row's slide, and the offset it moves the row to. */
type RowSlide = { animation: Animation; to: number };

/** A collapse that waits for its content to fade out. */
type PendingCollapse = {
	body: Element;
	timer: ReturnType<typeof setTimeout>;
	/** The rows that fade out. Empty until the closing state commits. */
	rows: Set<Element>;
};

/** The motion state of one `<tbody>`, while a change in it is pending. */
type BodyMotion = {
	observer: MutationObserver;
	/** Sees a new body replace this one, which `observer` cannot. */
	sectionObserver: MutationObserver;
	/** The table's box, found while the body is still in it. */
	box: HTMLElement | null;
	/** The offset each row showed at before a change that this hook made. */
	before: ReadonlyMap<HTMLElement, number> | null;
	/** The height the table's box showed at before that change. */
	boxBefore: number | null;
	/** The offset each row rests at after its slide. */
	rest: ReadonlyMap<HTMLElement, number>;
	/** The collapse that owns the rows that the next commit marks as closing. */
	awaiting: string | null;
};

type RowCollapse = {
	/** The ids of expanded rows whose sub-rows and detail panel fade out. */
	closingRowIds: ReadonlySet<string>;
	/**
	 * Expand the row: run `expand`, and slide the rows of `body` that it
	 * pushes down.
	 */
	startExpand: (body: Element | null, expand: () => void) => void;
	/**
	 * Fade out the row's sub-rows and detail panel while the rows below slide
	 * up over them, then run `collapse`. Runs `collapse` at once when the user
	 * prefers reduced motion.
	 */
	startCollapse: (rowId: string, body: Element | null, collapse: () => void) => void;
	/** Stop a pending collapse: the content fades back and the rows slide back. */
	cancelCollapse: (rowId: string) => void;
};

const RowCollapseContext = createContext<RowCollapse | null>(null);

const noClosingRowIds: ReadonlySet<string> = new Set();

/**
 * The parts of the table that a change in `body` moves, in order: the rows of
 * `body`, then each table section after it, such as another `<tbody>` or the
 * `<tfoot>`. The table's box resizes, so a section that did not slide would
 * show clipped.
 */
function bodyRows(body: Element): ReadonlyArray<HTMLElement> {
	const parts: HTMLElement[] = [...body.querySelectorAll<HTMLTableRowElement>(":scope > tr")];
	for (let next = body.nextElementSibling; next != null; next = next.nextElementSibling) {
		if (next instanceof HTMLElement) {
			parts.push(next);
		}
	}
	return parts;
}

/**
 * The offset a row shows at: its layout offset plus its current `translate`,
 * mid-slide included.
 */
function visualOffset(row: HTMLElement): number {
	const [, y = "0px"] = getComputedStyle(row).translate.split(" ");
	return row.offsetTop + (Number.parseFloat(y) || 0);
}

/**
 * The vertical `border-spacing` of the table that holds `body`. Each row adds
 * its height plus this space to the table.
 */
function rowSpacing(body: Element): number {
	const table = body.closest("table");
	if (table == null) {
		return 0;
	}
	const { borderCollapse, borderSpacing, display } = getComputedStyle(table);
	// A grid table reports its `border-spacing`, but its rows have no spacing.
	if (borderCollapse === "collapse" || display.includes("grid")) {
		return 0;
	}
	const [x = "0px", y = x] = borderSpacing.split(" ");
	return Number.parseFloat(y) || 0;
}

/**
 * Slide each row of `body` from the offset it showed at in `before` to its
 * target. Return the offset each row rests at, and the height that the
 * closing rows leave.
 *
 * A closing row keeps its place while it fades. Each other row moves up by
 * the height of the closing rows above it, so it covers them. A row that is
 * not in `before` is new: it starts at its target and does not slide.
 */
function slideRows(
	body: Element,
	before: ReadonlyMap<HTMLElement, number>,
	slides: WeakMap<HTMLElement, RowSlide>,
): { rest: ReadonlyMap<HTMLElement, number>; closingHeight: number } {
	const rest = new Map<HTMLElement, number>();
	const spacing = rowSpacing(body);
	// The height of the closing runs above the row, and of the run it is in.
	let coveredHeight = 0;
	let runHeight = 0;
	// Why two passes: an `animate()` or a `cancel()` marks the row for style, so
	// a read after it forces a layout. Read each row first, then write: one
	// layout for the table, not one for each row. `offsetTop` and the computed
	// `height` ignore `translate`, so no read depends on a write.
	const moves: Array<{ row: HTMLElement; from: number; to: number }> = [];
	for (const row of bodyRows(body)) {
		if (row.hasAttribute("data-closing")) {
			runHeight += cssHeight(row) + spacing;
		} else {
			coveredHeight += runHeight;
			runHeight = 0;
		}
		const to = -coveredHeight;
		const shown = before.get(row);
		const top = row.offsetTop;
		// Under half a pixel is rounding in the layout, not a move.
		const from = shown == null || Math.abs(shown - top - to) < 0.5 ? to : shown - top;
		rest.set(row, top + to);
		moves.push({ row, from, to });
	}
	for (const { row, from, to } of moves) {
		const current = slides.get(row);
		if (from === to && (current?.to ?? 0) === to) {
			continue;
		}
		slides.delete(row);
		if (from !== to || to !== 0) {
			// Start from where the row shows now, not by reversing a slide: a
			// reversed ease-out plays as a slow ease-in. A row that covers a
			// closing row holds its offset until the closing row is gone.
			// A row that covers a closing row holds its offset after the slide,
			// but only for `collapseHoldMs`: a commit that comes late, or never,
			// must not leave it moved.
			const animation =
				to === 0
					? row.animate([{ translate: `0 ${from}px` }, { translate: "0 0" }], {
							duration: from === to ? 0 : rowSlideMs,
							easing: easeOutStrong,
						})
					: row.animate(
							[
								{ translate: `0 ${from}px`, easing: easeOutStrong },
								{
									translate: `0 ${to}px`,
									offset: from === to ? 0 : rowSlideMs / (rowSlideMs + collapseHoldMs),
								},
								{ translate: `0 ${to}px` },
							],
							{ duration: (from === to ? 0 : rowSlideMs) + collapseHoldMs },
						);
			slides.set(row, { animation, to });
		}
		current?.animation.cancel();
	}
	return { rest, closingHeight: coveredHeight + runHeight };
}

/**
 * Resize the table's box from the height it showed at to its height without
 * the closing rows, on the curve and duration of the row slide. Return the
 * animation, or `null` when the height does not change.
 *
 * `translate` does not change the layout, so without this the box keeps the
 * height of the closing rows until they unmount. The space they leave shows
 * empty, and the content after the table jumps when the collapse commits.
 * While rows close, the box holds its end height for `collapseHoldMs`.
 * Call it with no animation on the box, so it reads the layout height.
 */
function resizeBox(box: HTMLElement, shown: number, closingHeight: number): Animation | null {
	if (!followsContent(box)) {
		return null;
	}
	const to = cssHeight(box) - closingHeight;
	// Under half a pixel is rounding in the layout, not a move.
	if (Math.abs(shown - to) < 0.5 && closingHeight === 0) {
		return null;
	}
	if (closingHeight === 0) {
		return box.animate([{ height: `${shown}px` }, { height: `${to}px` }], {
			duration: Math.abs(shown - to) < 0.5 ? 0 : rowSlideMs,
			easing: easeOutStrong,
		});
	}
	// Hold the end height until the collapse commits, but only for a short
	// time: a commit that comes late, or never, must not leave the box clipped.
	return box.animate(
		[
			{ height: `${shown}px`, easing: easeOutStrong },
			{ height: `${to}px`, offset: rowSlideMs / (rowSlideMs + collapseHoldMs) },
			{ height: `${to}px` },
		],
		{ duration: rowSlideMs + collapseHoldMs },
	);
}

/**
 * Whether the box is as tall as its content. A caller that sets the box's
 * height owns it, so the box keeps that height.
 */
function followsContent(box: HTMLElement): boolean {
	const content = box.firstElementChild;
	if (!(content instanceof HTMLElement)) {
		return false;
	}
	const style = getComputedStyle(box);
	const edges =
		style.boxSizing === "border-box"
			? (["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"] as const)
			: ([] as const);
	const inner = edges.reduce(
		(height, edge) => height - (Number.parseFloat(style[edge]) || 0),
		cssHeight(box),
	);
	return Math.abs(inner - cssHeight(content)) < 0.5;
}

/**
 * The height of an element in its own CSS pixels. Why not
 * `getBoundingClientRect`: it includes the transforms of the element and its
 * ancestors, and the `height` keyframes do not. Why not `offsetHeight`: it
 * rounds to a whole pixel.
 */
function cssHeight(element: HTMLElement): number {
	return Number.parseFloat(getComputedStyle(element).height) || element.offsetHeight;
}

/** The box of the `DataTable.Root` that holds `body`. */
function tableBox(body: Element): HTMLElement | null {
	return body.closest<HTMLElement>("[data-slot~='data-table']");
}

/**
 * The expand and collapse motion for `DataTable.Root`. A `<tr>` cannot
 * animate its height, so the rows below move with `translate` instead.
 *
 * - Expand: record the offset each row shows at, expand, then slide each row
 *   that moved from that offset to its new one (FLIP). The new rows fade in
 *   under the rows that slide away.
 * - Collapse: mark the row as closing, so its sub-rows and detail panel fade
 *   out, and slide the rows below up over them by the height they leave. When
 *   the slide ends, collapse. The rows below hold their place for
 *   `collapseHoldMs` until the commit, so the layout change shows nothing.
 *
 * The table's box resizes with the rows in both directions, so the content
 * after the table moves with them and no empty space shows (`resizeBox`). A
 * paginated table that refills its page on a collapse keeps its height.
 *
 * A `MutationObserver` on the `<tbody>` runs each slide after the commit that
 * changes the rows, before the paint. The rows can commit without a render of
 * `DataTable.Root` (a `useTable` selector that leaves out the expanded state),
 * so a layout effect in the root can miss the commit. Each slide starts from
 * the offset the row shows at, so a second expand or collapse during a slide
 * continues from there. A collapse whose content an outside change removes (a
 * controlled `expanded` state) ends at once, and does not collapse the row
 * later.
 *
 * Both mirror each other on the same curve and duration. A timer, not an
 * `animationend` event, ends the wait: a hidden tab never fires it.
 */
function useRowCollapse(refillsOnCollapse: boolean): RowCollapse {
	const [closingRowIds, setClosingRowIds] = useState(noClosingRowIds);
	// The observer reads it after the commit, so a layout effect keeps it current.
	const refills = useRef(refillsOnCollapse);
	useIsomorphicLayoutEffect(() => {
		refills.current = refillsOnCollapse;
	}, [refillsOnCollapse]);
	const collapses = useRef(new Map<string, PendingCollapse>());
	const bodies = useRef(new Map<Element, BodyMotion>());
	const slides = useRef(new WeakMap<HTMLElement, RowSlide>());
	/** The running resize of each box, and the body whose change started it. */
	const resizes = useRef(new WeakMap<HTMLElement, { animation: Animation; body: Element }>());

	useEffect(() => {
		const pendingCollapses = collapses.current;
		const observedBodies = bodies.current;
		return () => {
			for (const { timer } of pendingCollapses.values()) {
				clearTimeout(timer);
			}
			for (const { observer } of observedBodies.values()) {
				observer.disconnect();
			}
		};
	}, []);

	const removeClosingRowId = useCallback((rowId: string) => {
		setClosingRowIds((ids) => {
			if (!ids.has(rowId)) {
				return ids;
			}
			const next = new Set(ids);
			next.delete(rowId);
			return next;
		});
	}, []);

	/** Stop observing a body when no change in it is pending. */
	const releaseBody = useCallback((body: Element) => {
		const motion = bodies.current.get(body);
		if (motion == null || motion.before != null) {
			return;
		}
		for (const collapse of collapses.current.values()) {
			if (collapse.body === body) {
				return;
			}
		}
		// While the box resizes, an outside change must still retarget it.
		const { box } = motion;
		if (box != null && resizes.current.get(box)?.animation.playState === "running") {
			return;
		}
		motion.observer.disconnect();
		motion.sectionObserver.disconnect();
		bodies.current.delete(body);
	}, []);

	/**
	 * Drop a body that a new body replaced (a new `key`). Its rows never
	 * commit their collapse, so release each offset and height that its
	 * change holds, including the slides of the sections after it.
	 */
	const dropBody = useCallback((body: Element) => {
		const motion = bodies.current.get(body);
		if (motion == null || body.isConnected) {
			return;
		}
		for (const part of motion.rest.keys()) {
			slides.current.get(part)?.animation.cancel();
			slides.current.delete(part);
		}
		const resize = motion.box == null ? undefined : resizes.current.get(motion.box);
		if (motion.box != null && resize?.body === body) {
			resize.animation.cancel();
			resizes.current.delete(motion.box);
		}
		motion.observer.disconnect();
		motion.sectionObserver.disconnect();
		bodies.current.delete(body);
	}, []);

	const handleMutations = useCallback(
		(body: Element, records: ReadonlyArray<MutationRecord>) => {
			const motion = bodies.current.get(body);
			// Only a change to the body's own rows moves them; ignore cell content.
			const rowRecords = records.filter((record) =>
				record.type === "childList" ? record.target === body : record.target.parentNode === body,
			);
			if (motion == null || rowRecords.length === 0) {
				return;
			}

			const awaiting = motion.awaiting == null ? null : collapses.current.get(motion.awaiting);
			for (const record of rowRecords) {
				const { target } = record;
				if (
					awaiting != null &&
					record.type === "attributes" &&
					target instanceof Element &&
					target.hasAttribute("data-closing")
				) {
					awaiting.rows.add(target);
				}
			}
			if (awaiting != null && awaiting.rows.size > 0) {
				motion.awaiting = null;
			}

			// An outside change removed a collapse's content before its timer: the
			// row is collapsed already. Never collapse it again later, because the
			// change can have opened it since.
			for (const [rowId, collapse] of collapses.current) {
				if (
					collapse.body === body &&
					collapse.rows.size > 0 &&
					![...collapse.rows].some((row) => row.isConnected)
				) {
					clearTimeout(collapse.timer);
					collapses.current.delete(rowId);
					removeClosingRowId(rowId);
				}
			}

			// A change that this hook did not start (an outside collapse) has no
			// recorded offsets, so the rows start from where they rest.
			const before = motion.before ?? motion.rest;
			const { box } = motion;
			const boxShown = motion.boxBefore ?? (box == null ? null : cssHeight(box));
			motion.before = null;
			motion.boxBefore = null;
			const { rest, closingHeight } = slideRows(body, before, slides.current);
			motion.rest = rest;
			if (box != null && boxShown != null) {
				resizes.current.get(box)?.animation.cancel();
				// A page that refills when rows close has an end height that no one
				// can know before the commit, so the box keeps its height until then.
				const resize =
					closingHeight > 0 && refills.current ? null : resizeBox(box, boxShown, closingHeight);
				if (resize == null) {
					resizes.current.delete(box);
				} else {
					resizes.current.set(box, { animation: resize, body });
					resize.finished.then(
						() => releaseBody(body),
						// A cancel rejects `finished`; the code that cancels it owns the body.
						() => {},
					);
				}
			}
			releaseBody(body);
		},
		[releaseBody, removeClosingRowId],
	);

	/**
	 * Record the offset each row of `body` shows at, before a change that
	 * moves them, and observe the commit of that change.
	 */
	const recordOffsets = useCallback(
		(body: Element): BodyMotion => {
			let motion = bodies.current.get(body);
			if (motion == null) {
				const observer = new MutationObserver((records) => handleMutations(body, records));
				observer.observe(body, {
					attributeFilter: ["data-closing"],
					childList: true,
					subtree: true,
				});
				const sectionObserver = new MutationObserver(() => dropBody(body));
				if (body.parentNode != null) {
					sectionObserver.observe(body.parentNode, { childList: true });
				}
				motion = {
					observer,
					sectionObserver,
					box: tableBox(body),
					before: null,
					boxBefore: null,
					rest: new Map(),
					awaiting: null,
				};
				bodies.current.set(body, motion);
			}
			if (motion.before == null) {
				const before = new Map(bodyRows(body).map((row) => [row, visualOffset(row)]));
				motion.before = before;
				motion.boxBefore = motion.box == null ? null : cssHeight(motion.box);
				// A change that never commits (a vetoed toggle) must not leave offsets
				// for a later, unrelated commit to slide from.
				const pending = motion;
				requestAnimationFrame(() => {
					if (pending.before === before) {
						pending.before = null;
						pending.boxBefore = null;
						releaseBody(body);
					}
				});
			}
			return motion;
		},
		[dropBody, handleMutations, releaseBody],
	);

	const startExpand = useCallback(
		(body: Element | null, expand: () => void) => {
			if (body != null && !getPrefersReducedMotion()) {
				recordOffsets(body);
			}
			expand();
		},
		[recordOffsets],
	);

	const cancelCollapse = useCallback(
		(rowId: string) => {
			const collapse = collapses.current.get(rowId);
			if (collapse != null) {
				clearTimeout(collapse.timer);
				collapses.current.delete(rowId);
				recordOffsets(collapse.body);
			}
			removeClosingRowId(rowId);
		},
		[recordOffsets, removeClosingRowId],
	);

	const startCollapse = useCallback(
		(rowId: string, body: Element | null, collapse: () => void) => {
			if (body == null || getPrefersReducedMotion()) {
				collapse();
				return;
			}
			cancelCollapse(rowId);
			recordOffsets(body).awaiting = rowId;
			collapses.current.set(rowId, {
				body,
				rows: new Set(),
				timer: setTimeout(() => {
					collapses.current.delete(rowId);
					if (body.isConnected) {
						recordOffsets(body);
					}
					// Both updates land in one render, so the rows unmount in the
					// same commit that drops their closing state.
					removeClosingRowId(rowId);
					collapse();
				}, rowSlideMs),
			});
			setClosingRowIds((ids) => new Set(ids).add(rowId));
		},
		[cancelCollapse, recordOffsets, removeClosingRowId],
	);

	return useMemo(
		() => ({ closingRowIds, startExpand, startCollapse, cancelCollapse }),
		[closingRowIds, startExpand, startCollapse, cancelCollapse],
	);
}

/**
 * Whether a collapse pulls rows from the next page onto this one: a paginated
 * table counts sub-rows on its pages unless `paginateExpandedRows` is `false`.
 */
function refillsOnCollapse(table: { _features: object; options: object }): boolean {
	return (
		"rowPaginationFeature" in table._features &&
		!("paginateExpandedRows" in table.options && table.options.paginateExpandedRows === false)
	);
}

type DataTableProps<TFeatures extends TableFeatures, TData extends RowData> = ComponentProps<
	typeof Table.Root
> & {
	/**
	 * The TanStack Table instance from `useTable`. Every other `DataTable` part
	 * reads it through context.
	 */
	table: TableInstance<TFeatures, TData>;
} & WithDataSlot;

/**
 * The root container for a data table. Wraps all other `DataTable`
 * sub-components and provides the table context to its descendants.
 *
 * REQUIRED: Construct a TanStack Table instance via `useTable` (from
 * `@tanstack/react-table`, also re-exported from `@ngrok/mantle/data-table`)
 * and pass it through the `table` prop. The instance owns columns, data, and
 * any sorting / filtering / pagination state. The wrapper components read
 * from it.
 *
 * Tradeoff: with 2 to 24 header cells, the table lays out as a CSS grid. When
 * the table is the first item on a page, VoiceOver in Safari starts on the
 * first header cell, not on the table. WebKit puts each grid cell on its own
 * text line, and no CSS changes this. With content before the table, VoiceOver
 * reads it the same as a table with `display: table`.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableroot
 *
 * @example
 * ```tsx
 * import {
 *   DataTable,
 *   createColumnHelper,
 *   tableFeatures,
 *   useTable,
 * } from "@ngrok/mantle/data-table";
 *
 * type Row = { id: string; name: string };
 * const features = tableFeatures({});
 * const columnHelper = createColumnHelper<typeof features, Row>();
 * const columns = columnHelper.columns([
 *   columnHelper.accessor("name", {
 *     id: "name",
 *     header: () => <DataTable.Header>Name</DataTable.Header>,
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
function Root<TFeatures extends TableFeatures, TData extends RowData>({
	"data-slot": dataSlot,
	children,
	table,
	...props
}: DataTableProps<TFeatures, TData>) {
	const context: DataTableContextShape<TFeatures, TData> = useMemo(() => ({ table }), [table]);
	const rowCollapse = useRowCollapse(refillsOnCollapse(table));

	return (
		<DataTableContext.Provider value={context}>
			<RowCollapseContext.Provider value={rowCollapse}>
				<Table.Root data-slot={joinDataSlot(dataSlot, "data-table")} {...props}>
					<Table.Element>{children}</Table.Element>
				</Table.Root>
			</RowCollapseContext.Provider>
		</DataTableContext.Provider>
	);
}

type DataTableHeaderSortButtonProps<
	TFeatures extends SortableTableFeatures,
	TData extends RowData,
	TValue extends CellData,
> = Omit<ComponentProps<typeof Button>, "appearance" | "icon" | "intent"> & {
	/**
	 * The TanStack Table column this button sorts (`props.column` in `header`).
	 * The table must register `rowSortingFeature`.
	 */
	column: SortableColumn<TFeatures, TData, TValue>;
	/**
	 * The visual style of the sort button. Optional: the header sort button's
	 * design is a ghost button, so the wrapper defaults it.
	 * @default "ghost"
	 */
	appearance?: ButtonAppearance;
	/**
	 * The tone of the sort button. Optional: the header sort button's design
	 * is neutral-toned, so the wrapper defaults it.
	 * @default "neutral"
	 */
	intent?: ButtonIntent;
} & (
		| {
				/**
				 * Disable sorting for this column.
				 * It will prevent the sorting direction from being toggled and any icon
				 * from being shown.
				 */
				disableSorting: true;
				/**
				 * Use this to render a custom sort icon for the column if it is sortable
				 * and you want to override the default sort icon
				 */
				sortIcon?: undefined;
				/**
				 * The sorting mode of the column, whether it is alphanumeric or time based.
				 */
				sortingMode?: undefined;
		  }
		| {
				disableSorting?: false;
				/**
				 * Use this to render a custom sort icon for the column if it is sortable
				 * and you want to override the default sort icon
				 */
				sortIcon?: (sortDirection: SortDirection) => ReactNode;
				/**
				 * The sorting mode of the column, whether it is alphanumeric or time based.
				 */
				sortingMode: SortingMode;
		  }
	) &
	WithDataSlot;

/**
 * A sortable button toggle for a column header in a data table. Renders a sort
 * icon that reflects the current direction and cycles through sort states on
 * click. The button's accessible name is the column label and does not change
 * with the sort state; pass `column` to the surrounding `DataTable.Header` so
 * the header cell exposes the state through `aria-sort`.
 *
 * Each click cycles through:
 * - For `"alphanumeric"` sorting: `unsorted → ascending → descending → unsorted`
 * - For `"time"` sorting: `unsorted → newest-first → oldest-first → unsorted`
 *
 * The table must register `rowSortingFeature`; the `column` prop's type rejects a
 * column from a table without it. Pair it with `sortedRowModel: createSortedRowModel()`,
 * or the button toggles the icon and never reorders a row. Register a `sortFns` slot
 * too: without one, auto-sort falls back to `sortFn_basic`.
 *
 * When the column cannot sort (`disableSorting`, or `enableSorting: false` on
 * the column), the part renders the label as plain text in a `<span>`: no
 * button, no icon. The other props, `ref` included, land on that span.
 * `onClick` does not, because plain text takes no click.
 *
 * For right-aligned numeric columns, pass `className="justify-end"` and
 * `iconPlacement="start"` so the sort icon stays paired with the label.
 *
 * | Data Attribute             | Value                              | Description                                                                                                                 |
 * | -------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
 * | `data-sort-direction`      | `"asc"`, `"desc"`, or `"unsorted"` | The column's current sort direction. Always `"unsorted"` on the plain-text span.                                            |
 * | `data-table-header-action` | present on the button              | Presence-only. `DataTable.Header` drops its horizontal padding when a descendant carries it. Absent on the plain-text span. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableheadersortbutton
 *
 * @example
 * ```tsx
 * const features = tableFeatures({
 *   rowSortingFeature,
 *   sortedRowModel: createSortedRowModel(),
 *   sortFns: {
 *     alphanumeric: sortFn_alphanumeric,
 *     datetime: sortFn_datetime,
 *     text: sortFn_text,
 *   },
 * });
 * const columnHelper = createColumnHelper<typeof features, Row>();
 *
 * columnHelper.accessor("email", {
 *   id: "email",
 *   header: (props) => (
 *     <DataTable.Header column={props.column}>
 *       <DataTable.HeaderSortButton column={props.column} sortingMode="alphanumeric">
 *         Email
 *       </DataTable.HeaderSortButton>
 *     </DataTable.Header>
 *   ),
 *   cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
 * });
 * ```
 */
function HeaderSortButton<
	TFeatures extends SortableTableFeatures,
	TData extends RowData,
	TValue extends CellData,
>({
	"data-slot": dataSlot,
	appearance = "ghost",
	children,
	className,
	column,
	disableSorting = false,
	iconPlacement = "end",
	intent = "neutral",
	sortingMode,
	sortIcon: propSortIcon,
	onClick,
	...props
}: DataTableHeaderSortButtonProps<TFeatures, TData, TValue>) {
	const renderSortButton = () => {
		const rawSortDirection = column.getIsSorted();
		const canSort = !disableSorting && column.getCanSort();

		const sortDirection: SortDirection =
			canSort && typeof rawSortDirection === "string" ? rawSortDirection : "unsorted";

		if (!canSort) {
			// Why a span: a button that does nothing on click is a focusable dead end
			// for a keyboard user. `justify-*` and text classes still apply.
			return (
				<span
					data-slot={joinDataSlot(dataSlot, "data-table-header-sort-button")}
					data-sort-direction="unsorted"
					className={cx(
						"flex w-full items-center justify-start",
						appearance === "ghost" && intent === "neutral" && "text-muted",
						className,
					)}
					{...props}
				>
					{children}
				</span>
			);
		}

		const sortIcon = propSortIcon?.(sortDirection) ?? (
			<DefaultSortIcon mode={sortingMode} direction={sortDirection} />
		);

		return (
			<Button
				appearance={appearance}
				data-slot={joinDataSlot(dataSlot, "data-table-header-sort-button")}
				className={cx(
					"flex justify-start w-full h-full rounded-none not-disabled:active:scale-none",
					// Only mute the default ghost+neutral design; the consumer className is
					// merged last by tw-merge, so an unconditional text-muted would strip the
					// tone text color from every non-default appearance/intent combination.
					appearance === "ghost" && intent === "neutral" && "text-muted",
					className,
				)}
				data-sort-direction={sortDirection}
				data-table-header-action
				icon={sortIcon}
				iconPlacement={iconPlacement}
				onClick={(event) => {
					onClick?.(event);
					if (event.defaultPrevented) {
						return;
					}
					if (typeof sortingMode === "undefined") {
						return;
					}
					toggleNextSortingDirection(column, sortingMode);
				}}
				intent={intent}
				type="button"
				{...props}
			>
				{children}
			</Button>
		);
	};

	// The selector reads the column's sort state and the table options, so the button
	// re-renders when this column's direction changes or the consumer passes new options.
	const options = useTableOptions();
	return (
		<Subscribe
			source={column.table.store}
			selector={() => ({ sorted: column.getIsSorted(), options })}
		>
			{renderSortButton}
		</Subscribe>
	);
}

type DataTableHeaderProps<
	TFeatures extends TableFeatures,
	TData extends RowData,
	TValue extends CellData,
> = ComponentProps<typeof Table.Header> & {
	/**
	 * The TanStack Table column this cell heads (`props.column` in `header`).
	 * When the column is sorted, the cell carries `aria-sort`. The column's
	 * `meta.width` becomes the cell's `width`.
	 */
	column?: Column<TFeatures, TData, TValue>;
} & WithDataSlot;

/**
 * The `aria-sort` value for a column's current sort state. `undefined` when the
 * column is unsorted or absent, because WAI-ARIA asks authors to set
 * `aria-sort` on one header at a time.
 *
 * @example
 * ```ts
 * resolveAriaSort(sortedAscendingColumn); // => "ascending"
 * resolveAriaSort(unsortedColumn); // => undefined
 * ```
 */
function resolveAriaSort<
	TFeatures extends TableFeatures,
	TData extends RowData,
	TValue extends CellData,
>(column: Column<TFeatures, TData, TValue> | undefined): "ascending" | "descending" | undefined {
	if (column == null) {
		return undefined;
	}
	// Why callMemoOrStaticFn: `getIsSorted` exists on the column only when the
	// table registers `rowSortingFeature`. The static function reads the same
	// state and reports `false` for a table that cannot sort.
	const sorted = callMemoOrStaticFn(column, "getIsSorted", column_getIsSorted);
	if (sorted === "asc") {
		return "ascending";
	}
	if (sorted === "desc") {
		return "descending";
	}
	return undefined;
}

/**
 * A `<th>` optimized for header actions. Wrap each column's header content in
 * this; for sortable columns, nest a `DataTable.HeaderSortButton` inside and
 * pass the same `column` here, so the cell carries `aria-sort` while the column
 * is sorted. Non-sortable columns can render plain text. The `column` prop
 * also applies the column's `meta.width`.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"data-table-header table-header"` | On the `<th>`, joined ahead of `Table.Header`'s own slot. |
 * | `data-column-width` | `"fit"` \| `"wrap"` | The `column` prop's `meta.width`, when set. `"wrap"` lets the header wrap. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableheader
 *
 * @example
 * ```tsx
 * columnHelper.accessor("name", {
 *   id: "name",
 *   header: (props) => (
 *     <DataTable.Header column={props.column}>
 *       <DataTable.HeaderSortButton column={props.column} sortingMode="alphanumeric">
 *         Name
 *       </DataTable.HeaderSortButton>
 *     </DataTable.Header>
 *   ),
 *   cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
 * });
 * ```
 */
function Header<TFeatures extends TableFeatures, TData extends RowData, TValue extends CellData>({
	"data-slot": dataSlot,
	children,
	className,
	column,
	...props
}: DataTableHeaderProps<TFeatures, TData, TValue>) {
	const renderHeader = () => {
		const width = resolveColumnWidth(column?.columnDef.meta);
		return (
			<Table.Header
				aria-sort={resolveAriaSort(column)}
				data-slot={joinDataSlot(dataSlot, "data-table-header")}
				className={cx("has-data-table-header-action:px-0", className)}
				width={width}
				{...props}
			>
				{children}
			</Table.Header>
		);
	};

	const options = useTableOptions();

	if (column == null) {
		return renderHeader();
	}

	// The selector resolves the `aria-sort` value next to the table options, so the
	// cell re-renders when this column's sort state changes or the consumer passes
	// new options.
	return (
		<Subscribe
			source={column.table.store}
			selector={() => ({ ariaSort: resolveAriaSort(column), options })}
		>
			{renderHeader}
		</Subscribe>
	);
}

type DataTableCellProps<
	TFeatures extends TableFeatures,
	TData extends RowData,
	TValue extends CellData,
> = ComponentProps<typeof Table.Cell> & {
	/**
	 * The TanStack Table column this cell belongs to (`props.column` in `cell`).
	 * The column's `meta.width` becomes the cell's `width`.
	 */
	column?: Column<TFeatures, TData, TValue>;
} & WithDataSlot;

/**
 * A `<td>` for one data cell. Wrap the output of each column's `cell`
 * function in this; a raw `<td>` skips mantle typography and padding. Pass
 * `column` to apply the column's `meta.width`, and pass the same `column` to
 * the column's `DataTable.Header`, so the header and every cell agree.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"data-table-cell table-cell"` | On the `<td>`, joined ahead of `Table.Cell`'s own slot. |
 * | `data-column-width` | `"fit"` \| `"wrap"` | The `column` prop's `meta.width`, when set. `"fit"` never truncates the value; `"wrap"` lets it wrap. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablecell
 *
 * @example
 * ```tsx
 * columnHelper.accessor("createdAt", {
 *   id: "createdAt",
 *   meta: { width: "fit" },
 *   header: (props) => <DataTable.Header column={props.column}>Created</DataTable.Header>,
 *   cell: (props) => <DataTable.Cell column={props.column}>{props.getValue()}</DataTable.Cell>,
 * });
 * ```
 */
function Cell<TFeatures extends TableFeatures, TData extends RowData, TValue extends CellData>({
	"data-slot": dataSlot,
	className,
	column,
	...props
}: DataTableCellProps<TFeatures, TData, TValue>) {
	const width = resolveColumnWidth(column?.columnDef.meta);
	return (
		<Table.Cell
			data-slot={joinDataSlot(dataSlot, "data-table-cell")}
			className={className}
			width={width}
			{...props}
		/>
	);
}

/**
 * The `<tbody>` container for rows of data. Typically wraps a map of
 * `DataTable.Row`, with a `DataTable.EmptyRow` fallback when there is no data.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablebody
 *
 * @example
 * ```tsx
 * const table = useTable({ features, data, columns });
 * const rows = table.getRowModel().rows;
 *
 * <DataTable.Root table={table}>
 *   <DataTable.Head />
 *   <DataTable.Body>
 *     {rows.length > 0
 *       ? rows.map((row) => <DataTable.Row key={row.id} row={row} />)
 *       : <DataTable.EmptyRow>No results.</DataTable.EmptyRow>}
 *   </DataTable.Body>
 * </DataTable.Root>
 * ```
 */
const Body = ({
	"data-slot": dataSlot,
	...props
}: ComponentProps<typeof Table.Body> & WithDataSlot) => (
	<Table.Body data-slot={joinDataSlot(dataSlot, "data-table-body")} {...props} />
);

type DataTableHeadProps = Omit<ComponentProps<typeof Table.Head>, "children"> & WithDataSlot;

/**
 * The `<thead>` container that renders column headers automatically from
 * `table.getHeaderGroups()`. Does not accept children: the headers come from
 * each column's `header` definition on the TanStack Table column config.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablehead
 *
 * @example
 * ```tsx
 * const table = useTable({ features, data, columns });
 * const rows = table.getRowModel().rows;
 *
 * <DataTable.Root table={table}>
 *   <DataTable.Head />
 *   <DataTable.Body>
 *     {rows.length > 0
 *       ? rows.map((row) => <DataTable.Row key={row.id} row={row} />)
 *       : <DataTable.EmptyRow>No results.</DataTable.EmptyRow>}
 *   </DataTable.Body>
 * </DataTable.Root>
 * ```
 */
function Head({ "data-slot": dataSlot, ...props }: DataTableHeadProps) {
	const { table } = useDataTableContext();

	return (
		<Table.Head data-slot={joinDataSlot(dataSlot, "data-table-head")} {...props}>
			{table.getHeaderGroups().map((headerGroup) => (
				<Table.Row key={headerGroup.id}>
					{headerGroup.headers.map((header) => (
						<Fragment key={header.id}>
							{header.isPlaceholder ? (
								<Table.Header />
							) : (
								flexRender(header.column.columnDef.header, header.getContext())
							)}
						</Fragment>
					))}
				</Table.Row>
			))}
		</Table.Head>
	);
}

type DataTableRowProps<TFeatures extends TableFeatures, TData extends RowData> = Omit<
	ComponentProps<typeof Table.Row>,
	"children"
> & {
	/** The TanStack Table row instance to render. */
	row: TableRow<TFeatures, TData>;
	/**
	 * Renders an inline detail panel beneath the row. Called only while the row is
	 * expanded (`row.getIsExpanded()`), so the panel (and any expensive work it
	 * does) stays lazy. Mantle wraps the returned content in a sibling
	 * `DataTable.ExpandedRow` spanning every visible column, so return the
	 * panel content (not a `<tr>`). Requires the table to register
	 * `rowExpandingFeature`, plus `getRowCanExpand` for detail panels; pair it
	 * with a `DataTable.RowExpandButton` toggle in a leading column. Add
	 * `expandedRowModel: createExpandedRowModel()` when rows have sub-rows. For
	 * full control over the detail row (custom `colSpan`,
	 * multiple panels), omit this and render `DataTable.ExpandedRow` yourself.
	 */
	renderExpanded?: (row: TableRow<TFeatures, TData>) => ReactNode;
	/**
	 * Runs on a plain primary click on the row.
	 *
	 * @deprecated A `<tr>` takes no focus, so a keyboard and a screen reader cannot run it. Put a
	 * `DataTable.RowAnchor` in a cell for a row that opens a page, or a `DataTable.RowButton` for a
	 * row that runs an action. See https://mantle.ngrok.com/migrations/data-table-row-anchor-migration
	 */
	onClick?: ComponentProps<typeof Table.Row>["onClick"];
} & WithDataSlot;

/**
 * The motion for a row that appears when its parent expands and goes when it
 * collapses: a sub-row or a detail panel.
 *
 * - Enter: it fades in and settles 4px down over 200ms. `@starting-style`
 *   (the `starting:` variant) gives the state before insertion, so the motion
 *   runs on mount with no JavaScript.
 * - Exit: `data-closing` fades it out over a shorter 150ms while the rows
 *   below slide up over it, then the parent collapses (see `useRowCollapse`).
 *
 * Both use a strong ease-out, and a CSS transition, so a click during the exit
 * reverses it from where it is. Without the transition, the starting style has
 * no effect, so `motion-safe:` alone turns the motion off for reduced-motion
 * users.
 */
const expandMotionClassName = cx(
	"starting:-translate-y-1 starting:opacity-0",
	"motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:ease-out-strong",
	"data-closing:pointer-events-none data-closing:opacity-0 motion-safe:data-closing:duration-150",
);

/**
 * Whether a sub-row's ancestor is collapsing, so the sub-row fades out.
 */
/**
 * Whether the row is a sub-row from `getSubRows`, not a row in a group. A group
 * row from `columnGroupingFeature` has a `groupingColumnId`.
 */
function isSubRow<TFeatures extends TableFeatures, TData extends RowData>(
	row: TableRow<TFeatures, TData>,
): boolean {
	const parent = row.depth > 0 ? row.getParentRows().at(-1) : undefined;
	return parent != null && !("groupingColumnId" in parent && parent.groupingColumnId != null);
}

/**
 * Keeps a sub-row's cells out of the column sizing. A sub-row comes and goes as
 * its parent expands, so a wider sub-row would move each column when it opens.
 * The columns keep the widths of the top-level rows, and a sub-row's text wraps
 * in them. It acts only in the grid layout (a table with a head): size
 * containment does not apply to a native table cell.
 */
const subRowSizingClassName = "[&>*]:contain-inline-size";

function isRowClosing<TFeatures extends TableFeatures, TData extends RowData>(
	row: TableRow<TFeatures, TData>,
	closingRowIds: ReadonlySet<string>,
): boolean {
	if (closingRowIds.size === 0 || row.depth === 0) {
		return false;
	}
	return row.getParentRows().some((parent) => closingRowIds.has(parent.id));
}

/**
 * Whether the enclosing `DataTable.Row` renders a detail panel through
 * `renderExpanded`. `DataTable.RowExpandButton` reads it to point
 * `aria-controls` at the panel of a row that also has sub-rows.
 */
const DetailPanelContext = createContext(false);

/**
 * Whether a click on a clickable row is a request to run its `onClick`. A
 * modified click (`⌘`, `Ctrl`, `Shift`, `Alt`) or a non-primary button asks the
 * browser for a new tab or a context menu. The link inside the row answers
 * that. A click that ends a text selection inside the row copies text.
 */
function isRowActivationClick(event: MouseEvent<HTMLTableRowElement>): boolean {
	if (event.button !== 0) {
		return false;
	}
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
		return false;
	}
	// Why `ownerDocument`: a row inside an iframe (a framed docs preview) selects
	// in its own document, not in the top window's.
	const selection = event.currentTarget.ownerDocument.getSelection();
	if (selection == null || selection.isCollapsed) {
		return true;
	}
	// A stale selection elsewhere on the page survives a mousedown on
	// non-selectable content, so only a selection anchored in this row counts.
	return !event.currentTarget.contains(selection.anchorNode);
}

/**
 * Whether a press lands on text selected inside the row. Why at the press:
 * Firefox collapses the selection before it fires the `click`, so the click
 * alone cannot tell a press that only deselects from a new activation.
 */
function isPressOnRowSelection(event: PointerEvent<HTMLTableRowElement>): boolean {
	const selection = event.currentTarget.ownerDocument.getSelection();
	if (
		selection == null ||
		selection.isCollapsed ||
		!event.currentTarget.contains(selection.anchorNode)
	) {
		return false;
	}
	// Why each range: Firefox keeps one range for each Ctrl+drag.
	for (let index = 0; index < selection.rangeCount; index++) {
		for (const rect of selection.getRangeAt(index).getClientRects()) {
			if (
				event.clientX >= rect.left &&
				event.clientX <= rect.right &&
				event.clientY >= rect.top &&
				event.clientY <= rect.bottom
			) {
				return true;
			}
		}
	}
	return false;
}

/**
 * The classes that let a row hold a `DataTable.RowAnchor` or a `DataTable.RowButton`. Why `relative`:
 * the row is the box that the part covers. Why a ring on each cell: a sticky cell paints above
 * anything drawn on the `<tr>`, so a ring on the row would stop at the sticky cell. Why `:has()`
 * names each path from the row to the part, `td > part` for a column with a `width` and
 * `td > content > div > part` for one without: a `:has()` that searches every descendant makes
 * Chromium restyle the row's cells for each node inserted under the row. So the part must be a
 * direct child of its `DataTable.Cell`.
 */
const rowOverlayClassName = cx(
	"relative",
	overlayControlsClassName,
	"[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*]:shadow-[inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:first-child]:shadow-[inset_4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:last-child]:shadow-[inset_-4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
);

type DataTableRowAnchorProps = OverlayLinkLinkProps;

/**
 * The link that a whole data table row opens. Render it as a direct child of one cell of the row,
 * usually the primary cell, so the row draws its focus ring. It renders an `<a>` with no visible content that covers the row, so a click
 * anywhere on the row opens it, the browser shows its URL, right-click offers "Open link in new
 * tab", and a middle-click or a modified click opens a new tab. It works before hydration, and it
 * is the row's one tab stop. Links, buttons, and form controls in the row sit above it.
 *
 * Pass `href` for a document navigation. Pass `asChild` with your router's link for a client
 * navigation; mantle imports no router. Each row picks its own. `aria-label` is required and names
 * the row's record, such as `Payment pay_123`, so two rows never share a name.
 *
 * | Data Attribute | Value                                       | Description                                             |
 * | -------------- | ------------------------------------------- | ------------------------------------------------------- |
 * | `data-slot`    | `"data-table-row-anchor overlay-link-link"`   | On the link, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerowlink
 *
 * @example
 * ```tsx
 * columnHelper.accessor("id", {
 *   header: () => <DataTable.Header>Payment</DataTable.Header>,
 *   cell: (props) => (
 *     <DataTable.Cell>
 *       <DataTable.RowAnchor asChild aria-label={`Payment ${props.getValue()}`}>
 *         <Link to={href("/payments/:id", { id: props.getValue() })} />
 *       </DataTable.RowAnchor>
 *       {props.getValue()}
 *     </DataTable.Cell>
 *   ),
 * });
 * ```
 */
function RowAnchor({ "data-slot": dataSlot, ...props }: DataTableRowAnchorProps) {
	return <OverlayLinkLink data-slot={joinDataSlot(dataSlot, "data-table-row-anchor")} {...props} />;
}

type DataTableRowButtonProps = Omit<ComponentProps<"button">, "aria-label" | "children"> &
	SelfClosingWithAsChild &
	WithDataSlot & {
		/**
		 * The name of the button for screen readers and voice control. Required, because the button
		 * shows no text of its own. Name the action and the record, such as `Open replica rep_1`.
		 */
		"aria-label": string;
	};

/**
 * The button that a whole data table row presses, for a row that runs an action instead of
 * opening a page, such as opening a sheet. Render it as a direct child of one cell of the row, so
 * the row draws its focus ring. It renders a
 * `<button type="button">` with no visible content that covers the row, so a click anywhere on the
 * row presses it, and Enter or Space presses it from the keyboard. It is the row's one tab stop.
 * Links, buttons, and form controls in the row sit above it. Use `DataTable.RowAnchor` when the row
 * opens a page, so the browser can open it in a new tab.
 *
 * | Data Attribute | Value                     | Description                                               |
 * | -------------- | ------------------------- | --------------------------------------------------------- |
 * | `data-slot`    | `"data-table-row-button"` | On the button, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerowbutton
 *
 * @example
 * ```tsx
 * columnHelper.accessor("name", {
 *   header: () => <DataTable.Header>Replica</DataTable.Header>,
 *   cell: (props) => (
 *     <DataTable.Cell>
 *       <DataTable.RowButton
 *         aria-label={`Open replica ${props.getValue()}`}
 *         onClick={() => openReplica(props.row.original)}
 *       />
 *       {props.getValue()}
 *     </DataTable.Cell>
 *   ),
 * });
 * ```
 */
function RowButton({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: DataTableRowButtonProps) {
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type={asChild ? undefined : "button"}
			data-slot={joinDataSlot(dataSlot, "data-table-row-button")}
			className={cx(overlayTargetClassName, "cursor-pointer", className)}
			{...props}
		/>
	);
}

/**
 * A single data table body row rendered from a TanStack Table row instance.
 * Does not accept children: cells come from each column's `cell` definition.
 *
 * A row that holds a `DataTable.RowAnchor` or a `DataTable.RowButton` opens it on a click anywhere
 * on the row. The part covers the row, so the browser shows the link's URL, right-click offers
 * "Open link in new tab", and a middle-click or a modified click opens a new tab. Links, buttons,
 * and form controls in the row sit above the part and take their own clicks, and the whole
 * `DataTable.ControlCell` does too. The row draws mantle's focus ring while the part has keyboard
 * focus. Text under the part does not select with a drag; wrap the text a reader must copy in
 * `OverlayLink.Raised`.
 *
 * `onClick` on the row is deprecated: a `<tr>` takes no focus, so a keyboard cannot run it. While it
 * stays, the row receives `cursor-pointer` and `data-clickable` with it, and runs it only for a
 * plain primary click that ends no text selection.
 *
 * Pass `renderExpanded` to give the row an inline detail panel: when the row is
 * expanded the row renders its data `<tr>` plus a sibling `DataTable.ExpandedRow`
 * holding the returned content. Pair it with a `DataTable.RowExpandButton`
 * toggle and register `rowExpandingFeature` and `getRowCanExpand` on the
 * table.
 *
 * A sub-row (`row.depth > 0`) fades in when `DataTable.RowExpandButton`
 * expands its parent and fades out when it collapses it, unless the user
 * prefers reduced motion.
 *
 * The row subscribes to the whole table state and to the table options. It
 * re-renders its cells when any state slice changes or when `useTable` receives
 * new options, so a column's `cell` renderer can read state through `row` or
 * `cell` (`row.getIsSelected()`) and close over your component's values.
 *
 * | Data Attribute   | Value                         | Description                                             |
 * | ---------------- | ----------------------------- | ------------------------------------------------------- |
 * | `data-clickable` | present when `onClick` is set | Presence-only. The row runs a handler on a plain click. Deprecated with `onClick`. |
 * | `data-expanded`  | present when expanded         | Presence-only. The row's detail panel is open.          |
 * | `data-closing` | present while it fades out | Presence-only. An ancestor row collapsed. The row is `inert` until it unmounts. Closing the row's own panel marks `DataTable.ExpandedRow`, not the row. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerow
 *
 * @example
 * A row that opens a detail page. The link goes in a cell, and the whole row opens it:
 * ```tsx
 * columnHelper.accessor("id", {
 *   header: () => <DataTable.Header>Payment</DataTable.Header>,
 *   cell: (props) => (
 *     <DataTable.Cell>
 *       <DataTable.RowAnchor asChild aria-label={`Payment ${props.getValue()}`}>
 *         <Link to={href("/payments/:id", { id: props.getValue() })} />
 *       </DataTable.RowAnchor>
 *       {props.getValue()}
 *     </DataTable.Cell>
 *   ),
 * });
 *
 * {rows.map((row) => <DataTable.Row key={row.id} row={row} />)}
 * ```
 *
 * @example
 * Expandable row with an inline JSON detail panel (lazy: built only when open):
 * ```tsx
 * import { CodeBlock, jsonCodeBlockValue } from "@ngrok/mantle/code-block";
 *
 * {rows.map((row) => (
 *   <DataTable.Row
 *     key={row.id}
 *     row={row}
 *     renderExpanded={(row) => (
 *       <CodeBlock.Root>
 *         <CodeBlock.Body>
 *           <CodeBlock.CopyButton />
 *           <CodeBlock.Code value={jsonCodeBlockValue(row.original)} />
 *         </CodeBlock.Body>
 *       </CodeBlock.Root>
 *     )}
 *   />
 * ))}
 * ```
 */
function Row<TFeatures extends TableFeatures, TData extends RowData>({
	"data-slot": dataSlot,
	className,
	// oxlint-disable-next-line typescript/no-deprecated -- Why: the row still runs the deprecated prop until it is removed.
	onClick,
	onPointerDown,
	renderExpanded,
	row,
	...props
}: DataTableRowProps<TFeatures, TData>) {
	const pressedOnSelection = useRef(false);
	const closingRowIds = useContext(RowCollapseContext)?.closingRowIds ?? noClosingRowIds;
	const renderRow = () => {
		const isClosing = isRowClosing(row, closingRowIds);
		// Why callMemoOrStaticFn: `getIsExpanded` and `getVisibleCells` exist on the
		// row only when the table registers `rowExpandingFeature` and
		// `columnVisibilityFeature`. The static functions read the same state, so a
		// table without those features renders every cell and never expands.
		const isExpanded = callMemoOrStaticFn(row, "getIsExpanded", row_getIsExpanded);
		const cells = callMemoOrStaticFn(row, "getVisibleCells", row_getVisibleCells);

		const dataRow = (
			<Table.Row
				data-slot={joinDataSlot(dataSlot, "data-table-row")}
				// Styling hook for the "this row is expanded" state (e.g. to pair the
				// parent row visually with its `DataTable.ExpandedRow`). Absent when the
				// row is collapsed or expansion is not configured.
				data-expanded={isExpanded || undefined}
				// A fading sub-row leaves the tab order and the accessibility tree at
				// once; it is gone for the user before it is gone from the DOM.
				data-closing={isClosing || undefined}
				inert={isClosing || undefined}
				// Styling and test hook for "this row runs a handler on click", so a
				// consumer never has to read `cursor-pointer` off the class list.
				data-clickable={onClick != null ? "" : undefined}
				className={cx(
					row.depth > 0 && expandMotionClassName,
					isSubRow(row) && subRowSizingClassName,
					onClick != null && "cursor-pointer",
					rowOverlayClassName,
					className,
				)}
				onPointerDown={(event) => {
					pressedOnSelection.current = onClick != null && isPressOnRowSelection(event);
					onPointerDown?.(event);
				}}
				onClick={
					onClick &&
					((event) => {
						// Why reset here: a press that no click follows, such as a right
						// click, must not block a later click. Why only a pointer click
						// (`detail` > 0): a keyboard or script click has no press.
						const pressed = pressedOnSelection.current;
						pressedOnSelection.current = false;
						if (!(pressed && event.detail > 0) && isRowActivationClick(event)) {
							onClick(event);
						}
					})
				}
				{...props}
			>
				<DetailPanelContext.Provider value={renderExpanded != null}>
					{cells.map((cell) => (
						// Why flexRender, not FlexRender: the column's `cell` definition owns
						// the `<td>`. `FlexRender` renders `null` for a grouped row's
						// placeholder cells, which would drop their `<td>` and shift every
						// cell after them one column to the left.
						<Fragment key={cell.id}>
							{flexRender(cell.column.columnDef.cell, cell.getContext())}
						</Fragment>
					))}
				</DetailPanelContext.Provider>
			</Table.Row>
		);

		// Without `renderExpanded`, behave exactly as a plain single-`<tr>` row.
		if (renderExpanded == null) {
			return dataRow;
		}

		// With it, render the data row plus (only while expanded) its detail row.
		// `renderExpanded` is called lazily so collapsed rows pay nothing.
		return (
			<>
				{dataRow}
				{isExpanded && <ExpandedRow row={row}>{renderExpanded(row)}</ExpandedRow>}
			</>
		);
	};

	// Why the whole state and the options: a column's `cell` renderer is opaque to
	// this row. It may read any state slice through `row` or `cell`, and it may
	// close over the consumer's values, which arrive as a new `columns` array. So
	// the row re-renders its cells on every state change and on every render that
	// passes new options, as an uncompiled row did.
	const options = useTableOptions();
	return (
		<Subscribe source={row.table.store} selector={(state) => ({ state, options })}>
			{renderRow}
		</Subscribe>
	);
}

type DataTableEmptyRowProps = ComponentProps<typeof Table.Row> & WithDataSlot;

/**
 * An empty-state row that spans every column. Render this as the `else` branch
 * when `rows.length === 0` to keep the table's frame intact instead of
 * collapsing to an empty `<tbody>`. The cell `colSpan` is computed from the
 * TanStack Table instance via context, so no manual column count is needed.
 *
 * Host an `Empty` for a real empty state, and branch on whether a filter is
 * active so the user sees the right message (and a way out when filtered):
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableemptyrow
 * @see https://mantle.ngrok.com/components/feedback/empty
 *
 * @example
 * ```tsx
 * import { DataTable } from "@ngrok/mantle/data-table";
 * import { Empty } from "@ngrok/mantle/empty";
 * import { Button } from "@ngrok/mantle/button";
 * import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
 * import { TrayIcon } from "@ngrok/mantle-icons/Tray";
 *
 * // `table` is your useTable instance; derive everything else from it.
 * const rows = table.getRowModel().rows;
 * const isFiltered = (table.state.globalFilter ?? "") !== "";
 *
 * // EmptyRow already spans every column and Empty.Root centers itself. Drop a
 * // single Empty.Root in as the child; don't hand-roll a <td> or any centering.
 * <DataTable.Body>
 *   {rows.length > 0 ? (
 *     rows.map((row) => <DataTable.Row key={row.id} row={row} />)
 *   ) : isFiltered ? (
 *     <DataTable.EmptyRow>
 *       <Empty.Root>
 *         <Empty.Icon svg={<MagnifyingGlassIcon />} />
 *         <Empty.Title>No results match your filter</Empty.Title>
 *         <Empty.Actions>
 *           <Button
 *             type="button"
 *             appearance="outlined"
 *             intent="neutral"
 *             onClick={() => table.setGlobalFilter("")}
 *           >
 *             Clear filters
 *           </Button>
 *         </Empty.Actions>
 *       </Empty.Root>
 *     </DataTable.EmptyRow>
 *   ) : (
 *     <DataTable.EmptyRow>
 *       <Empty.Root>
 *         <Empty.Icon svg={<TrayIcon />} />
 *         <Empty.Title>No endpoints yet</Empty.Title>
 *       </Empty.Root>
 *     </DataTable.EmptyRow>
 *   )}
 * </DataTable.Body>
 * ```
 */
function EmptyRow({ "data-slot": dataSlot, children, ...props }: DataTableEmptyRowProps) {
	const { table } = useDataTableContext();
	// Why callMemoOrStaticFn: `getVisibleLeafColumns` exists on the table only
	// when it registers `columnVisibilityFeature`. The static function counts
	// every leaf column for a table that cannot hide columns.
	const numberOfColumns = callMemoOrStaticFn(
		table,
		"getVisibleLeafColumns",
		table_getVisibleLeafColumns,
	).length;

	const contentRef = useRef<HTMLDivElement>(null);
	useIsomorphicLayoutEffect(() => keepEmptyRowInView(contentRef.current), []);

	return (
		<Table.Row data-slot={joinDataSlot(dataSlot, "data-table-empty-row")} {...props}>
			<Table.Cell colSpan={numberOfColumns} width="wrap">
				{/* Why sticky: a table wider than its scroll container would center
				    the content in the full scroll width, off screen.
				    `keepEmptyRowInView` sets the real inset and cap. The classes are
				    the server-rendered guess, for the default `p-3` cell: `100cqw`
				    is the nearest container's width, else the viewport's. Why not
				    a container on the scroll wrapper: inline-size containment gives
				    the table no intrinsic width, so it collapses in an `auto` track.
				    Why `flow-root`: a child's margin stays inside the content, so the
				    height that `keepEmptyRowInView` pins includes it. */}
				<div ref={contentRef} className="sticky inset-s-3 flow-root max-w-[calc(100cqw-1.5rem)]">
					{children}
				</div>
			</Table.Cell>
		</Table.Row>
	);
}

/**
 * Keeps the content of a `DataTable.EmptyRow` in view when the table is wider
 * than its scroll container: it caps the content to the visible width, less the
 * cell's inline padding, and sticks it at the start padding. A table that fits,
 * or content that cannot fit in the cap, keeps the layout from before the stick.
 * Returns the cleanup for the effect that calls it.
 *
 * @private
 */
function keepEmptyRowInView(content: HTMLDivElement | null) {
	const cell = content?.parentElement;
	const table = content?.closest("table");
	const scroller = table?.parentElement;
	if (content == null || cell == null || table == null || scroller == null) {
		return;
	}
	const { style } = content;

	const place = () => {
		style.position = "static";
		style.maxWidth = "none";
		// Why the natural layout: a table that only the empty content made wide
		// fits its scroller, so it gets no cap, and a content-sized track can grow.
		const overflows = scroller.scrollWidth > scroller.clientWidth;
		if (!overflows) {
			return;
		}

		const cellStyle = getComputedStyle(cell);
		const start = Number.parseFloat(cellStyle.paddingInlineStart) || 0;
		const end = Number.parseFloat(cellStyle.paddingInlineEnd) || 0;
		const cap = scroller.clientWidth - start - end;
		// Why min-content: content that cannot fit in the cap, on either side,
		// stays static so that the table scroll reaches each part of it.
		style.width = "min-content";
		// Why `scrollWidth` first: content that overflows the cap at its end needs
		// no walk of its descendants.
		const minWidth = content.scrollWidth > cap ? content.scrollWidth : measureWidth(content);
		style.width = "";
		if (minWidth > cap) {
			return;
		}

		style.position = "sticky";
		style.insetInlineStart = `${start}px`;
		style.maxWidth = `${cap}px`;
		// Why read again: wrapped content can grow tall enough to bring back an
		// ancestor's scrollbar, which narrows the scroller.
		const narrowedBy = cap + start + end - scroller.clientWidth;
		if (narrowedBy > 0) {
			if (minWidth > cap - narrowedBy) {
				style.position = "static";
				style.maxWidth = "none";
				return;
			}
			style.maxWidth = `${cap - narrowedBy}px`;
		}
	};

	let frameId = 0;
	const update = () => {
		frameId = 0;
		// Why pin the height: the uncapped content wraps less, so the row is
		// shorter for one forced layout, and a scrolled ancestor clamps its scroll
		// position to it. Why the computed height: it is not rounded.
		style.minHeight = getComputedStyle(content).height;
		place();
		style.minHeight = "";
	};

	// Why the first update runs here: the layout effect lands it before paint.
	update();
	// Why the guard: jsdom has no ResizeObserver, and a consumer's test runs there.
	if (typeof ResizeObserver === "undefined") {
		return;
	}

	// Why a frame: the update resizes what the observers watch, and inside a
	// ResizeObserver callback that raises the ResizeObserver loop error.
	const schedule = () => {
		if (frameId === 0) {
			frameId = requestAnimationFrame(update);
		}
	};

	// Why each element: a new width, new columns, new padding, or a new height
	// that a child's aspect ratio turns into width can each change the result.
	const resizeObserver = new ResizeObserver(schedule);
	for (const element of [scroller, table, cell, content]) {
		resizeObserver.observe(element);
	}

	// Why a MutationObserver: capped content that grows wider in place, at the
	// same height, resizes nothing that the ResizeObserver watches. Why each
	// attribute: `hidden`, `class`, and others can each show a wider child. Why
	// skip the content's own attributes: the update writes its style.
	const mutationObserver = new MutationObserver((records) => {
		if (records.some((record) => record.type !== "attributes" || record.target !== content)) {
			schedule();
		}
	});
	mutationObserver.observe(content, {
		attributes: true,
		characterData: true,
		childList: true,
		subtree: true,
	});

	return () => {
		cancelAnimationFrame(frameId);
		resizeObserver.disconnect();
		mutationObserver.disconnect();
	};
}

/**
 * Measures the width that `content` and every descendant span, on both sides.
 * `scrollWidth` alone misses a child that overflows toward the start, such as
 * centered `Empty.Actions` wider than a capped `Empty.Root`.
 *
 * @private
 */
function measureWidth(content: HTMLElement) {
	const box = content.getBoundingClientRect();
	let { left, right } = box;
	for (const element of content.querySelectorAll("*")) {
		const rect = element.getBoundingClientRect();
		// Why the guard: an element with `display: none` has an empty rect at 0.
		if (rect.width > 0) {
			left = Math.min(left, rect.left);
			right = Math.max(right, rect.right);
		}
	}
	// Why the scale: client rects include ancestor transforms; `offsetWidth`,
	// like the `clientWidth` it is compared with, does not.
	const scale = box.width > 0 ? content.offsetWidth / box.width : 1;
	return Math.max(content.scrollWidth, (right - left) * scale);
}

/**
 * Internal: renders the visual indicator on the left edge of the sticky action
 * column: a 1px divider plus a soft shadow gradient that reads as content
 * sliding under the pinned column. Positioned as a 6px strip sitting
 * immediately to the left of its sticky parent cell; `-inset-y-px` lets
 * adjacent rows' strips overlap at row dividers so the effect reads as one
 * continuous column instead of per-row blobs.
 *
 * Rendered as a child `<span>` because box-shadow on `<td>`/`<th>` is
 * unreliable across table layout modes.
 */
function StickyColIndicator() {
	return (
		<span
			aria-hidden
			className={cx(
				"pointer-events-none absolute -inset-y-px -left-1.5 w-1.5",
				"opacity-0 transition-opacity group-data-sticky-active/table:opacity-100",
				// 1px divider painted at the strip's right edge (= the pinned
				// cell's left edge).
				"shadow-[1px_0_0_0_var(--border-color-card-muted)]",
				// Soft shadow gradient fading leftward. Uses mantle's shadow
				// tokens so the alpha adapts to light/dark themes.
				"bg-linear-to-l to-transparent",
				"from-[color-mix(in_oklab,var(--shadow-color)_var(--shadow-second-opacity),transparent)]",
			)}
		/>
	);
}

type DataTableActionCellProps = ComponentProps<typeof Table.Cell> & WithDataSlot;

/**
 * A sticky-right `<td>` for per-row action buttons (typically an `IconButton`
 * that opens a `DropdownMenu`). Pair with `DataTable.ActionHeader`.
 *
 * A click inside the cell never reaches a clickable row: the cell stops
 * propagation and keeps the click's default action, so an action menu opens
 * without the row navigating. Your own `onClick` still runs. The cell sits
 * above a `DataTable.RowAnchor` or `DataTable.RowButton`, so it never opens the row.
 *
 * The whole cell is its control's pointer target, as in `DataTable.ControlCell`:
 * when the cell holds one enabled button or input, a click on its padding
 * focuses and clicks that control, so a click that misses a small menu trigger
 * still opens the menu. A menu opened that way anchors to its trigger. A click
 * on the padding while the menu is open only closes it. With several controls,
 * or none, the padding does nothing. The cell keeps its `role="cell"` and gets
 * no `tabIndex`, so the control stays the one tab stop. Call
 * `event.preventDefault()` in your `onClick` to stop the padding click from
 * reaching the control.
 *
 * **Structure.** `children` render inside a
 * `<span data-slot="data-table-action-cell-label">`. The sticky-column indicator is a permanent element sibling,
 * so without the span a bare text child is never a lone child: a browser
 * translation engine reparents that text node, and the removal React runs when
 * the content changes shape or goes away throws. The span is
 * `display: contents`, so it adds no box and the cell's layout is unchanged.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"data-table-action-cell table-cell"` | On the cell element, joined ahead of `Table.Cell`'s own slot. |
 * | `data-slot` | `"data-table-action-cell-label"` | On the `<span>` wrapping `children`. |
 * | `data-mantle-table-sticky-right` | `"true"` | The column is pinned to the right edge. `Table.Root` drops its right scroll fade. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableactioncell
 *
 * @example
 * ```tsx
 * columnHelper.display({
 *   id: "actions",
 *   header: () => <DataTable.ActionHeader />,
 *   cell: () => (
 *     <DataTable.ActionCell>
 *       <DropdownMenu.Root>...</DropdownMenu.Root>
 *     </DataTable.ActionCell>
 *   ),
 * });
 * ```
 */
function ActionCell({
	"data-slot": dataSlot,
	children,
	className,
	onClick,
	onPointerDownCapture,
	...props
}: DataTableActionCellProps) {
	// Why only `onClick`: `sandboxedOnClickProps` also returns `role="presentation"`,
	// which would drop this `<td>` out of the table's accessibility tree.
	const { onClick: sandboxedOnClick } = sandboxedOnClickProps({
		allowClickEventDefault: true,
		onClick,
	});
	// The forwarded click bubbles back to this cell. It is the same click, so `onClick` already ran
	// for it.
	const isForwarding = useRef(false);
	// Why read the state at the press: the press dismisses an open menu before the click arrives,
	// so a forwarded click could open the menu again.
	const wasExpandedAtPress = useRef(false);
	return (
		<Table.Cell
			// Marks this cell as a sticky right-edge column so Table.Root can suppress
			// its container-level right-side scroll fade (keeping this cell opaque).
			data-mantle-table-sticky-right
			data-slot={joinDataSlot(dataSlot, "data-table-action-cell")}
			className={cx(
				// `bg-inherit` keeps the sticky cell opaque with the row's current bg
				// (including hover state) so scrolling cells don't show through.
				// Avoid `display: flex` here: it overrides `display: table-cell`,
				// preventing the cell from stretching to the full row height in
				// `border-separate` mode.
				"sticky z-10 right-0 text-end align-middle bg-inherit p-2 has-[button:enabled,input:enabled]:cursor-pointer",
				className,
			)}
			onPointerDownCapture={(event) => {
				onPointerDownCapture?.(event);
				wasExpandedAtPress.current =
					onlyActionCellControl(event.currentTarget)?.getAttribute("aria-expanded") === "true";
			}}
			onClick={(event) => {
				if (isForwarding.current) {
					event.stopPropagation();
					return;
				}
				sandboxedOnClick(event);
				const wasExpanded = wasExpandedAtPress.current;
				wasExpandedAtPress.current = false;
				const control = onlyActionCellControl(event.currentTarget);
				const label = event.currentTarget.querySelector(
					"[data-slot~=data-table-action-cell-label]",
				);
				// Why only a click outside the label: the label holds the control, its text, and a menu
				// that renders in place, and each of those owns its own clicks.
				if (
					control == null ||
					event.defaultPrevented ||
					wasExpanded ||
					!isNode(event.target) ||
					label?.contains(event.target) === true
				) {
					return;
				}
				// Focus first, as a native `<label>` click does, so the next Tab starts from the control.
				control.focus({ preventScroll: true });
				isForwarding.current = true;
				control.click();
				isForwarding.current = false;
			}}
			width="fit"
			{...props}
		>
			<StickyColIndicator />
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<span data-slot="data-table-action-cell-label" className="contents">
				{children}
			</span>
		</Table.Cell>
	);
}

type DataTableActionHeaderProps = ComponentProps<typeof Table.Header> & WithDataSlot;

/**
 * A sticky header cell that pairs with `DataTable.ActionCell`. Use this as the
 * header for the action column so the pinned column visually aligns across the
 * header and every body row when the table scrolls horizontally. Renders a
 * screen-reader-only "Actions" label by default, so the column has a name while
 * it stays visually empty.
 *
 * **Structure.** `children` render inside a
 * `<span data-slot="data-table-action-header-label">`. The indicator and the fallback `sr-only` label both sit beside `children`,
 * so without the span a bare text child is never a lone child: a browser
 * translation engine reparents that text node, and the removal React runs when
 * the content changes shape or goes away throws. The span is
 * `display: contents`, so it adds no box and the cell's layout is unchanged.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"data-table-action-header table-header"` | On the cell element, joined ahead of `Table.Header`'s own slot. |
 * | `data-slot` | `"data-table-action-header-label"` | On the `<span>` wrapping `children`. |
 * | `data-mantle-table-sticky-right` | `"true"` when rows exist | The column is pinned to the right edge. Omitted with no body rows, so the empty state keeps the fade. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableactionheader
 *
 * @example
 * ```tsx
 * columnHelper.display({
 *   id: "actions",
 *   header: () => <DataTable.ActionHeader />,
 *   cell: () => <DataTable.ActionCell>{...}</DataTable.ActionCell>,
 * })
 * ```
 */
function ActionHeader({
	"data-slot": dataSlot,
	children,
	className,
	...props
}: DataTableActionHeaderProps) {
	const { table } = useDataTableContext();
	const hasRows = table.getRowModel().rows.length > 0;

	return (
		<Table.Header
			// Only mark as sticky-right when body rows exist so the empty state
			// doesn't suppress the container's right-side scroll fade.
			{...(hasRows ? { "data-mantle-table-sticky-right": true } : {})}
			data-slot={joinDataSlot(dataSlot, "data-table-action-header")}
			className={cx(
				// `bg-inherit` keeps the sticky header opaque with the thead's current bg.
				hasRows && "sticky z-10 right-0 bg-inherit",
				className,
			)}
			{...props}
		>
			{/* Why the label span: decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<span data-slot="data-table-action-header-label" className="contents">
				{children ?? <span className="sr-only">Actions</span>}
			</span>
			{/* Why last: the indicator is absolutely positioned outside the cell's
			    content box, so DOM order costs nothing here. The move cures its own
			    mount. The label span above is what cures the `??` swap and a removal.
			    See decisions/2026-08-04-translation-safe-label-wrappers.md. */}
			{hasRows && <StickyColIndicator />}
		</Table.Header>
	);
}

type DataTableControlCellProps = ComponentProps<typeof Table.Cell> & WithDataSlot;

/**
 * The controls that a click on a `DataTable.ControlCell`'s padding activates.
 * A disabled control cannot take the click, so the click goes to the row.
 * Why `:not(:disabled)`, not `:enabled`: happy-dom does not match `:enabled`.
 */
const controlCellControlSelector = "button:not(:disabled), input:not(:disabled)";

/**
 * The one enabled control in an action cell, or `null` when the cell holds none or several. Why
 * only one: with several, a click on the padding has no single control to go to.
 */
function onlyActionCellControl(cell: HTMLElement) {
	const controls = cell.querySelectorAll<HTMLElement>(controlCellControlSelector);
	return controls.length === 1 ? (controls[0] ?? null) : null;
}

/**
 * Whether an event target is a DOM node. Why not `instanceof Node`: a row in
 * a framed preview has another realm's `Node`.
 */
function isNode(target: EventTarget | null): target is Node {
	return target != null && "nodeType" in target;
}

/**
 * A `<td>` for a row's own control: a `DataTable.RowExpandButton` or a
 * selection `Checkbox`. The whole cell is the control's pointer target, and a
 * click anywhere in it never runs a clickable row's `onClick`.
 *
 * - A click on the cell's padding focuses and clicks the control, so a click
 *   that misses a small control still toggles it instead of navigating.
 * - When the cell holds no enabled control (a leaf row's `RowExpandButton`
 *   renders nothing, or the checkbox is disabled), the click reaches the row
 *   as usual.
 * - The cell shows a pointer cursor only while it holds an enabled control.
 *   An empty cell keeps the row's cursor.
 * - The control aligns with the first line of text, so it stays beside a
 *   two-line primary cell. On a one-line row, it is centered.
 *
 * The padding click is a pointer convenience only. The cell keeps its
 * `role="cell"` and gets no `tabIndex`, so keyboard and screen-reader users
 * reach the control itself. Never add a role or `tabIndex` to the cell.
 *
 * Your own `onClick` runs first, once for each click. Call
 * `event.preventDefault()` in it to stop the padding click from reaching the
 * control.
 *
 * **Structure.** `children` render inside a
 * `<span data-slot="data-table-control-cell-label">` that is one line of text
 * tall and centers the control in it.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"data-table-control-cell table-cell"` | On the cell element, joined ahead of `Table.Cell`'s own slot. |
 * | `data-slot` | `"data-table-control-cell-label"` | On the `<span>` wrapping `children`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablecontrolcell
 *
 * @example
 * ```tsx
 * columnHelper.display({
 *   id: "expander",
 *   header: () => <DataTable.ExpandHeader />,
 *   cell: (props) => (
 *     <DataTable.ControlCell>
 *       <DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
 *     </DataTable.ControlCell>
 *   ),
 * });
 * ```
 */
function ControlCell({
	"data-slot": dataSlot,
	children,
	className,
	onClick,
	...props
}: DataTableControlCellProps) {
	// The forwarded click bubbles back to this cell. It is the same click, so
	// `onClick` already ran for it.
	const isForwarding = useRef(false);
	return (
		<Table.Cell
			data-slot={joinDataSlot(dataSlot, "data-table-control-cell")}
			// `align-top` and the one-line label below put the control beside the
			// first line of a multi-line row. `px-0` lets `w-9` fit the toggle, and `min-w-9` keeps the grid column that wide. The
			// pointer cursor shows only while a padding click has an enabled control
			// to click; an empty cell keeps the row's cursor.
			className={cx(
				"w-9 min-w-9 px-0 align-top content-start has-[button:enabled,input:enabled]:cursor-pointer",
				// Why above the row's overlay: a click on the cell's padding goes to its control, not to a
				// `DataTable.RowAnchor`.
				"relative z-1",
				className,
			)}
			onClick={(event) => {
				if (isForwarding.current) {
					event.stopPropagation();
					return;
				}
				onClick?.(event);
				const control = event.currentTarget.querySelector<HTMLElement>(controlCellControlSelector);
				if (control == null) {
					return;
				}
				event.stopPropagation();
				if (!event.defaultPrevented && isNode(event.target) && !control.contains(event.target)) {
					// Focus first, as a native `<label>` click does, so the next Tab
					// starts from the control the user acted on.
					control.focus({ preventScroll: true });
					// Why no `try`/`finally`: `click()` reports a listener error and does
					// not throw it, so the reset always runs. The React Compiler also
					// cannot compile `finally`.
					isForwarding.current = true;
					control.click();
					isForwarding.current = false;
				}
			}}
			width="fit"
			{...props}
		>
			<span
				data-slot="data-table-control-cell-label"
				className="flex h-lh items-center justify-center"
			>
				{children}
			</span>
		</Table.Cell>
	);
}

type DataTableExpandHeaderProps = Omit<ComponentProps<typeof Table.Header>, "children"> & {
	/**
	 * Optional header content, e.g. an "expand all" toggle wired to
	 * `table.getToggleAllRowsExpandedHandler()`. Defaults to a screen-reader-only
	 * label so the column is announced while staying visually empty.
	 */
	children?: ReactNode;
} & WithDataSlot;

/**
 * A narrow `<th>` for the leading expand-toggle column, mirroring
 * `DataTable.ActionHeader`. Renders a screen-reader-only label by default so the
 * column is announced to assistive tech while staying visually empty; pass
 * `children` to render an "expand all" control instead.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableexpandheader
 *
 * @example
 * ```tsx
 * columnHelper.display({
 *   id: "expander",
 *   header: () => <DataTable.ExpandHeader />,
 *   cell: (props) => (
 *     <DataTable.ControlCell>
 *       <DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
 *     </DataTable.ControlCell>
 *   ),
 * });
 * ```
 */
function ExpandHeader({
	"data-slot": dataSlot,
	children,
	className,
	...props
}: DataTableExpandHeaderProps) {
	return (
		<Table.Header
			data-slot={joinDataSlot(dataSlot, "data-table-expand-header")}
			// `Table.Header` carries horizontal padding; zero it (and center) so the column is
			// actually as narrow as `w-9` and aligns with the icon toggle in the cells
			// below it. A consumer `className` still wins via tailwind-merge.
			className={cx("w-9 min-w-9 px-0 text-center", className)}
			{...props}
		>
			{children ?? <span className="sr-only">Row details</span>}
		</Table.Header>
	);
}

// Stable element references for the default toggle icons. Defining these inline
// as default prop values would recreate them every render (and trips
// react/no-object-type-as-default-prop). `size-3.5` overrides Icon's default
// `size-5` (the `+`/`−` glyphs fill their full box, so 20px reads oversized for
// a row affordance); the svg's own className wins the cx/tailwind-merge.
const defaultExpandIcon = <PlusBoldIcon className="size-3.5" />;
const defaultCollapseIcon = <MinusBoldIcon className="size-3.5" />;

type DataTableRowExpandButtonProps<
	TFeatures extends ExpandableTableFeatures,
	TData extends RowData,
> = Omit<
	ComponentProps<typeof IconButton>,
	| "appearance"
	| "aria-controls"
	| "aria-expanded"
	| "asChild"
	| "children"
	| "icon"
	| "intent"
	| "label"
> & {
	/**
	 * The visual style of the expand toggle. Optional: the row expand button's
	 * design is a ghost button, so the wrapper defaults it.
	 * @default "ghost"
	 */
	appearance?: IconButtonAppearance;
	/**
	 * The tone of the expand toggle. Optional: the row expand button's design
	 * is neutral-toned, so the wrapper defaults it, and it is the only tone
	 * `IconButton` draws.
	 * @default "neutral"
	 */
	intent?: IconButtonIntent;
	/**
	 * The TanStack Table row this button toggles. The table must register
	 * `rowExpandingFeature`, plus `getRowCanExpand: () => true` for custom detail
	 * panels, which have no sub-rows.
	 */
	row: ExpandableRow<TFeatures, TData>;
	/**
	 * A human-readable name for the row, woven into the accessible label:
	 * `Show details for {label}` / `Hide details for {label}` for a detail panel,
	 * and `Expand {label}` / `Collapse {label}` for a row with sub-rows.
	 */
	label: string;
	/**
	 * Icon shown while the row is collapsed (activating it expands the row).
	 * @default <PlusBoldIcon />
	 */
	expandIcon?: ReactNode;
	/**
	 * Icon shown while the row is expanded (activating it collapses the row).
	 * @default <MinusBoldIcon />
	 */
	collapseIcon?: ReactNode;
} & SelfClosingWithAsChild &
	WithDataSlot;

/**
 * An accessible +/- toggle that expands or collapses a row's detail panel or
 * its sub-rows. Drop it inside a `DataTable.ControlCell` in a leading
 * `columnHelper.display` column. For a detail panel, pair it with
 * `DataTable.ExpandedRow`. For sub-rows (`getSubRows` on `useTable`), the
 * expanded row model puts each child in `table.getRowModel().rows` after its
 * parent, so `DataTable.Row` renders it.
 *
 * Renders a real `<button>` (keyboard operable) that sets `aria-expanded` and,
 * while a detail panel is open, `aria-controls` pointing at the
 * `DataTable.ExpandedRow`. A row with sub-rows has no panel, so it gets no
 * `aria-controls`. It stops click propagation so it never triggers a row-level
 * `onClick` (e.g. row navigation), and renders nothing when
 * `row.getCanExpand()` is false so a `getRowCanExpand` predicate cleanly hides
 * it. Forwards `IconButton` props, so pass `onClick` to run side effects before
 * the toggle (call `event.preventDefault()` to veto it).
 *
 * The table must register `rowExpandingFeature`; the `row` prop's type rejects a row
 * from a table without it. Add `expandedRowModel: createExpandedRowModel()` when rows
 * have sub-rows; a detail panel expands without it.
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerowexpandbutton
 *
 * @example
 * ```tsx
 * const features = tableFeatures({
 *   rowExpandingFeature,
 *   expandedRowModel: createExpandedRowModel(),
 * });
 * const columnHelper = createColumnHelper<typeof features, Row>();
 *
 * columnHelper.display({
 *   id: "expander",
 *   header: () => <DataTable.ExpandHeader />,
 *   cell: (props) => (
 *     <DataTable.ControlCell>
 *       <DataTable.RowExpandButton row={props.row} label={props.row.original.name} />
 *     </DataTable.ControlCell>
 *   ),
 * });
 * ```
 */
function RowExpandButton<TFeatures extends ExpandableTableFeatures, TData extends RowData>({
	"data-slot": dataSlot,
	appearance = "ghost",
	className,
	collapseIcon = defaultCollapseIcon,
	expandIcon = defaultExpandIcon,
	intent = "neutral",
	label,
	onClick,
	row,
	size = "sm",
	...props
}: DataTableRowExpandButtonProps<TFeatures, TData>) {
	const renderToggle = () => {
		if (!row.getCanExpand()) {
			return null;
		}

		// A collapsing row reads as collapsed while its content fades out, so the
		// label, icon, and `aria-expanded` change on the click, not after the fade.
		const isExpanded = row.getIsExpanded() && !isClosing;
		const toggleExpanded = row.getToggleExpandedHandler();
		// A row with sub-rows expands into sibling data rows. It has a detail panel
		// only when its `DataTable.Row` also passes `renderExpanded`.
		const hasSubRows = row.subRows.length > 0;
		const controlsPanel = hasDetailPanel || !hasSubRows;

		return (
			<IconButton
				type="button"
				data-slot={joinDataSlot(dataSlot, "data-table-row-expand-button")}
				appearance={appearance}
				intent={intent}
				size={size}
				className={cx("rounded", className)}
				aria-expanded={isExpanded}
				// Reference the detail row only while it actually exists in the DOM: a
				// dangling `aria-controls` IDREF is an accessibility validity violation.
				aria-controls={isExpanded && controlsPanel ? expandedRowId(row) : undefined}
				icon={isExpanded ? collapseIcon : expandIcon}
				label={
					hasSubRows
						? `${isExpanded ? "Collapse" : "Expand"} ${label}`
						: `${isExpanded ? "Hide" : "Show"} details for ${label}`
				}
				onClick={(event) => {
					// Always keep the toggle click from bubbling to a row-level onClick
					// (e.g. navigation), even when a consumer vetoes the toggle below.
					event.stopPropagation();
					onClick?.(event);
					if (event.defaultPrevented) {
						return;
					}
					const body = event.currentTarget.closest("tbody");
					if (rowCollapse == null) {
						toggleExpanded();
					} else if (isClosing) {
						rowCollapse.cancelCollapse(row.id);
					} else if (isExpanded) {
						rowCollapse.startCollapse(row.id, body, () => row.toggleExpanded(false));
					} else {
						rowCollapse.startExpand(body, toggleExpanded);
					}
				}}
				{...props}
			/>
		);
	};

	// The selector reads this row's expanded flag and the table options, so the toggle
	// re-renders when its own row expands or collapses, or when the consumer passes new
	// options (`getRowCanExpand` decides whether it renders at all).
	const options = useTableOptions();
	const hasDetailPanel = useContext(DetailPanelContext);
	const rowCollapse = useContext(RowCollapseContext);
	const isClosing = rowCollapse?.closingRowIds.has(row.id) ?? false;
	return (
		<Subscribe
			source={row.table.store}
			selector={() => ({ isExpanded: row.getIsExpanded(), hasDetailPanel, isClosing, options })}
		>
			{renderToggle}
		</Subscribe>
	);
}

type DataTableExpandedRowProps<TFeatures extends TableFeatures, TData extends RowData> = Omit<
	ComponentProps<typeof Table.Row>,
	"children"
> & {
	/** The row whose detail panel this displays. */
	row: TableRow<TFeatures, TData>;
	/**
	 * Override the cell's `colSpan`. Defaults to the row's visible-cell count so
	 * the panel spans every visible column (visibility- and pinning-aware).
	 */
	colSpan?: number;
	/** The detail content rendered inside the full-width panel. */
	children: ReactNode;
} & WithDataSlot;

/**
 * The sibling `<tr>` that renders a row's expanded detail panel. For the common
 * case, prefer `DataTable.Row`'s `renderExpanded` prop, which renders this for
 * you. Reach for `ExpandedRow` directly when you need full control: a custom
 * `colSpan`, multiple panels, or bespoke markup. Render it directly after the
 * parent `DataTable.Row`, wrapped in a `Fragment` and never a DOM element (a node
 * between `<tbody>` and `<tr>` is invalid HTML). Render it only when
 * `row.getIsExpanded()` is true.
 *
 * The single cell spans every visible column (override with `colSpan`), carries
 * the `id` that `DataTable.RowExpandButton` targets via `aria-controls`, and
 * sits on an opaque card surface so horizontally-scrolled content never shows
 * through a sticky action column. Its top divider is suppressed so it reads as
 * one block with its parent row; the panel itself does not change on hover (only
 * the parent data row reacts to hover). It fades in on mount and fades out
 * when `DataTable.RowExpandButton` collapses its row, unless the user prefers
 * reduced motion. Exposes `data-expanded-content` for styling hooks.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-expanded-content` | `"true"` | Always present. Marks the detail panel's row. |
 * | `data-closing` | present while it fades out | Presence-only. The row's panel or an ancestor row collapsed. The row is `inert` until it unmounts. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatableexpandedrow
 *
 * @example
 * Render the row's underlying object as JSON (a common detail-panel use case).
 * `jsonCodeBlockValue` highlights the JSON entirely on the client (no Shiki
 * runtime, no build-time plugin, no server roundtrip), so it works for runtime
 * data and matches server/build-time highlighting:
 * ```tsx
 * import { CodeBlock, jsonCodeBlockValue } from "@ngrok/mantle/code-block";
 * import { Fragment } from "react";
 *
 * {table.getRowModel().rows.map((row) => (
 *   <Fragment key={row.id}>
 *     <DataTable.Row row={row} />
 *     {row.getIsExpanded() && (
 *       <DataTable.ExpandedRow row={row}>
 *         <CodeBlock.Root>
 *           <CodeBlock.Body>
 *             <CodeBlock.CopyButton />
 *             <CodeBlock.Code value={jsonCodeBlockValue(row.original)} />
 *           </CodeBlock.Body>
 *         </CodeBlock.Root>
 *       </DataTable.ExpandedRow>
 *     )}
 *   </Fragment>
 * ))}
 * ```
 */
function ExpandedRow<TFeatures extends TableFeatures, TData extends RowData>({
	"data-slot": dataSlot,
	children,
	className,
	colSpan,
	row,
	...props
}: DataTableExpandedRowProps<TFeatures, TData>) {
	// Why callMemoOrStaticFn: `getVisibleCells` exists on the row only when the
	// table registers `columnVisibilityFeature`. The static function counts
	// every cell for a table that cannot hide columns.
	const countVisibleCells = () =>
		callMemoOrStaticFn(row, "getVisibleCells", row_getVisibleCells).length;

	// A sub-row's panel also fades out when an ancestor of the row collapses.
	const closingRowIds = useContext(RowCollapseContext)?.closingRowIds ?? noClosingRowIds;
	const isClosing = closingRowIds.has(row.id) || isRowClosing(row, closingRowIds);

	const renderPanel = ({ numberOfColumns }: { numberOfColumns: number }) => (
		<Table.Row
			data-slot={joinDataSlot(dataSlot, "data-table-expanded-row")}
			data-expanded-content
			// A fading panel leaves the tab order and the accessibility tree at once.
			data-closing={isClosing || undefined}
			inert={isClosing || undefined}
			// Read as one block with the parent row: suppress the top divider that
			// Table.Body paints between sibling rows.
			className={cx("[&>td]:border-t-0", expandMotionClassName, className)}
			{...props}
		>
			<Table.Cell
				id={expandedRowId(row)}
				colSpan={numberOfColumns}
				// Opaque card surface (so scrolled content never shows through a sticky
				// column) with neutral body typography.
				className="bg-card font-sans text-body"
				width="wrap"
			>
				{children}
			</Table.Cell>
		</Table.Row>
	);

	const options = useTableOptions();

	if (colSpan != null) {
		return renderPanel({ numberOfColumns: colSpan });
	}

	// The selector counts the visible cells next to the table options, so the panel
	// re-renders when a column is hidden, shown, pinned, or reordered, or when a new
	// `columns` array changes the count.
	return (
		<Subscribe
			source={row.table.store}
			selector={() => ({ numberOfColumns: countVisibleCells(), options })}
		>
			{renderPanel}
		</Subscribe>
	);
}

export {
	//,
	Root,
	ActionCell,
	ActionHeader,
	Cell,
	Body,
	EmptyRow,
	Head,
	Header,
	HeaderSortButton,
	Row,
	RowButton,
	RowAnchor,
	ExpandHeader,
	ControlCell,
	RowExpandButton,
	ExpandedRow,
};

type DefaultSortIconProps = SvgAttributes & {
	direction: SortDirection | undefined;
	mode: SortingMode | undefined;
};

function DefaultSortIcon({ direction, mode, ...props }: DefaultSortIconProps) {
	if (direction === "unsorted" || !mode || !direction) {
		return <svg aria-hidden {...props} />;
	}

	return <SortIcon mode={mode} direction={direction} {...props} />;
}

/**
 * Toggle the sorting direction of a column.
 * This ordering is typically toggled by clicking the column header.
 *
 * @example
 * ```md
 * Each click cycles through...
 *
 * For alphanumeric sorting:
 *   unsorted ➡️ ascending ➡️ descending ➡️ unsorted ➡️ ...
 *
 * For time sorting:
 *   unsorted ➡️ newest-to-oldest ➡️ oldest-to-newest ➡️ unsorted ➡️ ...
 *
 *   this is equivalent to the inverse of alphanumeric sorting, or
 *   unsorted ➡️ descending ➡️ ascending ➡️ unsorted ➡️ ...
 * ```
 */
function toggleNextSortingDirection<
	TFeatures extends SortableTableFeatures,
	TData extends RowData,
	TValue extends CellData,
>(column: SortableColumn<TFeatures, TData, TValue>, sortingMode: SortingMode) {
	if (!column.getCanSort()) {
		return;
	}

	const sortDirection = column.getIsSorted();
	const currentSortDirection: SortDirection =
		typeof sortDirection === "string" ? sortDirection : "unsorted";

	const nextSortDirection = getNextSortDirection(currentSortDirection, sortingMode);

	switch (nextSortDirection) {
		case "unsorted":
			column.clearSorting();
			return;
		case "asc":
			column.toggleSorting(false);
			return;
		case "desc":
			column.toggleSorting(true);
			return;
		default:
			return;
	}
}
