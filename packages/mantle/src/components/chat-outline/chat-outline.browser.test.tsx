import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import * as Chat from "../chat/chat-parts.js";
import * as Message from "../message/message-parts.js";
import * as ChatOutline from "./chat-outline-parts.js";

type Turn = { id: string; from: "user" | "assistant"; text: string };

const answer = (lines: number) =>
	Array.from({ length: lines }, (_, index) => `Line ${index + 1}: check the policy.`).join("\n");

const questions = ["What's live?", "Which endpoints have no policy?", "Add a rate limit."];

function turnsWith(lastAnswerLines: number): Turn[] {
	return questions.flatMap((text, index) => [
		{ id: `q${index}`, from: "user" as const, text },
		{
			id: `a${index}`,
			from: "assistant" as const,
			text: answer(index === questions.length - 1 ? lastAnswerLines : 30),
		},
	]);
}

function Transcript({ turns }: { turns: Turn[] }) {
	return (
		<div>
			<ChatOutline.Root>
				<ChatOutline.Trigger />
				<ChatOutline.Content>
					{turns
						.filter((turn) => turn.from === "user")
						.map((turn) => (
							<ChatOutline.Item key={turn.id} target={turn.id}>
								{turn.text}
							</ChatOutline.Item>
						))}
				</ChatOutline.Content>
			</ChatOutline.Root>
			<Chat.Root>
				{/* The tests load no Tailwind, so the viewport scrolls through inline styles. */}
				<Chat.Viewport style={{ height: 200, overflowY: "auto" }}>
					<Chat.Content aria-label="Chat">
						{turns.map((turn) => (
							<Message.Root
								key={turn.id}
								id={turn.id}
								from={turn.from}
								style={{ scrollMarginTop: 16 }}
							>
								<Message.Content style={{ whiteSpace: "pre-wrap" }}>{turn.text}</Message.Content>
							</Message.Root>
						))}
					</Chat.Content>
				</Chat.Viewport>
			</Chat.Root>
		</div>
	);
}

function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		requestAnimationFrame(() => {
			resolve();
		});
	});
}

function viewport(): HTMLElement {
	const element = screen
		.getByRole("feed", { name: "Chat" })
		.closest<HTMLElement>('[data-slot~="chat-viewport"]');
	if (element == null) {
		throw new Error("Chat.Viewport did not render.");
	}
	return element;
}

/** The message's top, from the viewport's top, in pixels. */
function offsetInView(id: string): number {
	const message = document.getElementById(id);
	if (message == null) {
		throw new Error(`No message ${id}.`);
	}
	return message.getBoundingClientRect().top - viewport().getBoundingClientRect().top;
}

function item(name: string): HTMLElement {
	return screen.getByRole("button", { name });
}

