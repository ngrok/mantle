import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef, type ReactNode, type Ref, StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, onTestFinished, test } from "vitest";
import { commands, userEvent as browserUser } from "vitest/browser";
import { type ScrollAnchor, useScrollAnchor } from "../../hooks/use-scroll-anchor.js";
import * as Message from "../message/message-parts.js";
import * as Chat from "./chat-parts.js";

type Turn = { id: string; from: "user" | "assistant"; text: string };

// The tests load no Tailwind, so the viewport scrolls through inline styles.
const viewportStyle = { height: 200, overflowY: "auto" } as const;

const longAnswer = Array.from(
	{ length: 40 },
	(_, index) => `Line ${index + 1}: check the endpoint, then the policy.`,
).join("\n");

function Transcript({
	turns,
	contentRef,
	viewportRef,
	width,
	height = viewportStyle.height,
	label = "Chat",
	children,
	actions,
}: {
	turns: Turn[];
	contentRef?: Ref<HTMLDivElement>;
	viewportRef?: Ref<HTMLDivElement>;
	width?: number;
	height?: number;
	label?: string;
	children?: ReactNode;
	/** Rendered in the newest message, such as a copy button. */
	actions?: ReactNode;
}) {
	return (
		<Chat.Root>
			<Chat.Viewport ref={viewportRef} style={{ ...viewportStyle, width, height }}>
				<Chat.Content ref={contentRef} aria-label={label}>
					{turns.map((turn, index) => (
						<Message.Root key={turn.id} from={turn.from}>
							<Message.Content style={{ whiteSpace: "pre-wrap" }}>{turn.text}</Message.Content>
							{index === turns.length - 1 && actions}
						</Message.Root>
					))}
					{children}
				</Chat.Content>
			</Chat.Viewport>
			<Chat.ScrollButton />
		</Chat.Root>
	);
}

/** Waits for the observers' first callbacks, which run after layout, as a reader's first scroll does. */
function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		requestAnimationFrame(() => resolve());
	});
}

/** The viewport around the feed named `name`. */
function viewport(name = "Chat"): HTMLElement {
	const element = screen
		.getByRole("feed", { name })
		.closest<HTMLElement>('[data-slot~="chat-viewport"]');
	if (element == null) {
		throw new Error("Chat.Viewport did not render.");
	}
	return element;
}

/** The messages, oldest first. */
function messages(): HTMLElement[] {
	return screen.getAllByRole("article");
}

/** The message at `index`, from the end when negative. */
function message(index: number): HTMLElement {
	const element = messages().at(index);
	if (element == null) {
		throw new Error(`No message at ${index}.`);
	}
	return element;
}

function distanceFromEnd(element: HTMLElement): number {
	return element.scrollHeight - element.clientHeight - element.scrollTop;
}

/** The alpha, from 0 to 1, that a CSS color paints. A canvas parses every color syntax the engine serializes. */
function paintedAlpha(color: string): number {
	const context = document.createElement("canvas").getContext("2d");
	if (context == null) {
		throw new Error("No 2D canvas context.");
	}
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	return (context.getImageData(0, 0, 1, 1).data[3] ?? 0) / 255;
}

function root(): HTMLElement {
	const element = viewport().closest('[data-slot="chat"]');
	if (!(element instanceof HTMLElement)) {
		throw new Error("Chat.Root did not render.");
	}
	return element;
}

const question: Turn = { id: "q1", from: "user", text: "Which endpoints have no traffic policy?" };

