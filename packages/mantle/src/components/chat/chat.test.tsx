import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { mockMatchMedia } from "../../test-utils/mock-match-media.js";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Markdown } from "../markdown/markdown.js";
import * as Reasoning from "../reasoning/reasoning-parts.js";
import * as Chat from "./chat-parts.js";

afterEach(() => {
	vi.useRealTimers();
});

/** The end of an answer, about 1,000 characters, that arrives in one chunk. */
const burst = `Here is ${Array.from({ length: 150 }, (_, index) => `word${index}`).join(" ")}`;

/** Fakes the frames and timers that pace a reveal. */
function fakeFrames() {
	vi.useFakeTimers({
		toFake: [
			"requestAnimationFrame",
			"cancelAnimationFrame",
			"performance",
			"setTimeout",
			"clearTimeout",
		],
	});
}

type AnswerProps = {
	streaming: boolean;
	stopped?: boolean;
	truncated?: boolean;
	children: string;
};

/** A chat that sets `streaming` on `Chat.Root` and its `Markdown` from the network. */
function MarkdownAnswer({ streaming, stopped, truncated, children }: AnswerProps) {
	return (
		<Chat.Root streaming={streaming} stopped={stopped}>
			<Markdown streaming={streaming} truncated={truncated}>
				{children}
			</Markdown>
		</Chat.Root>
	);
}

/** A chat whose streamed text is a reasoning summary. */
function ReasoningAnswer({ streaming, children }: AnswerProps) {
	return (
		<Chat.Root streaming={streaming}>
			<Reasoning.Root streaming={streaming}>
				<Reasoning.Trigger />
				<Reasoning.Content>{children}</Reasoning.Content>
			</Reasoning.Root>
		</Chat.Root>
	);
}

function Transcript({ streaming, stopped }: { streaming?: boolean; stopped?: boolean }) {
	return (
		<Chat.Root streaming={streaming} stopped={stopped}>
			<Chat.Viewport>
				<Chat.Content aria-label="Messages" />
			</Chat.Viewport>
			<Chat.ScrollButton />
		</Chat.Root>
	);
}

