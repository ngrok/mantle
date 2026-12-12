import {
	EXPANDED_POPUP_OWNER,
	getControlledPopup,
	getExpandedPopupOwner,
} from "../components/dialog/targets.js";
import { getPrefersReducedMotion } from "../hooks/use-prefers-reduced-motion.js";
import { lockPageScroll } from "../utils/scroll-lock.js";
import { supportsBeforeMatch } from "../utils/supports-before-match.js";

/** Selects the triggers, the panels, and the top-level links by their `data-slot`. */
const ROOT = '[data-slot~="disclosure-nav"]';
const TRIGGER = '[data-slot~="disclosure-nav-trigger"]';
const CONTENT = '[data-slot~="disclosure-nav-content"]';
const LINK = '[data-slot~="disclosure-nav-link"]';
const VIEWPORT = '[data-slot~="disclosure-nav-viewport"]';
const LIST = '[data-slot~="disclosure-nav-list"]';
const LIST_TRIGGER = '[data-slot~="disclosure-nav-list-trigger"]';

/**
 * The widths where a `DisclosureNav.ListTrigger` shows. It matches the
 * `max-lg:` variant, and `lg` in `use-breakpoint`.
 */
const NARROW = "(width < 64rem)";

/** Counts the mobile lists that got an id, so each id is unique in the page. */
let listCount = 0;

/** The navs whose open panel a hover opened, so a reconnect on a new ref keeps that fact. */
const hoverOpened = new WeakSet<HTMLElement>();

/**
 * Whether a value is a DOM node or an element. Why `nodeType` and not
 * `instanceof`: a nav that React portals into a frame holds nodes of the
 * frame's window, which fail an `instanceof` check against this window.
 */
const isNode = (value: unknown): value is Node =>
	typeof value === "object" &&
	value != null &&
	"nodeType" in value &&
	typeof value.nodeType === "number";
const isElement = (value: unknown): value is HTMLElement => isNode(value) && value.nodeType === 1;

/** How long a mouse rests on a closed trigger before its panel opens, in milliseconds. */
const OPEN_DELAY = 100;
/** How long a panel that a hover opened stays after the mouse leaves the nav, in milliseconds. */
const CLOSE_DELAY = 300;
/** The least space, in px, between an open panel and the window's edge: the same as `Popover`. */
const EDGE = 8;
/** The custom property that moves an open panel back into the window. */
const SHIFT = "--_disclosure-nav-content-shift";
/** The exit fade of a panel, in milliseconds. It matches `duration-150` on the panel. */
const EXIT_DURATION = 150;

/** One move of focus that an arrow key, `Home`, or `End` asks for. */
type FocusMove = "previous" | "next" | "first" | "last";

/**
 * Maps a key to the focus move that the APG disclosure navigation example
 * gives it, or `undefined` for a key it does not handle. Down and Right move
 * forward, and Up and Left move back, in each orientation.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/
 *
 * @example
 * ```ts
 * focusMoveForKey("ArrowRight"); // "next"
 * focusMoveForKey("Tab"); // undefined
 * ```
 */
function focusMoveForKey(key: string): FocusMove | undefined {
	switch (key) {
		case "ArrowUp":
		case "ArrowLeft":
			return "previous";
		case "ArrowDown":
		case "ArrowRight":
			return "next";
		case "Home":
			return "first";
		case "End":
			return "last";
		default:
			return undefined;
	}
}

/**
 * Returns the index that a focus move reaches from `index` in a list of
 * `length` items. The moves stop at each end and do not wrap, as in the APG
 * example.
 *
 * @example
 * ```ts
 * moveIndex({ index: 2, length: 3, move: "next" }); // 2
 * moveIndex({ index: 2, length: 3, move: "first" }); // 0
 * ```
 */
function moveIndex({
	index,
	length,
	move,
}: {
	index: number;
	length: number;
	move: FocusMove;
}): number {
	switch (move) {
		case "previous":
			return Math.max(0, index - 1);
		case "next":
			return Math.min(length - 1, index + 1);
		case "first":
			return 0;
		case "last":
			return length - 1;
	}
}

/**
 * Whether an item takes focus, so a focus move skips it when it does not: a
 * link with no `href`, a disabled button, an inert item, or an item that a
 * breakpoint hides. Without `checkVisibility` (jsdom), each element counts as shown.
 */
function isFocusable(element: Element): boolean {
	return (
		element.matches(":is(a[href], button):not(:disabled)") &&
		element.closest("[inert]") == null &&
		(typeof element.checkVisibility !== "function" ||
			element.checkVisibility({ visibilityProperty: true }))
	);
}

/**
 * Whether `root` holds a node: in it, or in a popup that an open control in
 * `root` owns, such as a popover or a combobox list in a portal, with the
 * popup box around that list. Focus or a press there keeps the panel open.
 */