describe("Chat", () => {
	test("mounts at the end of a long conversation", () => {
		render(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);

		expect(viewport().scrollTop).toBeGreaterThan(0);
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
		expect(root()).not.toHaveAttribute("data-scrolled-up");
	});

	test("follows the end while an answer streams", async () => {
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: "Line 1" }]} />,
		);

		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);

		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		expect(viewport().scrollTop).toBeGreaterThan(0);
	});

	test("stays where the reader scrolled up while the answer grows, and shows the button", async () => {
		const half = longAnswer.slice(0, longAnswer.length / 2);
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: half }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 20, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));

		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await nextFrame();

		expect(viewport().scrollTop).toBe(20);
		expect(root()).toHaveAttribute("data-scrolled-up", "");
	});

	test("follows again after the reader scrolls back to the end", async () => {
		const half = longAnswer.slice(0, longAnswer.length / 2);
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: half }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 20, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));
		viewport().scrollTo({ top: viewport().scrollHeight, behavior: "instant" });
		await waitFor(() => expect(root()).not.toHaveAttribute("data-scrolled-up"));

		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);

		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("a new message from the person follows the end again", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[question, answer]} />);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));

		rerender(
			<Transcript
				turns={[question, answer, { id: "q2", from: "user", text: "And which have one?" }]}
			/>,
		);

		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		expect(root()).not.toHaveAttribute("data-scrolled-up");
	});

	test("a new assistant message does not move a reader who scrolled up", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[question, answer]} />);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));

		rerender(
			<Transcript
				turns={[question, answer, { id: "a2", from: "assistant", text: "One more thing." }]}
			/>,
		);
		await nextFrame();

		expect(viewport().scrollTop).toBe(0);
	});

	test.each(["reduce", "no-preference"] as const)(
		"the scroll button follows and focuses with %s motion",
		async (reducedMotion) => {
			await commands.emulateMedia({ reducedMotion });
			const user = userEvent.setup();
			const half = longAnswer.slice(0, longAnswer.length / 2);
			const { rerender } = render(
				<Transcript turns={[question, { id: "a1", from: "assistant", text: half }]} />,
			);
			await nextFrame();
			viewport().scrollTo({ top: 0, behavior: "instant" });
			await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));
			viewport().style.scrollBehavior = "smooth";

			await user.click(screen.getByRole("button", { name: "Scroll to the latest message" }));
			const immediateDistance = distanceFromEnd(viewport());
			expect(reducedMotion !== "reduce" || immediateDistance <= 1).toBe(true);
			await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
			expect(messages().at(-1)).toHaveFocus();

			rerender(
				<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
			);
			await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
			expect(root()).not.toHaveAttribute("data-scrolled-up");
		},
	);

	test.each(["no-preference", "reduce"] as const)(
		"the scroll button grows in and out with %s motion",
		async (reducedMotion) => {
			await commands.emulateMedia({ reducedMotion });
			// Why compiled CSS: the browser project loads no Tailwind stylesheet.
			const css = await commands.tailwindCss("./chat.tsx");
			render(
				<>
					{/* Why the root height: the compiled `flex-1` makes the viewport's height a flex basis of 0. */}
					<style>{`${css}\n[data-slot~="chat"] { height: 200px; }`}</style>
					<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />
				</>,
			);
			await nextFrame();
			// Why a slot query: the hidden button is inert, so it has no accessible role yet.
			const button = root().querySelector<HTMLButtonElement>('[data-slot~="chat-scroll-button"]');
			if (button == null) {
				throw new Error("Chat.ScrollButton did not render.");
			}
			const settled = () => button.getAnimations().length === 0;
			// Why the animations' own promises: a slow engine can take longer than waitFor's timeout to fade.
			const finish = async () => {
				await Promise.allSettled(button.getAnimations().map((animation) => animation.finished));
				expect(settled()).toBe(true);
			};
			const style = () => getComputedStyle(button);

			viewport().scrollTo({ top: 0, behavior: "instant" });
			await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));
			expect(button.inert).toBe(false);
			expect(settled()).toBe(reducedMotion === "reduce");
			await finish();
			expect(style().opacity).toBe("1");
			expect(style().scale).toBe("1");
			expect(style().visibility).toBe("visible");

			viewport().scrollTo({ top: viewport().scrollHeight, behavior: "instant" });
			await waitFor(() => expect(root()).not.toHaveAttribute("data-scrolled-up"));
			// Why: the button leaves the tab order at once, while it still fades out.
			expect(button.inert).toBe(true);
			// Why: with motion, the exit still shows; reduced motion hides the button at once.
			expect(settled()).toBe(reducedMotion === "reduce");
			expect(style().visibility).toBe(reducedMotion === "reduce" ? "hidden" : "visible");
			await finish();
			expect(style().opacity).toBe("0");
			expect(style().visibility).toBe("hidden");
		},
	);

	test.each(["light", "dark"] as const)(
		"the scroll button stays opaque at rest, on hover, on focus, and pressed in the %s theme",
		async (theme) => {
			// Why the full stylesheet: the test reads the real token colors, and the outlined hover fill has alpha.
			const css = await commands.tailwindCss(["./chat.tsx", "../button/icon-button-variants.ts"], {
				mantleCss: true,
			});
			const html = document.documentElement;
			const previousClassName = html.className;
			html.className = theme;
			onTestFinished(() => {
				html.className = previousClassName;
			});
			render(
				<>
					{/* Why a system font: the full stylesheet sets Roobert, and a test sends no network request. */}
					<style>{`${css}\n[data-slot~="chat"] { height: 200px; font-family: monospace; }`}</style>
					<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />
				</>,
			);
			await nextFrame();
			viewport().scrollTo({ top: 0, behavior: "instant" });
			const button = await screen.findByRole("button", { name: "Scroll to the latest message" });
			// Why the alpha: a see-through fill shows the transcript and its borders behind the floating button.
			const alpha = () => paintedAlpha(getComputedStyle(button).backgroundColor);

			expect(alpha()).toBe(1);
			await browserUser.hover(button);
			expect(button.matches(":hover")).toBe(true);
			expect(alpha()).toBe(1);
			await browserUser.unhover(button);
			button.focus();
			expect(alpha()).toBe(1);
			// Why a held button: the press lasts until release, which activates it and scrolls it away.
			await browserUser.pointer({ target: button, keys: "[MouseLeft>]" });
			// Why finally: a failed assertion must not leave the mouse down for the next test.
			try {
				expect(button.matches(":active")).toBe(true);
				expect(alpha()).toBe(1);
			} finally {
				await browserUser.pointer({ keys: "[/MouseLeft]" });
			}
		},
	);

	test("Tab lands on the newest message, which alone draws the ring, and only from the keyboard", async () => {
		// Why compiled CSS: the browser project loads no Tailwind stylesheet.
		const css = await commands.tailwindCss(["./chat.tsx", "../message/message.tsx"]);
		render(
			<>
				<style>{css}</style>
				<button type="button">Before</button>
				<Transcript turns={[question, { id: "a1", from: "assistant", text: "Two have none." }]} />
				<button type="button">After</button>
			</>,
		);
		await nextFrame();
		const first = message(0);
		const newest = message(-1);
		const ring = (element: HTMLElement) => getComputedStyle(element).boxShadow;

		await browserUser.click(screen.getByRole("button", { name: "Before" }));
		await browserUser.keyboard("{Tab}");
		expect(newest).toHaveFocus();
		expect(ring(newest)).not.toBe("none");
		expect(ring(first)).toBe("none");
		expect(ring(root())).toBe("none");
		await browserUser.keyboard("{Tab}");
		expect(screen.getByRole("button", { name: "After" })).toHaveFocus();

		// Why: a click in the blank space focuses the viewport, and a key press after it must not ring the whole transcript.
		viewport().focus();
		expect(viewport().matches(":focus-visible")).toBe(true);
		expect(getComputedStyle(viewport()).outlineStyle).toBe("none");
		expect(getComputedStyle(viewport()).boxShadow).toBe("none");

		// Why: a pointer press focuses the message without :focus-visible, so no ring shows.
		await browserUser.click(first);
		expect(first).toHaveFocus();
		expect(ring(first)).toBe("none");
	});

	test("Up and Down move focus between messages, and the tab stop stays on the one the reader chose", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		render(
			<>
				<button type="button">Before</button>
				<Transcript turns={[question, answer, { ...question, id: "q2" }]} />
			</>,
		);
		await nextFrame();
		const first = message(0);
		const second = message(1);
		const newest = message(2);
		expect(messages().map((message) => message.getAttribute("aria-posinset"))).toEqual([
			"1",
			"2",
			"3",
		]);
		expect(newest).toHaveAttribute("aria-setsize", "3");
		newest.focus();

		await browserUser.keyboard("{ArrowUp}");
		expect(second).toHaveFocus();
		await browserUser.keyboard("{ArrowUp}");
		expect(first).toHaveFocus();
		// Why: the first message sits at the top of the view, below no fade.
		expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			viewport().getBoundingClientRect().top - 1,
		);
		await browserUser.keyboard("{ArrowUp}");
		expect(first).toHaveFocus();

		await browserUser.keyboard("{ArrowDown}");
		expect(second).toHaveFocus();
		expect(second.tabIndex).toBe(0);
		expect(newest.tabIndex).toBe(-1);
		await browserUser.click(screen.getByRole("button", { name: "Before" }));
		await browserUser.keyboard("{Tab}");
		expect(second).toHaveFocus();
	});

	test("Page Up and Page Down scroll the viewport from a focused message", async () => {
		render(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await nextFrame();
		const newest = messages().at(-1);
		newest?.focus({ preventScroll: true });
		const top = viewport().scrollTop;
		await browserUser.keyboard("{PageUp}");
		await waitFor(() => expect(viewport().scrollTop).toBeLessThan(top - 50));
		expect(newest).toHaveFocus();
		// Why: WebKit scrolls a page smoothly, so read the place once it stops.
		let pagedUp = Number.NaN;
		await waitFor(async () => {
			const before = viewport().scrollTop;
			await nextFrame();
			await nextFrame();
			pagedUp = viewport().scrollTop;
			expect(pagedUp).toBe(before);
		});
		await browserUser.keyboard("{PageDown}");
		await waitFor(() => expect(viewport().scrollTop).toBeGreaterThan(pagedUp + 50));
		expect(newest).toHaveFocus();
	});

	test("Control+End and Control+Home leave the conversation for its neighbors", async () => {
		render(
			<>
				<button type="button">Before</button>
				<Transcript turns={[question, { id: "a1", from: "assistant", text: "Two have none." }]} />
				<textarea aria-label="Message the assistant" />
			</>,
		);
		await nextFrame();
		messages()[0]?.focus();
		await browserUser.keyboard("{Control>}{End}{/Control}");
		expect(screen.getByRole("textbox", { name: "Message the assistant" })).toHaveFocus();
		messages()[0]?.focus();
		await browserUser.keyboard("{Control>}{Home}{/Control}");
		expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
	});

	test("a focused newest message keeps following while it streams, and a button in it keeps focus", async () => {
		const { rerender } = render(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: "Line 1" }]}
				actions={<button type="button">Copy</button>}
			/>,
		);
		await nextFrame();
		const copy = screen.getByRole("button", { name: "Copy" });
		copy.focus();
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer }]}
				actions={<button type="button">Copy</button>}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		expect(copy).toHaveFocus();

		messages().at(-1)?.focus();
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.repeat(2) }]}
				actions={<button type="button">Copy</button>}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		expect(messages().at(-1)).toHaveFocus();
	});

	test("Up to a message in view stops following, so the stream does not scroll it away", async () => {
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: "Line 1" }]} />,
		);
		await nextFrame();
		message(-1).focus();
		await browserUser.keyboard("{ArrowUp}");
		expect(message(0)).toHaveFocus();
		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await nextFrame();
		await nextFrame();
		expect(message(0).getBoundingClientRect().bottom).toBeGreaterThan(
			viewport().getBoundingClientRect().top,
		);
		expect(root()).toHaveAttribute("data-scrolled-up");
	});

	test("a scroll straight to the end after Up to a message in view follows the stream again", async () => {
		const half = longAnswer.slice(0, longAnswer.length / 2);
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: "Line 1" }]} />,
		);
		await nextFrame();
		message(-1).focus();
		await browserUser.keyboard("{ArrowUp}");
		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: half }]} />);
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up", ""));
		// Why one instant scroll: its one scroll event is already at the end.
		viewport().scrollTo({ top: viewport().scrollHeight, behavior: "instant" });
		await waitFor(() => expect(root()).not.toHaveAttribute("data-scrolled-up"));

		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);

		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("after the reader leaves for the page, a removed message does not pull focus back", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: "Two have none." };
		const { rerender } = render(
			<>
				<p>Outside</p>
				<Transcript turns={[question, answer]} />
			</>,
		);
		await nextFrame();
		await browserUser.click(message(-1));
		await browserUser.click(screen.getByText("Outside"));
		expect(document.activeElement).toBe(document.body);
		rerender(
			<>
				<p>Outside</p>
				<Transcript turns={[question, { ...answer, id: "a1-retry" }]} />
			</>,
		);
		await nextFrame();
		expect(document.activeElement).toBe(document.body);
	});

	test("a removed button hands focus to its message", async () => {
		const turns: Turn[] = [question, { id: "a1", from: "assistant", text: "Two have none." }];
		const { rerender } = render(
			<Transcript turns={turns} actions={<button type="button">Copy</button>} />,
		);
		await nextFrame();
		screen.getByRole("button", { name: "Copy" }).focus();
		rerender(<Transcript turns={turns} />);
		await waitFor(() => expect(message(-1)).toHaveFocus());
	});

	test("Control+End in a scrolling code pane stays in the pane", async () => {
		render(
			<>
				<Transcript
					turns={[question, { id: "a1", from: "assistant", text: "Here is the policy." }]}
					actions={
						// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Why: a focusable scroller, as a code block is.
						<pre tabIndex={0} style={{ height: 40, overflowY: "auto" }}>
							{longAnswer}
						</pre>
					}
				/>
				<textarea aria-label="Message the assistant" />
			</>,
		);
		await nextFrame();
		const pane = message(-1).querySelector("pre");
		pane?.focus();
		await browserUser.keyboard("{Control>}{End}{/Control}");
		expect(pane).toHaveFocus();
	});

	test("the scroll button hands focus to the viewport when the transcript empties", async () => {
		const { rerender } = render(
			<Transcript turns={[{ id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		const button = screen.getByRole("button", { name: "Scroll to the latest message" });
		button.focus();
		rerender(<Transcript turns={[]} />);
		await waitFor(() => expect(button).toHaveAttribute("inert"));
		expect(viewport()).toHaveFocus();
	});

	test("Up then Down to the newest message follows the stream again", async () => {
		const short: Turn = { id: "a1", from: "assistant", text: "Line 1" };
		const { rerender } = render(<Transcript turns={[question, short]} />);
		await nextFrame();
		message(-1).focus();
		await browserUser.keyboard("{ArrowUp}{ArrowDown}");
		expect(message(-1)).toHaveFocus();
		rerender(<Transcript turns={[question, { ...short, text: longAnswer }]} />);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("a sent message moves lost focus to the newest message, not an earlier answer", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: "Two have none." };
		const { rerender } = render(
			<Transcript turns={[question, answer]} actions={<button type="button">Suggestion</button>} />,
		);
		await nextFrame();
		screen.getByRole("button", { name: "Suggestion" }).focus();
		rerender(
			<Transcript
				turns={[
					question,
					answer,
					{ ...question, id: "q2" },
					{ id: "a2", from: "assistant", text: longAnswer },
				]}
			/>,
		);
		await waitFor(() => expect(message(-1)).toHaveFocus());
		expect(message(-1)).toHaveAttribute("tabindex", "0");
		expect(message(1)).toHaveAttribute("tabindex", "-1");
	});

	test("removing the only focused message hands focus to the viewport, which then draws the ring", async () => {
		const css = await commands.tailwindCss("./chat.tsx");
		const page = (turns: Turn[]) => (
			<>
				<style>{css}</style>
				<button type="button">Before</button>
				<Transcript turns={turns} />
			</>
		);
		const { rerender } = render(page([question]));
		await nextFrame();
		await browserUser.click(screen.getByRole("button", { name: "Before" }));
		await browserUser.keyboard("{Tab}");
		expect(message(0)).toHaveFocus();
		rerender(page([]));
		await waitFor(() => expect(viewport()).toHaveFocus());
		// Why: with no message left, the viewport is the only sign of where keyboard focus is.
		expect(viewport().matches(":focus-visible")).toBe(true);
		expect(getComputedStyle(viewport()).boxShadow).not.toBe("none");
	});

	test("Control+End from a link in a scrolling pane stays in the pane", async () => {
		render(
			<>
				<Transcript
					turns={[question, { id: "a1", from: "assistant", text: "Here is the policy." }]}
					actions={
						<pre style={{ height: 40, overflowY: "auto" }}>
							<a href="#policy">policy</a>
							{longAnswer}
						</pre>
					}
				/>
				<textarea aria-label="Message the assistant" />
			</>,
		);
		await nextFrame();
		const link = screen.getByRole("link", { name: "policy" });
		link.focus();
		await browserUser.keyboard("{Control>}{End}{/Control}");
		expect(link).toHaveFocus();
	});

	test("a moved, refocused message still hands focus on when it leaves", async () => {
		const turns: Turn[] = ["a", "b", "c"].map((id) => ({ id, from: "assistant", text: id }));
		const [a, b, c] = turns as [Turn, Turn, Turn];
		const { rerender } = render(<Transcript turns={[a, b, c]} />);
		await nextFrame();
		message(1).focus();
		rerender(<Transcript turns={[c, a, b]} />);
		await nextFrame();
		expect(message(2)).toHaveFocus();
		rerender(<Transcript turns={[c, a]} />);
		await waitFor(() => expect(message(-1)).toHaveFocus());
	});

	test("arrows skip an inert message", async () => {
		render(
			<Chat.Root>
				<Chat.Viewport style={viewportStyle}>
					<Chat.Content aria-label="Chat">
						<Message.Root from="user">
							<Message.Content>First</Message.Content>
						</Message.Root>
						<Message.Root from="assistant" inert>
							<Message.Content>Second</Message.Content>
						</Message.Root>
						<Message.Root from="user">
							<Message.Content>Third</Message.Content>
						</Message.Root>
					</Chat.Content>
				</Chat.Viewport>
			</Chat.Root>,
		);
		await nextFrame();
		const [first, , third] = document.querySelectorAll<HTMLElement>('[data-slot~="message"]');
		first?.focus();
		await browserUser.keyboard("{ArrowDown}");
		expect(third).toHaveFocus();
	});

	test("a removed focused message hands focus to the new tab stop", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: "Two have none." };
		const { rerender } = render(<Transcript turns={[question, answer]} />);
		await nextFrame();
		messages().at(-1)?.focus();
		rerender(<Transcript turns={[question, { ...answer, id: "a1-retry" }]} />);
		await waitFor(() => expect(messages().at(-1)).toHaveFocus());
	});

	test("a new viewport ref preserves following and a reader's place", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript viewportRef={() => {}} turns={[question, answer]} />);
		await nextFrame();
		rerender(
			<Transcript
				viewportRef={() => {}}
				turns={[question, { ...answer, text: longAnswer.repeat(2) }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));

		rerender(
			<Transcript
				viewportRef={() => {}}
				turns={[question, { ...answer, text: longAnswer.repeat(3) }]}
			/>,
		);
		await nextFrame();
		await nextFrame();
		expect(viewport().scrollTop).toBe(0);
		expect(root()).toHaveAttribute("data-scrolled-up");
	});

	test("prepending history does not follow, but appending a user and answer does", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[question, answer]} />);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		const history = [{ ...question, id: "older" }, question, answer];
		rerender(<Transcript turns={history} />);
		await nextFrame();
		await nextFrame();
		expect(root()).toHaveAttribute("data-scrolled-up");
		expect(distanceFromEnd(viewport())).toBeGreaterThan(100);

		rerender(
			<Transcript turns={[...history, { ...question, id: "q2" }, { ...answer, id: "a2" }]} />,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("an upward wheel over a fitting transcript does not stop following", async () => {
		const { rerender } = render(<Transcript turns={[question]} />);
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBe(0);
		viewport().dispatchEvent(new WheelEvent("wheel", { deltaY: -100 }));
		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("a restored fitting transcript follows when it grows", async () => {
		const anchorRef = createRef<ScrollAnchor>();
		function RestoredTranscript({ text }: { text: string }) {
			const contentRef = useScrollAnchor({ anchorRef });
			return <Transcript contentRef={contentRef} turns={[{ id: "a1", from: "assistant", text }]} />;
		}
		const { rerender } = render(<RestoredTranscript key="page" text="Short answer" />);
		await nextFrame();
		rerender(<RestoredTranscript key="panel" text="Short answer" />);
		await nextFrame();
		rerender(<RestoredTranscript key="panel" text={longAnswer} />);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("the button becomes inert and returns focus before content shrink hides it", async () => {
		const { rerender } = render(
			<Transcript turns={[{ id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		const button = screen.getByRole("button", { name: "Scroll to the latest message" });
		expect(button).not.toHaveAttribute("inert");
		button.focus();
		expect(button).toHaveFocus();

		rerender(<Transcript turns={[{ id: "a1", from: "assistant", text: "Short answer" }]} />);
		await waitFor(() => expect(button).toHaveAttribute("inert"));
		expect(messages().at(-1)).toHaveFocus();
		await browserUser.keyboard("{Tab}");
		expect(button).not.toHaveFocus();
	});

	test("hydrates without scrolled-up state and retains it across later renders", async () => {
		const turns: Turn[] = [question, { id: "a1", from: "assistant", text: longAnswer }];
		const container = document.createElement("div");
		container.innerHTML = renderToString(<Transcript turns={turns} />);
		document.body.append(container);
		expect(root()).not.toHaveAttribute("data-scrolled-up");
		const { rerender } = render(<Transcript turns={turns} />, { container, hydrate: true });
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
		viewport().scrollTo({ top: 25, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));

		rerender(<Transcript turns={turns} label="Renamed conversation" />);
		const renamed = viewport("Renamed conversation");
		expect(renamed.scrollTop).toBe(25);
		expect(renamed.closest('[data-slot="chat"]')).toHaveAttribute("data-scrolled-up");
	});

	test("a new user message in one conversation does not move its neighbor", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(
			<>
				<Transcript turns={[question, answer]} />
				<Transcript turns={[question, answer]} label="Other model" />
			</>,
		);
		await nextFrame();
		const other = viewport("Other model");
		viewport().scrollTo({ top: 25, behavior: "instant" });
		other.scrollTo({ top: 50, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));

		rerender(
			<>
				<Transcript turns={[question, answer]} />
				<Transcript turns={[question, answer, { ...question, id: "q2" }]} label="Other model" />
			</>,
		);
		await waitFor(() => expect(distanceFromEnd(other)).toBeLessThanOrEqual(1));
		expect(viewport().scrollTop).toBe(25);
		expect(root()).toHaveAttribute("data-scrolled-up");
		expect(other.closest('[data-slot="chat"]')).not.toHaveAttribute("data-scrolled-up");
	});

	test.each([0, 40])("restores a place at %i and shows the scroll button", async (top) => {
		const anchorRef = createRef<ScrollAnchor>();
		const turns: Turn[] = [question, { id: "a1", from: "assistant", text: longAnswer }];
		function RestoredTranscript({ turns }: { turns: Turn[] }) {
			const contentRef = useScrollAnchor({ anchorRef });
			return <Transcript contentRef={contentRef} turns={turns} />;
		}
		const { rerender } = render(
			<StrictMode>
				<RestoredTranscript key="page" turns={turns} />
			</StrictMode>,
		);
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
		viewport().scrollTo({ top, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));

		rerender(
			<StrictMode>
				<RestoredTranscript key="panel" turns={turns} />
			</StrictMode>,
		);
		await nextFrame();

		expect(viewport().scrollTop).toBeCloseTo(top, 0);
		expect(root()).toHaveAttribute("data-scrolled-up", "");
		rerender(
			<StrictMode>
				<RestoredTranscript key="panel" turns={[...turns, { ...question, id: "q2" }]} />
			</StrictMode>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("a restored place survives a wide mount that temporarily fits all the text", async () => {
		const anchorRef = createRef<ScrollAnchor>();
		function RestoredTranscript({ width }: { width: number }) {
			const contentRef = useScrollAnchor({ anchorRef });
			return (
				<Transcript
					width={width}
					contentRef={contentRef}
					turns={[{ id: "a1", from: "assistant", text: "word ".repeat(160) }]}
				/>
			);
		}
		const { rerender } = render(<RestoredTranscript key="page" width={380} />);
		await nextFrame();
		viewport().scrollTo({ top: 40, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		// Wide enough that the text fits in every engine's default font.
		rerender(<RestoredTranscript key="panel" width={1600} />);
		await nextFrame();
		expect(viewport().scrollTop).toBe(0);
		expect(distanceFromEnd(viewport())).toBe(0);

		rerender(<RestoredTranscript key="panel" width={380} />);
		await waitFor(() => expect(viewport().scrollTop).toBeCloseTo(40, 0));
		expect(root()).toHaveAttribute("data-scrolled-up");
	});

	test("a streamed append reads no layout before the next frame, and the view still follows", async () => {
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		const element = viewport();
		const scrollHeight = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
		let reads = 0;
		Object.defineProperty(element, "scrollHeight", {
			configurable: true,
			get() {
				reads += 1;
				return scrollHeight?.get?.call(element);
			},
		});
		onTestFinished(() => {
			Reflect.deleteProperty(element, "scrollHeight");
		});
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: `${longAnswer} more` }]}
			/>,
		);
		await Promise.resolve();
		expect(reads).toBe(0);
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: `${longAnswer}\n${longAnswer}` }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(element)).toBeLessThanOrEqual(1));
	});

	test("keeps following when content above the end shrinks", async () => {
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.slice(0, 1000) }]}
			/>,
		);
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
		rerender(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);

		rerender(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: "Short answer" }]} />,
		);
		expect(viewport().scrollTop).toBe(0);
		await Promise.resolve();
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.repeat(2) }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("stream updates do not jump to the end during the button's smooth scroll", async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		// Why in a scroll handler, not a poll: the update must land while the smooth scroll
		// has far to go. A poll on a slow runner can let the scroll near the end first.
		const distanceAfterUpdate = new Promise<number>((resolve) => {
			const onScroll = () => {
				if (viewport().scrollTop <= 20) {
					return;
				}
				viewport().removeEventListener("scroll", onScroll);
				rerender(
					<Transcript
						turns={[question, { id: "a1", from: "assistant", text: longAnswer + " more" }]}
					/>,
				);
				requestAnimationFrame(() => resolve(distanceFromEnd(viewport())));
			};
			viewport().addEventListener("scroll", onScroll);
		});
		await browserUser.click(screen.getByRole("button", { name: "Scroll to the latest message" }));
		expect(await distanceAfterUpdate).toBeGreaterThan(100);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("a scroll up interrupts the button before it reaches the end", async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 100, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		const topBefore = viewport().scrollTop;
		// Why a DOM click and a scroll in the same task: the smooth scroll has no frame yet, so a
		// slow runner cannot finish it before the scroll up.
		screen.getByRole("button", { name: "Scroll to the latest message" }).click();
		viewport().scrollTo({ top: topBefore - 20, behavior: "instant" });
		// Why read it back: Firefox stores a fractional scroll position at a lower
		// precision than the number that set it.
		const interruptedTop = viewport().scrollTop;
		expect(interruptedTop).toBeLessThan(topBefore - 10);
		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer + "\nMore" }]}
			/>,
		);
		await nextFrame();

		expect(viewport().scrollTop).toBe(interruptedTop);
		expect(root()).toHaveAttribute("data-scrolled-up");
	});

	test("ArrowDown during the button's smooth scroll does not strand following", async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		await browserUser.click(screen.getByRole("button", { name: "Scroll to the latest message" }));
		await waitFor(() => expect(viewport().scrollTop).toBeGreaterThan(20));
		await browserUser.keyboard("{ArrowDown}");
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));

		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.repeat(2) }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("an upward wheel that a nested scroller takes does not stop following", async () => {
		const nested = Array.from({ length: 20 }, (_, index) => `Row ${index + 1}`).join("\n");
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		const table = document.createElement("div");
		Object.assign(table.style, { maxHeight: "40px", overflowY: "auto", whiteSpace: "pre" });
		table.textContent = nested;
		message(-1).append(table);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		table.scrollTop = 30;
		table.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
		viewport().dispatchEvent(new WheelEvent("wheel", { deltaY: -100, ctrlKey: true }));

		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.repeat(2) }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		expect(root()).not.toHaveAttribute("data-scrolled-up");
	});

	test("a wheel down during the button's smooth scroll does not strand following", async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
		const { rerender } = render(
			<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />,
		);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		await browserUser.click(screen.getByRole("button", { name: "Scroll to the latest message" }));
		await waitFor(() => expect(viewport().scrollTop).toBeGreaterThan(20));
		viewport().dispatchEvent(new WheelEvent("wheel", { deltaY: 10 }));
		viewport().scrollTo({ top: viewport().scrollTop + 5, behavior: "instant" });
		await nextFrame();
		viewport().dispatchEvent(new Event("scrollend"));

		rerender(
			<Transcript
				turns={[question, { id: "a1", from: "assistant", text: longAnswer.repeat(2) }]}
			/>,
		);
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
	});

	test("unmounting the viewport clears the scrolled-up state", async () => {
		function Switching({ loading }: { loading: boolean }) {
			return (
				<Chat.Root>
					{loading ? (
						<p>Loading…</p>
					) : (
						<Chat.Viewport style={viewportStyle}>
							<Chat.Content aria-label="Chat">
								<Message.Root from="assistant">
									<Message.Content style={{ whiteSpace: "pre-wrap" }}>{longAnswer}</Message.Content>
								</Message.Root>
							</Chat.Content>
						</Chat.Viewport>
					)}
					<Chat.ScrollButton />
				</Chat.Root>
			);
		}
		const { container, rerender } = render(<Switching loading={false} />);
		await nextFrame();
		viewport().scrollTo({ top: 0, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		const conversation = root();

		rerender(<Switching loading />);

		expect(conversation).not.toHaveAttribute("data-scrolled-up");
		expect(container.querySelector('[data-slot~="chat-scroll-button"]')).toHaveAttribute("inert");
	});

	test("PageUp releases the view before another stream update", async () => {
		render(<Transcript turns={[question, { id: "a1", from: "assistant", text: longAnswer }]} />);
		await nextFrame();
		const initialTop = viewport().scrollTop;
		const content = messages().at(-1);
		content?.focus({ preventScroll: true });
		if (content == null) {
			throw new Error("The answer did not render.");
		}
		let streaming = true;
		const stream = () => {
			if (streaming) {
				content.append(" more");
				requestAnimationFrame(stream);
			}
		};
		requestAnimationFrame(stream);
		try {
			await browserUser.keyboard("{PageUp}");
			await waitFor(() => expect(viewport().scrollTop).toBeLessThan(initialTop - 50));
			expect(root()).toHaveAttribute("data-scrolled-up");
		} finally {
			streaming = false;
		}
	});
	test("follows the next update after a taller viewport pulls the reader to the end", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[answer]} />);
		await nextFrame();
		viewport().scrollTo({ top: viewport().scrollTop - 100, behavior: "instant" });
		await waitFor(() => expect(root()).toHaveAttribute("data-scrolled-up"));
		// Why: the prompt input shrinks after a send, or the window grows.
		rerender(<Transcript turns={[answer]} height={400} />);
		await waitFor(() => expect(root()).not.toHaveAttribute("data-scrolled-up"));
		rerender(
			<Transcript
				turns={[{ ...answer, text: `${longAnswer}\nMore 1\nMore 2\nMore 3` }]}
				height={400}
			/>,
		);
		await nextFrame();
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
	});

	test.each([
		{
			name: "an ArrowUp a React handler takes",
			key: "{ArrowUp}",
			extra: (
				<li>
					<button
						type="button"
						onKeyDown={(event) => event.key === "ArrowUp" && event.preventDefault()}
					>
						Option
					</button>
				</li>
			),
			target: () => screen.getByRole("button", { name: "Option" }),
		},
		{
			name: "an ArrowUp a nested scroller takes",
			key: "{ArrowUp}",
			extra: (
				<li>
					<pre
						data-testid="nested"
						// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Why: a focusable scroller, as a code block is.
						tabIndex={0}
						style={{ maxHeight: 40, overflowY: "auto", margin: 0 }}
					>
						{Array.from({ length: 20 }, (_, index) => `Row ${index + 1}`).join("\n")}
					</pre>
				</li>
			),
			target: () => {
				const pre = screen.getByTestId("nested");
				pre.scrollTop = 100;
				return pre;
			},
		},
		{
			name: "a Shift+Space that presses a button",
			key: "{Shift>} {/Shift}",
			extra: (
				<li>
					<button type="button">Copy</button>
				</li>
			),
			target: () => screen.getByRole("button", { name: "Copy" }),
		},
	])("keeps following after $name", async ({ key, extra, target }) => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[answer]}>{extra}</Transcript>);
		await nextFrame();
		target().focus({ preventScroll: true });
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		const top = viewport().scrollTop;
		await browserUser.keyboard(key);
		await nextFrame();
		expect(viewport().scrollTop).toBe(top);
		rerender(
			<Transcript turns={[{ ...answer, text: `${longAnswer}\nMore 1\nMore 2\nMore 3` }]}>
				{extra}
			</Transcript>,
		);
		await nextFrame();
		await nextFrame();
		expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1);
		expect(root()).not.toHaveAttribute("data-scrolled-up");
	});

	test("stays released after a wheel up of 1 px", async () => {
		const answer: Turn = { id: "a1", from: "assistant", text: longAnswer };
		const { rerender } = render(<Transcript turns={[answer]} />);
		await nextFrame();
		await waitFor(() => expect(distanceFromEnd(viewport())).toBeLessThanOrEqual(1));
		const top = viewport().scrollTop;
		viewport().dispatchEvent(
			new WheelEvent("wheel", { deltaY: -1, bubbles: true, cancelable: true }),
		);
		viewport().scrollTo({ top: top - 1, behavior: "instant" });
		await nextFrame();
		rerender(<Transcript turns={[{ ...answer, text: `${longAnswer}\nMore 1\nMore 2\nMore 3` }]} />);
		await nextFrame();
		await nextFrame();
		expect(viewport().scrollTop).toBe(top - 1);
	});
});
