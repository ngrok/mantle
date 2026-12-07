import { render } from "@testing-library/react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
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

test("shows the rest of a stopped answer opaque when the stream ends", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const text = "one two three four five six seven eight nine ten";
	const onStreamEnd = vi.fn<() => void>();
	const { container, rerender } = render(
		<Markdown streaming onStreamEnd={onStreamEnd}>
			{""}
		</Markdown>,
	);
	rerender(
		<Markdown streaming onStreamEnd={onStreamEnd}>
			{text}
		</Markdown>,
	);
	await vi.waitFor(() => {
		expect(container.textContent).toContain("one");
	});
	rerender(
		<Markdown truncated onStreamEnd={onStreamEnd}>
			{text}
		</Markdown>,
	);
	await vi.waitFor(() => {
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});
	const phrases = [...container.querySelectorAll("[data-reveal-phrase]")];
	// Why: the reader stopped the answer, so its rest shows at once, with no fade.
	expect(phrases.at(-1)?.getAnimations()).toEqual([]);
	expect(getComputedStyle(phrases.at(-1) ?? container).opacity).toBe("1");
});

test("does not fade the text that a stream starts from", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown>{"Server prefix"}</Markdown>);
	rerender(<Markdown streaming>{"Server prefix new"}</Markdown>);
	const phrases = await vi.waitFor(() => {
		const found = [...container.querySelectorAll("[data-reveal-phrase]")];
		if (found.length < 2) {
			throw new Error("The new word does not show yet");
		}
		return found;
	});
	expect(phrases[0]).toHaveTextContent("Server prefix");
	expect(phrases[0]?.getAnimations()).toEqual([]);
	expect(phrases.at(-1)?.getAnimations()).toHaveLength(1);
});

test("ends the fade of a run that unmounts once", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	// Why fake timers: the quiet timer of the fade must not run after the unmount, at any time.
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
	const finish = vi.spyOn(Animation.prototype, "finish");
	const { container, rerender, unmount } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"ready"}</Markdown>);
	await vi.waitFor(() => {
		expect(container.querySelector("[data-reveal-phrase]")?.getAnimations()).toHaveLength(1);
	});
	unmount();
	expect(finish).toHaveBeenCalledTimes(1);
	vi.advanceTimersByTime(2000);
	// Why: the quiet timer must not end the fade of a run that left the page again.
	expect(finish).toHaveBeenCalledTimes(1);
	finish.mockRestore();
	vi.useRealTimers();
});

test("does not fade list items again when the list turns loose", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"- first\n- second"}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent("second");
	});
	const animate = vi.spyOn(Element.prototype, "animate");
	rerender(<Markdown streaming>{"- first\n- second\n\n- third"}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent("third");
	});
	const faded = animate.mock.contexts.map((element) => (element as Element).textContent);
	animate.mockRestore();
	expect(faded).not.toContain("first");
	expect(faded).not.toContain("second");
});

test("shows an edit after the stream ended at once, with no fade", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const onStreamEnd = vi.fn<() => void>();
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"Sent"}</Markdown>);
	rerender(<Markdown onStreamEnd={onStreamEnd}>{"Sent"}</Markdown>);
	await vi.waitFor(() => {
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});
	rerender(<Markdown>{"Sent. Edited later"}</Markdown>);
	expect(container).toHaveTextContent("Sent. Edited later");
	const edited = [...container.querySelectorAll("[data-reveal-phrase]")].filter(
		(phrase) => !"Sent".includes(phrase.textContent),
	);
	// Why only the edit: the last phrase of the stream can still fade.
	expect(edited.map((phrase) => phrase.textContent).join("")).toContain("Edited later");
	expect(edited.flatMap((phrase) => phrase.getAnimations())).toEqual([]);
});

