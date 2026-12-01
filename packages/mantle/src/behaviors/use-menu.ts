"use client";

import type {
	ComponentProps,
	FocusEvent,
	KeyboardEvent,
	MouseEvent,
	PointerEvent,
	RefObject,
} from "react";
import { useEffect, useId, useMemo, useRef } from "react";
import { useCallbackRef } from "../hooks/use-callback-ref.js";
import { useTriggerRef } from "../utils/float/use-float.js";
import { enterModal } from "./enter-modal.js";
import { typeahead } from "./typeahead.js";
import { useControllableState } from "./use-controllable-state.js";

/**
 * The WAI-ARIA menu button and menu patterns: open state, where focus goes on
 * open, arrow-key navigation, typeahead, item selection, and the pointer path
 * to a submenu. Highlight is DOM focus, so a move of it renders nothing.
 *
 * `DropdownMenu` composes these hooks. Each part calls the hook for its element
 * and renders the look.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/menubar/
 */

/** Where focus goes when a menu opens: its first item, its last item, or the menu itself. */
type OpenFocus = "first" | "last" | "menu";

/** One open menu: the root content or a submenu. Its items move focus and close the menu tree. */
type SubmenuPath = (x: number, y: number) => boolean;

type MenuLevel = {
	menuRef: RefObject<HTMLElement | null>;
	/** Closes every menu in the tree. */
	closeAll: () => void;
	/** Whether a pointer at this point is on its way to an open submenu, so items it crosses keep their state. */
	isInSubmenuPath: (x: number, y: number) => boolean;
	/** Sets the path to an open submenu. */
	setSubmenuPath: (path: SubmenuPath) => void;
	/** Clears the path to an open submenu: any path, or only `path` when it is still the current one. */
	clearSubmenuPath: (path?: SubmenuPath) => void;
	/** Whether a typeahead search is running, so Space adds to it instead of selecting. */
	isTyping: () => boolean;
};

const itemSelector = "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']";

/** The enabled items of `menu`, in order, without the items of a submenu inside it. */
function itemsOf(menu: HTMLElement): HTMLElement[] {
	return Array.from(menu.querySelectorAll<HTMLElement>(itemSelector)).filter(
		(item) =>
			item.closest("[role='menu']") === menu && item.getAttribute("aria-disabled") !== "true",
	);
}

/** The shown menu element, and the inert boundary that a modal menu holds around it and its trigger. */
type ModalBoundary = {
	shown: HTMLElement | null;
	held: {
		element: HTMLElement;
		trigger: HTMLElement;
		exit: ReturnType<typeof enterModal>;
	} | null;
};

/**
 * Makes the page inert around a shown modal menu and its trigger, and lets it
 * go when the menu hides or stops being modal. Why update in place: the menu
 * (under `asChild`) or the trigger can get a new element while the menu stays
 * open, and a modal menu that opened later must stay above this one.
 */
function syncModal(
	boundary: ModalBoundary,
	{ modal, trigger }: { modal: boolean; trigger: HTMLElement | null },
): void {
	const element = modal ? boundary.shown : null;
	const { held } = boundary;
	if (element == null || trigger == null) {
		held?.exit();
		boundary.held = null;
		return;
	}
	if (held == null) {
		boundary.held = { element, trigger, exit: enterModal([trigger, element]) };
	} else if (held.element !== element || held.trigger !== trigger) {
		held.exit.update([trigger, element]);
		boundary.held = { element, trigger, exit: held.exit };
	}
}

/** Moves focus to an item or the menu, with no scroll jump. */
function focusWithoutScroll(element: HTMLElement | null | undefined): void {
	element?.focus({ preventScroll: true });
}

/**
 * Moves keyboard focus to the first of `items` that takes it, and scrolls the
 * menu so the item shows. Why try each: an item that CSS hides, that is
 * `inert`, or that is a disabled button cannot take focus.
 */
function focusFirst(items: Iterable<HTMLElement>): boolean {
	for (const item of items) {
		const before = item.ownerDocument.activeElement;
		focusWithoutScroll(item);
		const after = item.ownerDocument.activeElement;
		if (after === item) {
			// Why optional: jsdom has no `scrollIntoView`.
			item.scrollIntoView?.({ block: "nearest" });
			return true;
		}
		// Why stop: a consumer's focus handler sent focus somewhere else on purpose.
		if (after !== before) {
			return true;
		}
	}
	return false;
}

