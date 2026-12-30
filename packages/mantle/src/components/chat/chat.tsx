"use client";

import { ArrowDownIcon } from "@ngrok/mantle-icons/ArrowDown";
import type { ComponentProps, RefObject } from "react";
import { createContext, use, useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import invariant from "tiny-invariant";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import { hasScrollAnchor } from "../../hooks/use-scroll-anchor.js";
import { useScrollBehavior } from "../../hooks/use-scroll-behavior.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { findTabbableNeighbors } from "../alert/tabbable-neighbors.js";
import { IconButton } from "../button/icon-button.js";
import { LiveRegion } from "../live-region/live-region.js";
import { RevealTrackerContext } from "../markdown/reveal-tracker.js";
import { Slot } from "../slot/index.js";
import { VisuallyHidden } from "../visually-hidden/visually-hidden.js";

/** How close to the end, in pixels, a scroll position counts as the end. */
const END_THRESHOLD = 8;

/** The attribute `Chat.Root` carries while the end of the conversation is out of view. */
const SCROLLED_UP_ATTRIBUTE = "data-scrolled-up";

/** A new person's message re-pins the view to the end: they sent it, and the answer lands there. */
const USER_MESSAGE_SELECTOR = '[data-from="user"]';

/** Each `Message.Root`: one article of the feed. */
const MESSAGE_SELECTOR = '[data-slot~="message"]';

type ChatContextValue = {
	/** Scrolls the viewport to its end and follows it again. Set while a viewport is mounted. */
	scrollToEndRef: RefObject<((behavior: ScrollBehavior) => void) | null>;
	viewportRef: RefObject<HTMLDivElement | null>;
	scrollButtonRef: RefObject<HTMLButtonElement | null>;
	/** The `id` of the keyboard hint that describes the feed. */
	hintId: string;
};

const ChatContext = createContext<ChatContextValue | null>(null);

function useChatContext(part: string): ChatContextValue {
	const context = use(ChatContext);
	invariant(context != null, `Chat.${part} must be rendered inside Chat.Root.`);
	return context;
}

/**
 * The props for `Chat.Root`.
 */
type ChatRootProps = ComponentProps<"div"> &
	WithDataSlot & {
		/**
		 * True while an answer streams. `Chat.Root` announces "Answering…"
		 * to screen readers when it turns true, and "Answer ended." when it is
		 * false and each `Markdown` or `Reasoning.Content` in it shows all of its
		 * text. It never reads the answer aloud.
		 *
		 * @default false
		 */
		streaming?: boolean;
		/**
		 * Whether the reader stopped the last answer. When `streaming` turns
		 * false, the status region announces "Answer stopped." in place of
		 * "Answer ended.", so a reader in the composer hears that the answer is
		 * cut short. Announce a failure with its own `role="alert"`.
		 *
		 * @default false
		 */
		stopped?: boolean;
		/**
		 * The visually hidden hint that describes the feed. Set it to translate the hint.
		 *
		 * @default "Use the up and down arrow keys to move between messages."
		 */
		keyboardHint?: string;
	};

/**
 * A chat transcript that keeps the newest message in view, as Amp does. It
 * holds `Chat.Viewport`, the region that scrolls, and
 * `Chat.ScrollButton`, which floats at the viewport's bottom right.
 * Give it a height, such as `flex-1` in a flex column.
 *
 * It owns the chat's one screen-reader announcement: when an answer starts and
 * when it ends. A live region that read each streamed word would interrupt
 * the reader.
 *
 * It also holds the feed's visually hidden keyboard hint, "Use the up and
 * down arrow keys to move between messages.", which `Chat.Content`
 * names with `aria-describedby`.
 *
 * The children sit in a `display: contents` wrapper, `data-slot="chat-label"`,
 * so a translated loading message can change to a transcript.
 *
 * | Data Attribute     | Value                                 | Description                                    |
 * | ------------------ | ------------------------------------- | ---------------------------------------------- |
 * | `data-scrolled-up` | present while the end is out of view  | Presence-only. Shows `Chat.ScrollButton`. |
 * | `data-streaming`   | present while `streaming`             | Presence-only. Style with `data-streaming:`.   |
 *
 * @see https://mantle.ngrok.com/components/ai/chat#chatroot
 *
 * @example
 * ```tsx
 * <Chat.Root streaming={isAnswering} className="flex-1">
 *   <Chat.Viewport>
 *     <Chat.Content aria-label="Chat with the assistant">
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Chat.Content>
 *   </Chat.Viewport>
 *   <Chat.ScrollButton />
 * </Chat.Root>
 * ```
 */
// Why no asChild: Root renders its status region beside the children, and `Slot` takes one child.
function Root({
	"data-slot": dataSlot,
	children,
	className,
	keyboardHint = "Use the up and down arrow keys to move between messages.",
	ref,
	stopped = false,
	streaming = false,
	...props
}: ChatRootProps) {
	const scrollToEndRef = useRef<((behavior: ScrollBehavior) => void) | null>(null);
	const viewportRef = useRef<HTMLDivElement>(null);
	const scrollButtonRef = useRef<HTMLButtonElement>(null);
	const hintId = useId();
	const [context] = useState<ChatContextValue>(() => ({
		scrollToEndRef,
		viewportRef,
		scrollButtonRef,
		hintId,
	}));
	// Why a ref and state: the ref holds the count of the current commit, and the state renders again when it changes.
	const revealCountRef = useRef(0);
	const [revealCount, setRevealCount] = useState(0);
	const trackReveal = useCallback(() => {
		revealCountRef.current += 1;
		setRevealCount(revealCountRef.current);
		return () => {
			revealCountRef.current -= 1;
			setRevealCount(revealCountRef.current);
		};
	}, []);
	const announcement = useStreamAnnouncement({ streaming, stopped, revealCount, revealCountRef });

	return (
		<ChatContext value={context}>
			<RevealTrackerContext value={trackReveal}>
				<div
					ref={ref}
					data-slot={joinDataSlot(dataSlot, "chat")}
					data-streaming={streaming ? "" : undefined}
					className={cx("group/chat relative flex min-h-0 flex-col", className)}
					{...props}
				>
					<div data-slot="chat-label" className="contents">
						{children}
					</div>
					<LiveRegion data-slot="chat-status">{announcement}</LiveRegion>
					<VisuallyHidden id={hintId} data-slot="chat-hint">
						{keyboardHint}
					</VisuallyHidden>
				</div>
			</RevealTrackerContext>
		</ChatContext>
	);
}

/**
 * Where the chat's status region is. `draining`: the stream ended and a reveal
 * still shows its text.
 */
type AnswerPhase = "none" | "answering" | "draining" | "ended" | "stopped";

/** The phase and whether this answer started while the last one still drained. */
type AnswerState = { phase: AnswerPhase; interrupted: boolean };

/**
 * The text for the chat's status region: "Answering…" while an answer
 * streams, "Answer ended." or "Answer stopped." after one, and nothing before
 * the first. A region announces a change, so the next answer announces again.
 *
 * The answer ends when `streaming` is `false` and no reveal in the chat runs,
 * so the end is not announced while text still shows. A stopped answer ends at
 * once, and keeps "Answer stopped." when `stopped` turns `false` before the next answer.
 * A new answer that starts while the last one drains announces both in one change.
 */
function useStreamAnnouncement({
	streaming,
	stopped,
	revealCount,
	revealCountRef,
}: {
	streaming: boolean;
	stopped: boolean;
	revealCount: number;
	revealCountRef: RefObject<number>;
}): string {
	const [state, setState] = useState<AnswerState>({
		phase: streaming ? "answering" : "none",
		interrupted: false,
	});
	let next = state;
	if (streaming && state.phase !== "answering") {
		next = { phase: "answering", interrupted: state.phase === "draining" };
	} else if (
		!streaming &&
		(state.phase === "answering" ||
			(stopped && (state.phase === "draining" || state.phase === "ended")))
	) {
		// Why `ended` too: an app can learn that the reader stopped the answer one render after the stream closed.
		// Why `stopped` ends at once: the reader stopped the answer, and buffered reasoning text must not hold the cue.
		next = stopped
			? { phase: "stopped", interrupted: false }
			: { phase: "draining", interrupted: state.interrupted };
	}
	if (next !== state) {
		setState(next);
	}
	// Why a layout effect: a reveal registers in its own layout effect, which runs before this one in
	// the same commit, so a reveal that starts in the commit that ends the stream still holds the end.
	useIsomorphicLayoutEffect(() => {
		if (next.phase === "draining" && revealCountRef.current === 0) {
			setState({ phase: "ended", interrupted: false });
		}
	}, [next.phase, revealCount, revealCountRef]);
	switch (next.phase) {
		case "none":
			return "";
		case "answering":
		case "draining":
			// Why one string: the region announces one change, and the reader must hear the last answer end.
			return next.interrupted ? "Answer ended. Answering…" : "Answering…";
		case "ended":
			return "Answer ended.";
		case "stopped":
			return "Answer stopped.";
	}
}

/**
 * The props for `Chat.Viewport`.
 */
type ChatViewportProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The region that scrolls. It follows the end while the reader is at the end,
 * so streamed text never lands below the fold. When the reader scrolls up by
 * any means, it stays where they put it. It follows again when they scroll
 * back to the end, press `Chat.ScrollButton`, or send a message.
 *
 * The bottom edge fades when newer text is below the view, with mantle's
 * `scroll-fade-b`, as in Amp. The top does not fade: a chat nearly always has
 * older history above, so a top fade would dim every view and say nothing.
 * The region reserves the scrollbar's space on both sides, so centered
 * content lines up with a centered composer.
 *
 * The viewport is no tab stop and draws no focus ring while it holds a
 * message: one message at a time does, as in Claude's chat. Focus in a message scrolls the viewport by
 * keyboard, and Up and Down move between messages. See `Chat.Content`.
 *
 * On mount it starts at the end, unless something already moved it, such as
 * `useScrollAnchor` restoring the reader's place.
 *
 * @see https://mantle.ngrok.com/components/ai/chat#chatviewport
 *
 * @example
 * ```tsx
 * <Chat.Root streaming={isAnswering}>
 *   <Chat.Viewport>
 *     <Chat.Content aria-label="Chat with the assistant">
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Chat.Content>
 *   </Chat.Viewport>
 * </Chat.Root>
 * ```
 */
function Viewport({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ChatViewportProps) {
	const Component = asChild ? Slot : "div";
	const { scrollToEndRef, viewportRef, scrollButtonRef } = useChatContext("Viewport");
	const [element, setElement] = useState<HTMLDivElement | null>(null);
	const initializedRef = useRef<HTMLDivElement | null>(null);
	const attachViewport = useCallback((viewport: HTMLDivElement | null) => {
		// Initialize before an anchor's StrictMode ref replay can save the fresh viewport's top.
		if (viewport != null && initializedRef.current !== viewport) {
			initializedRef.current = viewport;
			if (!hasScrollAnchor(viewport) && viewport.scrollTop === 0) {
				// Why `scrollTo?.`: jsdom has no Element scrollTo, and a consumer's tests render chats there.
				viewport.scrollTo?.({ top: viewport.scrollHeight, behavior: "instant" });
			}
		}
		setElement(viewport);
	}, []);
	const composedRef = useComposedRefs(viewportRef, attachViewport, ref);

	// Why the element dependency: a consumer ref can change without replacing the viewport or its follow state.
	// Why apart from following: the tab stop needs no layout, so a consumer's jsdom test can Tab to a message.
	useLayoutEffect(() => {
		if (element == null) {
			return;
		}
		return rovingMessages(element, {
			release: () => releaseFollow(element),
			resume: () => follows.get(element)?.scrollToEnd("instant"),
		});
	}, [element]);

	useLayoutEffect(() => {
		// Why both: jsdom has neither, and a test setup often stubs only ResizeObserver; with no layout there is no end to follow.
		if (
			element == null ||
			typeof element.scrollTo !== "function" ||
			typeof ResizeObserver === "undefined"
		) {
			return;
		}
		const root = element.closest('[data-slot~="chat"]');
		const onScrolledUpChange = (scrolledUp: boolean) => {
			root?.toggleAttribute(SCROLLED_UP_ATTRIBUTE, scrolledUp);
			const button = scrollButtonRef.current;
			if (button != null) {
				if (!scrolledUp && button.contains(document.activeElement)) {
					// Why the viewport: an empty transcript has no message to take focus.
					(newestMessage(element) ?? element).focus({ preventScroll: true });
				}
				button.inert = !scrolledUp;
			}
		};
		const stop = followEnd(element, { onScrolledUpChange });
		follows.set(element, stop);
		scrollToEndRef.current = stop.scrollToEnd;
		return () => {
			follows.delete(element);
			stop.disconnect();
			scrollToEndRef.current = null;
			// Why: Root can outlive the viewport, such as while a loading message replaces it.
			onScrolledUpChange(false);
		};
	}, [element, scrollToEndRef, scrollButtonRef]);

	return (
		<Component
			ref={composedRef}
			// Why: Firefox puts a scroller in the tab order, and a message is the transcript's one tab stop.
			tabIndex={-1}
			data-slot={joinDataSlot(dataSlot, "chat-viewport")}
			className={cx(
				// Why both gutters: centered content lines up with a centered composer below the viewport.
				// Why no outline: a click in the blank space focuses the viewport, and the next key press
				// would ring the whole transcript. The focused message draws the ring.
				"scrollbar scrollbar-gutter-both scroll-fade-b min-h-0 flex-1 overflow-y-auto outline-none",
				// Why the ring with no message: focus falls back to the viewport, and must still show.
				"focus-visible:not-has-data-[slot~=message]:focus-ring",
				className,
			)}
			{...props}
		/>
	);
}

type FollowEnd = {
	disconnect: () => void;
	scrollToEnd: (behavior: ScrollBehavior) => void;
	/** Stops following the end, as a scroll up by the reader does. */
	release: () => void;
};

/** The follow state of each mounted viewport, for `releaseFollow`. */
const follows = new WeakMap<HTMLElement, FollowEnd>();

/**
 * Stops `viewport` from following its end before a scroll up that the script
 * starts, such as a jump to an earlier message. Without it, a streamed chunk
 * that lands before the first scroll frame pulls the view back to the end.
 * Following resumes as usual: at the end, on `Chat.ScrollButton`, or
 * when the person sends a message. Internal to mantle.
 */
function releaseFollow(viewport: HTMLElement) {
	follows.get(viewport)?.release();
}

/**
 * Keeps `viewport` at its end while its content grows, until the reader
 * scrolls up. Reports each change between "at the end" and "scrolled up".
 *
 * - A `MutationObserver` sees streamed text and new messages.
 * - A `ResizeObserver` sees a viewport that resizes and content that grows
 *   with no DOM change, such as an image that loads.
 * - Only the reader moves the view up, so a scroll or a wheel up from the
 *   last followed position releases it. A scroll back to the end follows again.
 */
function followEnd(
	viewport: HTMLElement,
	{ onScrolledUpChange }: { onScrolledUpChange: (scrolledUp: boolean) => void },
): FollowEnd {
	const distanceFromEnd = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
	let isFollowing = distanceFromEnd() <= END_THRESHOLD;
	let lastTop = viewport.scrollTop;
	let lastMax = viewport.scrollHeight - viewport.clientHeight;
	let smoothTarget: number | null = null;
	// Why: `release` comes before a scroll away from the end. The scroll event of the follow before it
	// can arrive after it, with the view still at the end, and that event is no scroll back to the end.
	let isLeaving = false;
	// Why: a wheel, a key, a press, or a scroll up can start a scroll that only a follow in this task
	// cancels. The next mutation then follows at once, as before, not after the next layout.
	let inputSinceFollow = false;

	const report = () => {
		onScrolledUpChange(distanceFromEnd() > END_THRESHOLD);
	};
	const follow = () => {
		inputSinceFollow = false;
		// Why: growth can move the end away from a released view with no scroll event.
		if (distanceFromEnd() > END_THRESHOLD) {
			isLeaving = false;
		}
		// A held anchor can be clamped to the end until a later width change restores its real place.
		if (hasScrollAnchor(viewport)) {
			isFollowing = distanceFromEnd() <= END_THRESHOLD;
			lastTop = viewport.scrollTop;
			report();
			return;
		}
		// Why: a scroll up whose event has not fired yet must still release the view.
		if (viewport.scrollTop < lastTop && distanceFromEnd() > END_THRESHOLD) {
			isFollowing = false;
			smoothTarget = null;
		}
		if (isFollowing && smoothTarget == null) {
			// Why `instant`: a `scroll-behavior: smooth` container would animate each update and lag the text.
			viewport.scrollTo({ top: viewport.scrollHeight, behavior: "instant" });
		}
		lastTop = viewport.scrollTop;
		report();
	};

	const resizes = new ResizeObserver(follow);
	const observeChildren = () => {
		resizes.disconnect();
		resizes.observe(viewport);
		for (const child of viewport.children) {
			resizes.observe(child);
		}
	};
	const mutations = new MutationObserver((records) => {
		// Why skip text that only grew: appended text cannot clamp the view, and a child that grows
		// reaches the resize observer after layout. A read here would force a layout on each streamed commit.
		if (!inputSinceFollow && records.every(appendsText)) {
			return;
		}
		if (records.some(addsUserMessage)) {
			isLeaving = false;
			isFollowing = true;
			smoothTarget = null;
			viewport.scrollTo({ top: viewport.scrollHeight, behavior: "instant" });
			lastTop = viewport.scrollTop;
		}
		if (records.some((record) => record.target === viewport && record.type === "childList")) {
			observeChildren();
		}
		// Read a clamped position before another mutation grows the content and hides the clamp.
		follow();
	});
	const onScroll = () => {
		const max = viewport.scrollHeight - viewport.clientHeight;
		if (viewport.scrollTop < lastTop) {
			inputSinceFollow = true;
		}
		if (distanceFromEnd() > END_THRESHOLD) {
			isLeaving = false;
		}
		// Why `>= lastTop`: the first step of a smooth scroll up can still be near the end.
		// Why `max < lastMax`: a taller viewport clamps the view to the end, but a reader's tiny scroll up does not.
		if (
			!isLeaving &&
			distanceFromEnd() <= END_THRESHOLD &&
			(viewport.scrollTop >= lastTop || (distanceFromEnd() <= 1 && max < lastMax))
		) {
			isFollowing = true;
		} else if (viewport.scrollTop < lastTop && distanceFromEnd() > END_THRESHOLD) {
			isFollowing = false;
			smoothTarget = null;
		}
		lastTop = viewport.scrollTop;
		lastMax = max;
		report();
	};
	const onScrollEnd = () => {
		// A previous instant scroll can deliver its scrollend after the button starts a smooth scroll.
		if (
			smoothTarget != null &&
			viewport.scrollTop >=
				Math.min(smoothTarget, viewport.scrollHeight - viewport.clientHeight) - 1
		) {
			smoothTarget = null;
			follow();
		}
	};
	// Why a wheel listener: a follow that lands before the scroll event would undo the reader's scroll up.
	const onWheel = (event: WheelEvent) => {
		inputSinceFollow = true;
		if (event.deltaY > 0) {
			holdSmoothScroll();
			return;
		}
		// Why: a pinch zoom, or a wheel that a nested scroller takes, does not move the viewport.
		if (event.ctrlKey || nestedScrollerTakes(event.target, viewport)) {
			return;
		}
		if (event.deltaY < 0 && viewport.scrollTop > 0) {
			isFollowing = false;
			if (smoothTarget != null) {
				smoothTarget = null;
				viewport.scrollTo({ top: viewport.scrollTop, behavior: "instant" });
			}
		}
	};
	// A reader's scroll down can replace the native smooth scroll with a shorter one.
	// Wait for movement beyond the one-pixel completion tolerance before accepting its scrollend.
	const holdSmoothScroll = () => {
		inputSinceFollow = true;
		if (smoothTarget != null) {
			smoothTarget = viewport.scrollTop + 2;
		}
	};
	// Why on the document: it runs after React's handlers, so their preventDefault is visible.
	// Why the skips: a nested scroller takes the key, and Space on a button presses it.
	const onKeyDown = (event: KeyboardEvent) => {
		if (
			!event.composedPath().includes(viewport) ||
			event.defaultPrevented ||
			isEditable(event.target) ||
			nestedScrollerTakes(event.target, viewport) ||
			(event.key === " " && event.target instanceof Element && event.target.closest("button"))
		) {
			return;
		}
		inputSinceFollow = true;
		const up =
			["ArrowUp", "PageUp", "Home"].includes(event.key) || (event.key === " " && event.shiftKey);
		// Why: a smooth key scroll moves after the next stream update, which would scroll back to the end.
		if (up && viewport.scrollTop > 0) {
			isFollowing = false;
			smoothTarget = null;
			return;
		}
		if (["ArrowDown", "PageDown", "End", " "].includes(event.key) && !event.shiftKey) {
			holdSmoothScroll();
		}
	};

	mutations.observe(viewport, {
		childList: true,
		subtree: true,
		characterData: true,
		characterDataOldValue: true,
	});
	observeChildren();
	viewport.addEventListener("scroll", onScroll, { passive: true });
	viewport.addEventListener("scrollend", onScrollEnd);
	viewport.addEventListener("wheel", onWheel, { passive: true });
	viewport.ownerDocument.addEventListener("keydown", onKeyDown);
	// Why: a touch drag or a scrollbar drag starts with a press in the viewport.
	viewport.addEventListener("pointerdown", holdSmoothScroll, { passive: true });
	follow();

	return {
		disconnect: () => {
			mutations.disconnect();
			resizes.disconnect();
			viewport.removeEventListener("scroll", onScroll);
			viewport.removeEventListener("scrollend", onScrollEnd);
			viewport.removeEventListener("wheel", onWheel);
			viewport.ownerDocument.removeEventListener("keydown", onKeyDown);
			viewport.removeEventListener("pointerdown", holdSmoothScroll);
		},
		release: () => {
			isLeaving = distanceFromEnd() <= END_THRESHOLD;
			isFollowing = false;
			smoothTarget = null;
		},
		scrollToEnd: (behavior) => {
			isLeaving = false;
			isFollowing = true;
			lastTop = viewport.scrollTop;
			smoothTarget =
				behavior === "smooth" && distanceFromEnd() > 1
					? viewport.scrollHeight - viewport.clientHeight
					: null;
			viewport.scrollTo({
				top: viewport.scrollHeight,
				behavior: smoothTarget != null ? "smooth" : "instant",
			});
		},
	};
}

/** Whether `record` adds text to the end of a text node, as a streamed answer does. */
function appendsText(record: MutationRecord): boolean {
	return (
		record.type === "characterData" &&
		record.oldValue != null &&
		record.target.nodeValue?.startsWith(record.oldValue) === true
	);
}

/** Whether a key press edits text in `target` and so does not scroll the viewport. */
function isEditable(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable || target.matches("input, textarea, select"))
	);
}

