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
/** The share of a toast's height a slow swipe toward the top or bottom edge must cross. A quarter of a one-line toast is a few pixels, and a small touch adjustment would dismiss it. */
const EDGE_SWIPE_THRESHOLD = 0.75;

type ToastStackProps = Pick<ToasterProps, "className" | "dir" | "style"> & {
	position: ToastPosition;
	/** The `Toaster`'s `duration_ms` after `resolveToastDuration`. */
	duration: number | undefined;
};

/**
 * Writes the geometry of the stack into CSS variables: each open toast's
 * `--toast-offset`, and the list's `--toast-front-card-height`,
 * `--toast-front-height`, and `--toast-stack-height`. It reads the heights that the `ResizeObserver`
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
	const visible = items.slice(0, VISIBLE_TOASTS);
	// Why only the visible toasts: the hidden ones are inert, and a taller list would take clicks meant for the page.
	const stackHeight = visible.reduce((sum, item) => sum + (heights.get(item) ?? 0) + GAP, -GAP);
	list.style.setProperty("--toast-front-card-height", `${front}px`);
	list.style.setProperty(
		"--toast-front-height",
		`${front + Math.max(visible.length - 1, 0) * PEEK}px`,
	);
	list.style.setProperty("--toast-stack-height", `${Math.max(stackHeight, 0)}px`);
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
	/** Whether a mouse is over the stack. It pauses the timers even after `Escape` collapses the stack. */
	const [hovered, setHovered] = useState(false);
	/** Whether keyboard focus is in the stack. It pauses the timers even after `Escape` collapses the stack. */
	const [focused, setFocused] = useState(false);
	/** The pointers that press the stack, and the release listeners they share. */
	const pressRef = useRef<{ pointers: Set<number>; listeners: AbortController } | null>(null);
	const listRef = useRef<HTMLOListElement | null>(null);
	const observerRef = useRef<ResizeObserver | null>(null);
	const heightsRef = useRef(new WeakMap<Element, number>());
	/** The element that had focus before focus entered the stack. */
	const returnFocusRef = useRef<HTMLElement | null>(null);
	/** Whether focus is in the stack, for the unmount: the portal host leaves the page first, so `document.activeElement` is already `<body>`. */
	const focusWithinRef = useRef(false);

	// Why during render: a stack that empties under the pointer gets no `pointerleave`, so the next toast would open expanded and paused.
	if (toasts.length === 0 && (expanded || pressed || focused || hovered)) {
		setExpanded(false);
		setPressed(false);
		setFocused(false);
		setHovered(false);
	}

	const listCallbackRef = useCallback((list: HTMLOListElement | null) => {
		listRef.current = list;
		if (list == null) {
			return undefined;
		}
		// Why an observer: it reports each toast's height after layout, with no forced layout. A
		// toast's content can also change its height with no store change, such as a label that wraps.
		// It observes only toasts at their own height (see the layout effect), so each height is the
		// one the expanded stack needs, and its writes resize no toast it observes.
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
		// Why: a `makeToast` with the same ID can remove or disable the focused control. Focus falls to `<body>` with no blur, and the timers would stay paused.
		const removals = new MutationObserver(() => {
			if (!focusWithinRef.current || list.contains(document.activeElement)) {
				return;
			}
			focusWithinRef.current = false;
			if (document.activeElement === document.body) {
				returnFocus(returnFocusRef.current);
			}
			setFocused(false);
			if (!list.matches(":hover")) {
				setExpanded(false);
			}
		});
		removals.observe(list, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["disabled"],
		});
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.altKey && event.code === "KeyT") {
				list.focus();
				// Why check: behind a modal the list is inert and takes no focus, so it gets no blur to end the pause.
				if (document.activeElement === list) {
					setExpanded(true);
					setFocused(true);
				}
				return;
			}
			if (event.key === "Escape" && list.contains(document.activeElement)) {
				setExpanded(false);
				// Why move focus: a collapsed toast behind the front toast hides its content, and focus must not stay on a control nobody sees.
				returnFocus(returnFocusRef.current);
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			observer?.disconnect();
			removals.disconnect();
			pressRef.current?.listeners.abort();
			pressRef.current = null;
			document.removeEventListener("keydown", handleKeyDown);
			// Why clear the refs: React 19 calls this cleanup in place of the ref with `null`, and the layout effect must not observe a list that left the page.
			listRef.current = null;
			observerRef.current = null;
			const focusLeftWithList = focusWithinRef.current && document.activeElement === document.body;
			if (list.contains(document.activeElement) || focusLeftWithList) {
				returnFocusRef.current?.focus({ preventScroll: true });
			}
			focusWithinRef.current = false;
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
		// Why not observe a toast behind the front toast while collapsed: it takes the front card's height. The expand observes it again, and the observer reports its own height.
		const collapsed = !list.hasAttribute("data-expanded");
		let open = 0;
		for (const item of list.children) {
			const closing = item.hasAttribute("data-closing");
			if (closing || (collapsed && open > 0)) {
				observerRef.current?.unobserve(item);
			} else {
				observerRef.current?.observe(item);
			}
			open += closing ? 0 : 1;
		}
		// Why the page's direction: the list's parent can be a modal with its own `dir`.
		if (dir == null || dir === "auto") {
			list.dir = getComputedStyle(document.documentElement).direction;
		}
		if (
			document.activeElement?.closest("[inert]") != null &&
			list.contains(document.activeElement)
		) {
			returnFocus(returnFocusRef.current);
		}
	});

	if (toasts.length === 0) {
		return null;
	}

	const [y, x] = position.split("-");
	const lift = y === "top" ? 1 : -1;
	const paused = expanded || hovered || focused || pressed || documentHidden;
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
			// Why not touch: a touch has no hover to end it, so a tap would pause the toasts for good. A press pauses them instead.
			onPointerEnter={(event) => {
				if (event.pointerType !== "touch") {
					setHovered(true);
					setExpanded(true);
				}
			}}
			onPointerLeave={(event) => {
				// Why not while pressed: a swipe that leaves the stack keeps it open until the release.
				if (event.pointerType === "touch") {
					return;
				}
				setHovered(false);
				if (!pressed && !focused) {
					setExpanded(false);
				}
			}}
			onPointerDown={(event) => {
				const list = event.currentTarget;
				setPressed(true);
				if (pressRef.current != null) {
					pressRef.current.pointers.add(event.pointerId);
					return;
				}
				// Why a set of pointers: a second finger that lifts must not end the press of the first.
				const press = { pointers: new Set([event.pointerId]), listeners: new AbortController() };
				pressRef.current = press;
				const endPress = () => {
					press.listeners.abort();
					pressRef.current = null;
					setPressed(false);
					if (!list.matches(":hover")) {
						setHovered(false);
						// Why not with keyboard focus in the stack: a collapse would hide the focused control.
						if (list.querySelector(":focus-visible") == null) {
							setExpanded(false);
						}
					}
				};
				const release = (releaseEvent: PointerEvent) => {
					if (press.pointers.delete(releaseEvent.pointerId) && press.pointers.size === 0) {
						endPress();
					}
				};
				// Why capture: a control in a toast can stop its `pointerup`, and the timers would stay paused.
				const options = { capture: true, signal: press.listeners.signal };
				document.addEventListener("pointerup", release, options);
				document.addEventListener("pointercancel", release, options);
				// Why a move with no button: a release over an iframe goes to the iframe's document, and the next move on this page shows it.
				document.addEventListener(
					"pointermove",
					(moveEvent) => {
						if (moveEvent.buttons === 0) {
							endPress();
						}
					},
					options,
				);
			}}
			onFocus={(event) => {
				focusWithinRef.current = true;
				if (!event.currentTarget.contains(event.relatedTarget)) {
					returnFocusRef.current =
						event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
				}
				// Why keyboard focus only: a click in a toast focuses the list, and that must not pause the toasts until the next click elsewhere.
				if (event.target.matches(":focus-visible")) {
					setFocused(true);
					setExpanded(true);
				}
			}}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					focusWithinRef.current = false;
					setFocused(false);
					if (!event.currentTarget.matches(":hover")) {
						setExpanded(false);
					}
					// Why return focus: focus that leaves the toasts, such as by Tab, goes back to where it came from, as it did with sonner. Not to an element the pointer clicked.
					if (!(event.relatedTarget instanceof Element && event.relatedTarget.matches(":hover"))) {
						returnFocusRef.current?.focus({ preventScroll: true });
					}
				}
			}}
		>
			{toasts.map((toast, order) => {
				return (
					<ToastItem
						// Why the type in the key: the store tells `-1` from `"-1"`, and React would not.
						key={`${typeof toast.id}:${toast.id}`}
						toast={toast}
						index={indexes[order] ?? -1}
						lift={lift}
						expanded={expanded}
						paused={paused}
						duration={toast.duration ?? duration}
						swipeDirection={swipeDirectionFor(y, x)}
						edgeDirection={y === "top" ? "up" : "down"}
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

/**
 * Moves focus back to `target`. When `target` is gone or cannot take focus,
 * such as a disabled button, focus leaves the stack instead, so it never stays
 * on a control that the collapsed stack hides.
 */
function returnFocus(target: HTMLElement | null) {
	target?.focus({ preventScroll: true });
	const active = document.activeElement;
	if (
		active !== target &&
		active instanceof HTMLElement &&
		active.closest('[data-slot="toaster"]')
	) {
		active.blur();
	}
}

/** The classes for each direction a toast leaves in: its swipe, and its exit when the swipe ends. */
const swipeOutClasses = {
	left: "motion-safe:data-swiped:-translate-x-full",
	right: "motion-safe:data-swiped:translate-x-full",
	up: "motion-safe:data-swiped:-translate-y-full",
	down: "motion-safe:data-swiped:translate-y-full",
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
	/** The edge a swipe dismisses the toast toward: the side edge in a corner. */
	swipeDirection: SwipeDirection;
	/** The top or bottom edge, which a swipe also dismisses toward in a corner. */
	edgeDirection: SwipeDirection;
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
	edgeDirection,
}: ToastItemProps) {
	const itemRef = useRef<HTMLLIElement>(null);
	const remainingRef = useRef(duration);
	const durationRef = useRef(duration);
	const versionRef = useRef(toast.version);
	/** The edge a swipe dismissed the toast toward, which its exit slides off. */
	const [swiped, setSwiped] = useState<SwipeDirection | null>(null);
	/** The toast's last open place, which a closing toast keeps while it fades. */
	const [openPlace, setOpenPlace] = useState(index);
	if (index >= 0 && index !== openPlace) {
		setOpenPlace(index);
	}
	// Why during render: a `makeToast` with the same ID during the exit opens the toast again, in place.
	if (swiped != null && !toast.closing) {
		setSwiped(null);
	}
	const place = toast.closing ? openPlace : index;

	// Why an effect: the timer is a subscription to the clock. It stops while
	// the stack is paused and keeps the time that is left. A `makeToast` with the
	// same ID, or a new `Toaster` duration, starts the time over.
	useEffect(() => {
		if (durationRef.current !== duration || versionRef.current !== toast.version) {
			durationRef.current = duration;
			versionRef.current = toast.version;
			remainingRef.current = duration;
		}
		if (paused || toast.closing || !Number.isFinite(remainingRef.current)) {
			return undefined;
		}
		const start = Date.now();
		const timer = setTimeout(() => dismissToast(toast.id), remainingRef.current);
		return () => {
			clearTimeout(timer);
			remainingRef.current -= Date.now() - start;
		};
	}, [duration, paused, toast.closing, toast.id, toast.version]);

	const canSwipe = (event: PointerEvent) => {
		if (toast.closing || !(event.target instanceof Element)) {
			return !toast.closing;
		}
		// Why not on a control: a short drag inside an action is a click on it.
		if (event.target.closest("button, a, input, select, textarea") != null) {
			return false;
		}
		// Why not on text with a mouse: a drag there selects text, such as an error to copy.
		return !(
			event.pointerType === "mouse" &&
			[...event.target.childNodes].some(
				(node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
			)
		);
	};
	const corner = edgeDirection !== swipeDirection;
	useSwipeToDismiss(itemRef, {
		direction: swipeDirection,
		threshold: corner ? undefined : EDGE_SWIPE_THRESHOLD,
		active: canSwipe,
		onDismiss: () => {
			setSwiped(swipeDirection);
			dismissToast(toast.id);
		},
	});
	// Why a second swipe: in a corner, a swipe toward the side edge or the top or bottom edge dismisses. Each hook ends a drag that runs along the other axis.
	useSwipeToDismiss(itemRef, {
		direction: edgeDirection,
		threshold: EDGE_SWIPE_THRESHOLD,
		active: (event) => corner && canSwipe(event),
		onDismiss: () => {
			setSwiped(edgeDirection);
			dismissToast(toast.id);
		},
	});

	const hidden = place >= VISIBLE_TOASTS;
	const behind = !expanded && place > 0;
	// Why a lift and a place in the transform: the collapsed stack scales each toast behind the front toast and peeks it out by `PEEK`.
	const transform = behind
		? `translateY(${lift * place * PEEK}px) scale(${1 - place * 0.05})`
		: `translateY(calc(${lift} * var(--toast-offset, 0px)))`;
	const itemStyle: CSSProperties = { transform, zIndex: VISIBLE_TOASTS - place };

	return (
		<li
			ref={itemRef}
			data-closing={toast.closing ? "" : undefined}
			data-swiped={swiped != null ? "" : undefined}
			inert={toast.closing || hidden}
			className={cx(
				"absolute inset-x-0 wrap-anywhere",
				// Why the pan axis: the page still scrolls across the swipe direction. A corner swipes on both axes.
				corner ? "touch-none" : "touch-pan-x",
				lift === 1 ? "top-0 origin-bottom" : "bottom-0 origin-top",
				"transition-[transform,translate,opacity] duration-200 ease-out-strong motion-reduce:transition-opacity",
				"starting:opacity-0 data-closing:opacity-0 data-closing:duration-150",
				lift === 1
					? "motion-safe:starting:-translate-y-2 motion-safe:not-data-swiped:data-closing:-translate-y-2"
					: "motion-safe:starting:translate-y-2 motion-safe:not-data-swiped:data-closing:translate-y-2",
				// Why a cut with reduced motion: the release clears the drag's translate, and a fade would show the toast spring back.
				swiped != null && swipeOutClasses[swiped],
				"motion-reduce:data-swiped:transition-none",
				// Why fade the content behind the front toast: only the card's edge peeks out, and a line of text cut to 2px reads as a glitch.
				"[&>*_*]:transition-opacity [&>*_*]:duration-200",
				// Why the front card's height: a taller toast behind it would stick out past the peek.
				// Why also the item when it holds several elements: each one takes the front card's height, and together they would stick out.
				behind &&
					"has-[>*+*]:h-(--toast-front-card-height) has-[>*+*]:overflow-hidden [&>*]:h-(--toast-front-card-height) [&>*]:overflow-hidden [&>*_*]:opacity-0",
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
