"use client";

import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { type SwipeDirection, useSwipeToDismiss } from "../../hooks/use-swipe-to-dismiss.js";
import { cx } from "../../utils/cx/cx.js";
import type { ToasterProps, ToastPosition } from "./toast.js";
import {
	type ToastRecord,
	dismissToast,
	getToasts,
	subscribeToToasts,
	ToastIdContext,
} from "./toast-store.js";

/** The most toasts the stack shows; older ones stay in the store, out of sight. */
const VISIBLE_TOASTS = 3;
/** The space between toasts in the expanded stack, in CSS pixels. */
const GAP = 12;
/** How far each toast behind the front toast peeks out of the collapsed stack, in CSS pixels. */
const PEEK = 14;

type ToastStackProps = Pick<ToasterProps, "className" | "dir" | "style"> & {
	position: ToastPosition;
	/** The `Toaster`'s `duration_ms` after `resolveToastDuration`. */
	duration: number | undefined;
};

/**
 * Writes the geometry of the stack into CSS variables: each open toast's
 * `--toast-offset`, and the list's `--toast-front-height` and
 * `--toast-stack-height`. It reads the heights that the `ResizeObserver`
 * reported, so it never forces a layout. A closing toast keeps its last
 * offset while it fades.
 */
function layoutStack(list: HTMLElement, heights: WeakMap<Element, number>) {
	const items = [...list.children].filter(
		(item): item is HTMLElement =>
			item instanceof HTMLElement && !item.hasAttribute("data-closing"),
	);
	let offset = 0;
	for (const item of items) {
		item.style.setProperty("--toast-offset", `${offset}px`);
		offset += (heights.get(item) ?? 0) + GAP;
	}
	const front = items[0] == null ? 0 : (heights.get(items[0]) ?? 0);
	const behind = Math.max(Math.min(items.length, VISIBLE_TOASTS) - 1, 0);
	list.style.setProperty("--toast-front-height", `${front + behind * PEEK}px`);
	list.style.setProperty("--toast-stack-height", `${Math.max(offset - GAP, 0)}px`);
}

/**
 * Each toast's place among the open toasts, `0` in front, or `-1` for a toast
 * that closes, so a closing toast frees its place at once.
 *
 * @example
 * ```ts
 * openIndexes([{ closing: false }, { closing: true }, { closing: false }]); // [0, -1, 1]
 * ```
 */
function openIndexes(toasts: readonly Pick<ToastRecord, "closing">[]): number[] {
	let open = 0;
	return toasts.map((toast) => {
		if (toast.closing) {
			return -1;
		}
		open += 1;
		return open - 1;
	});
}

function subscribeToVisibility(onChange: () => void) {
	document.addEventListener("visibilitychange", onChange);
	return () => document.removeEventListener("visibilitychange", onChange);
}

const getDocumentHidden = () => document.hidden;

/** The classes that place the list at each position. Below `sm`, the list spans the screen. */
const positionClasses = {
	"top-left": "top-6 left-6",
	"top-center": "top-6 left-1/2 -translate-x-1/2",
	"top-right": "top-6 right-6",
	"bottom-left": "bottom-6 left-6",
	"bottom-center": "bottom-6 left-1/2 -translate-x-1/2",
	"bottom-right": "bottom-6 right-6",
} as const satisfies Record<ToastPosition, string>;

/**
 * The stack of toasts in the `Toaster`, in its own chunk. It reads the toast
 * store, runs each toast's timer, and lays the toasts out: collapsed to the
 * front toast with up to two peeking behind it, and expanded while the pointer
 * or focus is in the stack.
 */