test("fades the last phrase of a stream that ends as it shows", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown>{"One"}</Markdown>);
	rerender(<Markdown streaming>{"One"}</Markdown>);
	const animate = vi.spyOn(Element.prototype, "animate");
	rerender(<Markdown>{"One two"}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent("One two");
	});
	const faded = animate.mock.contexts.map((element) => (element as Element).textContent);
	animate.mockRestore();
	expect(faded).toContain(" two");
});

test("keeps each phrase valid text when a later packet completes an emoji", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const emoji = "\u{1F600}";
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{emoji.slice(0, 1)}</Markdown>);
	await new Promise<void>((resolve) => {
		requestAnimationFrame(() => resolve());
	});
	rerender(<Markdown streaming>{emoji}</Markdown>);
	rerender(<Markdown>{emoji}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent(emoji);
	});
	const phrases = [...container.querySelectorAll("[data-reveal-phrase]")];
	expect(phrases.map((phrase) => phrase.textContent.isWellFormed())).not.toContain(false);
});

/** The text of each run that started a fade while `run` ran. */
async function fadedDuring(run: () => Promise<void>) {
	const animate = vi.spyOn(Element.prototype, "animate");
	await run();
	const faded = animate.mock.contexts.map((element) => (element as Element).textContent);
	animate.mockRestore();
	return faded;
}

test("does not fade a link label again when its link closes", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"Read [the docs"}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent("the docs");
	});
	const faded = await fadedDuring(async () => {
		rerender(<Markdown streaming>{"Read [the docs](/guide) now"}</Markdown>);
		await vi.waitFor(() => {
			expect(container.querySelector("a")).toHaveTextContent("the docs");
			expect(container).toHaveTextContent("now");
		});
	});
	expect(faded).not.toContain("the docs");
	expect(faded.join("")).toContain("now");
});

test("fades only the new copy of a repeated list item when the list turns loose", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"- go\n- stop"}</Markdown>);
	await vi.waitFor(() => {
		expect(container).toHaveTextContent("stop");
	});
	const faded = await fadedDuring(async () => {
		rerender(<Markdown streaming>{"- go\n- stop\n\n- go"}</Markdown>);
		await vi.waitFor(() => {
			expect(container.querySelectorAll("li")).toHaveLength(3);
		});
	});
	expect(faded).toEqual(["go"]);
});

test("fades text that renders from an entity", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	const faded = await fadedDuring(async () => {
		rerender(<Markdown streaming>{"&lt;"}</Markdown>);
		await vi.waitFor(() => {
			expect(container).toHaveTextContent("<");
		});
	});
	expect(faded).toContain("<");
});

test("ends the fade of a kept run when other text replaces the answer", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"cat"}</Markdown>);
	await vi.waitFor(() => {
		expect(container.querySelector("[data-reveal-phrase]")?.getAnimations()).toHaveLength(1);
	});
	rerender(<Markdown>{"car"}</Markdown>);
	expect(container).toHaveTextContent("car");
	const running = [...container.querySelectorAll("[data-reveal-phrase]")].flatMap((phrase) =>
		phrase.getAnimations().filter((animation) => animation.playState === "running"),
	);
	expect(running).toEqual([]);
});

test("fades an answer whose stream ends during hydration", async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	// Why a store: a chat store can deliver the end of an answer in the hydration commit.
	const store = createAnswerStore();
	let streaming = true;
	function HydratingAnswer() {
		const text = useSyncExternalStore(store.subscribe, store.get, () => "");
		useLayoutEffect(() => {
			streaming = false;
			store.append("one two three four five six");
		}, []);
		return <Markdown streaming={streaming}>{text}</Markdown>;
	}
	const container = document.createElement("div");
	container.innerHTML = renderToString(<HydratingAnswer />);
	document.body.append(container);
	const faded = await fadedDuring(async () => {
		const root = hydrateRoot(container, <HydratingAnswer />);
		await vi.waitFor(() => {
			expect(container).toHaveTextContent("one two three four five six");
		});
		root.unmount();
	});
	container.remove();
	expect(faded.length).toBeGreaterThan(0);
});