/**
 * Whether a key event is for `menu`: it comes from the menu itself or one of
 * its own items, not from a float inside it, such as a popover's input.
 */
function isMenuKey(menu: HTMLElement, target: EventTarget): target is HTMLElement {
	return (
		target instanceof HTMLElement &&
		(target === menu || target.closest(itemSelector)?.closest("[role='menu']") === menu)
	);
}

/**
 * The items that a navigation key tries, in order, from the item at `current`
 * (-1 for none). Returns `null` for a key that does not navigate.
 */
function navigationOrder({
	key,
	items,
	current,
	loop,
}: {
	key: string;
	items: HTMLElement[];
	current: number;
	loop: boolean;
}): HTMLElement[] | null {
	const after = items.slice(current + 1);
	const before = current === -1 ? [] : items.slice(0, current);
	switch (key) {
		case "ArrowDown":
			return current === -1 ? items : [...after, ...(loop ? before : [])];
		case "ArrowUp":
			return current === -1 ? items.toReversed() : [...(loop ? after : []), ...before].toReversed();
		case "Home":
		case "PageUp":
			return items;
		case "End":
		case "PageDown":
			return items.toReversed();
		default:
			return null;
	}
}

/** Moves focus as the menu opens: to its first item, its last item, or the menu itself. */
function focusOnOpen(menu: HTMLElement, focus: OpenFocus): void {
	const items = itemsOf(menu);
	const moved =
		(focus === "first" && focusFirst(items)) ||
		(focus === "last" && focusFirst(items.toReversed()));
	if (!moved) {
		focusWithoutScroll(menu);
	}
}

/** Where focus goes when a menu opens next. The trigger sets it, and the menu takes it as it opens. */
function useOpenFocus() {
	const openFocus = useRef<OpenFocus>("menu");
	return useMemo(
		() => ({
			setOpenFocus: (focus: OpenFocus) => {
				openFocus.current = focus;
			},
			takeOpenFocus: () => {
				const focus = openFocus.current;
				openFocus.current = "menu";
				return focus;
			},
		}),
		[],
	);
}

/** The path to the open submenu of one menu level. Items that the pointer crosses on that path keep their state. */
function useSubmenuPath() {
	const path = useRef<SubmenuPath | null>(null);
	return useMemo(
		() => ({
			isInSubmenuPath: (x: number, y: number) => path.current?.(x, y) ?? false,
			setSubmenuPath: (next: SubmenuPath) => {
				path.current = next;
			},
			clearSubmenuPath: (only?: SubmenuPath) => {
				if (only == null || path.current === only) {
					path.current = null;
				}
			},
		}),
		[],
	);
}

/** How long typeahead keeps the characters typed before, in milliseconds. */
const TYPEAHEAD_RESET = 1000;

/**
 * The keyboard and typeahead of one menu. Returns the menu's `onKeyDown` and
 * whether a typeahead search is running.
 */
function useMenuKeyboard(loop: boolean): {
	onMenuKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
	isTyping: () => boolean;
	resetTyping: () => void;
} {
	const search = useRef("");
	const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	// Why an effect: the timer must stop when the menu unmounts.
	useEffect(() => () => clearTimeout(searchTimer.current), []);
	return useMemo(() => {
		const onMenuKeyDown = (event: KeyboardEvent<HTMLElement>) => {
			const menu = event.currentTarget;
			const target = event.target;
			if (!isMenuKey(menu, target)) {
				return;
			}
			if (event.key === "Tab") {
				// Why: a menu keeps focus until it closes, as a native menu does.
				event.preventDefault();
				return;
			}
			const items = itemsOf(menu);
			const current = items.indexOf(target);
			const move = navigationOrder({ key: event.key, items, current, loop });
			// Why not with a modifier: Shift or Ctrl with an arrow key is the page's.
			if (move != null) {
				if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
					event.preventDefault();
					focusFirst(move);
				}
				return;
			}
			if (event.ctrlKey || event.metaKey || event.altKey) {
				return;
			}
			const result = typeahead({ key: event.key, text: search.current, items, current });
			if (result == null) {
				return;
			}
			event.preventDefault();
			// Why a timer, not a timestamp: an item and the menu both read `isTyping`
			// in one key event, and a clock could end the search between the two reads.
			clearTimeout(searchTimer.current);
			search.current = result.text;
			searchTimer.current = setTimeout(() => {
				search.current = "";
			}, TYPEAHEAD_RESET);
			focusFirst(result.matches);
		};
		return {
			onMenuKeyDown,
			isTyping: () => search.current !== "",
			// Why: a menu that opens again starts a new search.
			resetTyping: () => {
				clearTimeout(searchTimer.current);
				search.current = "";
			},
		};
	}, [loop]);
}