function holds(root: Element, node: unknown): node is Node {
	return (
		isNode(node) &&
		(root.contains(node) ||
			Array.from(root.querySelectorAll<HTMLElement>(EXPANDED_POPUP_OWNER)).some((owner) => {
				const popup = getControlledPopup(owner);
				return (popup?.closest("[data-mantle-popup]") ?? popup)?.contains(node) === true;
			}))
	);
}

/**
 * Moves an open panel back into the window, as `Popover` does: by the least
 * that fits it, with its start edge first when it is wider than the window.
 * A panel in the mobile overlay is static, and does not move.
 * Why layout boxes and not the client rect: the rect holds the open transition's translate.
 */
function fitDisclosureNavPanel(panel: HTMLElement) {
	fittedWidths.set(panel, fitPanel(panel));
}

/**
 * The width of each panel at its last fit. `observeDisclosureNavPanel` refits a panel only when its
 * width changes, so the fit's own change of the shift does not start another fit.
 */
const fittedWidths = new WeakMap<HTMLElement, number>();

/** Fits `panel`, and returns its width at the last measure. */
function fitPanel(panel: HTMLElement): number {
	// Why the panel's own window: a nav that React portals into a frame holds the frame's nodes.
	const view = panel.ownerDocument.defaultView;
	const parent = panel.offsetParent;
	// Why a local 0px and not a removal: a nav in a shifted panel would inherit the outer shift.
	// Why from 0px each time: a panel with no fixed width takes its width from where it sits, so a fit
	// from the last shift would make it wider on each open.
	panel.style.setProperty(SHIFT, "0px");
	if (view == null || !isElement(parent) || view.getComputedStyle(panel).position === "static") {
		return 0;
	}
	const rtl = view.getComputedStyle(panel).direction === "rtl";
	const width = panel.ownerDocument.documentElement.clientWidth;
	let shift = 0;
	let measured = 0;
	// Why two passes: a panel with no fixed width can grow into the space that the first shift frees.
	for (let pass = 0; pass < 2; pass += 1) {
		const box = parent.getBoundingClientRect();
		const style = view.getComputedStyle(parent);
		// Why a scale: the client rect holds an ancestor's transform, and the layout offsets do not.
		// Why the computed width: `offsetWidth` rounds to a whole pixel, and the error grows with the panel.
		const layoutWidth =
			Number.parseFloat(style.width) +
			(style.boxSizing === "border-box"
				? 0
				: Number.parseFloat(style.paddingLeft) +
					Number.parseFloat(style.paddingRight) +
					Number.parseFloat(style.borderLeftWidth) +
					Number.parseFloat(style.borderRightWidth));
		const scale = layoutWidth > 0 && box.width > 0 ? box.width / layoutWidth : 1;
		// Why the border and the scroll: `offsetLeft` counts from the parent's padding edge, and does not scroll.
		// Why less the shift: the second pass counts from where the panel sits with no shift.
		const left =
			box.left + (parent.clientLeft - parent.scrollLeft + panel.offsetLeft - shift) * scale;
		measured = panel.offsetWidth;
		const right = left + measured * scale;
		const fromLeft = EDGE - left;
		const fromRight = width - EDGE - right;
		// Why the reading edge wins: a page cannot scroll past its start, so a panel wider than the window keeps its start inside.
		const move = rtl
			? Math.min(fromRight, Math.max(0, fromLeft))
			: Math.max(fromLeft, Math.min(0, fromRight));
		const next = move / scale;
		if (Math.abs(next - shift) < 0.5) {
			break;
		}
		shift = next;
		panel.style.setProperty(SHIFT, `${shift}px`);
	}
	return measured;
}

/**
 * Fits `panel` again while it is open, each time its width changes, such as
 * when its content grows or shrinks. Returns the function that stops it.
 * Why each panel and not the nav: a panel that remounts brings its own
 * observer, and a new ref on the nav keeps it.
 */
function observeDisclosureNavPanel(panel: HTMLElement): () => void {
	const view = panel.ownerDocument.defaultView;
	if (view == null || typeof view.ResizeObserver !== "function") {
		return () => {};
	}
	let frame = 0;
	// Why the border box: the fit moves the panel by its full width, with its padding and border.
	const observer = new view.ResizeObserver(([entry]) => {
		const size = entry?.borderBoxSize[0]?.inlineSize ?? 0;
		if (!panel.hasAttribute("data-open") || Math.abs(size - (fittedWidths.get(panel) ?? 0)) < 1) {
			return;
		}
		// Why the next frame: a fit in the delivery can change the size again, and the browser reports a loop.
		view.cancelAnimationFrame(frame);
		frame = view.requestAnimationFrame(() => {
			if (panel.hasAttribute("data-open")) {
				fitDisclosureNavPanel(panel);
			}
		});
	});
	observer.observe(panel, { box: "border-box" });
	return () => {
		observer.disconnect();
		view.cancelAnimationFrame(frame);
	};
}

