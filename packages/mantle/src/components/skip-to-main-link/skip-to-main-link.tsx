import type { ComponentProps } from "react";
import { Anchor } from "../anchor/anchor.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { skipToMain, withSkipToMain } from "./skip-to-main.js";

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
 * focus went. It still renders a plain anchor with `href="#${targetId}"`
 * to preserve link semantics, support copy-link / no-JavaScript fallback
 * behavior, and avoid any router dependency in React Router, Next.js, or plain
 * HTML.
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
	return (
		<Anchor
			{...props}
			data-slot={joinDataSlot(dataSlot, "skip-to-main-link")}
			href={`#${targetId}`}
			// Why a reference: the handler lives in a client module, so a server component can render the link.
			onClick={onClick === undefined ? skipToMain : withSkipToMain(onClick)}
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
