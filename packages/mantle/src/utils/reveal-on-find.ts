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
 * Makes the boolean `hidden` that React writes `"until-found"` before paint.
 * Why a layout effect: React writes `hidden=""` in its commit, and a paint of
 * that state would skip find in page.
 */
function useHiddenUntilFound(ref: RefObject<HTMLElement | null>, { hidden }: { hidden: boolean }) {
	useIsomorphicLayoutEffect(() => {
		const node = ref.current;
		if (hidden && node != null && node.getAttribute("hidden") === "") {
			node.setAttribute("hidden", "until-found");
		}
	}, [hidden]);
}

/**
 * Opens closed `hidden="until-found"` content that find in page or a fragment
 * link reveals, and returns a cleanup function.
 *
 * - On `beforematch`, it calls `open` in `flushSync` with transitions off, in
 *   a microtask, so the content is at its full size when the browser scrolls to
 *   the match and paints its highlight.
 * - When `isOpen` is still `false` after that, such as when a controlled root
 *   keeps the content closed, it hides the content again two frames after the
 *   browser removes `hidden`. Why two frames: a root that opens in a
 *   transition commits after `flushSync` returns.
 * - When the browser removed `hidden` before hydration, it opens the content
 *   at once.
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
	let removal: MutationObserver | undefined;
	let frame = 0;
	/** Whether a `beforematch` reveal waits in a microtask. */
	let matched = false;
	let disposed = false;
	const stopCheck = () => {
		removal?.disconnect();
		removal = undefined;
		cancelAnimationFrame(frame);
	};
	// Why `settle`: the content never opened, so it must not run a close transition.
	const hideIfClosed = () => {
		frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				if (!isOpen() && !node.hasAttribute("hidden")) {
					settle(node, () => {
						node.setAttribute("hidden", "until-found");
					});
				}
			});
		});
	};

	const reveal = () => {
		stopCheck();
		if (isOpen()) {
			return;
		}
		settle(node, () => {
			flushSync(open);
		});
		if (isOpen()) {
			return;
		}
		// Why after the removal: the browser removes `hidden` after this event.
		if (!node.hasAttribute("hidden")) {
			hideIfClosed();
			return;
		}
		removal = new MutationObserver(() => {
			if (!node.hasAttribute("hidden")) {
				removal?.disconnect();
				removal = undefined;
				hideIfClosed();
			}
		});
		removal.observe(node, { attributeFilter: ["hidden"] });
	};

	// Why a microtask: a fragment link set in a React effect fires `beforematch`
	// while React commits, where `flushSync` cannot render. A microtask still
	// runs before the browser scrolls to the match and paints.
	const onBeforeMatch = () => {
		matched = true;
		queueMicrotask(() => {
			matched = false;
			// Why: a ref that attaches again checks the content at its own mount.
			if (!disposed) {
				reveal();
			}
		});
	};
	node.addEventListener("beforematch", onBeforeMatch);
	// Why a microtask: React does not flush a render from inside a commit.
	queueMicrotask(() => {
		// Why `matched`: a fragment link fires `beforematch` and removes `hidden` in
		// one task, so this check can run before that reveal.
		if (!disposed && !matched && node.isConnected && !node.hasAttribute("hidden") && !isOpen()) {
			reveal();
		}
	});
	return () => {
		disposed = true;
		stopCheck();
		node.removeEventListener("beforematch", onBeforeMatch);
	};
}

export {
	//,
	hiddenUntilFoundProps,
	revealOnFind,
	useHiddenUntilFound,
};
