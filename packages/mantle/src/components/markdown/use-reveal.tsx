"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import { usePrefersReducedMotion } from "../../hooks/use-prefers-reduced-motion.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import { startsWith } from "./markdown-parser.js";

/**
 * The steady pace of the reveal, in characters per second: about 60 words.
 * Why: ChatGPT on the web shows its answers at 300 to 430 characters a second.
 */
const minCharsPerSecond = 350;

/**
 * The longest time, in seconds, that a backlog takes to show. A large backlog
 * speeds the reveal up to a steady pace that ends in time, so a
 * 1,600-character answer that arrives at once shows in 2.5 s.
 */
const maxRevealSeconds = 2.5;

/**
 * The most characters that a reveal adds past its budget to end on a whole word,
 * and the most it pays back. Why: a long run with no space, such as a URL or
 * Japanese text, must not show at once or stall the words after it.
 */
const maxWordChars = 24;

/**
 * The most time, in milliseconds, that the reveal runs after `streaming` turns
 * `false`. Then all of the text shows. Why: a page with no frames, such as a
 * hidden iframe, must still end the answer, and a large backlog must not keep
 * the reader waiting.
 */
const maxDrainMs = 3000;

/**
 * The least time, in milliseconds, between two reveals while the pace limits
 * them. Why: ChatGPT shows its text a phrase at a time, and the words of a
 * phrase fade in together. A word in each frame reads as a typewriter.
 */
const chunkMs = 100;

/** One frame at 60 Hz, in milliseconds: the time of the first frame of a reveal. */
const frameMs = 1000 / 60;

const whitespace = /\s/;

/** The index where the reveal stops: the end of the word at `index`, at most `maxWordChars` on. */
function wordEnd(text: string, index: number): number {
	// Why a slice: the search must stop at the cap, not scan a long run with no space to its end.
	const run = text.slice(index, index + maxWordChars);
	const offset = run.search(whitespace);
	const end = Math.min(text.length, index + (offset === -1 ? run.length : offset));
	// Why: a cut between the two halves of a surrogate pair, such as an emoji, is not valid text.
	const last = text.charCodeAt(end - 1);
	return last >= 0xd800 && last <= 0xdbff ? end + 1 : end;
}

function subscribeToVisibility(onChange: () => void): () => void {
	document.addEventListener("visibilitychange", onChange);
	return () => {
		document.removeEventListener("visibilitychange", onChange);
	};
}

const isPageHidden = () => document.hidden;

const isPageHiddenOnServer = () => false;

/**
 * The time, in milliseconds, that a word takes to fade in from transparent, at a
 * linear pace. Why: ChatGPT's words fade in the same way. A phrase shows every
 * 100 ms, so the newest five or so phrases still fade, and the end of the answer
 * reads as a soft gradient.
 */
const fadeMs = 550;

/**
 * The time, in milliseconds, that a fade animation runs: it fades for `fadeMs`,
 * then holds the word opaque. Why longer than the fade: an animation that ends
 * between two reveals costs main-thread frames of its own. Chrome wakes the main
 * thread for the 40 ms before an animation ends, then lays out and paints the
 * line again, because the word loses its compositor layer. A later reveal ends
 * the animation instead, in the frame that its new text needs anyway.
 */
const fadeHoldMs = 60_000;

/**
 * The age, in milliseconds, at which a later reveal ends a word's fade.
 * Why more than `fadeMs`: the compositor starts a fade a few frames after its
 * word mounts.
 */
const settleMs = fadeMs + 100;

/** The fade: transparent to opaque in `fadeMs`, then opaque to the end of `fadeHoldMs`. */
const fadeKeyframes: Keyframe[] = [
	{ opacity: 0 },
	{ opacity: 1, offset: fadeMs / fadeHoldMs },
	{ opacity: 1 },
];

/** The ref of a word that fades in. It returns the cleanup that ends the fade when the word unmounts. */
type FadeRef = (word: HTMLElement | null) => (() => void) | undefined;

/**
 * Returns the ref for each word that fades in. The ref starts the fade of its
 * word when the word mounts, and ends the fades that are done. The fade of a
 * word also ends when the word unmounts.
 *
 * Why the Web Animations API, not a CSS animation: only script can end a fade in
 * the commit of a later reveal, and `animate()` returns the animation to end
 * with no style flush. The browser runs the fade on the compositor.
 */
