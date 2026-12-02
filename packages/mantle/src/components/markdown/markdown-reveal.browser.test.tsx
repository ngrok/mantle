import { render } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, expect, test } from "vitest";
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
