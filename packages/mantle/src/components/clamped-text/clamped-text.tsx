"use client";

import {
	type ComponentProps,
	createContext,
	isValidElement,
	type MouseEvent,
	type ReactNode,
	type UIEvent,
	useCallback,
	useContext,
	useId,
	useMemo,
	useRef,
} from "react";
import { flushSync } from "react-dom";
import invariant from "tiny-invariant";
import type { WithAsChild } from "../../types/as-child.js";
import { $cssProperties } from "../../types/css-properties.js";
import { useControllableState } from "../../behaviors/use-controllable-state.js";
import { useCallbackRef } from "../../hooks/use-callback-ref.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot, type WithDataSlot } from "../../utils/data-slot.js";
import {
	hiddenUntilFoundProps,
	revealOnFind,
	useHiddenUntilFound,
} from "../../utils/reveal-on-find.js";
import { settle } from "../../utils/settle.js";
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
 * Sets `data-overflowing` on each text's root while the closed text is cut.
 * Open text shows each line, so the check skips it.
 */
function checkOverflow(texts: Iterable<Element>) {
	// Why all reads before all writes: a shown trigger changes the layout, and a
	// read after it lays out the page again, once for each row.
	const results = Array.from(texts, (text) => {
		const root = text.hasAttribute("data-open")
			? null
			: text.closest("[data-slot~='clamped-text']");
		return { root, cut: text.scrollHeight > text.clientHeight + 1 };
	});
	for (const { root, cut } of results) {
		root?.toggleAttribute("data-overflowing", cut);
	}
}

/**
 * One `ResizeObserver` and one `MutationObserver` for every instance, in
 * browsers without scroll timelines only.
 *
 * Why the `MutationObserver`: the clamp keeps the box one size when the text
 * grows or shrinks past it, so no resize reports the change.
 * Why the reads in the resize callback: it runs after layout and before
 * paint, so a read lays out nothing and the trigger never lags a frame.
 */
let resizeObserver: ResizeObserver | undefined;
let mutationObserver: MutationObserver | undefined;
const observedTexts = new Set<Element>();

