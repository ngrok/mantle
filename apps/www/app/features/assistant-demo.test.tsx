// @vitest-environment happy-dom
import { TooltipProvider } from "@ngrok/mantle/tooltip";
import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantDemo, isAssistantPath } from "~/features/assistant-demo";
import { resetMockAccount } from "~/features/chat-mock";

// Why a stub: happy-dom has no View Transitions. It runs the update at once,
// the way React falls back in a browser without them, and the count is the
// only trace of which navigations asked for one. React passes an options
// object with the update in it.
const startViewTransition = vi.fn<
	(update: (() => void) | { update: () => void }) => ViewTransition
>((update) => {
	if (typeof update === "function") {
		update();
	} else {
		update.update();
	}
	return {
		finished: Promise.resolve(),
		ready: Promise.resolve(),
		updateCallbackDone: Promise.resolve(),
		skipTransition: () => {},
		types: new Set<string>(),
	};
});

beforeEach(() => {
	Object.defineProperty(document, "startViewTransition", {
		configurable: true,
		value: startViewTransition,
	});
});

afterEach(() => {
	vi.useRealTimers();
	// Why: the mock account outlives a test, and a daily limit would refuse the next one.
	resetMockAccount();
	startViewTransition.mockClear();
	Reflect.deleteProperty(document, "startViewTransition");
});

const composerName = "Message the assistant";

/** The docs site mounts a `TooltipProvider` in `root.tsx`; the sidebar rows need it. */
function renderDemo() {
	return render(
		<TooltipProvider>
			<AssistantDemo />
		</TooltipProvider>,
	);
}

describe("isAssistantPath", () => {
	it.each([
		["/assistant", true],
		["/assistant/c_123", true],
		// The router matches case-insensitively and decodes the pathname.
		["/Assistant/", true],
		["/assi%73tant", true],
		["/assistants", false],
		["/endpoints", false],
	])("%s → %s", (pathname, expected) => {
		expect(isAssistantPath(pathname)).toBe(expected);
	});
});