/** Whether `target` sits in a scroll container below `viewport`, such as a code pane, which takes Control+End. */
function insideScroller(target: Element, viewport: HTMLElement): boolean {
	for (
		let node: Element | null = target;
		node != null && node !== viewport;
		node = node.parentElement
	) {
		if (node.scrollHeight > node.clientHeight) {
			const { overflowY } = getComputedStyle(node);
			if (overflowY === "auto" || overflowY === "scroll") {
				return true;
			}
		}
	}
	return false;
}

/** Whether an element between `target` and `viewport` can scroll up, so it takes an upward wheel. */
function nestedScrollerTakes(target: EventTarget | null, viewport: HTMLElement): boolean {
	for (
		let node = target instanceof Element ? target : null;
		node != null && node !== viewport;
		node = node.parentElement
	) {
		if (node.scrollTop > 0 && node.scrollHeight > node.clientHeight) {
			const { overflowY } = getComputedStyle(node);
			if (overflowY === "auto" || overflowY === "scroll") {
				return true;
			}
		}
	}
	return false;
}

/** Whether a mutation adds a person's message, or an element that holds one. */
function addsUserMessage(record: MutationRecord): boolean {
	// Older history has a following sibling; only a new message at the end resumes following.
	if (record.nextSibling != null) {
		return false;
	}
	for (const node of record.addedNodes) {
		if (
			node instanceof Element &&
			(node.matches(USER_MESSAGE_SELECTOR) || node.querySelector(USER_MESSAGE_SELECTOR))
		) {
			return true;
		}
	}
	return false;
}