function ToastStack({ className, dir, duration, position, style }: ToastStackProps) {
	const toasts = useSyncExternalStore(subscribeToToasts, getToasts, getToasts);
	const documentHidden = useSyncExternalStore(
		subscribeToVisibility,
		getDocumentHidden,
		() => false,
	);
	const [expanded, setExpanded] = useState(false);
	const [pressed, setPressed] = useState(false);
	const listRef = useRef<HTMLOListElement | null>(null);
	const observerRef = useRef<ResizeObserver | null>(null);
	const heightsRef = useRef(new WeakMap<Element, number>());
	/** The element that had focus before focus entered the stack. */
	const returnFocusRef = useRef<HTMLElement | null>(null);

	// Why during render: a stack that empties under the pointer gets no `pointerleave`, so the next toast would open expanded and paused.
	if (toasts.length === 0 && (expanded || pressed)) {
		setExpanded(false);
		setPressed(false);
	}

	const listCallbackRef = useCallback((list: HTMLOListElement | null) => {
		listRef.current = list;
		if (list == null) {
			return undefined;
		}
		// Why an observer: it reports each toast's height after layout, with no forced layout. A
		// toast's content can also change its height with no store change, such as a label that wraps.
		// Why the guard: jsdom has no `ResizeObserver`.
		const observer =
			typeof ResizeObserver === "function"
				? new ResizeObserver((entries) => {
						for (const entry of entries) {
							heightsRef.current.set(entry.target, entry.borderBoxSize[0]?.blockSize ?? 0);
						}
						layoutStack(list, heightsRef.current);
					})
				: null;
		observerRef.current = observer;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.altKey && event.code === "KeyT") {
				setExpanded(true);
				list.focus();
				return;
			}
			if (event.key === "Escape" && list.contains(document.activeElement)) {
				setExpanded(false);
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			observer?.disconnect();
			document.removeEventListener("keydown", handleKeyDown);
			if (list.contains(document.activeElement)) {
				returnFocusRef.current?.focus({ preventScroll: true });
			}
		};
	}, []);

	// Why a layout effect: a commit adds, opens, or closes toasts, and the
	// offsets must move before the paint. A toast that closes with focus in it
	// is `inert`, so focus goes back to where it came from.
	useLayoutEffect(() => {
		const list = listRef.current;
		if (list == null) {
			return;
		}
		layoutStack(list, heightsRef.current);
		for (const item of list.children) {
			observerRef.current?.observe(item);
		}
		if (
			document.activeElement?.closest("[inert]") != null &&
			list.contains(document.activeElement)
		) {
			returnFocusRef.current?.focus({ preventScroll: true });
		}
	});

	if (toasts.length === 0) {
		return null;
	}

	const [y, x] = position.split("-");
	const lift = y === "top" ? 1 : -1;
	const paused = expanded || pressed || documentHidden;
	const indexes = openIndexes(toasts);

	return (
		<ol
			ref={listCallbackRef}
			data-slot="toaster"
			data-expanded={expanded ? "" : undefined}
			dir={dir === "auto" ? undefined : dir}
			tabIndex={-1}
			className={cx(
				"fixed z-999999999 w-89 outline-none",
				"h-(--toast-front-height) data-expanded:h-(--toast-stack-height)",
				positionClasses[position],
				"max-sm:inset-x-4 max-sm:w-auto max-sm:translate-x-0",
				y === "top" ? "max-sm:top-4" : "max-sm:bottom-4",
				className,
			)}
			style={style}
			// Why mouse only: a touch has no hover to end it, so a tap would pause the toasts for good. A press pauses them instead.
			onPointerEnter={(event) => {
				if (event.pointerType === "mouse") {
					setExpanded(true);
				}
			}}
			onPointerLeave={(event) => {
				// Why not while pressed: a swipe that leaves the stack keeps it open until the release.
				if (event.pointerType === "mouse" && !pressed) {
					setExpanded(false);
				}
			}}
			onPointerDown={(event) => {
				const list = event.currentTarget;
				setPressed(true);
				const release = () => {
					setPressed(false);
					if (!list.matches(":hover")) {
						setExpanded(false);
					}
				};
				document.addEventListener("pointerup", release, { once: true });
				document.addEventListener("pointercancel", release, { once: true });
			}}
			onFocus={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					returnFocusRef.current =
						event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
				}
				// Why keyboard focus only: a click in a toast focuses the list, and that must not pause the toasts until the next click elsewhere.
				if (event.target.matches(":focus-visible")) {
					setExpanded(true);
				}
			}}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					setExpanded(false);
				}
			}}
		>
			{toasts.map((toast, order) => {
				return (
					<ToastItem
						key={toast.id}
						toast={toast}
						index={indexes[order] ?? -1}
						lift={lift}
						expanded={expanded}
						paused={paused}
						duration={toast.duration ?? duration}
						swipeDirection={swipeDirectionFor(y, x)}
					/>
				);
			})}
		</ol>
	);
}