function createFadeRef(): FadeRef {
	/** The fades that run, oldest first, with the time each one started. */
	let fading: { animation: Animation; at: number }[] = [];
	let timer: ReturnType<typeof setTimeout> | undefined;
	const settle = (now: number) => {
		const running = fading.findIndex((fade) => now - fade.at < settleMs);
		const done = fading.slice(0, running === -1 ? fading.length : running);
		if (done.length === 0) {
			return;
		}
		fading = fading.slice(done.length);
		for (const fade of done) {
			// Why not `cancel()`: it rejects `finished`, and happy-dom reports that as an unhandled rejection.
			fade.animation.finish();
		}
	};
	/** Ends the last fades of a stream that paused or ended: no later reveal does. */
	const settleWhenQuiet = () => {
		timer = undefined;
		const newest = fading.at(-1);
		if (newest == null) {
			return;
		}
		const now = performance.now();
		const wait = newest.at + settleMs - now;
		if (wait > 0) {
			// Why wait again and end nothing: the stream still runs, and its next reveal ends the fades that are done.
			timer = setTimeout(settleWhenQuiet, wait);
			return;
		}
		settle(now);
	};
	return (word) => {
		// Why the `animate` check: jsdom has no Web Animations API, and the word must still show there.
		if (word == null || typeof word.animate !== "function") {
			return undefined;
		}
		const now = performance.now();
		settle(now);
		const animation = word.animate(fadeKeyframes, fadeHoldMs);
		fading.push({ animation, at: now });
		timer ??= setTimeout(settleWhenQuiet, settleMs);
		// Why: a stream that parses again, such as when a link closes, unmounts words that still fade.
		// The compositor cannot run a fade on a word that left the page, so the main thread runs it in each frame.
		return () => {
			animation.finish();
		};
	};
}

/** The text of a `FadingText` and the index where each of its runs starts. */
type Runs = { text: string; starts: number[] };

/** The length of the text that `a` and `b` both start with. */
function sharedLength(a: string, b: string): number {
	const length = Math.min(a.length, b.length);
	let index = 0;
	while (index < length && a.charCodeAt(index) === b.charCodeAt(index)) {
		index += 1;
	}
	return index;
}

/**
 * Renders streamed `text` as one `data-reveal-phrase` span for each run that
 * showed in one reveal. `fadeRef` fades each span in when it mounts. A run that
 * shows keeps its span, so it fades in once.
 *
 * Why a span for each run, not for each word: each span is one animation, and
 * the browser updates the style of each one in each frame that it fades. A
 * phrase of words that show together also fades in together, as ChatGPT's do.
 */
function FadingText({ text, fadeRef }: { text: string; fadeRef: FadeRef }) {
	const [runs, setRuns] = useState<Runs>(() => ({ text, starts: text === "" ? [] : [0] }));
	let next = runs;
	if (text !== runs.text) {
		// Why the shared start, not `startsWith`: a stream can change the end of a text node, such
		// as when a link closes. The runs before the change keep their spans, and the rest fades in.
		const kept = sharedLength(runs.text, text);
		const starts = runs.starts.filter((start) => start < kept);
		if (text.length > kept) {
			starts.push(kept);
		}
		next = { text, starts };
		setRuns(next);
	}
	return next.starts.map((start, index) => (
		<span key={start} ref={fadeRef} data-reveal-phrase="">
			{text.slice(start, next.starts[index + 1])}
		</span>
	));
}

type Reveal = {
	/** The text on screen. */
	shown: string;
	/** The text of the last render. */
	source: string;
	/** `true` while `streaming`, and until all of the text shows. */
	revealing: boolean;
	/** Without `pace`: `false` until the next frame after the shown text changed. */
	ready: boolean;
	/** The `streaming` option of the last render. */
	streaming: boolean;
	/** Counts the streams: a new one starts when `streaming` turns `true` or a new answer replaces one. */
	stream: number;
};

/**
 * How the text shows: a word at a time, at most once per frame, or at once.
 * Why at once: a hidden page gets no frames, and its text must be current when the reader returns.
 */
type RevealMode = "paced" | "throttled" | "instant";

/** `next`, or `reveal` when they hold the same values, so a render does not set the state again. */
function keep(reveal: Reveal, next: Reveal): Reveal {
	return next.shown === reveal.shown &&
		next.source === reveal.source &&
		next.revealing === reveal.revealing &&
		next.ready === reveal.ready &&
		next.streaming === reveal.streaming &&
		next.stream === reveal.stream
		? reveal
		: next;
}