/** Whether a point is inside the triangle `a`, `b`, `c`. */
function isInTriangle(
	point: { x: number; y: number },
	[a, b, c]: readonly [
		{ x: number; y: number },
		{ x: number; y: number },
		{ x: number; y: number },
	],
): boolean {
	const cross = (p: { x: number; y: number }, q: { x: number; y: number }) =>
		(q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x);
	const d1 = cross(a, b);
	const d2 = cross(b, c);
	const d3 = cross(c, a);
	const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
	const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
	return !(hasNegative && hasPositive);
}

/** Whether the menu reads right to left: the `dir` prop, else the element's direction. */
function isRtl(element: Element, dir: "ltr" | "rtl" | undefined): boolean {
	return (dir ?? getComputedStyle(element).direction) === "rtl";
}

/** Whether a point is inside a box. */
function isInBox(x: number, y: number, box: DOMRect): boolean {
	return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/** The common behavior of every item: highlight, pointer focus, and selection. */
function useItemBehavior({
	level,
	disabled,
	onSelect,
	selectCloses = true,
	afterSelect,
}: {
	/** The menu that holds the item. */
	level: MenuLevel;
	disabled: boolean | undefined;
	onSelect: ((event: Event) => void) | undefined;
	selectCloses?: boolean;
	afterSelect?: () => void;
}) {
	const pointerDown = useRef(false);
	const select = (item: HTMLElement) => {
		if (disabled) {
			return;
		}
		const event = new CustomEvent("mantle.dropdown-menu.select", {
			bubbles: true,
			cancelable: true,
		});
		item.addEventListener(event.type, (selectEvent) => onSelect?.(selectEvent), { once: true });
		item.dispatchEvent(event);
		afterSelect?.();
		if (selectCloses && !event.defaultPrevented) {
			level.closeAll();
		}
	};
	return {
		"aria-disabled": disabled ? true : undefined,
		tabIndex: -1,
		onFocus: (event: FocusEvent<HTMLDivElement>) => {
			event.currentTarget.setAttribute("data-highlighted", "");
		},
		onBlur: (event: FocusEvent<HTMLDivElement>) => {
			event.currentTarget.removeAttribute("data-highlighted");
		},
		onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
			if (event.pointerType !== "mouse" || level.isInSubmenuPath(event.clientX, event.clientY)) {
				return;
			}
			if (disabled) {
				focusWithoutScroll(level.menuRef.current);
			} else if (event.currentTarget.ownerDocument.activeElement !== event.currentTarget) {
				focusWithoutScroll(event.currentTarget);
			}
		},
		onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
			if (event.pointerType !== "mouse" || level.isInSubmenuPath(event.clientX, event.clientY)) {
				return;
			}
			if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
				focusWithoutScroll(level.menuRef.current);
			}
		},
		onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
			pointerDown.current = event.isPrimary;
		},
		onPointerUp: (event: PointerEvent<HTMLDivElement>) => {
			// Why: a press that started on the trigger and ends on an item selects
			// it, as a native menu does. A press on the item itself selects on click.
			if (!pointerDown.current) {
				event.currentTarget.click();
			}
			pointerDown.current = false;
		},
		onClick: (event: MouseEvent<HTMLDivElement>) => select(event.currentTarget),
		onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
			if (event.target !== event.currentTarget || disabled) {
				return;
			}
			if (event.key === "Enter" || (event.key === " " && !level.isTyping())) {
				event.preventDefault();
				event.currentTarget.click();
			}
		},
	};
}

/** Composes a consumer handler with a part's handler: the consumer's runs first and can prevent the part's. */
function compose<TEvent extends { defaultPrevented: boolean }>(
	consumer: ((event: TEvent) => void) | undefined,
	part: (event: TEvent) => void,
): (event: TEvent) => void {
	return (event) => {
		consumer?.(event);
		if (!event.defaultPrevented) {
			part(event);
		}
	};
}

/** The item props `useItemBehavior` handles, so a part can compose a consumer's handlers with its own. */
type ItemHandlers = Pick<
	ComponentProps<"div">,
	| "onBlur"
	| "onClick"
	| "onFocus"
	| "onKeyDown"
	| "onPointerDown"
	| "onPointerLeave"
	| "onPointerMove"
	| "onPointerUp"
