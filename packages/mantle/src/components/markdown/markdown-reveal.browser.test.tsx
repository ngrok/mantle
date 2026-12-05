import { render } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { commands } from "vitest/browser";
import { Markdown } from "./markdown.js";

afterEach(async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

/** A text that grows outside React, as a chat store's answer does. */
function createAnswerStore() {
	let text = "";
	const listeners = new Set<() => void>();
	return {
		get: () => text,
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		append: (chunk: string) => {
			text += chunk;
			for (const listener of listeners) {
				listener();
			}
		},
	};
}

function Answer({ store }: { store: ReturnType<typeof createAnswerStore> }) {
	const text = useSyncExternalStore(store.subscribe, store.get);
	return <Markdown streaming>{text}</Markdown>;
}

test.each(["no-preference", "reduce"] as const)(
	"shows text that grows in each frame as it grows, with reduced motion %s",
	async (reducedMotion) => {
		await commands.emulateMedia({ reducedMotion });
		const store = createAnswerStore();
		const { container } = render(<Answer store={store} />);
		// Why one chunk in each frame: a reveal that restarts for each chunk cancels its own frame and never runs.
		await new Promise<void>((resolve) => {
			let frames = 0;
			const produce = () => {
				if (frames === 120) {
					resolve();
					return;
				}
				frames += 1;
				store.append("a ");
				requestAnimationFrame(produce);
			};
			requestAnimationFrame(produce);
		});
		// Why 200 of 240: 2 characters a frame stays below the pace up to 200 Hz, so the reveal keeps up to within a few frames.
		expect(container.textContent.length).toBeGreaterThan(200);
	},
);

test("fades a streamed word in at a linear pace for 550 ms, then ends the fade", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const store = createAnswerStore();
	const { container } = render(<Answer store={store} />);
	store.append("Hello");
	const word = await vi.waitFor(() => {
		const element = container.querySelector("[data-reveal-phrase]");
		if (element == null) {
			throw new Error("The word does not show yet");
		}
		return element;
	});
	const [fade] = word.getAnimations();
	if (fade == null) {
		throw new Error("The word has no fade");
	}
	// Why paused: the test reads the fade at a set time, not at the time the machine reaches.
	fade.pause();
	fade.currentTime = 0;
	expect(getComputedStyle(word).opacity).toBe("0");
	fade.currentTime = 275;
	expect(Number(getComputedStyle(word).opacity)).toBeCloseTo(0.5, 2);
	fade.currentTime = 550;
	expect(getComputedStyle(word).opacity).toBe("1");
	// Why: a fade that stays would keep a compositor layer for each word of the answer.
	await vi.waitFor(
		() => {
			expect(word.getAnimations()).toEqual([]);
		},
		{ timeout: 3000 },
	);
	expect(getComputedStyle(word).opacity).toBe("1");
});

test("ends the fade of a word that leaves the page", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"Hello"}</Markdown>);
	const fade = await vi.waitFor(() => {
		const [animation] = container.querySelector("[data-reveal-phrase]")?.getAnimations() ?? [];
		if (animation == null) {
			throw new Error("The word does not fade yet");
		}
		return animation;
	});
	// Why a code span: the stream parses the word again, so React unmounts the span that fades.
	rerender(<Markdown streaming>{"`Hello`"}</Markdown>);
	await vi.waitFor(() => {
		expect(container.querySelector("code")).toHaveTextContent("Hello");
	});
	// Why: the browser runs a fade on a word that left the page on the main thread, in each frame.
	expect(fade.playState).toBe("finished");
});