function observeOverflow(text: HTMLElement) {
	resizeObserver ??= new ResizeObserver((entries) => {
		checkOverflow(entries.map((entry) => entry.target));
	});
	mutationObserver ??= new MutationObserver((records) => {
		const texts = new Set<Element>();
		for (const { target } of records) {
			const element = target instanceof Element ? target : target.parentElement;
			const owner = element?.closest("[data-slot~='clamped-text-text']");
			if (owner != null && observedTexts.has(owner)) {
				texts.add(owner);
			}
		}
		checkOverflow(texts);
	});
	observedTexts.add(text);
	resizeObserver.observe(text);
	mutationObserver.observe(text, { characterData: true, childList: true, subtree: true });
	return () => {
		observedTexts.delete(text);
		resizeObserver?.unobserve(text);
		// Why a new observer: a `MutationObserver` cannot stop watching one node.
		if (observedTexts.size === 0) {
			mutationObserver?.disconnect();
			mutationObserver = undefined;
		}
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

/** The closed texts whose root was asked to open, until it opens or the scroll resets. */
const askedTexts = new WeakSet<Element>();

/** Shows the first lines again. One function, so a listener is added once. */
function resetScroll(event: Event) {
	const text = event.currentTarget;
	if (!(text instanceof Element)) {
		return;
	}
	// Why: focus that moves to another element in the text has not left it.
	const next = event instanceof FocusEvent ? event.relatedTarget : null;
	if (next instanceof Node && text.contains(next)) {
		text.addEventListener("focusout", resetScroll, { once: true });
		return;
	}
	text.scrollTo({ top: 0, behavior: "instant" });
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
function markClosing(root: Element | null, { closing }: { closing: boolean }) {
	if (root == null) {
		return;
	}
	window.clearTimeout(closeTimers.get(root));
	// Why: a reopen during a close ends the close.
	if (!closing) {
		root.removeAttribute("data-closing");
		return;
	}
	root.setAttribute("data-closing", "");
	closeTimers.set(
		root,
		window.setTimeout(() => {
			root.removeAttribute("data-closing");
		}, 250),
	);
}

/** Whether the text has lines past the clamp. The same 1px tolerance as `mantle.css`. */
function isCut(text: HTMLElement): boolean {
	return text.scrollHeight > text.clientHeight + 1;
}

/**
 * Opens or closes the text with no height transition.
 *
 * Why no transition: a focused link in a cut line must lay out at once, and a
 * box that eases from the clamp keeps it clipped.
 */
function setOpenAtOnce(
	text: HTMLElement,
	{ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void },
) {
	settle(text, () => {
		flushSync(() => {
			setOpen(open);
		});
	});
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
		/**
		 * Whether the text starts open. Uncontrolled.
		 *
		 * @default false
		 */
		defaultOpen?: boolean;
		/**
		 * Whether the text is open. Pair with `onOpenChange`.
		 */
		open?: boolean;
		/**
		 * Called when the reader opens or closes the text: with the trigger, with
		 * find in page, or with focus that moves into a cut line.
		 */
		onOpenChange?: (open: boolean) => void;
	};

/**
 * The outermost part of `ClampedText`. It owns the open state and sets the line
 * count. Text that fits in `lines` lines shows whole, and the trigger does not
 * render. Pass `open` and `onOpenChange` to control the state, or
 * `defaultOpen` to start open.
 *
 * The root runs the CSS animation that finds the overflow, so an animation
 * class on it, such as `animate-in`, hides the trigger. Animate a wrapper.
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
	defaultOpen = false,
	open: openProp,
	onOpenChange,
	style,
	...props
}: ClampedTextRootProps) => {
	invariant(
		Number.isInteger(lines) && lines > 0,
		`\`ClampedText.Root\` takes a positive integer for \`lines\`, not ${lines}.`,
	);
	const [open, setOpenState] = useControllableState({
		value: openProp,
		defaultValue: defaultOpen,
		onChange: onOpenChange,
	});
	// Why stable: the text's ref callback subscribes with it, and a new identity
	// on each render would subscribe again.
	const setOpen = useCallbackRef(setOpenState);
	const textId = useId();
	const context = useMemo(() => ({ open, setOpen, textId }), [open, setOpen, textId]);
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
 * The text that clamps. Its whole content stays in the DOM, so copy and a screen
 * reader read every line. When find in page matches the text, or keyboard
 * focus moves into a cut line, the text opens at once, with no motion. While
 * closed it carries `hidden="until-found"`, also in the server HTML, and
 * `mantle.css` keeps it rendered. The height eases open and closed, and the
 * last line fades while text is cut. A long token, such as a URL, wraps at any character.
 *
 * Renders a `<div>`. Use `asChild` for a `<code>` or a `<p>`.
 *
 * | CSS Variable           | Default | Description                                         |
 * | ---------------------- | ------- | --------------------------------------------------- |
 * | `--clamped-text-lines` | `3`     | Read, not owned: `ClampedText.Root` sets it.        |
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
	children,
	"data-slot": dataSlot,
	className,
	onScroll,
	ref,
	...props
}: ClampedTextTextProps) => {
	const { open, setOpen, textId } = useClampedTextContext("ClampedText.Text");
	// Why: `Slot` lets the child's props win, and the trigger names `textId`.
	invariant(
		!(asChild && isValidElement<{ id?: unknown }>(children) && children.props.id != null),
		"`ClampedText.Text` sets the `id` that `ClampedText.Trigger` names. Remove the `id` from its child.",
	);
	// Why a ref callback: it subscribes in the commit that attaches the node, so a
	// mount runs no effect for it.
	const textRef = useCallback(
		(node: HTMLElement | null) => {
			if (node == null) {
				return;
			}
			const unobserve = overflowRef(node);
			const unreveal = revealOnFind(node, {
				isOpen: () => node.hasAttribute("data-open"),
				// Why the check: a match in text that fits shows already, so the text
				// stays closed, and `revealOnFind` makes it `"until-found"` again.
				open: () => {
					if (isCut(node)) {
						askedTexts.add(node);
						setOpen(true);
					}
				},
				// Why: closed text is visible, so a fragment link may focus it.
				inertWhenRefused: false,
			});
			return () => {
				unobserve?.();
				unreveal();
			};
		},
		[setOpen],
	);
	const nodeRef = useRef<HTMLElement>(null);
	useHiddenUntilFound(nodeRef, { hidden: !open });
	// Why in the commit: a close from the trigger, the `open` prop, or a reveal
	// keeps the trigger before the paint, while the full text fits its box.
	const wasOpen = useRef(open);
	useIsomorphicLayoutEffect(() => {
		if (wasOpen.current !== open) {
			wasOpen.current = open;
			const node = nodeRef.current;
			if (node != null) {
				askedTexts.delete(node);
			}
			markClosing(node?.closest("[data-slot~='clamped-text']") ?? null, { closing: !open });
			// Why: text that shrank while open closes with no resize, so the fallback checks it.
			if (!open && node != null && observedTexts.has(node)) {
				checkOverflow([node]);
			}
		}
	}, [open]);
	const composedRef = useComposedRefs(nodeRef, textRef, ref);
	const Component = asChild ? Slot : "div";

	return (
		<Component
			{...props}
			// Why after the spread: the trigger names this id in `aria-controls`.
			id={textId}
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "clamped-text-text")}
			data-open={open ? "" : undefined}
			// Why: find in page fires `beforematch` only on `hidden="until-found"`
			// content. `mantle.css` keeps the text rendered, so it changes no pixel.
			{...hiddenUntilFoundProps({ hidden: !open })}
			// Why `whitespace-normal`: a table cell sets `nowrap`, and text that never
			// wraps never clamps. A consumer class, such as `whitespace-pre-wrap`, wins.
			className={cx("clamped-text-text whitespace-normal", className)}
			onScroll={(event: UIEvent<HTMLDivElement>) => {
				onScroll?.(event);
				const node = event.currentTarget;
				// Why: the text clips with `overflow: hidden`, so only focus moving into
				// a cut line, a fragment link, or a script, scrolls it.
				if (event.defaultPrevented) {
					return;
				}
				if (!open) {
					// Why 1px: the same tolerance as `isCut`, so text that fits never opens.
					if (node.scrollTop <= 1) {
						askedTexts.delete(node);
						return;
					}
					// Why: a root that refused keeps refusing until the scroll resets, and a
					// smooth scroll or the scroll after a match must not ask it again.
					if (!askedTexts.has(node)) {
						askedTexts.add(node);
						setOpenAtOnce(node, { open: true, setOpen });
					}
					// Why: a controlled root can keep the text closed. Show the first lines
					// again, so the trigger and the clamp come back: at once, or when
					// focus that moved into a cut line leaves.
					if (!node.hasAttribute("data-open")) {
						if (node.contains(node.ownerDocument.activeElement)) {
							node.addEventListener("focusout", resetScroll, { once: true });
						} else {
							node.scrollTo({ top: 0, behavior: "instant" });
						}
						return;
					}
				}
				// Why also while open: a fragment link scrolls the box before the reveal
				// opens it. The open drops the box's scroll offset, so the focused element
				// or the target would leave the screen.
				const doc = node.ownerDocument;
				const focused = doc.activeElement;
				const target =
					focused != null && focused !== node && node.contains(focused)
						? focused
						: node.querySelector(":target");
				target?.scrollIntoView({ block: "nearest" });
			}}
		>
			{children}
		</Component>
	);
};

/**
 * Props for `ClampedText.Trigger`.
 */
type ClampedTextTriggerProps = Omit<ComponentProps<"button">, "type" | "children"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * The label, or a function of the state that returns it. Under `asChild`,
		 * the element to render, or a function that returns it.
		 */
		children?: ReactNode | ((state: { open: boolean }) => ReactNode);
	};

/**
 * The button that opens and closes the text. It renders only while the text is
 * cut or open. CSS decides it in the server HTML, so the first paint is final.
 * It sets `aria-expanded` and `aria-controls`, under `asChild` too.
 *
 * With no children, it reads "Show all" while closed and "Show less" while
 * open, and keeps the width of the wider label. To write your own label, pass
 * a function of the state, such as `{({ open }) => (open ? "Less" : "More")}`.
 * To keep one width as the default does, stack both labels in one
 * `inline-grid` cell with `[grid-area:1/1]`, and swap them with the
 * `aria-expanded` state: put `group/trigger` on the trigger, then
 * `group-aria-expanded/trigger:invisible` on the closed label and
 * `not-group-aria-expanded/trigger:invisible` on the open one. The name keeps
 * an expanded ancestor from flipping the label.
 *
 * | Data Attribute | Value                            | Description                                                                                     |
 * | -------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
 * | `data-slot`    | `"clamped-text-trigger"`         | The part.                                                                                       |
 * | `data-slot`    | `"clamped-text-trigger-label"`   | The default label: an `inline-grid` `<span>` that stacks both labels, so the width stays the same. |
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
	const content = typeof children === "function" ? children({ open }) : children;
	const shared = {
		// Why also under `asChild`: a slotted `<button>` with no type would submit its form.
		type: "button" as const,
		"data-slot": joinDataSlot(dataSlot, "clamped-text-trigger"),
		"aria-expanded": open,
		"aria-controls": textId,
		onClick: (event: MouseEvent<HTMLButtonElement>) => {
			onClick?.(event);
			if (event.defaultPrevented) {
				return;
			}
			const text = event.currentTarget.ownerDocument.getElementById(textId);
			// Why: when the start of long open text is above the viewport, an eased close
			// leaves the trigger far above too. Close at once and bring the root back.
			if (open && text != null && text.getBoundingClientRect().top < 0) {
				setOpenAtOnce(text, { open: false, setOpen });
				text.closest("[data-slot~='clamped-text']")?.scrollIntoView({ block: "nearest" });
				return;
			}
			setOpen(!open);
		},
	};

	if (asChild) {
		return (
			<Slot {...props} {...shared} className={cx("clamped-text-trigger", className)}>
				{content}
			</Slot>
		);
	}

	return (
		<button
			{...props}
			{...shared}
			type="button"
			className={cx(
				"clamped-text-trigger cursor-pointer rounded-sm text-sm font-medium text-accent-600 hover:underline focus-visible:focus-ring",
				className,
			)}
		>
			{content ?? (
				// Why both labels in one grid cell: the wider one sizes the button, so its
				// width stays when the label swaps. `aria-hidden` keeps the other label out
				// of the name also where no CSS applies. Why fixed text: a translated page survives a swap
				// that changes no text node.
				<span data-slot="clamped-text-trigger-label" className="inline-grid text-start">
					<span
						aria-hidden={open || undefined}
						className={cx("[grid-area:1/1]", open && "invisible")}
					>
						Show all
					</span>
					<span
						aria-hidden={!open || undefined}
						className={cx("[grid-area:1/1]", !open && "invisible")}
					>
						Show less
					</span>
				</span>
			)}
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
