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

/** The widths where a `DisclosureNav.ListTrigger` shows. It matches the `max-lg:` variant. */
const NARROW = "(width < 64rem)";

/** Counts the mobile lists that got an id, so each id is unique in the page. */
let listCount = 0;

/** How long a mouse rests on a closed trigger before its panel opens, in milliseconds. */
const OPEN_DELAY = 100;
/** How long a panel that a hover opened stays after the mouse leaves the nav, in milliseconds. */
const CLOSE_DELAY = 300;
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
 * Whether an element shows, so a focus move skips the items that a breakpoint
 * hides. Without `checkVisibility` (jsdom), each element counts as shown.
 */
function isShown(element: Element): boolean {
	return typeof element.checkVisibility !== "function" || element.checkVisibility();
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
 *   and between the links of the open panel. `ArrowDown` on the trigger of an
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
	let openedByHover = false;
	// Whether a primary press started in the nav, so the focus move it causes does not close the panel.
	let pressInside = false;
	// Whether a primary press started outside the nav, so its end closes the open panel.
	let pressOutside = false;
	// The mobile list that holds the page scroll lock, if any.
	let lockedList: HTMLElement | null = null;
	const narrow =
		typeof ownerDocument.defaultView?.matchMedia === "function"
			? ownerDocument.defaultView.matchMedia(NARROW)
			: null;

	const owns = (element: Element) => element.closest(ROOT) === nav;
	const triggers = () => Array.from(nav.querySelectorAll<HTMLElement>(TRIGGER)).filter(owns);
	const openTrigger = () =>
		triggers().find((trigger) => trigger.getAttribute("aria-expanded") === "true");
	const contentOf = (trigger: Element) => {
		const id = trigger.getAttribute("aria-controls");
		return id == null ? null : ownerDocument.getElementById(id);
	};
	const topLevelItems = () =>
		Array.from(nav.querySelectorAll<HTMLElement>(`${TRIGGER}, ${LINK}`)).filter(
			(item) =>
				owns(item) && item.closest(CONTENT) == null && !item.matches(":disabled") && isShown(item),
		);

	const listTrigger = () =>
		Array.from(nav.querySelectorAll<HTMLElement>(LIST_TRIGGER)).find(owns) ?? null;
	const topList = () =>
		Array.from(nav.querySelectorAll<HTMLElement>(LIST)).find(
			(list) => owns(list) && list.closest(CONTENT) == null,
		) ?? null;
	const listOpen = () => listTrigger()?.getAttribute("aria-expanded") === "true";
	// Whether the panels open inline, in the mobile overlay of the list.
	const inline = () => narrow?.matches === true && listTrigger() != null;

	const untilFound = supportsBeforeMatch() ? "until-found" : "";
	const hide = (content: HTMLElement) => content.setAttribute("hidden", untilFound);

	// Why on each open and not once: a `DisclosureNav.Viewport` can mount or unmount after the nav.
	const markViewport = () =>
		nav.toggleAttribute("data-viewport", nav.querySelector(VIEWPORT) != null);
	const listenOnDocument = () => {
		// Why on the document: `Escape` dismisses a panel that a hover opened
		// while focus is elsewhere (WCAG 1.4.13), and an outside press closes it.
		ownerDocument.addEventListener("keydown", onEscape);
		ownerDocument.addEventListener("pointerdown", onDocumentPointerDown, true);
		ownerDocument.addEventListener("pointerup", onDocumentPointerUp, true);
	};
	const unlistenOnDocument = () => {
		ownerDocument.removeEventListener("keydown", onEscape);
		ownerDocument.removeEventListener("pointerdown", onDocumentPointerDown, true);
		ownerDocument.removeEventListener("pointerup", onDocumentPointerUp, true);
	};
	const unlock = () => {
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
		if (current === next) {
			// A press or a key on a panel that a hover opened keeps it open.
			openedByHover = openedByHover && byHover;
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
			markViewport();
			nav.setAttribute("data-open", "");
			listenOnDocument();
		}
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
		if (button == null || list == null) {
			return;
		}
		if (!open) {
			// Why first: the open panel is in the list, and closes with it.
			close();
			button.setAttribute("aria-expanded", "false");
			unlock();
			narrow?.removeEventListener("change", onNarrowChange);
			unlistenOnDocument();
			return;
		}
		button.setAttribute("aria-expanded", "true");
		if (lockedList == null) {
			lockedList = list;
			lockPageScroll({ owner: list, lock: true });
		}
		// Why one read here: the overlay starts at the bottom of the nav, which only layout knows.
		const box = nav.getBoundingClientRect();
		list.style.setProperty("--disclosure-nav-list-top", `${box.bottom}px`);
		list.style.setProperty("--disclosure-nav-list-left", `${-box.left}px`);
		narrow?.addEventListener("change", onNarrowChange);
		listenOnDocument();
	};

	/** Closes the open panel, and the mobile overlay too. */
	const closeAll = () => (listOpen() ? showList(false) : close());

	// Why: the list leaves the overlay at `lg`, so the page must scroll again.
	function onNarrowChange() {
		if (narrow?.matches === false) {
			showList(false);
		}
	}

	function onEscape(event: KeyboardEvent) {
		if (event.key !== "Escape" || event.defaultPrevented) {
			return;
		}
		const current = openTrigger();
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
		if (active != null && contentOf(current)?.contains(active) === true) {
			current.focus();
		}
		close();
		// Why: the press closed this panel, so a dialog around the nav stays open.
		event.preventDefault();
	}

	const onBeforeMatch = (event: Event) => {
		const panel = event.target instanceof Element ? event.target.closest(CONTENT) : null;
		const trigger =
			panel == null ? undefined : triggers().find((candidate) => contentOf(candidate) === panel);
		if (trigger != null) {
			show(trigger, { byHover: false });
		}
	};

	function onDocumentPointerDown(event: PointerEvent) {
		pressOutside =
			event.button === 0 && event.target instanceof Node && !nav.contains(event.target);
	}

	function onDocumentPointerUp(event: PointerEvent) {
		if (pressOutside && event.target instanceof Node && !nav.contains(event.target)) {
			closeAll();
		}
		pressOutside = false;
	}

	// Why the click and the arrow keys listen on the document: the bubble phase
	// reaches it after React, so the consumer's `onClick` and `onKeyDown` run
	// first and can call `preventDefault()`.
	const onClick = (event: MouseEvent) => {
		if (!(event.target instanceof Element) || !nav.contains(event.target)) {
			return;
		}
		const button = event.target.closest<HTMLElement>(LIST_TRIGGER);
		if (button != null && owns(button)) {
			if (!event.defaultPrevented) {
				showList(!listOpen());
			}
			return;
		}
		const trigger = event.target.closest<HTMLElement>(TRIGGER);
		if (trigger != null && owns(trigger)) {
			if (event.defaultPrevented) {
				return;
			}
			const expanded = trigger.getAttribute("aria-expanded") === "true";
			show(expanded && !openedByHover ? null : trigger, { byHover: false });
			return;
		}
		const link = event.target.closest("a[href]");
		// Why no `defaultPrevented` check: a router link prevents its click and still navigates.
		// Why a modified press keeps the panel: it opens the link in a new tab or window.
		const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
		if (link != null && owns(link) && !modified) {
			closeAll();
		}
	};

	const onKeyDown = (event: KeyboardEvent) => {
		const move = focusMoveForKey(event.key);
		if (
			move == null ||
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			!(event.target instanceof HTMLElement) ||
			!nav.contains(event.target)
		) {
			return;
		}
		const target = event.target;
		const current = openTrigger();

		const items = topLevelItems();
		const index = items.indexOf(target);
		if (index !== -1) {
			event.preventDefault();
			const content = target === current ? contentOf(current) : null;
			if (event.key === "ArrowDown" && content != null) {
				Array.from(content.querySelectorAll<HTMLElement>("a[href]")).find(isShown)?.focus();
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
		const links = Array.from(content.querySelectorAll<HTMLElement>("a[href]")).filter(isShown);
		links[moveIndex({ index: links.indexOf(target), length: links.length, move })]?.focus();
	};

	const onFocusIn = (event: FocusEvent) => {
		const current = openTrigger();
		// Why: focus in the panel means the keyboard uses it, so the mouse leaving must not close it.
		if (
			current != null &&
			event.target instanceof Node &&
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
		if ((next instanceof Node && nav.contains(next)) || (next == null && pressInside)) {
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
		if (event.pointerType !== "mouse" || !(event.target instanceof Element)) {
			return;
		}
		clearTimeout(closeTimer);
		const trigger = event.target.closest<HTMLElement>(TRIGGER);
		// Why no style read here: a read forces a style and layout pass on each move of the mouse.
		// Why no hover inline: a panel that opens in the flow would move the links under the mouse.
		if (trigger == null || !owns(trigger) || trigger.matches(":disabled") || inline()) {
			return;
		}
		const current = openTrigger();
		if (current === trigger) {
			return;
		}
		clearTimeout(openTimer);
		if (current != null) {
			show(trigger, { byHover: true });
			return;
		}
		openTimer = setTimeout(() => show(trigger, { byHover: true }), OPEN_DELAY);
	};

	const onPointerOut = (event: PointerEvent) => {
		if (event.pointerType !== "mouse") {
			return;
		}
		const next = event.relatedTarget;
		const leftTrigger = event.target instanceof Element ? event.target.closest(TRIGGER) : null;
		if (leftTrigger != null && !(next instanceof Node && leftTrigger.contains(next))) {
			clearTimeout(openTimer);
		}
		if (next instanceof Node && nav.contains(next)) {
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
	// Why: an overlay that was open before a new ref locks the page again.
	if (listOpen()) {
		showList(true);
	} else {
		wireList(listTrigger());
	}
	for (const content of nav.querySelectorAll<HTMLElement>(`${CONTENT}[hidden]`)) {
		if (owns(content)) {
			hide(content);
		}
	}
	nav.addEventListener("beforematch", onBeforeMatch, true);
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
		nav.removeEventListener("beforematch", onBeforeMatch, true);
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
		unlistenOnDocument();
		unlock();
	};
}

export {
	//,
	connectDisclosureNav,
	focusMoveForKey,
	moveIndex,
};
