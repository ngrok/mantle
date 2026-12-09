"use client";

import type { ComponentProps } from "react";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import { Anchor } from "../anchor/anchor.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

type SkipToMainLinkProps = Omit<ComponentProps<"a">, "href"> &
	WithDataSlot & {
		/**
		 * The id of the target element to focus when the link is activated.
		 * Must match the `id` on the `<Main>` (or any focusable landmark) you
		 * want keyboard users to be sent to.
		 *
		 * @default "main"
		 */
		targetId?: string;
	};

/**
 * A visually-hidden-until-focused "skip link" that lets keyboard users jump
 * past repeated navigation and land directly on the page's main content
 * landmark. When activated, it updates the URL hash and focuses the element
 * identified by `targetId` (defaulting to `"main"`). The focus call scrolls a
 * target that sits off screen into view, so a sighted keyboard user sees where
 * focus went. After hydration, the hash update replaces the current history
 * entry. Before hydration, or on a page where React never starts, the browser
 * follows the link itself: it focuses and scrolls to the target and adds one
 * history entry. A consumer `onClick` keeps the built-in handler from the
 * first render, and the consumer handler runs after it. It still renders a
 * plain anchor with `href="#${targetId}"` to preserve link semantics, support
 * copy-link / no-JavaScript fallback behavior, and avoid any router dependency
 * in React Router, Next.js, or plain HTML.
 *
 * Pair with the `<Main>` component (or any element with a matching `id`
 * and `tabIndex={-1}`) so it can receive focus.
 *
 * @useWhen Let keyboard users jump past repeated navigation to the main content of the page.
 *
 * @siblings
 * - `Main`: the page needs the focusable `<main>` landmark that the link targets.
 * - `VisuallyHidden`: the hidden content is text for screen readers, not a link.
 *
 * @do Render it as the first child of the document or of the layout root, before the navigation it
 * skips.
 * @do Pair it with `Main`. The default `targetId` is `"main"`, the `id` that `Main` renders.
 * @do Set `targetId` to the `id` of another focusable landmark, which needs `tabIndex={-1}`.
 * @dont Write a plain `<a href="#main">` with your own `sr-only` and focus classes, as most guides
 * teach. `SkipToMainLink` hides until focus and moves focus to the target. After hydration, it also
 * replaces the history entry instead of adding one.
 * @dont Pass `href`, or wrap a router `Link`. The link derives `href` from `targetId`, and it needs no
 * router.
 *
 * @see https://mantle.ngrok.com/components/primitives/skip-to-main-link
 *
 * @example
 * ```tsx
 * <SkipToMainLink />
 * <Header />
 * <Main>
 *   <h1>Page title</h1>
 * </Main>
 * ```
 */
const SkipToMainLink = ({
	children = "Skip to main content",
	className,
	"data-slot": dataSlot,
	onClick,
	targetId = "main",
	...props
}: SkipToMainLinkProps) => {
	// Why only once hydrated, or with a consumer `onClick`: a server-first
	// framework, such as ebi, starts React on a page whose server render holds an
	// event handler. Before hydration the native link already reaches the target.
	// A consumer `onClick` adds a handler anyway, so the skip then runs before it,
	// and its `preventDefault` cannot block the skip.
	const isHydrated = useIsHydrated();
	return (
		<Anchor
			{...props}
			data-slot={joinDataSlot(dataSlot, "skip-to-main-link")}
			href={`#${targetId}`}
			onClick={
				isHydrated || onClick != null
					? (event) => {
							event.preventDefault();
							window.history.replaceState(null, "", `#${targetId}`);
							document.getElementById(targetId)?.focus();
							onClick?.(event);
						}
					: undefined
			}
			className={cx(
				"not-focus:sr-only bg-card fixed top-2 left-2 z-max px-4 py-2 shadow-lg",
				className,
			)}
		>
			{children}
		</Anchor>
	);
};
export {
	//,
	SkipToMainLink,
};
