"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useIsHydrated } from "../../hooks/use-is-hydrated.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import { startsWith } from "./markdown-parser.js";

/**
 * The slowest reveal, in characters per second: about 80 words, a fast reader's pace.
 */
const minCharsPerSecond = 400;

/**
 * The time, in seconds, the reveal takes to show half of a large backlog. Larger
 * backlogs reveal faster, so a whole answer that arrives at once still shows in
 * about 1.5 s.
 */
const catchUpSeconds = 0.5;

/**
 * The most characters that a reveal adds past its budget to end on a whole word,
 * and the most it pays back. Why: a long run with no space, such as a URL or
 * Japanese text, must not show at once or stall the words after it.
 */
const maxWordChars = 24;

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

type Reveal = {
	/** The text on screen. */
	shown: string;
	/** The text of the last render. */
	source: string;
	/** `true` while `streaming`, and until all of the text shows. */
	revealing: boolean;
	/** Without `pace`: `false` until the next frame after the shown text changed. */
	ready: boolean;
	/** Counts the streams: a new one starts when a stream starts or a new answer replaces one. */
	stream: number;
};

/** The reveal for this render's props, from the last one. */
function nextReveal(
	reveal: Reveal,
	text: string,
	{ streaming, pace }: { streaming: boolean; pace: boolean },
): Reveal {
	const { stream } = reveal;
	const source = text;
	const continued = startsWith(text, reveal.source);
	if (!reveal.revealing || !continued) {
		if (!streaming) {
			return !reveal.revealing && reveal.source === source
				? reveal
				: { shown: text, source, revealing: false, ready: true, stream };
		}
		if (!pace) {
			return { shown: text, source, revealing: true, ready: false, stream: stream + 1 };
		}
		// Why from the last text: a stream that starts with a burst reveals the burst.
		const shown = continued ? reveal.shown : "";
		return { shown, source, revealing: true, ready: true, stream: stream + 1 };
	}
	if (!streaming && (!pace || reveal.shown === text)) {
		return { shown: text, source, revealing: false, ready: true, stream };
	}
	if (!pace && reveal.ready && reveal.shown !== text) {
		return { ...reveal, shown: text, source, ready: false };
	}
	return reveal.source === source ? reveal : { ...reveal, source };
}

/**
 * Returns the part of a streamed `text` to show now, and whether the answer
 * still streams: while `streaming`, and until all of the text shows.
 *
 * With `pace`, text that arrives faster than a steady pace shows a whole word at
 * a time, once per animation frame, and the reveal continues after `streaming`
 * turns `false`. Text that comes word by word shows as it comes. A client mount
 * while `streaming` reveals its text from the start. Without `pace`, the first
 * change after a quiet frame shows at once, a change in the same frame waits
 * for the next one, and all of the text shows when `streaming` turns `false`.
 *
 * Text that changes when no stream runs, text that does not continue the last
 * text (a new answer), and text in the hydration render show at once.
 *
 * Why: a stream can deliver many chunks in one frame, and each one would
 * otherwise render the answer again. Some models also send a whole answer at
 * the end of their turn, which would otherwise show as one block.
 *
 * @example
 * const { shown, revealing } = useRevealedText(text, { streaming, pace: !reducedMotion });
 */
function useRevealedText(
	text: string,
	{ streaming, pace }: { streaming: boolean; pace: boolean },
): { shown: string; revealing: boolean; stream: number } {
	const isHydrated = useIsHydrated();
	// Why no pace in a hidden page: the browser pauses its frames there, and the answer must still end.
	const isHidden = useSyncExternalStore(subscribeToVisibility, isPageHidden, isPageHiddenOnServer);
	const paced = pace && !isHidden;
	// Why `revealing` from the first render: a static first parse would freeze blocks that the stream changes.
	// Why from empty on a client mount: an app can mount the answer with its first text, which can be all of it.
	// Why not in the hydration render: the server rendered the text, and the first render must match it.
	const [reveal, setReveal] = useState<Reveal>(() => ({
		shown: streaming && paced && isHydrated ? "" : text,
		source: text,
		revealing: streaming,
		ready: true,
		stream: 0,
	}));
	const next = nextReveal(reveal, text, { streaming, pace: paced });
	if (next !== reveal) {
		setReveal(next);
	}

	// Why a ref: the frame loop reads the newest reveal without a restart for each chunk.
	// A restart cancels the frame, and a source that updates once per frame would starve the reveal.
	const revealRef = useRef(next);
	useIsomorphicLayoutEffect(() => {
		revealRef.current = next;
	});

	const { revealing, stream } = next;
	// Why: the frame loop runs only while there is text to show, and a new chunk does not restart it.
	const pending = revealing && (paced ? next.shown !== next.source : !next.ready);
	useEffect(() => {
		if (!pending) {
			return undefined;
		}
		// Why local: a pause in the reveal, such as for reduced motion, starts the speed over.
		let lastFrame: number | null = null;
		let credit = 0;
		let id = 0;
		const step = (now: number) => {
			id = requestAnimationFrame(step);
			const current = revealRef.current;
			if (!paced) {
				setReveal((latest) => (latest.ready ? latest : { ...latest, ready: true }));
				return;
			}
			const { shown, source } = current;
			if (shown === source) {
				return;
			}
			const elapsed = now - (lastFrame ?? now - frameMs);
			lastFrame = now;
			const backlog = source.length - shown.length;
			credit += (Math.max(minCharsPerSecond, backlog / catchUpSeconds) * elapsed) / 1000;
			if (credit < 1) {
				return;
			}
			const end = wordEnd(source, shown.length + Math.floor(credit));
			// Why no credit once all of the text shows: a later burst must not spend the time it waited.
			credit = end >= source.length ? 0 : Math.max(-maxWordChars, credit - (end - shown.length));
			setReveal((latest) =>
				latest.shown === shown && startsWith(latest.source, source)
					? { ...latest, shown: source.slice(0, end) }
					: latest,
			);
		};
		id = requestAnimationFrame(step);
		return () => {
			cancelAnimationFrame(id);
		};
	}, [pending, paced]);

	return { shown: next.shown, revealing, stream };
}

export {
	//,
	useRevealedText,
};