/** The reveal for this render's props, from the last one. */
function nextReveal(
	reveal: Reveal,
	text: string,
	{ streaming, mode }: { streaming: boolean; mode: RevealMode },
): Reveal {
	const continued = startsWith(text, reveal.source);
	const stream = streaming && (!reveal.streaming || !continued) ? reveal.stream + 1 : reveal.stream;
	const props = { source: text, streaming, stream };
	if (
		mode === "instant" ||
		(!streaming &&
			(!reveal.revealing || !continued || mode === "throttled" || reveal.shown === text))
	) {
		return keep(reveal, { shown: text, revealing: streaming, ready: true, ...props });
	}
	if (mode === "paced") {
		// Why from the last text: a stream that starts with a burst reveals the burst.
		return keep(reveal, {
			shown: continued ? reveal.shown : "",
			revealing: true,
			ready: true,
			...props,
		});
	}
	// Why: the first change after a quiet frame shows at once, and the next one waits for a frame.
	const show = !reveal.revealing || !continued || (reveal.ready && reveal.shown !== text);
	return keep(reveal, {
		shown: show ? text : reveal.shown,
		revealing: true,
		ready: show ? false : reveal.ready,
		...props,
	});
}

/**
 * Returns the part of a streamed `text` to show now, and whether the answer
 * still streams: while `streaming`, and until all of the text shows.
 *
 * Text that arrives faster than a steady pace shows a phrase of whole words at
 * a time, and the reveal continues after `streaming` turns `false`. Text that
 * comes word by word shows as it comes. A client mount while `streaming`
 * reveals its text from the start. With reduced motion, or once a
 * `truncated` text has ended, the first change after a quiet frame shows at
 * once, a change in the same frame waits for the next one, and all of the text
 * shows when `streaming` turns `false`.
 *
 * `fadeRef` is set once a stream starts on the client and motion is allowed:
 * the caller renders the text with {@link FadingText} and this ref.
 * `stream` counts the streams, so a caller can end each one once.
 *
 * Text that changes when no stream runs, text that does not continue the last
 * text (a new answer), and text in the hydration render show at once.
 *
 * Why: a stream can deliver many chunks in one frame, and each one would
 * otherwise render the answer again. Some models also send a whole answer at
 * the end of their turn, which would otherwise show as one block.
 *
 * @example
 * const { shown, revealing, fadeRef } = useRevealedText(text, { streaming, truncated });
 */