>;

/** Spreads `behavior` with each consumer handler composed ahead of it. */
function withHandlers(
	behavior: ReturnType<typeof useItemBehavior>,
	handlers: ItemHandlers,
): ReturnType<typeof useItemBehavior> {
	return {
		...behavior,
		onBlur: compose(handlers.onBlur, behavior.onBlur),
		onClick: compose(handlers.onClick, behavior.onClick),
		onFocus: compose(handlers.onFocus, behavior.onFocus),
		onKeyDown: compose(handlers.onKeyDown, behavior.onKeyDown),
		onPointerDown: compose(handlers.onPointerDown, behavior.onPointerDown),
		onPointerLeave: compose(handlers.onPointerLeave, behavior.onPointerLeave),
		onPointerMove: compose(handlers.onPointerMove, behavior.onPointerMove),
		onPointerUp: compose(handlers.onPointerUp, behavior.onPointerUp),
	};
}

/**
 * A timer that opens a submenu after the pointer rests on its trigger for 100 ms.
 * A second `start` while it runs does not restart it, and an unmount cancels it.
 */
function useHoverTimer() {
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	return useMemo(
		() => ({
			start: (callback: () => void) => {
				if (timer.current !== undefined) {
					return;
				}
				timer.current = setTimeout(() => {
					timer.current = undefined;
					callback();
				}, 100);
			},
			cancel: () => {
				clearTimeout(timer.current);
				timer.current = undefined;
			},
		}),
		[],
	);
}

/**
 * Owns the stop function of the pointer path to an open submenu, which
 * listens on the document. A new path, a close, or an unmount stops it.
 */
function usePathListener() {
	const current = useRef<(() => void) | null>(null);
	useEffect(() => () => current.current?.(), []);
	return useMemo(
		() => ({
			start: (stop: () => void) => {
				current.current?.();
				current.current = stop;
			},
			stop: () => current.current?.(),
			forget: (stop: () => void) => {
				if (current.current === stop) {
					current.current = null;
				}
			},
		}),
		[],
	);
}

/** The open state of one menu or submenu, its ids, its trigger, and where focus goes when it opens. */
type MenuState = {
	open: boolean;
	/** Sets the open state. Stable across renders. */
	setOpen: (open: boolean) => void;
	triggerId: string;
	contentId: string;
	triggerRef: RefObject<HTMLElement | null>;
	/** The trigger's ref callback. It tells `onTriggerChangeRef` about a new trigger element. */
	setTrigger: (element: HTMLElement | null) => void;
	/** Runs when the trigger gets a new element, such as a custom trigger that replaces its own button. */
	onTriggerChangeRef: RefObject<(() => void) | null>;
	/** Sets where focus goes when the menu opens next. */
	setOpenFocus: (focus: OpenFocus) => void;
	/** Returns where focus goes as the menu opens, and resets it to the menu. */
	takeOpenFocus: () => OpenFocus;
};

/** The open state a parent can control, as `open`, `defaultOpen`, and `onOpenChange`. */
type OpenStateOptions = {
	open: boolean | undefined;
	defaultOpen: boolean;
	onOpenChange: ((open: boolean) => void) | undefined;
};

/**
 * The state of one menu or submenu. Why a stable `setOpen`: the state goes in
 * a context, and a new setter on each render would re-render every part.
 */
function useMenuState({ open: openProp, defaultOpen, onOpenChange }: OpenStateOptions): MenuState {
	const [open, setOpenNow] = useControllableState({
		value: openProp,
		defaultValue: defaultOpen,
		onChange: onOpenChange,
	});
	const setOpen = useCallbackRef(setOpenNow);
	const { triggerRef, setTrigger, onTriggerChangeRef } = useTriggerRef();
	const { setOpenFocus, takeOpenFocus } = useOpenFocus();
	const triggerId = useId();
	const contentId = useId();
	return useMemo(
		() => ({
			open,
			setOpen,
			triggerId,
			contentId,
			triggerRef,
			setTrigger,
			onTriggerChangeRef,
			setOpenFocus,
			takeOpenFocus,
		}),
		[
			contentId,
			onTriggerChangeRef,
			open,
			setOpen,
			setOpenFocus,
			setTrigger,
			takeOpenFocus,
			triggerId,
			triggerRef,
		],
	);
}

/**
 * The root menu of a menu button. It closes when the window loses focus, as a native menu does.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
 */