/** The newest message in `viewport`, the one that takes focus when the view returns to the end. */
function newestMessage(viewport: HTMLElement | null): HTMLElement | null {
	const messages = viewport?.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR);
	return messages?.[messages.length - 1] ?? null;
}

/** Whether a mutation adds or removes a message, or an element that holds one. */
function changesMessages(record: MutationRecord): boolean {
	for (const node of [...record.addedNodes, ...record.removedNodes]) {
		if (
			node instanceof Element &&
			(node.matches(MESSAGE_SELECTOR) || node.querySelector(MESSAGE_SELECTOR))
		) {
			return true;
		}
	}
	return false;
}

/**
 * Scrolls `message` to the top of `viewport`, less its `scroll-margin-top`,
 * unless it and its scroll margins are already in full view. The margins
 * leave room for the focus ring. Release following first for an earlier
 * message, so a streamed answer cannot pull the view back down.
 */
function scrollToMessage(viewport: HTMLElement, message: HTMLElement) {
	const view = viewport.getBoundingClientRect();
	const box = message.getBoundingClientRect();
	const style = getComputedStyle(message);
	const marginTop = Number.parseFloat(style.scrollMarginTop) || 0;
	const marginBottom = Number.parseFloat(style.scrollMarginBottom) || 0;
	if (box.top - marginTop >= view.top && box.bottom + marginBottom <= view.bottom) {
		return;
	}
	// Why `instant`: a held arrow key repeats faster than a smooth scroll ends.
	viewport.scrollTo?.({
		top: viewport.scrollTop + box.top - view.top - marginTop,
		behavior: "instant",
	});
}