function useRevealedText(
	text: string,
	{ streaming, truncated }: { streaming: boolean; truncated: boolean },
): { shown: string; revealing: boolean; stream: number; fadeRef: FadeRef | undefined } {
	const isHydrated = useIsHydrated();
	const prefersReducedMotion = usePrefersReducedMotion();
	// Why `&& !streaming`: `truncated` changes nothing while the text streams, such as when it resumes.
	const pace = !(truncated && !streaming) && !prefersReducedMotion;
	// Why no pace in a hidden page: the browser pauses its frames there, and the answer must still end.
	const isHidden = useSyncExternalStore(subscribeToVisibility, isPageHidden, isPageHiddenOnServer);
	let mode: RevealMode = pace ? "paced" : "throttled";
	if (isHidden) {
		mode = "instant";
	}
	// Why `revealing` from the first render: a static first parse would freeze blocks that the stream changes.
	// Why from empty on a client mount: an app can mount the answer with its first text, which can be all of it.
	// Why not in the hydration render: the server rendered the text, and the first render must match it.
	const [reveal, setReveal] = useState<Reveal>(() => ({
		shown: streaming && mode === "paced" && isHydrated ? "" : text,
		source: text,
		revealing: streaming,
		ready: true,
		streaming,
		stream: 0,
	}));
	const next = nextReveal(reveal, text, { streaming, mode });
	if (next !== reveal) {
		setReveal(next);
	}

	// Why once a stream starts on the client: words that already show must not fade in again,
	// so the flag never turns on for the text that the server rendered.
	const [fade, setFade] = useState(streaming && isHydrated);
	if (streaming && !reveal.streaming && isHydrated && !fade) {
		setFade(true);
	}
	// Why state: the ref keeps one identity, so React attaches it to each word once, when the word mounts.
	const [fadeRef] = useState(createFadeRef);

	// Why a ref: the frame loop reads the newest reveal without a restart for each chunk.
	// A restart cancels the frame, and a source that updates once per frame would starve the reveal.
	const revealRef = useRef(next);
	useIsomorphicLayoutEffect(() => {
		revealRef.current = next;
	});

	const { revealing, stream } = next;
	// Why: the frame loop runs only while there is text to show, and a new chunk does not restart it.
	const pending = revealing && (mode === "paced" ? next.shown !== next.source : !next.ready);
	useEffect(() => {
		if (!pending) {
			return undefined;
		}
		// Why local: a pause in the reveal, such as for reduced motion, starts the speed over.
		let lastFrame: number | null = null;
		let lastReveal = Number.NEGATIVE_INFINITY;
		let credit = 0;
		// Why it only rises: a steady pace reads as streaming, and a pace that falls with the backlog reads as a wipe.
		let charsPerSecond = minCharsPerSecond;
		let frame = 0;
		let timer: ReturnType<typeof setTimeout> | undefined;
		/**
		 * Runs `step` again `wait` milliseconds from `now`, or in the next frame.
		 * Why a timer for a wait longer than a frame: a frame callback makes the main
		 * thread produce a frame, and each one updates the style of each word that fades.
		 * A burst then costs a frame for each phrase, not for each frame.
		 */
		const stepAfter = (now: number, wait: number) => {
			if (wait <= frameMs) {
				frame = requestAnimationFrame(step);
				return;
			}
			const due = now + wait;
			timer = setTimeout(() => {
				// Why `due`: the clock of a page can read a little less than the time a timer waited.
				step(Math.max(due, performance.now()));
			}, wait);
		};
		const step = (now: number) => {
			const current = revealRef.current;
			if (mode !== "paced") {
				frame = requestAnimationFrame(step);
				setReveal((latest) => (latest.ready ? latest : { ...latest, ready: true }));
				return;
			}
			const { shown, source } = current;
			if (shown === source) {
				frame = requestAnimationFrame(step);
				return;
			}
			const elapsed = now - (lastFrame ?? now - frameMs);
			lastFrame = now;
			const backlog = source.length - shown.length;
			charsPerSecond = Math.max(charsPerSecond, backlog / maxRevealSeconds);
			credit += (charsPerSecond * elapsed) / 1000;
			// Why only with more than one word waiting: text that comes word by word shows as it comes.
			const burst = wordEnd(source, shown.length + 1) < source.length;
			const wait = Math.max(
				burst ? lastReveal + chunkMs - now : 0,
				((1 - credit) / charsPerSecond) * 1000,
			);
			if (wait > 0) {
				stepAfter(now, wait);
				return;
			}
			lastReveal = now;
			const end = wordEnd(source, shown.length + Math.floor(credit));
			// Why no credit once all of the text shows: a later burst must not spend the time it waited.
			credit = end >= source.length ? 0 : Math.max(-maxWordChars, credit - (end - shown.length));
			setReveal((latest) =>
				latest.shown === shown && startsWith(latest.source, source)
					? { ...latest, shown: source.slice(0, end) }
					: latest,
			);
			// Why `chunkMs` only with more than one word left: the last word of a burst shows in the next frame.
			stepAfter(now, wordEnd(source, end + 1) < source.length ? chunkMs : 0);
		};
		frame = requestAnimationFrame(step);
		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(timer);
		};
	}, [pending, mode]);

	const draining = revealing && !streaming;
	useEffect(() => {
		if (!draining) {
			return undefined;
		}
		const id = setTimeout(() => {
			setReveal((latest) => ({ ...latest, shown: latest.source }));
		}, maxDrainMs);
		return () => {
			clearTimeout(id);
		};
	}, [draining]);

	return {
		shown: next.shown,
		revealing,
		stream,
		fadeRef: fade && !prefersReducedMotion ? fadeRef : undefined,
	};
}

/** Options for {@link useReveal}. */
type UseRevealOptions = {
	/** Whether more text can arrive. */
	streaming: boolean;
	/**
	 * Whether the text ended before it finished, such as when the reader stopped
	 * it. Once `streaming` is `false`, all of the text shows at once.
	 *
	 * @default false
	 */
	truncated?: boolean;
};

/**
 * Paces streamed plain text, as `Markdown` paces its answer. Text that arrives
 * faster than a steady pace, such as a whole reply at once, shows a word at a
 * time. Text that comes word by word shows as it comes.
 *
 * Returns the text to show and whether it still streams: `streaming` stays
 * `true` after the option turns `false`, until all of the text shows, at most
 * 3 s later. Show a busy state from it, not from the option.
 *
 * The text shows at once in the hydration render, in a hidden tab, and when the
 * reader prefers reduced motion.
 *
 * @see https://mantle.ngrok.com/components/data-display/markdown#pace-plain-text
 *
 * @example
 * ```tsx
 * import { useReveal } from "@ngrok/mantle/markdown";
 *
 * function Status({ line, isStreaming }: { line: string; isStreaming: boolean }) {
 *   const { text, streaming } = useReveal(line, { streaming: isStreaming });
 *   return <p aria-busy={streaming || undefined}>{text}</p>;
 * }
 * ```
 */
function useReveal(
	text: string,
	{ streaming, truncated = false }: UseRevealOptions,
): { text: string; streaming: boolean } {
	const reveal = useRevealedText(text, { streaming, truncated });
	return { text: reveal.shown, streaming: reveal.revealing };
}

export {
	//,
	FadingText,
	useReveal,
	useRevealedText,
};

export type {
	//,
	FadeRef,
	UseRevealOptions,
};
