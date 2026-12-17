"use client";

import {
	type ComponentProps,
	createContext,
	type MouseEvent,
	type UIEvent,
	useContext,
	useId,
	useMemo,
	useState,
} from "react";
import { flushSync } from "react-dom";
import invariant from "tiny-invariant";
import type { WithAsChild } from "../../types/as-child.js";
import { $cssProperties } from "../../types/css-properties.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot, type WithDataSlot } from "../../utils/data-slot.js";
import { canUseDOM } from "../browser-only/can-use-dom.js";
import { Slot } from "../slot/index.js";

type ClampedTextContextValue = {
	open: boolean;
	setOpen: (open: boolean) => void;
	/** The `id` of `ClampedText.Text`, which `ClampedText.Trigger` names in `aria-controls`. */
	textId: string;
};

const ClampedTextContext = createContext<ClampedTextContextValue | null>(null);

function useClampedTextContext(part: string): ClampedTextContextValue {
	const context = useContext(ClampedTextContext);
	invariant(context, `\`${part}\` must be rendered within \`ClampedText.Root\`.`);
	return context;
}

/**
 * Whether the browser has scroll-driven animations, which `mantle.css` uses to
 * find the overflow with no script. Client only.
 */
function supportsScrollTimeline(): boolean {
	// Why `in`: jsdom has no `CSS`.
	return canUseDOM() && "CSS" in window && CSS.supports("animation-timeline", "scroll()");
}

/**
 * One observer for every instance, in browsers without scroll timelines only.
 *
 * Why the reads in the callback: it runs after layout and before paint, so a
 * read lays out nothing and the trigger never lags a frame.
 */
let overflowObserver: ResizeObserver | undefined;

function observeOverflow(text: HTMLElement) {
	overflowObserver ??= new ResizeObserver((entries) => {
		for (const { target } of entries) {
			// Why: open text shows each line, so it reads as fitting.
			if (target.hasAttribute("data-open")) {
				continue;
			}
			target
				.closest("[data-slot~='clamped-text']")
				?.toggleAttribute("data-overflowing", target.scrollHeight > target.clientHeight + 1);
		}
	});
	overflowObserver.observe(text);
	return () => {
		overflowObserver?.unobserve(text);
	};
}

/**
 * The ref of `ClampedText.Text`. A module function, so React attaches it once
 * for each mount.
 */
function overflowRef(node: HTMLElement | null) {
	// Why the `ResizeObserver` check: jsdom has none, and the trigger then stays.
	if (node == null || supportsScrollTimeline() || !("ResizeObserver" in window)) {
		return;
	}
	return observeOverflow(node);
}

/** The pending timer that ends each root's close. */
const closeTimers = new WeakMap<Element, number>();

/**
 * Marks a root with `data-closing` until its close ends, so the trigger stays.
 *
 * Why: the box starts its close at full height, so the text does not overflow
 * for a frame, and CSS would hide the trigger that has focus. Why a timer and
 * not `transitionend`: reduced motion runs no transition, and an interrupted
 * one fires no event.
 */
function markClosing(root: Element | null) {
	if (root == null) {
		return;
	}
	window.clearTimeout(closeTimers.get(root));
	root.setAttribute("data-closing", "");
	closeTimers.set(
		root,
		window.setTimeout(() => {
			root.removeAttribute("data-closing");
		}, 250),
	);
}

/**
 * Props for `ClampedText.Root`.
 */
type ClampedTextRootProps = ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * How many lines of text show while the text is closed. Must be a positive
		 * integer. Sets `--clamped-text-lines` on the root.
		 *
		 * @default 3
		 */
		lines?: number;
	};

/**
 * The outermost part of `ClampedText`. It owns the open state and sets the line
 * count. Text that fits in `lines` lines shows whole, and the trigger does not
 * render.
 *
 * | CSS Variable           | Default | Description                                               |
 * | ---------------------- | ------- | --------------------------------------------------------- |
 * | `--clamped-text-lines` | `3`     | The lines that show while closed. The `lines` prop sets it. |
 *
 * | Data Attribute     | Value                         | Description                                                                                       |
 * | ------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------- |
 * | `data-slot`        | `"clamped-text"`            | The part.                                                                                         |
 * | `data-open`        | present while open            | Presence-only. Style children with `group-data-open:`.                                            |
 * | `data-closing`     | present while the text closes | Presence-only. Keeps the trigger shown until the close ends.                                      |
 * | `data-overflowing` | present while the text is cut | Presence-only. Set only in a browser without scroll-driven animations, where CSS cannot find it. |
 *
 * @see https://mantle.ngrok.com/components/data-display/clamped-text#clampedtextroot
 *
 * @example
 * ```tsx
 * <ClampedText.Root lines={3}>
 *   <ClampedText.Text asChild>
 *     <code translate="no">{expression}</code>
 *   </ClampedText.Text>
 *   <ClampedText.Trigger />
 * </ClampedText.Root>
 * ```
 */
const Root = ({
	asChild = false,
	"data-slot": dataSlot,
	className,
	lines = 3,
	style,
	...props
}: ClampedTextRootProps) => {
	invariant(
		Number.isInteger(lines) && lines > 0,
		`\`ClampedText.Root\` takes a positive integer for \`lines\`, not ${lines}.`,
	);
	const [open, setOpen] = useState(false);
	const textId = useId();
	const context = useMemo(() => ({ open, setOpen, textId }), [open, textId]);
	const Component = asChild ? Slot : "div";

	return (
		<ClampedTextContext.Provider value={context}>
			<Component
				data-slot={joinDataSlot(dataSlot, "clamped-text")}
				data-open={open ? "" : undefined}
				className={cx("clamped-text", className)}
				style={$cssProperties({ "--clamped-text-lines": lines, ...style })}
				{...props}
			/>
		</ClampedTextContext.Provider>
	);
};