describe("Chat", () => {
	test("Root survives a translated loading message changing to a transcript", () => {
		const { container, rerender } = render(<Chat.Root>Loading messages</Chat.Root>);
		translateTextNodes(container);

		rerender(
			<Chat.Root streaming>
				<Chat.Viewport>
					<Chat.Content aria-label="Chat" />
				</Chat.Viewport>
			</Chat.Root>,
		);

		expect(screen.getByRole("feed", { name: "Chat" })).toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent("Answering…");
	});

	test("announces nothing before the first answer, then the start and the end of each answer", () => {
		const { rerender } = render(<Transcript />);
		const status = screen.getByRole("status");
		expect(status).toHaveTextContent(/^$/);

		rerender(<Transcript streaming />);
		expect(status).toHaveTextContent("Answering…");

		rerender(<Transcript streaming={false} />);
		expect(status).toHaveTextContent("Answer ended.");

		rerender(<Transcript streaming />);
		expect(status).toHaveTextContent("Answering…");
	});

	test("announces a stopped answer as stopped, and the next answer's end as ended", () => {
		const { rerender } = render(<Transcript streaming />);
		const status = screen.getByRole("status");

		rerender(<Transcript stopped />);
		expect(status).toHaveTextContent("Answer stopped.");

		rerender(<Transcript streaming />);
		rerender(<Transcript />);
		expect(status).toHaveTextContent("Answer ended.");
	});

	test.each([
		{ name: "Markdown", Answer: MarkdownAnswer },
		{ name: "Reasoning.Content", Answer: ReasoningAnswer },
	])(
		"holds the end of an answer whose last chunk is a burst until $name shows all of it",
		({ Answer }) => {
			mockMatchMedia({ "(prefers-reduced-motion: no-preference)": true });
			fakeFrames();
			const { container, rerender } = render(<Answer streaming>{"Here is"}</Answer>);
			const status = screen.getByRole("status");
			const root = container.querySelector('[data-slot="chat"]');
			const body = container.querySelector('[aria-busy="true"]');
			act(() => {
				vi.advanceTimersToNextFrame();
			});

			// Why `streaming` turns `false` with the burst: the network delivers the end of an answer at once.
			rerender(<Answer streaming={false}>{burst}</Answer>);
			expect(root).not.toHaveAttribute("data-streaming");

			let frames = 0;
			let shown = body?.textContent;
			while (shown !== burst && frames < 600) {
				expect(status).toHaveTextContent("Answering…");
				act(() => {
					vi.advanceTimersToNextFrame();
				});
				shown = body?.textContent;
				frames += 1;
			}
			expect(body).toHaveTextContent(burst);
			expect(status).toHaveTextContent("Answer ended.");
			// Why: a hold of one frame or two would pass with a reveal that shows the burst at once.
			expect(frames).toBeGreaterThan(30);
		},
	);

	test.each([
		{ name: "an answer with no text", text: "", truncated: false, setup: () => {} },
		{ name: "a stopped answer", text: burst, truncated: true, setup: () => {} },
		{ name: "reduced motion", text: burst, truncated: false, setup: () => mockMatchMedia({}) },
		{
			name: "a hidden tab",
			text: burst,
			truncated: false,
			setup: () => {
				vi.spyOn(document, "hidden", "get").mockReturnValue(true);
			},
		},
	])("announces the end of $name when streaming turns false", ({ text, truncated, setup }) => {
		mockMatchMedia({ "(prefers-reduced-motion: no-preference)": true });
		fakeFrames();
		setup();
		const { container, rerender } = render(<MarkdownAnswer streaming>{""}</MarkdownAnswer>);
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});

		rerender(
			<MarkdownAnswer streaming={false} stopped={truncated} truncated={truncated}>
				{text}
			</MarkdownAnswer>,
		);

		expect(container.querySelector('[data-slot~="markdown"]')).toHaveTextContent(text);
		expect(screen.getByRole("status")).toHaveTextContent(
			truncated ? "Answer stopped." : "Answer ended.",
		);
	});

	test("Root stamps data-streaming only while streaming", () => {
		const { container, rerender } = render(<Transcript streaming />);
		const root = container.querySelector('[data-slot="chat"]');
		expect(root).toHaveAttribute("data-streaming", "");

		rerender(<Transcript />);
		expect(root).not.toHaveAttribute("data-streaming");
	});

	test("each part forwards className, ref, and data attributes, and joins data-slot", () => {
		const rootRef = vi.fn<(node: HTMLDivElement | null) => void>();
		const viewportRef = vi.fn<(node: HTMLDivElement | null) => void>();
		const { container } = render(
			<Chat.Root ref={rootRef} className="root-class" data-testid="root">
				<Chat.Viewport ref={viewportRef} className="viewport-class" data-slot="outer">
					<Chat.Content aria-label="Messages" className="content-class" />
				</Chat.Viewport>
				<Chat.ScrollButton className="button-class" />
			</Chat.Root>,
		);

		const root = container.querySelector('[data-slot="chat"]');
		expect(rootRef).toHaveBeenLastCalledWith(root);
		expect(root).toHaveClass("root-class");
		expect(root).toHaveAttribute("data-testid", "root");
		const viewport = screen.getByRole("feed", { name: "Messages" }).parentElement;
		expect(viewportRef).toHaveBeenLastCalledWith(viewport);
		expect(viewport).toHaveAttribute("data-slot", "outer chat-viewport");
		expect(viewport).toHaveAttribute("tabindex", "-1");
		expect(screen.getByRole("feed", { name: "Messages" })).toHaveAttribute(
			"data-slot",
			"chat-content",
		);
		expect(screen.getByRole("button", { name: "Scroll to the latest message" })).toHaveClass(
			"button-class",
		);
	});

	test("Content with asChild renders the child and merges props", () => {
		const ref = vi.fn<(node: HTMLDivElement | null) => void>();
		render(
			<Chat.Root>
				<Chat.Viewport>
					<Chat.Content asChild ref={ref} className="content-class" data-testid="content">
						<section aria-label="Messages" className="child-class" />
					</Chat.Content>
				</Chat.Viewport>
			</Chat.Root>,
		);

		const list = screen.getByRole("feed", { name: "Messages" });
		expect(list).toHaveClass("content-class", "child-class");
		expect(list).toHaveAttribute("data-testid", "content");
		expect(list).toHaveAttribute("data-slot", "chat-content");
		expect(ref).toHaveBeenLastCalledWith(list);
	});

	test("Content keeps a consumer's description ids beside the hint, even ones that look like classes", () => {
		render(
			<Chat.Root>
				<Chat.Viewport>
					<Chat.Content aria-label="Messages" aria-describedby="hidden block" />
				</Chat.Viewport>
			</Chat.Root>,
		);
		const ids = screen
			.getByRole("feed", { name: "Messages" })
			.getAttribute("aria-describedby")
			?.split(" ");
		expect(ids?.slice(1)).toEqual(["hidden", "block"]);
	});

	test("a part outside Root throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<Chat.ScrollButton />)).toThrow(
			"Chat.ScrollButton must be rendered inside Chat.Root.",
		);
	});
});