function useMenu(options: OpenStateOptions): MenuState {
	const state = useMenuState(options);
	const { open, setOpen } = state;
	useEffect(() => {
		if (!open) {
			return;
		}
		const close = () => setOpen(false);
		window.addEventListener("blur", close);
		return () => window.removeEventListener("blur", close);
	}, [open, setOpen]);
	return state;
}

/**
 * A submenu. It closes, and tells its owner, when the menu that holds it
 * closes or when it unmounts.
 */
function useSubmenu({
	parentOpen,
	...options
}: OpenStateOptions & { parentOpen: boolean }): MenuState {
	const state = useMenuState(options);
	const { open, setOpen } = state;
	// Why an effect: the parent closes in its own event, which knows nothing of its submenus.
	useEffect(() => {
		if (!parentOpen && open) {
			setOpen(false);
		}
	}, [open, parentOpen, setOpen]);
	// Why: a controlled submenu that unmounts open closes, so it does not open again when it mounts.
	useEffect(() => () => setOpen(false), [setOpen]);
	return state;
}

/**
 * The ARIA attributes and the handlers of a menu button. A press opens the
 * menu with focus on the menu itself; Enter, Space, or a click with no press,
 * such as from a screen reader, opens it with focus on the first item; ArrowDown
 * and ArrowUp open it on the first or last item. A consumer handler runs first,
 * and `event.preventDefault()` in it skips the part's.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/#keyboardinteraction
 */
function useMenuTrigger({
	state,
	disabled,
	onClick,
	onKeyDown,
	onPointerDown,
}: {
	state: MenuState;
	disabled: boolean | undefined;
	onClick: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
	onKeyDown: ((event: KeyboardEvent<HTMLButtonElement>) => void) | undefined;
	onPointerDown: ((event: PointerEvent<HTMLButtonElement>) => void) | undefined;
}) {
	/** Whether a press on the trigger came before the next click, so the press toggled the menu. */
	const pressed = useRef(false);
	return {
		attributes: {
			"aria-controls": state.open ? state.contentId : undefined,
			"aria-expanded": state.open,
			"aria-haspopup": "menu" as const,
			id: state.triggerId,
		},
		handlers: {
			onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
				pressed.current = true;
				onPointerDown?.(event);
				if (event.defaultPrevented || disabled || event.button !== 0 || event.ctrlKey) {
					return;
				}
				state.setOpenFocus("menu");
				state.setOpen(!state.open);
				// Why: focus stays off the trigger, so the open menu takes it.
				if (!state.open) {
					event.preventDefault();
				}
			},
			onClick: (event: MouseEvent<HTMLButtonElement>) => {
				onClick?.(event);
				// Why only a click with no press: a screen reader, a click on a
				// `<label>`, or `element.click()` sends one. A press on the trigger and
				// Enter or Space already toggled the menu in their own handlers.
				const afterPress = pressed.current;
				pressed.current = false;
				if (event.defaultPrevented || disabled || afterPress) {
					return;
				}
				state.setOpenFocus("first");
				state.setOpen(!state.open);
			},
			onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
				onKeyDown?.(event);
				if (event.defaultPrevented || disabled) {
					return;
				}
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					state.setOpenFocus("first");
					state.setOpen(!state.open);
				} else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
					event.preventDefault();
					state.setOpenFocus(event.key === "ArrowDown" ? "first" : "last");
					state.setOpen(true);
				}
			},
		},
	};
}

/**
 * The ARIA attributes and the handlers of an item that opens a submenu. It
 * opens the submenu on hover after 100 ms, on a click, or on Enter, Space, or
 * the arrow key of the reading direction. While the pointer moves from it to
 * the open submenu, the items it crosses keep their state. A consumer handler
 * runs first, and `event.preventDefault()` in it skips the part's.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/menubar/#keyboardinteraction
 */