/**
 * Props for `ClampedText.Text`.
 */
type ClampedTextTextProps = Omit<ComponentProps<"div">, "id"> & WithAsChild & WithDataSlot;

/**
 * The text that clamps. Its whole content stays in the DOM, so find in page and
 * a screen reader read every line. When find in page scrolls a match into the
 * cut lines, the text opens at once, with no motion, so the highlight shows.
 * The height eases open and closed, and the last line fades while text is cut.
 * A long token, such as a URL, wraps at any character.
 *
 * Renders a `<div>`. Use `asChild` for a `<code>` or a `<p>`.
 *
 * | Data Attribute | Value                     | Description                                  |
 * | -------------- | ------------------------- | -------------------------------------------- |
 * | `data-slot`    | `"clamped-text-text"`   | The part.                                    |
 * | `data-open`    | present while open        | Presence-only. Shows every line.             |
 *
 * @see https://mantle.ngrok.com/components/data-display/clamped-text#clampedtexttext
 *
 * @example
 * ```tsx
 * <ClampedText.Root lines={3}>
 *   <ClampedText.Text asChild>
 *     <code translate="no">{expression}</code>
 *   </ClampedText.Text>
 *   <ClampedText.Trigger />
 * </ClampedText.Root>
 * ```
 */
const Text = ({
	asChild = false,
	"data-slot": dataSlot,
	className,
	onScroll,
	ref,
	...props
}: ClampedTextTextProps) => {
	const { open, setOpen, textId } = useClampedTextContext("ClampedText.Text");
	const composedRef = useComposedRefs(overflowRef, ref);
	const Component = asChild ? Slot : "div";

	return (
		<Component
			{...props}
			// Why after the spread: the trigger names this id in `aria-controls`.
			id={textId}
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "clamped-text-text")}
			data-open={open ? "" : undefined}
			// Why `whitespace-normal`: a table cell sets `nowrap`, and text that never
			// wraps never clamps. A consumer class, such as `whitespace-pre-wrap`, wins.
			className={cx("clamped-text-text whitespace-normal", className)}
			onScroll={(event: UIEvent<HTMLDivElement>) => {
				onScroll?.(event);
				const node = event.currentTarget;
				// Why: the text clips with `overflow: hidden`, so only find in page or
				// focus moving into a cut line scrolls it.
				if (open || node.scrollTop === 0) {
					return;
				}
				// Why no transition: the browser paints the find highlight in this
				// frame, and a box that eases open from the clamp would clip it.
				const { transitionProperty } = node.style;
				node.style.transitionProperty = "none";
				flushSync(() => {
					setOpen(true);
				});
				node.getBoundingClientRect();
				node.style.transitionProperty = transitionProperty;
			}}
		/>
	);
};

/**
 * Props for `ClampedText.Trigger`.
 */
type ClampedTextTriggerProps = Omit<ComponentProps<"button">, "type"> & WithAsChild & WithDataSlot;

/**
 * The button that opens and closes the text. It renders only while the text is
 * cut or open. CSS decides it in the server HTML, so the first paint is final.
 * It sets `aria-expanded` and `aria-controls`, under `asChild` too.
 *
 * With no children, it reads "Show all" while closed and "Show less" while
 * open. To write your own label, pass children, and swap them with the
 * `aria-expanded` state: put `group` on the trigger, then
 * `group-aria-expanded:hidden` on the closed label and
 * `not-group-aria-expanded:hidden` on the open one.
 *
 * | Data Attribute | Value                      | Description |
 * | -------------- | -------------------------- | ----------- |
 * | `data-slot`    | `"clamped-text-trigger"` | The part.   |
 *
 * @see https://mantle.ngrok.com/components/data-display/clamped-text#clampedtexttrigger
 *
 * @example
 * ```tsx
 * <ClampedText.Root lines={3}>
 *   <ClampedText.Text asChild>
 *     <code translate="no">{expression}</code>
 *   </ClampedText.Text>
 *   <ClampedText.Trigger />
 * </ClampedText.Root>
 * ```
 */
const Trigger = ({
	asChild = false,
	children,
	"data-slot": dataSlot,
	className,
	onClick,
	...props
}: ClampedTextTriggerProps) => {
	const { open, setOpen, textId } = useClampedTextContext("ClampedText.Trigger");
	const shared = {
		"data-slot": joinDataSlot(dataSlot, "clamped-text-trigger"),
		"aria-expanded": open,
		"aria-controls": textId,
		onClick: (event: MouseEvent<HTMLButtonElement>) => {
			onClick?.(event);
			if (event.defaultPrevented) {
				return;
			}
			if (open) {
				markClosing(event.currentTarget.closest("[data-slot~='clamped-text']"));
			}
			setOpen(!open);
		},
	};

	if (asChild) {
		return (
			<Slot {...props} {...shared} className={cx("clamped-text-trigger", className)}>
				{children}
			</Slot>
		);
	}

	return (
		<button
			{...props}
			{...shared}
			// Why after the spread: a typeless button in a form submits it.
			type="button"
			className={cx(
				"clamped-text-trigger cursor-pointer rounded-sm text-sm font-medium text-accent-600 hover:underline focus-visible:focus-ring",
				className,
			)}
		>
			{/* Why a lone child: React writes a lone string with `textContent`, which a translated page survives. */}
			{children ?? (open ? "Show less" : "Show all")}
		</button>
	);
};

export {
	//,
	Root,
	Text,
	Trigger,
};

export type {
	//,
	ClampedTextRootProps,
	ClampedTextTextProps,
	ClampedTextTriggerProps,
};
