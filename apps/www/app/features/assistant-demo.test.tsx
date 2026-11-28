// @vitest-environment happy-dom
import { TooltipProvider } from "@ngrok/mantle/tooltip";
import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantDemo, isAssistantPath } from "~/features/assistant-demo";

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

		await user.click(
			screen.getByRole("button", { name: "Which endpoints have no traffic policy?" }),
		);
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