/**
 * Makes the messages in `viewport` an ARIA feed with one tab stop, as Claude's
 * chat does.
 *
 * - Exactly one message has `tabIndex` 0: the one the reader last focused,
 *   or the newest. Focus on the newest, or a new person's message, makes the
 *   tab stop follow the newest again.
 * - Each message has `aria-posinset` and `aria-setsize`.
 * - Up and Down on a focused message move focus to the previous or next
 *   message. At the first or newest message, the key scrolls as usual.
 * - Control+End and Control+Home move focus to the nearest tabbable element
 *   after or before the conversation, such as the composer.
 * - A focused message that leaves the DOM hands focus to the new tab stop.
 *
 * Why apart from `followEnd`: it acts only when a message is added, removed,
 * or focused, never on each streamed token.
 */
function rovingMessages(
	viewport: HTMLElement,
	{ release, resume }: { release: () => void; resume: () => void },
): () => void {
	const document = viewport.ownerDocument;
	/** The message the reader focused, while it is not the newest. */
	let pinned: HTMLElement | null = null;
	/** The message that holds focus, or holds the focused element. */
	let focused: HTMLElement | null = null;
	/** The element that holds focus in the viewport, a message or a link or button in one. */
	let focusTarget: Element | null = null;
	const messages = () => Array.from(viewport.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR));

	const update = () => {
		const list = messages();
		if (pinned != null && !pinned.isConnected) {
			pinned = null;
		}
		const stop = pinned ?? list.at(-1);
		const size = String(list.length);
		for (const [index, message] of list.entries()) {
			setAttribute(message, "aria-setsize", size);
			setAttribute(message, "aria-posinset", String(index + 1));
			// Why the attribute: an article with no `tabindex` already reads `tabIndex` -1, yet takes no focus.
			setAttribute(message, "tabindex", message === stop ? "0" : "-1");
		}
		restoreFocus(stop);
	};

	/** Hands lost focus to its message, or to the tab stop when the message left too. */
	const restoreFocus = (stop: HTMLElement | undefined) => {
		if (focusTarget == null || focusTarget.isConnected) {
			return;
		}
		const message = focused?.isConnected ? focused : stop;
		focusTarget = null;
		focused = null;
		const active = document.activeElement;
		if (active != null && active !== document.body) {
			return;
		}
		if (message == null) {
			// Why the viewport: an empty transcript has no message to take focus.
			viewport.focus({ preventScroll: true });
			return;
		}
		message.focus({ preventScroll: true });
		const view = viewport.getBoundingClientRect();
		const box = message.getBoundingClientRect();
		// Why only when out of view: the newest message at the end must stay where following keeps it.
		if (box.bottom <= view.top || box.top >= view.bottom) {
			if (message !== newestMessage(viewport)) {
				release();
			}
			scrollToMessage(viewport, message);
		}
	};

	const mutations = new MutationObserver((records) => {
		if (records.some(addsUserMessage)) {
			pinned = null;
			// Why: lost focus goes to the new tab stop, which follows the end, not to an earlier answer.
			focused = null;
		}
		if (records.some(changesMessages)) {
			update();
		} else if (focusTarget != null && !focusTarget.isConnected) {
			// Why: a removed link or button in a message that stays must hand focus to that message.
			restoreFocus(pinned ?? newestMessage(viewport) ?? undefined);
		}
	});
	const track = (target: EventTarget | null) => {
		if (!(target instanceof Element)) {
			return;
		}
		const message = target.closest<HTMLElement>(MESSAGE_SELECTOR);
		if (message == null || !viewport.contains(message)) {
			// Why: focus on a control outside the messages must not let an old message pull focus back.
			if (viewport.contains(target)) {
				focusTarget = null;
				focused = null;
			}
			return;
		}
		focusTarget = target;
		focused = message;
		pinned = message === newestMessage(viewport) ? null : message;
		update();
	};
	const onFocusIn = (event: FocusEvent) => {
		track(event.target);
	};
	const onFocusOut = (event: FocusEvent) => {
		const { relatedTarget } = event;
		if (relatedTarget instanceof Node && viewport.contains(relatedTarget)) {
			return;
		}
		// Why a microtask: Chromium fires focusout on a removed element before it leaves the DOM.
		// A removed message's focus must be restored; a click outside must not pull focus back.
		const blurred = event.target;
		queueMicrotask(() => {
			// Why the match: a restore can move focus before this runs, and that focus must stay tracked.
			// Why the active check: React refocuses a keyed message it moves, and that focus stays tracked.
			if (
				blurred instanceof Node &&
				focusTarget === blurred &&
				blurred.isConnected &&
				document.activeElement !== blurred
			) {
				focusTarget = null;
				focused = null;
			}
		});
	};
	// Why on the document: it runs after React's handlers, so their preventDefault is visible.
	const onKeyDown = (event: KeyboardEvent) => {
		// Why the composed path: a document listener sees a shadow host, not the element in its shadow tree.
		const path = event.composedPath();
		const target = path[0];
		if (
			event.defaultPrevented ||
			event.altKey ||
			event.metaKey ||
			event.shiftKey ||
			!(target instanceof HTMLElement) ||
			!path.includes(viewport)
		) {
			return;
		}
		if (event.ctrlKey) {
			// Why the scroller skip: a focused code pane takes Control+End to reach its own end.
			if (
				(event.key === "End" || event.key === "Home") &&
				!isEditable(target) &&
				!insideScroller(target, viewport)
			) {
				const chat = viewport.closest('[data-slot~="chat"]') ?? viewport;
				const after = event.key === "End";
				// The neighbors come nearest first: those after, then those before.
				const neighbor = findTabbableNeighbors(chat).find(
					(element) =>
						((chat.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) ===
						after,
				);
				if (neighbor != null) {
					event.preventDefault();
					neighbor.focus();
				}
			}
			return;
		}
		if (
			(event.key === "ArrowDown" || event.key === "ArrowUp") &&
			target.matches(MESSAGE_SELECTOR) &&
			!isEditable(target)
		) {
			// Why the filter: a hidden message cannot take focus, so the keys skip it. jsdom has no `checkVisibility`.
			const list = messages().filter(
				(message) =>
					message.closest("[inert]") == null &&
					(typeof message.checkVisibility !== "function" ||
						message.checkVisibility({ visibilityProperty: true })),
			);
			const next = list[list.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1)];
			if (next == null) {
				return;
			}
			event.preventDefault();
			if (next === list.at(-1)) {
				scrollToMessage(viewport, next);
				// Why: back at the end, the newest message follows the stream again.
				if (viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= END_THRESHOLD) {
					resume();
				}
			} else {
				// Why: a streamed update would otherwise scroll an earlier message out from under focus.
				release();
				// Why the instant scroll: it stops a smooth scroll that the scroll button started.
				viewport.scrollTo?.({ top: viewport.scrollTop, behavior: "instant" });
				scrollToMessage(viewport, next);
			}
			next.focus({ preventScroll: true });
		}
	};

	mutations.observe(viewport, { childList: true, subtree: true });
	viewport.addEventListener("focusin", onFocusIn);
	viewport.addEventListener("focusout", onFocusOut);
	document.addEventListener("keydown", onKeyDown);
	// Why: a child can hold focus before this runs, such as one with `autoFocus`.
	update();
	if (viewport.contains(document.activeElement)) {
		track(document.activeElement);
	}

	return () => {
		mutations.disconnect();
		viewport.removeEventListener("focusin", onFocusIn);
		viewport.removeEventListener("focusout", onFocusOut);
		document.removeEventListener("keydown", onKeyDown);
	};
}

