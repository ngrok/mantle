import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { canUseDOM } from "../components/browser-only/can-use-dom.js";
import { useIsomorphicLayoutEffect } from "../hooks/use-isomorphic-layout-effect.js";
import { settle } from "./settle.js";

/**
 * The `hidden` props of closed content. A server without a DOM writes
 * `hidden="until-found"`, so find in page and a fragment link reach the text
 * before hydration. The browser renders a boolean `hidden`, and
 * `useHiddenUntilFound` makes it `"until-found"` before paint.
 *
 * Why uppercase on the server: React 19.3 renders `hidden` as a boolean, and
 * passes an unknown name through, which HTML lowercases. React warns about it
 * once in a development server. Why a boolean in the browser: hydration
 * accepts any server value for it, so the browser logs no warning.
 *
 * @example
 * ```tsx
 * <div {...hiddenUntilFoundProps({ hidden: !open })} />
 * ```
 */
function hiddenUntilFoundProps({ hidden }: { hidden: boolean }) {
	return hidden && !canUseDOM() ? { HIDDEN: "until-found" } : { hidden };
}

/**
 * Makes the boolean `hidden` that React writes `"until-found"` before paint,
 * and makes `"until-found"` a boolean again when `hidden` is `false` but the
 * content stays hidden, such as a tab panel whose `hiddenUntilFound` turns off.
 * Why a layout effect: React writes `hidden=""` in its commit, and a paint of
 * that state would skip find in page. Why on each commit: an `asChild` part
 * can get a new element with the same props. One attribute read is the cost.
 */
function useHiddenUntilFound(ref: RefObject<HTMLElement | null>, { hidden }: { hidden: boolean }) {
	useIsomorphicLayoutEffect(() => {
		const node = ref.current;
		const value = node?.getAttribute("hidden");
		if (hidden && value === "") {
			node?.setAttribute("hidden", "until-found");
		} else if (!hidden && value === "until-found") {
			node?.setAttribute("hidden", "");
		}
	});
}

/** The state of one node, kept across the ref callbacks that attach it again. */
type Reveal = {
	isOpen: () => boolean;
	open: () => void;
	/** The ref callbacks that hold the node. `0` after the last cleanup. */
	owners: number;
	/** Whether a `beforematch` reveal waits in a microtask. */
	matched: boolean;
	removal: MutationObserver | undefined;
	frame: number;
	/** Whether `inert` was set by this module, and must be cleared by it. */
	inert: boolean;
	onBeforeMatch: () => void;
};

const reveals = new WeakMap<HTMLElement, Reveal>();

/**
 * Opens closed `hidden="until-found"` content that find in page or a fragment
 * link reveals, and returns a cleanup function.
 *
 * - On `beforematch`, it calls `open` in `flushSync` with transitions off, in
 *   a microtask, so the content is at its full size when the browser scrolls to
 *   the match and paints its highlight.
 * - When `isOpen` is still `false` after that, such as when a controlled root
 *   keeps the content closed, it makes the content `inert`, and hides it again
 *   two frames after the browser removes `hidden`. Why two frames: a root that
 *   opens in a transition commits after `flushSync` returns. Why `inert`: in
 *   those frames, a fragment link must not move focus into closed content.
 * - When the browser removed `hidden` before hydration, it opens the content
 *   at the first mount of the node.
 *
 * Why the state is kept for each node: a ref callback that is new on each
 * render detaches and attaches the node in one commit, and must not lose a
 * check in progress or run the mount check again.
 *
 * Why `beforematch` and not an observer of `hidden`: the browser removes
 * `hidden` after the next animation frame, and scrolls to the match before an
 * observer could open the content.
 *
 * @example
 * ```ts
 * const ref = (node: HTMLElement | null) =>
 * 	node == null ? undefined : revealOnFind(node, { isOpen: () => node.hasAttribute("data-open"), open });
 * ```
 */
