import { render, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Markdown } from "./markdown.js";

test("a consumer that stubs matchMedia to allow motion streams an answer in jsdom", async () => {
	// Why the stub: plain jsdom has no `matchMedia`, so mantle shows the text with no fade.
	// A suite that stubs it gets the fade, and jsdom has no Web Animations API to run it.
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: query === "(prefers-reduced-motion: no-preference)",
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	}));
	const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
	rerender(<Markdown streaming>{"Hello brave new world"}</Markdown>);
	rerender(<Markdown>{"Hello brave new world"}</Markdown>);
	await waitFor(() => {
		expect(container).toHaveTextContent("Hello brave new world");
	});
});