/** Sets an attribute only when its value changes, so a mutation observer sees no write that changes nothing. */
function setAttribute(element: Element, name: string, value: string) {
	if (element.getAttribute(name) !== value) {
		element.setAttribute(name, value);
	}
}

/**
 * The props for `Chat.Content`.
 */
type ChatContentProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The messages, as an ARIA feed: `role="feed"`, with each `Message.Root` an
 * `<article>`. Name it with `aria-label`. Set the measure and padding here,
 * such as `mx-auto max-w-3xl p-4`: the padding leaves room for the focus ring.
 *
 * One message at a time is in the tab order, so Tab enters the transcript at
 * one message and the ring goes around that message, as in Claude's chat.
 * It is the newest message until the reader focuses another one, and the
 * newest again when they send a message or press `Chat.ScrollButton`.
 *
 * | Key                | Action                                                          |
 * | ------------------ | --------------------------------------------------------------- |
 * | `Tab`              | Moves focus to the message that is the tab stop, then into it. |
 * | `ArrowDown`        | On a focused message, moves focus to the next message.          |
 * | `ArrowUp`          | On a focused message, moves focus to the previous message.      |
 * | `Control` + `End`  | Moves focus to the first tabbable element after the conversation, such as the composer. |
 * | `Control` + `Home` | Moves focus to the last tabbable element before the conversation. |
 *
 * Page Up, Page Down, Space, Home, and End scroll the viewport, as do Up and
 * Down at the first and newest message. The feed's `aria-describedby` names
 * the hint in `Chat.Root`.
 *
 * @see https://mantle.ngrok.com/components/ai/chat#chatcontent
 *
 * @example
 * ```tsx
 * <Chat.Root streaming={isAnswering}>
 *   <Chat.Viewport>
 *     <Chat.Content aria-label="Chat with the assistant" className="mx-auto max-w-3xl p-4">
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Chat.Content>
 *   </Chat.Viewport>
 * </Chat.Root>
 * ```
 */