/**
 * Connects the WAI-ARIA disclosure navigation behavior to one `<nav>`, and
 * returns the function that disconnects it. The open state lives in the DOM,
 * so a panel opens with no React render: the controller writes
 * `aria-expanded` on the trigger, and `hidden` and `data-open` on its panel.
 * One set of delegated listeners serves all the triggers.
 *
 * - Only one panel is open at a time.
 * - A press on a trigger toggles its panel. A press on a trigger that a hover
 *   opened keeps the panel open.
 * - A mouse that rests on a trigger opens its panel. A mouse that leaves the
 *   nav closes a panel that a hover opened. Touch and pen do not hover.
 * - `Escape` closes the open panel. When focus is in the panel, focus moves to
 *   its trigger.
 * - Focus that leaves the nav, a press outside it, or a press on a link
 *   closes the open panel.
 * - The arrow keys, `Home`, and `End` move focus between the top-level items,
 *   and between the links of the open panel. `ArrowDown` or `ArrowRight` on the trigger of an
 *   open panel moves focus to its first link.
 * - A closed panel is `hidden="until-found"` where the browser supports it, so
 *   a find in the page opens the panel that holds the match.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation-hybrid/
 *
 * @example
 * ```tsx
 * <nav ref={(nav) => (nav == null ? undefined : connectDisclosureNav(nav))}>…</nav>
 * ```
 */
