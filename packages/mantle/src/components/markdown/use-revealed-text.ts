"use client";

import { useEffect, useRef, useState } from "react";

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

/** One frame at 60 Hz, in milliseconds: the time of the first frame of a reveal. */
const frameMs = 1000 / 60;

const whitespace = /\s/g;

/** The index of the end of the word at `index` in `text`. */
function wordEnd(text: string, index: number): number {
	whitespace.lastIndex = index;
	return whitespace.exec(text)?.index ?? text.length;
}

type Reveal = {
	/** The text on screen. */
	shown: string;
	/** `true` from the first streamed render until all of the text shows. */
	revealing: boolean;
	/** Without `pace`: `false` until the next frame after the shown text changed. */
	ready: boolean;
};

/**
 * Returns the part of a streamed `text` to show now, and whether the answer
 * still streams: while `streaming`, and until all of the text shows.
 *
 * With `pace`, text that arrives faster than a steady pace shows a whole word at
 * a time, once per animation frame, and the reveal continues after `streaming`
 * turns `false`. Text that comes word by word shows as it comes. Without `pace`,
 * the first change after a quiet frame shows at once, a change in the same
 * frame waits for the next one, and all of the text shows when `streaming`
 * turns `false`.
 *
 * Text on the first render, text that changes when no stream runs, and text that
 * does not continue the shown text (a new answer) show at once.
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
): { shown: string; revealing: boolean } {
	const [reveal, setReveal] = useState<Reveal>({ shown: text, revealing: false, ready: true });
	if (streaming && !reveal.revealing) {
		setReveal({ shown: text, revealing: true, ready: true });
	} else if (
		reveal.revealing &&
		(!text.startsWith(reveal.shown) || (!streaming && (!pace || reveal.shown === text)))
	) {
		setReveal({ shown: text, revealing: streaming, ready: true });
	} else if (reveal.revealing && !pace && reveal.ready && reveal.shown !== text) {
		setReveal({ shown: text, revealing: true, ready: false });
	}

	// Why refs: the reveal speed carries from frame to frame, and no render reads it.
	const lastFrameRef = useRef<number | null>(null);
	const creditRef = useRef(0);
	useEffect(() => {
		if (!pace) {
			if (reveal.ready) {
				return undefined;
			}
			const id = requestAnimationFrame(() => {
				setReveal((current) => ({ ...current, ready: true }));
			});
			return () => {
				cancelAnimationFrame(id);
			};
		}
		if (!reveal.revealing || reveal.shown === text) {
			lastFrameRef.current = null;
			creditRef.current = 0;
			return undefined;
		}
		let id = 0;
		const step = (now: number) => {
			const elapsed = now - (lastFrameRef.current ?? now - frameMs);
			lastFrameRef.current = now;
			const backlog = text.length - reveal.shown.length;
			const charsPerSecond = Math.max(minCharsPerSecond, backlog / catchUpSeconds);
			creditRef.current += (charsPerSecond * elapsed) / 1000;
			if (creditRef.current < 1) {
				// Why wait: the last word went past its budget, and the next frames pay it back.
				id = requestAnimationFrame(step);
				return;
			}
			const end = wordEnd(text, reveal.shown.length + Math.floor(creditRef.current));
			creditRef.current -= end - reveal.shown.length;
			setReveal({ shown: text.slice(0, end), revealing: true, ready: true });
		};
		id = requestAnimationFrame(step);
		return () => {
			cancelAnimationFrame(id);
		};
	}, [reveal, text, pace]);

	return reveal.revealing ? reveal : { shown: text, revealing: false };
}

export {
	//,
	useRevealedText,
};