function Content({
	"aria-describedby": describedBy,
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: ChatContentProps) {
	const Component = asChild ? Slot : "div";
	// Why no invariant: a feed outside Root still works, with no keyboard hint.
	const hintId = use(ChatContext)?.hintId;

	return (
		<Component
			role="feed"
			// Why not `cx`: it merges Tailwind classes and can drop an id that looks like one.
			aria-describedby={[hintId, describedBy].filter(Boolean).join(" ") || undefined}
			data-slot={joinDataSlot(dataSlot, "chat-content")}
			className={cx("flex flex-col gap-6", className)}
			{...props}
		/>
	);
}

/**
 * The props for `Chat.ScrollButton`.
 */
type ChatScrollButtonProps = Omit<
	ComponentProps<typeof IconButton>,
	"appearance" | "asChild" | "children" | "icon" | "intent" | "label" | "type"
> & {
	/**
	 * The accessible name of the button.
	 *
	 * @default "Scroll to the latest message"
	 */
	label?: string;
};

/**
 * The round button at the bottom right of the viewport that goes back to the
 * newest message, as Amp's does. It shows only while the end is out of view,
 * grows in and out as it shows and hides, and leaves the tab order while
 * hidden. A press scrolls to the end, follows the end again, and moves focus
 * to the newest message, because the button hides.
 *
 * @see https://mantle.ngrok.com/components/ai/chat#chatscrollbutton
 *
 * @example
 * ```tsx
 * <Chat.Root streaming={isAnswering}>
 *   <Chat.Viewport>
 *     <Chat.Content aria-label="Chat with the assistant">
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Chat.Content>
 *   </Chat.Viewport>
 *   <Chat.ScrollButton />
 * </Chat.Root>
 * ```
 */
// Why no asChild: the part owns its icon, label, and position over the viewport.
function ScrollButton({
	"data-slot": dataSlot,
	className,
	label = "Scroll to the latest message",
	onClick,
	ref,
	...props
}: ChatScrollButtonProps) {
	const { scrollToEndRef, viewportRef, scrollButtonRef } = useChatContext("ScrollButton");
	const scrollBehavior = useScrollBehavior();
	const setButton = useCallback((element: HTMLButtonElement | null) => {
		if (element != null) {
			element.inert = !element.closest('[data-slot~="chat"]')?.hasAttribute(SCROLLED_UP_ATTRIBUTE);
		}
	}, []);
	const composedRef = useComposedRefs(scrollButtonRef, setButton, ref);

	return (
		<IconButton
			ref={composedRef}
			inert
			appearance="outlined"
			intent="neutral"
			size="sm"
			type="button"
			data-slot={joinDataSlot(dataSlot, "chat-scroll-button")}
			className={cx(
				// Why right-5: it clears even a 15px classic scrollbar, wider than a thin one, so a press on the thumb never hits the button.
				"bg-popover absolute right-5 bottom-3 size-8 rounded-full shadow-md",
				// Why popover-hover: the outlined hover fill has alpha, and the transcript shows through a floating button.
				"not-disabled:hover:bg-popover-hover",
				// Inert ends interaction at once; visibility lets the exit finish.
				// It morphs in from a little smaller and lower, and leaves on the reverse path.
				"invisible translate-y-1 scale-90 opacity-0 transition-[opacity,scale,translate,visibility] transition-discrete duration-150 ease-out-strong motion-reduce:transition-none",
				"group-data-scrolled-up/chat:visible group-data-scrolled-up/chat:translate-y-0 group-data-scrolled-up/chat:scale-100 group-data-scrolled-up/chat:opacity-100 group-data-scrolled-up/chat:duration-200",
				className,
			)}
			icon={<ArrowDownIcon />}
			label={label}
			onClick={(event) => {
				onClick?.(event);
				if (event.defaultPrevented) {
					return;
				}
				scrollToEndRef.current?.(scrollBehavior);
				(newestMessage(viewportRef.current) ?? viewportRef.current)?.focus({ preventScroll: true });
			}}
			{...props}
		/>
	);
}

export {
	//,
	Root,
	Viewport,
	Content,
	ScrollButton,
	releaseFollow,
};

export type {
	//,
	ChatRootProps,
	ChatViewportProps,
	ChatContentProps,
	ChatScrollButtonProps,
};
