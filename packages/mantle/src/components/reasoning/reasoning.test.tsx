import { renderToString } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockMatchMedia } from "../../test-utils/mock-match-media.js";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as Reasoning from "./reasoning-parts.js";

function Thoughts({ streaming, label }: { streaming?: boolean; label?: ReactNode }) {
	return (
		<Reasoning.Root streaming={streaming} data-streaming="">
			<Reasoning.Trigger>{label}</Reasoning.Trigger>
			<Reasoning.Content>The user wants endpoints with no policy.</Reasoning.Content>
		</Reasoning.Root>
	);
}

describe("Reasoning", () => {
	test("a streaming trigger reads Thinking… without reading a pending child", () => {
		render(
			<Suspense fallback="loading">
				<Reasoning.Root streaming>
					<Reasoning.Trigger>{new Promise<string>(() => {})}</Reasoning.Trigger>
				</Reasoning.Root>
			</Suspense>,
		);
		expect(screen.getByRole("button", { name: "Thinking…" })).toBeInTheDocument();
	});

	test("reads Thinking… while it streams, then its children, and Reasoning with no children", () => {
		const { rerender } = render(<Thoughts streaming label="Thought for 4 seconds" />);
		expect(screen.getByRole("button", { name: "Thinking…" })).toBeInTheDocument();

		rerender(<Thoughts label="Thought for 4 seconds" />);
		expect(screen.getByRole("button", { name: "Thought for 4 seconds" })).toBeInTheDocument();

		rerender(<Thoughts />);
		expect(screen.getByRole("button", { name: "Reasoning" })).toBeInTheDocument();
	});

	test.each([false, ""])("keeps a fallback name for empty children (%s)", (label) => {
		const { container, rerender } = render(<Thoughts streaming label={label} />);
		translateTextNodes(container);

		rerender(<Thoughts label={label} />);

		expect(screen.getByRole("button", { name: "Reasoning" })).toBeInTheDocument();
		rerender(<Thoughts label={0} />);
		expect(screen.getByRole("button", { name: "0" })).toBeInTheDocument();
	});

	test("starts closed and opens on a click", async () => {
		const user = userEvent.setup();
		render(<Thoughts />);
		const trigger = screen.getByRole("button", { name: "Reasoning" });
		expect(trigger).toHaveAttribute("aria-expanded", "false");

		await user.click(trigger);

		expect(trigger).toHaveAttribute("aria-expanded", "true");
	});

	test("Root owns data-streaming even with a conflicting attribute, and parts join data-slot", () => {
		// Why reduced motion: streamed text then shows at once, and this test reads it on mount.
		mockMatchMedia({});
		const { container, rerender } = render(<Thoughts streaming />);
		const root = container.querySelector('[data-slot~="reasoning"]');
		expect(root).toHaveAttribute("data-streaming", "");
		expect(screen.getByRole("button")).toHaveAttribute(
			"data-slot",
			"reasoning-trigger accordion-trigger",
		);
		expect(container.querySelector('[data-slot~="reasoning-content"]')).toHaveTextContent(
			"The user wants endpoints with no policy.",
		);

		rerender(<Thoughts />);
		expect(root).not.toHaveAttribute("data-streaming");
	});

	test("the trigger survives a translated page when the label changes", async () => {
		const user = userEvent.setup();
		const { container, rerender } = render(<Thoughts streaming />);
		translateTextNodes(container);
		await user.click(screen.getByRole("button"));
		expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");

		rerender(<Thoughts label="Thought for 4 seconds" />);

		expect(screen.getByRole("button")).toHaveTextContent("Thought for 4 seconds");
		translateTextNodes(container);
		rerender(<Thoughts label={<span>Thought for 8 seconds</span>} />);
		expect(screen.getByRole("button", { name: "Thought for 8 seconds" })).toBeInTheDocument();
	});

	test("a translated multi-node label survives a new streaming turn", () => {
		const seconds = 4;
		const { container, rerender } = render(<Thoughts label={<>Thought for {seconds} seconds</>} />);
		translateTextNodes(container);

		rerender(<Thoughts streaming label={<>Thought for {seconds} seconds</>} />);

		expect(screen.getByRole("button")).toHaveTextContent("Thinking…");
	});

	test("a part outside Root throws", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<Reasoning.Trigger />)).toThrow(
			"Reasoning.Trigger must be rendered inside Reasoning.Root.",
		);
	});

	test("parts forward className, ref, and data attributes to their elements", () => {
		const refs = [0, 1, 2].map(() => vi.fn<(node: HTMLElement | null) => void>());
		render(
			<Reasoning.Root ref={refs[0]} className="class-0" data-testid="part-0">
				<Reasoning.Trigger ref={refs[1]} className="class-1" data-testid="part-1">
					Reasoning
				</Reasoning.Trigger>
				<Reasoning.Content ref={refs[2]} className="class-2" data-testid="part-2">
					The user wants endpoints with no policy.
				</Reasoning.Content>
			</Reasoning.Root>,
		);
		for (const [index, slot] of ["reasoning", "reasoning-trigger", "reasoning-content"].entries()) {
			const element = document.querySelector(`[data-slot~="${slot}"]`);
			expect(element).toHaveClass(`class-${index}`);
			expect(element).toHaveAttribute("data-testid", `part-${index}`);
			expect(refs[index]).toHaveBeenLastCalledWith(element);
		}
	});

	describe("plain text that streams", () => {
		beforeEach(() => {
			mockMatchMedia({ "(prefers-reduced-motion: no-preference)": true });
			vi.useFakeTimers({
				toFake: [
					"requestAnimationFrame",
					"cancelAnimationFrame",
					"performance",
					"setTimeout",
					"clearTimeout",
				],
			});
			return () => {
				vi.useRealTimers();
			};
		});

		const summary = Array.from({ length: 100 }, (_, index) => `step${index}`).join(" ");

		function Summary({ streaming, text }: { streaming?: boolean; text: string }) {
			return (
				<Reasoning.Root streaming={streaming}>
					<Reasoning.Trigger />
					<Reasoning.Content>{text}</Reasoning.Content>
				</Reasoning.Root>
			);
		}

		test("shows a burst a word at a time, each word in a span that fades in, and is busy until it shows", () => {
			const { container, rerender } = render(<Summary streaming text="" />);
			rerender(<Summary text={summary} />);
			const content = container.querySelector('[data-slot~="reasoning-content"]');
			act(() => {
				vi.advanceTimersToNextFrame();
			});
			expect(content?.textContent.length).toBeGreaterThan(0);
			expect(content?.textContent.length).toBeLessThan(summary.length);
			expect(content).toHaveAttribute("aria-busy", "true");
			expect(content?.querySelector("[data-reveal-phrase]")).toHaveTextContent("step0");
			const shown = () => content?.textContent;
			for (let frame = 0; frame < 300 && shown() !== summary; frame += 1) {
				act(() => {
					vi.advanceTimersToNextFrame();
				});
			}
			expect(content).toHaveTextContent(summary);
			expect(content).not.toHaveAttribute("aria-busy");
		});

		test("paces a summary that arrives as the stream ends, after it started with none", () => {
			const { container, rerender } = render(
				<Reasoning.Root streaming>
					<Reasoning.Trigger />
					<Reasoning.Content>{undefined}</Reasoning.Content>
				</Reasoning.Root>,
			);
			rerender(
				<Reasoning.Root>
					<Reasoning.Trigger />
					<Reasoning.Content>{summary}</Reasoning.Content>
				</Reasoning.Root>,
			);
			const content = container.querySelector('[data-slot~="reasoning-content"]');
			act(() => {
				vi.advanceTimersToNextFrame();
			});
			expect(content?.textContent.length).toBeLessThan(summary.length);
			expect(content).toHaveAttribute("aria-busy", "true");
		});

		test("paces a summary that starts as a false placeholder", () => {
			const { container, rerender } = render(
				<Reasoning.Root streaming>
					<Reasoning.Trigger />
					<Reasoning.Content>{false}</Reasoning.Content>
				</Reasoning.Root>,
			);
			rerender(
				<Reasoning.Root>
					<Reasoning.Trigger />
					<Reasoning.Content>{summary}</Reasoning.Content>
				</Reasoning.Root>,
			);
			const content = container.querySelector('[data-slot~="reasoning-content"]');
			// Why before a frame: text that has not shown yet must not reach the page.
			expect(content?.textContent).toBe("");
			act(() => {
				vi.advanceTimersToNextFrame();
			});
			expect(content?.textContent.length).toBeLessThan(summary.length);
			expect(content).toHaveAttribute("aria-busy", "true");
		});

		test("renders content set as HTML, with no children", () => {
			const html = renderToString(
				<Reasoning.Root>
					<Reasoning.Content dangerouslySetInnerHTML={{ __html: "<b>Hello</b>" }} />
				</Reasoning.Root>,
			);
			expect(html).toContain("<b>Hello</b>");
		});

		test("shows reasoning that never streamed at once, with no word spans", () => {
			const { container } = render(<Summary text={summary} />);
			const content = container.querySelector('[data-slot~="reasoning-content"]');
			expect(content).toHaveTextContent(summary);
			expect(content?.querySelector("[data-reveal-phrase]")).toBeNull();
		});
	});
});