describe("AssistantDemo", () => {
	it("renders the chat in main on the assistant route and in the panel elsewhere", async () => {
		const user = userEvent.setup();
		renderDemo();

		expect(
			within(screen.getByRole("main")).queryByRole("textbox", { name: composerName }),
		).not.toBeNull();
		expect(screen.queryByRole("complementary", { name: "Assistant" })).toBeNull();

		await user.click(screen.getByRole("link", { name: "Endpoints" }));

		const panel = screen.getByRole("complementary", { name: "Assistant" });
		expect(within(panel).queryByRole("textbox", { name: composerName })).not.toBeNull();
		expect(
			within(screen.getByRole("main")).queryByRole("textbox", { name: composerName }),
		).toBeNull();
	});

	it("runs a view transition only when a navigation crosses the assistant's route", async () => {
		const user = userEvent.setup();
		renderDemo();

		await user.click(screen.getByRole("link", { name: "Endpoints" }));
		expect(startViewTransition).toHaveBeenCalledTimes(1);

		await user.click(screen.getByRole("link", { name: "Domains" }));
		expect(startViewTransition).toHaveBeenCalledTimes(1);

		await user.click(screen.getByRole("link", { name: "Assistant" }));
		expect(startViewTransition).toHaveBeenCalledTimes(2);
	});

	it("keeps the answer streaming across the crossing", async () => {
		// Why shouldAdvanceTime: user-event drains its actions with a `setTimeout(0)`
		// that a frozen vitest clock never fires, so every `user.*` call would hang.
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderDemo();

		await user.click(screen.getByRole("button", { name: "Give me an overview of my account" }));
		await user.keyboard("{Enter}");
		await act(async () => {
			await vi.advanceTimersByTimeAsync(300);
		});
		await user.click(screen.getByRole("link", { name: "Endpoints" }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});

		const panel = screen.getByRole("complementary", { name: "Assistant" });
		expect(within(panel).queryByRole("button", { name: "Retry" })).not.toBeNull();
	});

	it("puts a starting point's prompt in the composer without sending it", async () => {
		const user = userEvent.setup();
		renderDemo();

		await user.click(screen.getByRole("button", { name: "How close am I to my plan limits?" }));

		const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: composerName });
		expect(field.value).toMatch(/^How close am I to my plan limits this billing period\?/);
		expect(document.activeElement).toBe(field);
		// The starting points stay until the first message sends.
		expect(screen.queryByRole("list", { name: "Starting points" })).not.toBeNull();
	});

	it("asks before a change, and makes it once the person approves", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderDemo();

		await user.click(
			screen.getByRole("button", {
				name: "Lock down my endpoint so only certain paths or IPs can reach it",
			}),
		);
		await user.keyboard("{Enter}");
		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});
		const request = screen.getByRole("group", {
			name: "Apply this Traffic Policy to https://api.acme-demo.ngrok.app",
		});
		await user.click(within(request).getByRole("button", { name: "Approve" }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});

		expect(screen.queryByText("You approved this change.")).not.toBeNull();
		expect(screen.queryByText(/The policy is live/)).not.toBeNull();
	});

	it("runs a scenario from the menu: the daily limit locks the composer", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderDemo();

		await user.click(screen.getByRole("button", { name: "Scenarios" }));
		await user.click(screen.getByRole("menuitem", { name: "Daily limit, Free or Hobbyist" }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(5_000);
		});

		expect(screen.queryByText("You've used today's assistant messages")).not.toBeNull();
		expect(screen.getByRole("link", { name: "Upgrade your plan" })).toHaveProperty(
			"href",
			"https://ngrok.com/pricing",
		);
		expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: composerName }).disabled).toBe(
			true,
		);
	});

	it("keeps a translated work line working when its step ends", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderDemo();

		await user.click(screen.getByRole("button", { name: "Scenarios" }));
		await user.click(screen.getByRole("menuitem", { name: "A tool call fails" }));
		let running = screen.queryByRole("button", { name: /^Running get_usage/ });
		for (let step = 0; running == null && step < 200; step++) {
			await act(async () => {
				await vi.advanceTimersByTimeAsync(25);
			});
			running = screen.queryByRole("button", { name: /^Running get_usage/ });
		}
		// Why a span: a translator moves each text node into a `<font>`, which the DOM types mark as deprecated.
		const walker = document.createTreeWalker(running ?? document.body, NodeFilter.SHOW_TEXT);
		const texts: Text[] = [];
		for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
			if (node instanceof Text && node.parentElement?.closest("[translate=no]") == null) {
				texts.push(node);
			}
		}
		for (const text of texts) {
			const font = document.createElement("span");
			font.textContent = `[${text.data}]`;
			text.replaceWith(font);
		}
		await act(async () => {
			await vi.advanceTimersByTimeAsync(30_000);
		});

		expect(running).not.toBeNull();
		expect(
			screen.getByRole("button", { name: /ran 1 tool, 1 failed/ }).getAttribute("aria-expanded"),
		).toBe("false");
	});

	it("runs a refusal scenario: its notice offers a new conversation, not Retry", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		renderDemo();

		await user.click(screen.getByRole("button", { name: "Scenarios" }));
		await user.click(screen.getByRole("menuitem", { name: "Conversation too long" }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(5_000);
		});

		expect(screen.getByRole("alert").textContent).toContain(
			"This conversation is too long for the assistant",
		);
		expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
		await user.click(screen.getByRole("button", { name: "Start a new conversation" }));
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("carries the draft and the caret across the crossing", async () => {
		const user = userEvent.setup();
		renderDemo();

		await user.type(screen.getByRole("textbox", { name: composerName }), "hello");
		screen
			.getByRole<HTMLTextAreaElement>("textbox", { name: composerName })
			.setSelectionRange(2, 2);
		// Why a click on no element: a click on a link would take focus from the field.
		await act(async () => {
			screen.getByRole("link", { name: "Endpoints" }).click();
		});

		const field = within(
			screen.getByRole("complementary", { name: "Assistant" }),
		).getByRole<HTMLTextAreaElement>("textbox", { name: composerName });
		expect(field.value).toBe("hello");
		expect(document.activeElement).toBe(field);
		expect(field.selectionStart).toBe(2);
	});
});