describe("ChatOutline", () => {
	test("marks the messages in view, and the first of them as current", async () => {
		const user = userEvent.setup();
		render(<Transcript turns={turnsWith(30)} />);

		await user.click(screen.getByRole("button", { name: "Chat outline" }));

		// The view starts at the end, where only the last question's answer shows.
		expect(item("Add a rate limit.")).toHaveAttribute("aria-current", "location");
		expect(item("Add a rate limit.")).not.toHaveAttribute("data-in-view");
		expect(item("What's live?")).not.toHaveAttribute("aria-current");
		expect(item("Add a rate limit.")).toHaveFocus();
	});

	test("a press jumps to the message, moves focus to it, and the marks follow", async () => {
		const user = userEvent.setup();
		render(<Transcript turns={turnsWith(30)} />);

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		await user.click(item("Which endpoints have no policy?"));

		await waitFor(() => {
			expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
		});
		expect(document.getElementById("q1")).toHaveFocus();
		expect(screen.queryByRole("button", { name: "What's live?" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		expect(item("Which endpoints have no policy?")).toHaveAttribute("aria-current", "location");
		expect(item("Which endpoints have no policy?")).toHaveAttribute("data-in-view");
		expect(item("Add a rate limit.")).not.toHaveAttribute("data-in-view");
	});

	test("a jump before the scroll event of the last follow stays at the message", async () => {
		render(<Transcript turns={turnsWith(30)} />);
		// Why `fireEvent`: it waits for no frame. The mount scrolled the viewport to its end, and the
		// scroll event of that scroll is still on its way when the press releases the view.
		fireEvent.click(screen.getByRole("button", { name: "Chat outline" }));
		fireEvent.click(item("Which endpoints have no policy?"));

		await waitFor(() => {
			expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
		});
	});

	test("a jump up while an answer streams stays at the message", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Transcript turns={turnsWith(5)} />);

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		await user.click(item("Which endpoints have no policy?"));
		// Why at once: a chunk that lands before the first scroll frame pulled the view back to the end.
		rerender(<Transcript turns={turnsWith(10)} />);
		rerender(<Transcript turns={turnsWith(20)} />);

		await waitFor(() => {
			expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
		});
		rerender(<Transcript turns={turnsWith(40)} />);
		// Why two frames: the follow observers run after layout, before the next paint.
		await nextFrame();
		await nextFrame();
		expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
	});

	test("a message sent during a jump follows again after a small scroll up and back", async () => {
		const user = userEvent.setup();
		const sent: Turn[] = [...turnsWith(5), { id: "q3", from: "user", text: "Thanks." }];
		const { rerender } = render(<Transcript turns={turnsWith(5)} />);
		const gap = () => viewport().scrollHeight - viewport().clientHeight - viewport().scrollTop;

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		await user.click(item("Which endpoints have no policy?"));
		// Why at once: the send lands before the first frame of the jump.
		rerender(<Transcript turns={sent} />);
		await waitFor(() => expect(gap()).toBeLessThanOrEqual(1));
		const top = viewport().scrollTop;
		viewport().dispatchEvent(
			new WheelEvent("wheel", { deltaY: -2, bubbles: true, cancelable: true }),
		);
		viewport().scrollTo({ top: top - 2, behavior: "instant" });
		await nextFrame();
		viewport().scrollTo({ top, behavior: "instant" });
		await nextFrame();
		rerender(<Transcript turns={[...sent, { id: "a3", from: "assistant", text: answer(1) }]} />);

		await waitFor(() => expect(gap()).toBeLessThanOrEqual(1));
	});

	test("a jump in a short chat keeps following the end as an answer streams", async () => {
		const user = userEvent.setup();
		const short = (lines: number): Turn[] => [
			{ id: "q0", from: "user", text: "What's live?" },
			{ id: "a0", from: "assistant", text: answer(lines) },
		];
		const { rerender } = render(<Transcript turns={short(1)} />);

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		await user.click(item("What's live?"));
		rerender(<Transcript turns={short(40)} />);

		await waitFor(() => {
			const element = viewport();
			expect(element.scrollHeight - element.clientHeight - element.scrollTop).toBeLessThanOrEqual(
				1,
			);
		});
	});

	test("with reduced motion, a jump lands at once, even in a smooth scroller", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		try {
			const user = userEvent.setup();
			render(<Transcript turns={turnsWith(30)} />);
			viewport().style.scrollBehavior = "smooth";

			await user.click(screen.getByRole("button", { name: "Chat outline" }));
			await user.click(item("Which endpoints have no policy?"));

			expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
		} finally {
			await commands.emulateMedia({ reducedMotion: "no-preference" });
		}
	});

	test("marks a message that a taller viewport reveals, with no scroll", async () => {
		const user = userEvent.setup();
		render(<Transcript turns={turnsWith(30)} />);
		viewport().scrollTo({ top: 0, behavior: "instant" });

		await user.click(screen.getByRole("button", { name: "Chat outline" }));
		expect(item("Which endpoints have no policy?")).not.toHaveAttribute("data-in-view");
		viewport().style.height = `${offsetInView("q1") + 40}px`;

		await waitFor(() => {
			expect(item("Which endpoints have no policy?")).toHaveAttribute("data-in-view");
		});
	});

	test("works by keyboard", async () => {
		const user = userEvent.setup();
		render(<Transcript turns={turnsWith(30)} />);

		screen.getByRole("button", { name: "Chat outline" }).focus();
		await user.keyboard("{Enter}");
		expect(item("Add a rate limit.")).toHaveFocus();
		await user.keyboard("{Shift>}{Tab}{/Shift}");
		expect(item("Which endpoints have no policy?")).toHaveFocus();
		await user.keyboard("{Enter}");

		await waitFor(() => {
			expect(document.getElementById("q1")).toHaveFocus();
			expect(Math.abs(offsetInView("q1") - 16)).toBeLessThanOrEqual(2);
		});
		const trigger = screen.getByRole("button", { name: "Chat outline" });
		trigger.focus();
		await user.keyboard("{Enter}");
		expect(item("Which endpoints have no policy?")).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(trigger).toHaveFocus();
	});
});