/** The edge a toast swipes off: the side edge for a corner position, else the top or bottom edge. */
function swipeDirectionFor(y: string | undefined, x: string | undefined): SwipeDirection {
	if (x === "left" || x === "right") {
		return x;
	}
	return y === "top" ? "up" : "down";
}

/** The classes for each direction a toast leaves in: its swipe, and its exit when the swipe ends. */
const swipeOutClasses = {
	left: "data-swiped:-translate-x-full",
	right: "data-swiped:translate-x-full",
	up: "data-swiped:-translate-y-full",
	down: "data-swiped:translate-y-full",
} as const satisfies Record<SwipeDirection, string>;

type ToastItemProps = {
	toast: ToastRecord;
	/** The toast's place among the open toasts, `0` in front, or `-1` while it closes. */
	index: number;
	/** `1` when the stack grows down from the top edge, `-1` when it grows up from the bottom edge. */
	lift: 1 | -1;
	expanded: boolean;
	paused: boolean;
	duration: number | undefined;
	swipeDirection: SwipeDirection;
};

/** One toast in the stack: its place, its timer, and its swipe. */
function ToastItem({
	toast,
	index,
	lift,
	expanded,
	paused,
	duration = 4000,
	swipeDirection,
}: ToastItemProps) {
	const itemRef = useRef<HTMLLIElement>(null);
	const remainingRef = useRef(duration);

	// Why an effect: the timer is a subscription to the clock. It stops while
	// the stack is paused and keeps the time that is left.
	useEffect(() => {
		if (paused || toast.closing || !Number.isFinite(remainingRef.current)) {
			return undefined;
		}
		const start = Date.now();
		const timer = setTimeout(() => dismissToast(toast.id), remainingRef.current);
		return () => {
			clearTimeout(timer);
			remainingRef.current -= Date.now() - start;
		};
	}, [paused, toast.closing, toast.id]);

	useSwipeToDismiss(itemRef, {
		direction: swipeDirection,
		active: () => !toast.closing,
		onDismiss: () => {
			itemRef.current?.setAttribute("data-swiped", "");
			dismissToast(toast.id);
		},
	});

	const hidden = index >= VISIBLE_TOASTS;
	// Why a lift and an index in the transform: the collapsed stack scales each toast behind the front toast and peeks it out by `PEEK`.
	const transform =
		expanded || index <= 0
			? `translateY(calc(${lift} * var(--toast-offset, 0px)))`
			: `translateY(${lift * index * PEEK}px) scale(${1 - index * 0.05})`;
	const itemStyle: CSSProperties = { transform, zIndex: VISIBLE_TOASTS - index };

	return (
		<li
			ref={itemRef}
			data-closing={toast.closing ? "" : undefined}
			inert={toast.closing || hidden}
			className={cx(
				"absolute inset-x-0",
				// Why the pan axis: the page still scrolls across the swipe direction.
				swipeDirection === "up" || swipeDirection === "down" ? "touch-pan-x" : "touch-pan-y",
				lift === 1 ? "top-0 origin-bottom" : "bottom-0 origin-top",
				"transition-[transform,translate,opacity] duration-200 ease-out-strong motion-reduce:transition-opacity",
				"starting:opacity-0 data-closing:opacity-0 data-closing:duration-150",
				lift === 1
					? "motion-safe:starting:-translate-y-2 motion-safe:not-data-swiped:data-closing:-translate-y-2"
					: "motion-safe:starting:translate-y-2 motion-safe:not-data-swiped:data-closing:translate-y-2",
				swipeOutClasses[swipeDirection],
				// Why fade the content behind the front toast: only the card's edge peeks out, and a line of text cut to 2px reads as a glitch.
				"[&>*_*]:transition-opacity [&>*_*]:duration-200",
				!expanded && index > 0 && "[&>*_*]:opacity-0",
				hidden && "opacity-0",
			)}
			style={itemStyle}
		>
			<ToastIdContext.Provider value={toast.id}>{toast.children}</ToastIdContext.Provider>
		</li>
	);
}

export {
	//,
	ToastStack,
};