function revealOnFind(
	node: HTMLElement,
	{ isOpen, open }: { isOpen: () => boolean; open: () => void },
): () => void {
	let reveal = reveals.get(node);
	const mounted = reveal != null;
	if (reveal == null) {
		const state: Reveal = {
			isOpen,
			open,
			owners: 0,
			matched: false,
			removal: undefined,
			frame: 0,
			inert: false,
			// Why a microtask: a fragment link set in a React effect fires `beforematch`
			// while React commits, where `flushSync` cannot render. A microtask still
			// runs before the browser scrolls to the match and paints.
			onBeforeMatch: () => {
				// Why also a nested match: after a fragment link click, the browser runs
				// the nested reveal's microtask before this node's own event, and that
				// event can then not come. Why the checks: they ask the owner once for
				// both events, also when it refuses.
				if (state.matched || state.removal != null || state.frame !== 0) {
					return;
				}
				state.matched = true;
				queueMicrotask(() => {
					state.matched = false;
					openNode(node, state);
				});
			},
		};
		reveal = state;
		reveals.set(node, state);
	}
	reveal.isOpen = isOpen;
	reveal.open = open;
	reveal.owners += 1;
	if (reveal.owners === 1) {
		node.addEventListener("beforematch", reveal.onBeforeMatch);
	}
	if (!mounted) {
		const state = reveal;
		// Why a microtask: React does not flush a render from inside a commit.
		queueMicrotask(() => {
			// Why `matched`: a fragment link fires `beforematch` and removes `hidden` in
			// one task, so this check can run before that reveal.
			if (!state.matched && node.isConnected && !node.hasAttribute("hidden") && !state.isOpen()) {
				openNode(node, state);
				// Why: the browser scrolled to a fragment target while the closed
				// content clipped it, so the target can be far from the viewport now.
				if (state.isOpen()) {
					node.querySelector(":target")?.scrollIntoView({ block: "nearest" });
				}
			}
		});
	}
	const state = reveal;
	let released = false;
	return () => {
		if (released) {
			return;
		}
		released = true;
		state.owners -= 1;
		if (state.owners === 0) {
			node.removeEventListener("beforematch", state.onBeforeMatch);
			// Why a microtask: a new ref callback attaches the node again in this commit.
			queueMicrotask(() => {
				if (state.owners === 0) {
					stopCheck(node, state);
				}
			});
		}
	};
}

function stopCheck(node: HTMLElement, state: Reveal) {
	state.removal?.disconnect();
	state.removal = undefined;
	if (state.frame !== 0) {
		cancelAnimationFrame(state.frame);
		state.frame = 0;
	}
	if (state.inert) {
		state.inert = false;
		node.inert = false;
	}
}

function openNode(node: HTMLElement, state: Reveal) {
	if (state.owners === 0 || state.isOpen()) {
		return;
	}
	stopCheck(node, state);
	try {
		settle(node, () => {
			flushSync(state.open);
		});
	} finally {
		// Why in `finally`: an `open` that throws must not leave the content shown.
		if (state.owners > 0 && !state.isOpen()) {
			checkRefusal(node, state);
		}
	}
}

/** Hides content that stayed closed again, after the browser shows it. */
function checkRefusal(node: HTMLElement, state: Reveal) {
	if (!node.inert) {
		state.inert = true;
		node.inert = true;
	}
	// Why `settle`: the content never opened, so it must not run a close transition.
	const hideIfClosed = () => {
		state.frame = requestAnimationFrame(() => {
			state.frame = requestAnimationFrame(() => {
				state.frame = 0;
				if (!state.isOpen() && !node.hasAttribute("hidden")) {
					settle(node, () => {
						node.setAttribute("hidden", "until-found");
					});
				}
				stopCheck(node, state);
			});
		});
	};
	// Why after the removal: the browser removes `hidden` after this event.
	if (!node.hasAttribute("hidden")) {
		hideIfClosed();
		return;
	}
	state.removal = new MutationObserver(() => {
		if (!node.hasAttribute("hidden")) {
			state.removal?.disconnect();
			state.removal = undefined;
			hideIfClosed();
		}
	});
	state.removal.observe(node, { attributeFilter: ["hidden"] });
}

export {
	//,
	hiddenUntilFoundProps,
	revealOnFind,
	useHiddenUntilFound,
};