function useSubmenuTrigger({
	dir,
	sub,
	level,
	disabled,
	onClick,
	onKeyDown,
	onPointerMove,
	onPointerLeave,
}: {
	dir: "ltr" | "rtl" | undefined;
	sub: MenuState;
	/** The menu that holds the trigger. */
	level: MenuLevel;
	disabled: boolean | undefined;
	onClick: ((event: MouseEvent<HTMLDivElement>) => void) | undefined;
	onKeyDown: ((event: KeyboardEvent<HTMLDivElement>) => void) | undefined;
	onPointerMove: ((event: PointerEvent<HTMLDivElement>) => void) | undefined;
	onPointerLeave: ((event: PointerEvent<HTMLDivElement>) => void) | undefined;
}) {
	const openTimer = useHoverTimer();
	const path = usePathListener();
	// Why an effect: the submenu closes from many places, such as Escape or a
	// parent that closes, and the pointer path must stop with each of them.
	useEffect(() => {
		if (!sub.open) {
			path.stop();
		}
	}, [path, sub.open]);
	return {
		attributes: {
			"aria-haspopup": "menu" as const,
			"aria-expanded": sub.open,
			"aria-controls": sub.open ? sub.contentId : undefined,
			id: sub.triggerId,
		},
		handlers: {
			onClick: (event: MouseEvent<HTMLDivElement>) => {
				onClick?.(event);
				// Why: a touch or a screen reader opens the submenu with a click. A
				// click with no press, as a screen reader sends, moves focus into it.
				if (!event.defaultPrevented && !disabled && !sub.open) {
					sub.setOpenFocus(event.detail === 0 ? "first" : "menu");
					sub.setOpen(true);
				}
			},
			onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
				onKeyDown?.(event);
				if (event.defaultPrevented || disabled || event.target !== event.currentTarget) {
					return;
				}
				const openKey = isRtl(event.currentTarget, dir) ? "ArrowLeft" : "ArrowRight";
				// Why: a space in a typeahead search is part of the search, as on an item.
				const isSpace = event.key === " " && !level.isTyping();
				if (event.key === openKey || event.key === "Enter" || isSpace) {
					event.preventDefault();
					sub.setOpenFocus("first");
					if (sub.open) {
						const subMenu = event.currentTarget.ownerDocument.getElementById(sub.contentId);
						focusFirst(subMenu == null ? [] : itemsOf(subMenu));
					} else {
						sub.setOpen(true);
					}
				}
			},
			onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
				onPointerMove?.(event);
				// Why the path check: a pointer on its way to a sibling's open submenu
				// crosses this trigger, and must not close that submenu.
				if (
					event.defaultPrevented ||
					event.pointerType !== "mouse" ||
					disabled ||
					level.isInSubmenuPath(event.clientX, event.clientY)
				) {
					return;
				}
				level.clearSubmenuPath();
				if (!sub.open) {
					openTimer.start(() => {
						sub.setOpenFocus("menu");
						sub.setOpen(true);
					});
				}
			},
			onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
				onPointerLeave?.(event);
				openTimer.cancel();
				if (event.defaultPrevented || event.pointerType !== "mouse") {
					return;
				}
				const subMenu = event.currentTarget.ownerDocument.getElementById(sub.contentId);
				if (!sub.open || subMenu == null) {
					return;
				}
				// Why a triangle: a pointer on its way from the trigger to the
				// submenu crosses other items. The triangle from where it left to
				// the submenu's near edge keeps the submenu open and those items as they are.
				const box = subMenu.getBoundingClientRect();
				const edge = box.left >= event.clientX ? box.left : box.right;
				const exit = { x: event.clientX + (edge > event.clientX ? -4 : 4), y: event.clientY };
				const triangle = [exit, { x: edge, y: box.top }, { x: edge, y: box.bottom }] as const;
				const trigger = event.currentTarget;
				const inPath = (x: number, y: number) =>
					isInTriangle({ x, y }, triangle) ||
					isInBox(x, y, box) ||
					isInBox(x, y, trigger.getBoundingClientRect());
				level.setSubmenuPath(inPath);
				const document = trigger.ownerDocument;
				const onMove = (moveEvent: globalThis.PointerEvent) => {
					if (isInBox(moveEvent.clientX, moveEvent.clientY, subMenu.getBoundingClientRect())) {
						stop();
					} else if (!inPath(moveEvent.clientX, moveEvent.clientY)) {
						stop();
						sub.setOpen(false);
					}
				};
				const stop = () => {
					document.removeEventListener("pointermove", onMove);
					level.clearSubmenuPath(inPath);
					path.forget(stop);
				};
				path.start(stop);
				document.addEventListener("pointermove", onMove);
			},
		},
	};
}

export {
	//,
	focusOnOpen,
	focusWithoutScroll,
	isMenuKey,
	isRtl,
	syncModal,
	useItemBehavior,
	useMenu,
	useMenuKeyboard,
	useMenuTrigger,
	useSubmenu,
	useSubmenuPath,
	useSubmenuTrigger,
	withHandlers,
};

export type {
	//,
	MenuLevel,
	MenuState,
	ModalBoundary,
	OpenFocus,
};