function connectDisclosureNav(nav: HTMLElement): () => void {
	const ownerDocument = nav.ownerDocument;
	let openTimer: ReturnType<typeof setTimeout> | undefined;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	let exitTimer: ReturnType<typeof setTimeout> | undefined;
	// Whether a hover opened the open panel. Only such a panel closes when the mouse leaves.
	let openedByHover = hoverOpened.has(nav);
	// Whether a primary press started in the nav, so the focus move it causes does not close the panel.
	let pressInside = false;
	// Whether a primary press started outside the nav, so its end closes the open panel.
	let pressOutside = false;
	// The mobile list that holds the page scroll lock, if any.
	let lockedList: HTMLElement | null = null;
	const view = ownerDocument.defaultView;
	const narrow = typeof view?.matchMedia === "function" ? view.matchMedia(NARROW) : null;

	const owns = (element: Element) => element.closest(ROOT) === nav;
	// Why the nearest root or panel: a nav in a panel of this nav has top-level parts of its own.
	const topLevel = (element: Element) => element.closest(`${ROOT}, ${CONTENT}`) === nav;
	const triggers = () => Array.from(nav.querySelectorAll<HTMLElement>(TRIGGER)).filter(owns);
	const openTrigger = () =>
		triggers().find((trigger) => trigger.getAttribute("aria-expanded") === "true");
	const contentOf = (trigger: Element) => {
		const id = trigger.getAttribute("aria-controls");
		return id == null ? null : ownerDocument.getElementById(id);
	};
	const topLevelItems = () =>
		Array.from(nav.querySelectorAll<HTMLElement>(`${TRIGGER}, ${LINK}`)).filter(
			(item) => topLevel(item) && isFocusable(item),
		);
	// Why the owner check: a link of a nav in a panel moves with the keys of that nav.
	const panelLinks = (content: Element) =>
		Array.from(content.querySelectorAll<HTMLElement>("a[href]")).filter(
			(link) => owns(link) && isFocusable(link),
		);
	const inside = (node: unknown): node is Node => holds(nav, node);

	const listTrigger = () =>
		Array.from(nav.querySelectorAll<HTMLElement>(LIST_TRIGGER)).find(owns) ?? null;
	const topList = () => Array.from(nav.querySelectorAll<HTMLElement>(LIST)).find(topLevel) ?? null;
	const listOpen = () => listTrigger()?.getAttribute("aria-expanded") === "true";
	// Whether the panels open inline, in the mobile overlay of the list.
	const inline = () => narrow?.matches === true && listTrigger() != null;

	const untilFound = supportsBeforeMatch() ? "until-found" : "";
	const hide = (content: HTMLElement) => content.setAttribute("hidden", untilFound);

	// Why on each open and not once: a `DisclosureNav.Viewport` can mount or unmount after the nav.
	const markViewport = () =>
		nav.toggleAttribute("data-viewport", Array.from(nav.querySelectorAll(VIEWPORT)).some(topLevel));
	const fitOpen = () => {
		for (const panel of nav.querySelectorAll<HTMLElement>(`${CONTENT}[data-open]`)) {
			if (owns(panel)) {
				fitDisclosureNavPanel(panel);
			}
		}
	};

	const listenOnDocument = () => {
		// Why on a resize: a narrower window can push the open panel past its edge.
		view?.addEventListener("resize", fitOpen);
		// Why on the document: `Escape` dismisses a panel that a hover opened
		// while focus is elsewhere (WCAG 1.4.13), and an outside press closes it.
		// Why the capture phase: it runs before the document listener of a
		// dialog around the nav, so the press closes only the panel.
		ownerDocument.addEventListener("keydown", onOutsideEscape, true);
		ownerDocument.addEventListener("pointerdown", onDocumentPointerDown, true);
		ownerDocument.addEventListener("pointerup", onDocumentPointerUp, true);
		ownerDocument.addEventListener("focusin", onDocumentFocusIn);
	};
	const unlistenOnDocument = () => {
		view?.removeEventListener("resize", fitOpen);
		ownerDocument.removeEventListener("keydown", onOutsideEscape, true);
		ownerDocument.removeEventListener("pointerdown", onDocumentPointerDown, true);
		ownerDocument.removeEventListener("pointerup", onDocumentPointerUp, true);
		ownerDocument.removeEventListener("focusin", onDocumentFocusIn);
	};
	// Why an observer while the overlay is open: a header that drops the list or the
	// button, or renders a new collapsed button, must free the page scroll.
	const listObserver =
		typeof MutationObserver === "function"
			? new MutationObserver(() => {
					if (
						lockedList != null &&
						(!lockedList.isConnected || topList() !== lockedList || !listOpen())
					) {
						showList(false);
					}
				})
			: null;
	const unlock = () => {
		listObserver?.disconnect();
		if (lockedList != null) {
			lockPageScroll({ owner: lockedList, lock: false });
			lockedList = null;
		}
	};

	const clearTimers = () => {
		clearTimeout(openTimer);
		clearTimeout(closeTimer);
	};

	const endExit = () => {
		clearTimeout(exitTimer);
		nav.removeAttribute("data-closing");
		for (const content of nav.querySelectorAll<HTMLElement>(`${CONTENT}[data-closing]`)) {
			content.removeAttribute("data-closing");
			content.inert = false;
			hide(content);
		}
	};

	/**
	 * Opens the panel of `next`, or closes the open panel when `next` is `null`.
	 * The state changes at once; only the exit fade waits on a timer.
	 */
	const show = (next: HTMLElement | null, { byHover }: { byHover: boolean }) => {
		clearTimers();
		const current = openTrigger() ?? null;
		// Why: a trigger that remounts renders collapsed, and its panel would stay open with no owner.
		for (const panel of nav.querySelectorAll<HTMLElement>(`${CONTENT}[data-open]`)) {
			if (owns(panel) && (current == null || panel !== contentOf(current))) {
				panel.removeAttribute("data-open");
				hide(panel);
			}
		}
		if (current === next) {
			// A press or a key on a panel that a hover opened keeps it open.
			openedByHover = openedByHover && byHover;
			if (next == null) {
				nav.removeAttribute("data-open");
				// Why: a panel whose trigger remounted closes here, and its listeners must go with it.
				if (!listOpen()) {
					unlistenOnDocument();
				}
			}
			return;
		}

		endExit();
		if (current != null) {
			current.setAttribute("aria-expanded", "false");
			const content = contentOf(current);
			if (content != null) {
				content.removeAttribute("data-open");
				// Why the exit keeps only the last panel: a switch shows the next panel
				// at once, and the viewport moves to it instead of fading out.
				// Why not inline: an inline panel that fades out would hold its space, then drop it.
				if (next == null && !getPrefersReducedMotion() && !inline()) {
					content.setAttribute("data-closing", "");
					// Why inert at once: keyboard and screen-reader users never reach a panel that leaves.
					content.inert = true;
					nav.setAttribute("data-closing", "");
					exitTimer = setTimeout(endExit, EXIT_DURATION);
				} else {
					hide(content);
				}
			}
		}

		openedByHover = next != null && byHover;
		if (next == null) {
			// Why: the next panel to open from a closed nav settles down from the bar, not from a side.
			for (const trigger of triggers()) {
				contentOf(trigger)?.removeAttribute("data-direction");
			}
			nav.removeAttribute("data-open");
			if (!listOpen()) {
				unlistenOnDocument();
			}
			return;
		}

		next.setAttribute("aria-expanded", "true");
		const content = contentOf(next);
		if (content != null) {
			content.removeAttribute("hidden");
			content.setAttribute("data-open", "");
		}
		// Why each closed panel gets its direction now: a panel slides in from the side
		// that its direction sets, so the side must be in its style before it opens.
		// Set at a switch, it would cost a forced style pass.
		// Why not inline: an inline panel opens down from its trigger, not from a side.
		const order = inline() ? [] : triggers();
		const openIndex = order.indexOf(next);
		order.forEach((trigger, index) => {
			const panel = index === openIndex ? null : contentOf(trigger);
			panel?.setAttribute("data-direction", index > openIndex ? "forward" : "backward");
		});
		if (current == null) {
			// Why the viewport takes the panel only after the fit: its first box would be the panel's
			// place before the fit, and it would move in from there, also from past the window.
			nav.removeAttribute("data-viewport");
			nav.setAttribute("data-open", "");
			listenOnDocument();
		}
		// Why after the root opens: a panel can size itself with `group-data-open/disclosure-nav:`.
		if (content != null) {
			fitDisclosureNavPanel(content);
		}
		// Why: in the mobile overlay, the list keeps its scroll offset, so a panel that closes above the
		// trigger lifts the trigger and the start of its new panel above the view. The new panel starts at the top.
		// Why the laid-out place and not the open panel: a trigger that remounted, or a CSS `order`, hides which panel was above.
		const list = inline() ? topList() : null;
		if (list != null) {
			const box = list.getBoundingClientRect();
			// Why a scale: the client rect holds an ancestor's transform, and the scroll offset does not.
			const scale = list.offsetHeight > 0 ? box.height / list.offsetHeight : 1;
			const above = (next.getBoundingClientRect().top - box.top) / scale - list.clientTop;
			if (above < 0) {
				// Why instant: the closed panel leaves at once with no motion, also under a smooth `scroll-behavior`.
				list.scrollBy({ top: above, behavior: "instant" });
			}
		}
		markViewport();
	};

	const close = () => show(null, { byHover: false });

	/** Gives the top-level list an id, and points the list trigger's `aria-controls` at it. */
	const wireList = (button: HTMLElement | null) => {
		const list = topList();
		if (button == null || list == null) {
			return null;
		}
		if (list.id === "") {
			listCount += 1;
			list.id = `disclosure-nav-list-${listCount}`;
		}
		button.setAttribute("aria-controls", list.id);
		return list;
	};

	/**
	 * Opens or closes the mobile overlay of the list. It holds the page scroll
	 * lock while open, and fills the screen under the nav.
	 */
	const showList = (open: boolean) => {
		const button = listTrigger();
		const list = wireList(button);
		// Why a close also without the button or the list: a header that drops one of them must free the page.
		if (!open || button == null || list == null) {
			// Why first: the open panel is in the list, and closes with it.
			close();
			button?.setAttribute("aria-expanded", "false");
			unlock();
			view?.removeEventListener("resize", placeList);
			unlistenOnDocument();
			return;
		}
		// Why the lock first: it measures the scrollbar of the closed page.
		if (lockedList == null) {
			lockedList = list;
			lockPageScroll({ owner: list, lock: true });
			listObserver?.observe(nav, { childList: true, subtree: true });
		}
		button.setAttribute("aria-expanded", "true");
		// Why the place last: the lock and an `aria-expanded:` style can move or resize the nav.
		// It is the tap's one layout read after a write, so the page lays out once.
		placeList();
		// Why on a resize: a turn of the phone moves the nav, and the overlay must follow it.
		view?.addEventListener("resize", placeList);
		listenOnDocument();
	};

	/** Closes the open panel, and the mobile overlay too. */
	const closeAll = () => (lockedList != null || listOpen() ? showList(false) : close());

	// Why one read: the overlay starts at the bottom and the left edge of the page, which only layout knows.
	function placeList() {
		const list = topList();
		if (list == null) {
			return;
		}
		const box = nav.getBoundingClientRect();
		list.style.setProperty("--disclosure-nav-list-top", `${box.bottom}px`);
		list.style.setProperty("--disclosure-nav-list-left", `${-box.left}px`);
	}

	/**
	 * Keeps the state and the focus right when the window crosses `lg`. Wider,
	 * the list leaves the overlay, so the page must scroll again. Narrower, the
	 * list collapses under the menu button.
	 */
	function onNarrowChange() {
		const button = listTrigger();
		if (button == null) {
			return;
		}
		const active = ownerDocument.activeElement;
		const current = openTrigger();
		if (narrow?.matches === false) {
			// Why: the panel closes with the overlay, and focus in it would drop to the page.
			if (active != null && current != null && contentOf(current)?.contains(active) === true) {
				current.focus();
			} else {
				keepFocus(active);
			}
			closeAll();
		} else if (!listOpen()) {
			keepFocus(active);
			close();
		}
	}

	/**
	 * Moves focus off a part that a crossing of `lg` hides, to the part that
	 * shows in its place: the menu button for a link of the collapsed list, and
	 * the first top-level item for the menu button. Returns whether it moved focus.
	 */
	function keepFocus(from: unknown): boolean {
		const button = listTrigger();
		if (button == null || !isNode(from)) {
			return false;
		}
		let to: HTMLElement | null | undefined = null;
		if (narrow?.matches === true) {
			if (!listOpen() && topList()?.contains(from) === true) {
				to = button;
			}
		} else if (from === button) {
			to = topLevelItems()[0];
		}
		to?.focus();
		return to != null;
	}

	function onEscape(event: KeyboardEvent) {
		// Why the composing check: an `Escape` that cancels an input method's text is not a dismissal.
		if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) {
			return;
		}
		// Why: a dialog, a popover, or a popup box in a panel takes its own `Escape`, and a closed panel would hide it.
		const layer = isElement(event.target)
			? event.target.closest("dialog, [popover], [data-mantle-popup], [data-mantle-modal-content]")
			: null;
		// Why the invoker too: a native popover can open with focus still on its button.
		const target = event.target;
		const invoked =
			isElement(target) && "popoverTargetElement" in target ? target.popoverTargetElement : null;
		if (
			(layer != null && nav.contains(layer)) ||
			(isElement(invoked) && invoked.matches(":popover-open"))
		) {
			return;
		}
		// Why the popup may be anywhere: an open picker in a panel, such as a combobox, takes its own
		// `Escape`, also when its list is in a portal.
		const owner = getExpandedPopupOwner(event.target);
		if (
			owner != null &&
			nav.contains(owner) &&
			getControlledPopup(owner)?.hasAttribute("data-open") === true
		) {
			return;
		}
		const current = openTrigger() ?? adoptOpenPanel();
		const active = ownerDocument.activeElement;
		if (current == null) {
			// Why a second press: the first one closes the panel, then this one closes the overlay.
			const button = listTrigger();
			if (button == null || !listOpen()) {
				return;
			}
			if (active != null && nav.contains(active)) {
				button.focus();
			}
			showList(false);
			event.preventDefault();
			return;
		}
		// Why focus moves from each part of the nav: the APG table sends it to the button of the closed panel.
		if (active != null && nav.contains(active)) {
			current.focus();
		}
		close();
		// Why: the press closed this panel, so a dialog around the nav stays open.
		event.preventDefault();
	}

	/**
	 * Marks the trigger of an open panel expanded again. Why: a trigger that
	 * remounts renders collapsed, and leaves its panel open with no owner.
	 */
	function adoptOpenPanel(): HTMLElement | undefined {
		const panel = Array.from(nav.querySelectorAll(`${CONTENT}[data-open]`)).find(owns);
		const trigger =
			panel == null ? undefined : triggers().find((item) => contentOf(item) === panel);
		trigger?.setAttribute("aria-expanded", "true");
		return trigger;
	}

	/** Handles an `Escape` whose target is outside the nav, such as with focus elsewhere and a panel a hover opened. */
	function onOutsideEscape(event: KeyboardEvent) {
		const target = event.target;
		// Why the dialog check: a dialog over the nav owns its own `Escape`.
		const dialog = isElement(target) ? target.closest("dialog") : null;
		// Why the other nav check: a nav with its own open panel or overlay takes the `Escape` pressed in it.
		const other = isElement(target) ? target.closest<HTMLElement>(ROOT) : null;
		const otherOpen =
			other != null &&
			(other.hasAttribute("data-open") ||
				other.querySelector(`${LIST_TRIGGER}[aria-expanded="true"]`) != null);
		if (!inside(target) && !(dialog != null && !dialog.contains(nav)) && !otherOpen) {
			onEscape(event);
		}
	}

	const onBeforeMatch = (event: Event) => {
		const panel = isElement(event.target) ? event.target.closest(CONTENT) : null;
		const trigger =
			panel == null ? undefined : triggers().find((candidate) => contentOf(candidate) === panel);
		if (trigger == null) {
			return;
		}
		// Why: on a small screen the panel sits in the collapsed list, which must open to show the match.
		if (narrow?.matches === true && listTrigger() != null && !listOpen()) {
			showList(true);
		}
		show(trigger, { byHover: false });
	};

	// Why on the document: focus that leaves a popup in a portal, which the nav owns, sends no `focusout` to the nav.
	// Why the check of where focus came from: focus that moves elsewhere on the page keeps a panel that a hover opened.
	function onDocumentFocusIn(event: FocusEvent) {
		if (inside(event.relatedTarget) && !inside(event.target)) {
			closeAll();
		}
	}

	function onDocumentPointerDown(event: PointerEvent) {
		pressOutside = event.button === 0 && isNode(event.target) && !inside(event.target);
	}

	function onDocumentPointerUp(event: PointerEvent) {
		if (pressOutside && isNode(event.target) && !inside(event.target)) {
			closeAll();
		}
		pressOutside = false;
	}

	// The click that the nav saw and the document did not see yet.
	let pendingClick: MouseEvent | null = null;

	// Why the click and the arrow keys listen on the document: the bubble phase
	// reaches it after React, so the consumer's `onClick` and `onKeyDown` run
	// first and can call `preventDefault()`.
	const onClick = (event: MouseEvent) => {
		if (pendingClick === event) {
			pendingClick = null;
		}
		runClick(event, event.composedPath());
	};

	// Why also on the nav: a part around the nav, such as `Popover.Content`, can
	// stop the click before the document. The nav then runs it after the dispatch.
	const onNavClick = (event: MouseEvent) => {
		pendingClick = event;
		// Why now: the path of an event is empty after its dispatch.
		const path = event.composedPath();
		setTimeout(() => {
			if (pendingClick === event) {
				pendingClick = null;
				runClick(event, path);
			}
		});
	};

	const runClick = (event: MouseEvent, eventPath: EventTarget[]) => {
		// Why the path of the event: a router link can swap the label that took the press before this runs.
		const path = eventPath.filter(isElement);
		const index = path.indexOf(nav);
		const inner = index === -1 ? path : path.slice(0, index);
		const link = inner.find((element) => element.matches("a[href]"));
		// Why no `defaultPrevented` check: a router link prevents its click and still navigates.
		// Why a modified press keeps the panel: it opens the link in a new tab or window.
		const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
		if (index === -1) {
			// Why: a link in a popup of a panel, such as a popover in a portal, also leaves the nav.
			if (link != null && !modified && inside(link)) {
				closeAll();
			}
			return;
		}
		// Why the nested check: a nav in a panel of this nav runs its own presses, but its links leave this nav too.
		if (inner.some((element) => element.matches(ROOT))) {
			if (link != null && !modified) {
				closeAll();
			}
			return;
		}
		const button = inner.find((element) => element.matches(LIST_TRIGGER));
		if (button != null) {
			if (!event.defaultPrevented) {
				showList(!listOpen());
			}
			return;
		}
		const trigger = inner.find((element) => element.matches(TRIGGER));
		if (trigger != null) {
			if (event.defaultPrevented) {
				return;
			}
			const expanded = trigger.getAttribute("aria-expanded") === "true";
			// Why a pointer press pins a panel that a hover opened: the mouse already shows it.
			// Enter and Space, a click with no `detail`, toggle it.
			const pinned = openedByHover && event.detail > 0;
			show(expanded && !pinned ? null : trigger, { byHover: false });
			return;
		}
		if (link != null && !modified) {
			closeAll();
		}
	};

	const onKeyDown = (event: KeyboardEvent) => {
		const target = event.target;
		if (
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			!isElement(target) ||
			!owns(target)
		) {
			return;
		}
		// Why: the APG table has `Space` follow a link, as `Enter` does. Shift and `Space` scroll the page up.
		if (event.key === " " && !event.shiftKey && target.matches("a[href]")) {
			event.preventDefault();
			target.click();
			return;
		}
		const move = focusMoveForKey(event.key);
		if (move == null) {
			return;
		}
		const current = openTrigger();

		const items = topLevelItems();
		const index = items.indexOf(target);
		if (index !== -1) {
			event.preventDefault();
			const content = target === current ? contentOf(current) : null;
			// Why Right too: the APG table moves Down and Right from an open button to its first link.
			if ((event.key === "ArrowDown" || event.key === "ArrowRight") && content != null) {
				panelLinks(content)[0]?.focus();
				return;
			}
			items[moveIndex({ index, length: items.length, move })]?.focus();
			return;
		}

		const content = current == null ? null : contentOf(current);
		if (content == null || !content.contains(target) || !target.matches("a[href]")) {
			return;
		}
		event.preventDefault();
		const links = panelLinks(content);
		links[moveIndex({ index: links.indexOf(target), length: links.length, move })]?.focus();
	};

	const onFocusIn = (event: FocusEvent) => {
		const current = openTrigger();
		// Why: focus in the panel means the keyboard uses it, so the mouse leaving must not close it.
		if (
			current != null &&
			isNode(event.target) &&
			contentOf(current)?.contains(event.target) === true
		) {
			openedByHover = false;
			clearTimeout(closeTimer);
		}
	};

	const onFocusOut = (event: FocusEvent) => {
		const next = event.relatedTarget;
		// Why the press check: a press on a part of the nav that takes no focus,
		// such as a trigger in Safari, moves focus to nothing.
		if (inside(next) || (next == null && pressInside)) {
			return;
		}
		// Why: a window that crosses `lg` can hide the focused part, and the browser
		// can drop its focus before `onNarrowChange` runs.
		if (next == null && keepFocus(event.target)) {
			return;
		}
		closeAll();
	};

	const onPointerDown = (event: PointerEvent) => {
		pressInside = event.button === 0;
	};

	const onPointerUp = () => {
		pressInside = false;
	};

	const onPointerOver = (event: PointerEvent) => {
		if (event.pointerType !== "mouse" || !isElement(event.target)) {
			return;
		}
		clearTimeout(closeTimer);
		const trigger = event.target.closest<HTMLElement>(TRIGGER);
		// Why no style read here: a read forces a style and layout pass on each move of the mouse.
		// Why no hover inline: a panel that opens in the flow would move the links under the mouse.
		// Why the move check: a move inside the trigger, such as onto its caret as it turns, is no new hover.
		const from = event.relatedTarget;
		if (
			trigger == null ||
			!owns(trigger) ||
			trigger.matches(":disabled") ||
			inline() ||
			(isNode(from) && trigger.contains(from))
		) {
			return;
		}
		const current = openTrigger();
		if (current === trigger) {
			return;
		}
		// Why: a hover must not hide the panel that holds the keyboard focus, also in a popup of the panel.
		const panel = current == null ? null : contentOf(current);
		if (panel != null && holds(panel, ownerDocument.activeElement)) {
			return;
		}
		clearTimeout(openTimer);
		if (current != null) {
			show(trigger, { byHover: true });
			return;
		}
		openTimer = setTimeout(() => {
			if (!trigger.matches(":disabled")) {
				show(trigger, { byHover: true });
			}
		}, OPEN_DELAY);
	};

	const onPointerOut = (event: PointerEvent) => {
		if (event.pointerType !== "mouse") {
			return;
		}
		const next = event.relatedTarget;
		const leftTrigger = isElement(event.target) ? event.target.closest(TRIGGER) : null;
		if (leftTrigger != null && !(isNode(next) && leftTrigger.contains(next))) {
			clearTimeout(openTimer);
		}
		if (isNode(next) && nav.contains(next)) {
			return;
		}
		if (openedByHover) {
			closeTimer = setTimeout(close, CLOSE_DELAY);
		}
	};

	markViewport();
	// Why: a new ref on the nav reconnects the behavior while a panel is open or fading out.
	endExit();
	if (openTrigger() != null) {
		listenOnDocument();
	}
	// Why: a hover panel whose mouse left before a new ref loses its close timer, so it gets a new one.
	if (openedByHover && !nav.matches(":hover")) {
		closeTimer = setTimeout(close, CLOSE_DELAY);
	}
	// Why the width check: an overlay that was open before a new ref locks the page again, but not past `lg`.
	if (listOpen()) {
		showList(narrow?.matches !== false);
	} else {
		wireList(listTrigger());
	}
	narrow?.addEventListener("change", onNarrowChange);
	nav.addEventListener("beforematch", onBeforeMatch, true);
	nav.addEventListener("click", onNavClick);
	ownerDocument.addEventListener("click", onClick);
	ownerDocument.addEventListener("keydown", onKeyDown);
	// Why `Escape` also on the nav: there it runs before the document listener
	// of a dialog around the nav, so the press closes only the panel.
	nav.addEventListener("keydown", onEscape);
	nav.addEventListener("focusin", onFocusIn);
	nav.addEventListener("focusout", onFocusOut);
	nav.addEventListener("pointerdown", onPointerDown);
	nav.addEventListener("pointerup", onPointerUp);
	nav.addEventListener("pointerover", onPointerOver);
	nav.addEventListener("pointerout", onPointerOut);

	return () => {
		clearTimers();
		clearTimeout(exitTimer);
		pendingClick = null;
		nav.removeEventListener("beforematch", onBeforeMatch, true);
		nav.removeEventListener("click", onNavClick);
		ownerDocument.removeEventListener("click", onClick);
		ownerDocument.removeEventListener("keydown", onKeyDown);
		nav.removeEventListener("keydown", onEscape);
		nav.removeEventListener("focusin", onFocusIn);
		nav.removeEventListener("focusout", onFocusOut);
		nav.removeEventListener("pointerdown", onPointerDown);
		nav.removeEventListener("pointerup", onPointerUp);
		nav.removeEventListener("pointerover", onPointerOver);
		nav.removeEventListener("pointerout", onPointerOut);
		narrow?.removeEventListener("change", onNarrowChange);
		view?.removeEventListener("resize", placeList);
		unlistenOnDocument();
		unlock();
		if (openedByHover) {
			hoverOpened.add(nav);
		} else {
			hoverOpened.delete(nav);
		}
	};
}

export {
	//,
	connectDisclosureNav,
	fitDisclosureNavPanel,
	observeDisclosureNavPanel,
	focusMoveForKey,
	moveIndex,
};
