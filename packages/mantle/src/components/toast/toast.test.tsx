import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { MouseEvent, ReactNode } from "react";
import { createContext, useEffect, useLayoutEffect } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { findTranslatedFont, translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { preventCloseOnPromptInteraction } from "./prevent-close-on-prompt-interaction.js";
import * as Toast from "./toast-parts.js";
import { dismissToast, makeToast, resolveToastDuration, Toaster } from "./toast.js";

// Why: the effect count is the one observable trace of a `Toaster` that lets a
// server-first framework, such as ebi, skip the React start on a page with no handlers.
vi.mock("react", async (importOriginal) => {
	const react = await importOriginal<{
		useEffect: typeof useEffect;
		useLayoutEffect: typeof useLayoutEffect;
	}>();
	// Why new wrappers and not `{ spy: true }`: an autospy patches React's shared
	// export, and the next unit file in the worker inherits the spies.
	return {
		...react,
		useEffect: vi.fn<typeof react.useEffect>(react.useEffect),
		useLayoutEffect: vi.fn<typeof react.useLayoutEffect>(react.useLayoutEffect),
	};
});

function getToastRoot(container: HTMLElement) {
	return container.querySelector('[data-slot="toast"]');
}

describe("Toast", () => {
	describe("intent", () => {
		// Why the class: the bar carries no data attribute, so its class is the only observable of the `intentBackgroundColor` lookup.
		test.each([
			["danger", "bg-danger-600"],
			["info", "bg-accent-600"],
			["success", "bg-success-600"],
			["warning", "bg-warning-600"],
		] as const)(`renders intent="%s" with the %s bar accent`, (intent, barClass) => {
			const { container } = render(
				<Toast.Root intent={intent}>
					<Toast.Message>message</Toast.Message>
				</Toast.Root>,
			);
			const bar = container.querySelector('[aria-hidden="true"]');
			expect(bar).not.toBeNull();
			expect(bar).toHaveClass(barClass);
		});
	});

	describe("Icon", () => {
		// Why the class: the icon carries no intent attribute, so its tone class is the only observable of the intent `switch`.
		test.each([
			["danger", "text-danger-600"],
			["warning", "text-warning-600"],
			["success", "text-success-600"],
			["info", "text-accent-600"],
		] as const)(`renders the default icon for intent="%s" with %s`, (intent, toneClass) => {
			const { container } = render(
				<Toast.Root intent={intent}>
					<Toast.Icon />
					<Toast.Message>message</Toast.Message>
				</Toast.Root>,
			);
			const icon = container.querySelector('[data-slot~="toast-icon"]');
			expect(icon).not.toBeNull();
			expect(icon).toHaveClass(toneClass);
		});

		// Regression: the info branch rendered its default icon and ignored `svg`.
		test.each(["danger", "warning", "success", "info"] as const)(
			`renders a custom svg for intent="%s"`,
			(intent) => {
				render(
					<Toast.Root intent={intent}>
						<Toast.Icon svg={<svg data-testid="custom-icon" />} />
						<Toast.Message>message</Toast.Message>
					</Toast.Root>,
				);
				// The part's slot joins ahead of the `Icon` and `SvgOnly` slots it composes.
				expect(screen.getByTestId("custom-icon")).toHaveAttribute(
					"data-slot",
					"toast-icon icon svg-only",
				);
			},
		);
	});

	describe("makeToast", () => {
		/**
		 * A copy of `toast.js` whose stack chunk has not loaded. The toast store
		 * lives on `globalThis`, so each copy shares it.
		 */
		async function importUnloadedToast() {
			vi.resetModules();
			return import("./toast.js");
		}

		function toastTexts() {
			return Array.from(
				document.querySelectorAll('[data-slot="toast"]'),
				(toast) => toast.textContent,
			);
		}

		describe("with an older copy of mantle", () => {
			const storeKey = Symbol.for("@ngrok/mantle/toast-store");
			const host = globalThis as typeof globalThis & Record<symbol, unknown>;
			let saved: unknown;

			beforeEach(() => {
				saved = host[storeKey];
			});

			afterEach(() => {
				host[storeKey] = saved;
				// Why: a module that loaded during the test keeps the ID context of the test's store.
				vi.resetModules();
			});

			test("dismisses a toast from the ID context that the older copy created", async () => {
				const olderContext = createContext<string | number>("");
				host[storeKey] = {
					toasts: [],
					listeners: new Set(),
					count: 0,
					updates: 0,
					idContext: olderContext,
				};
				const copy = await importUnloadedToast();
				render(<copy.Toaster />);
				copy.makeToast(<p>Saved</p>, { id: "saved" });
				expect(await screen.findByText("Saved")).toBeInTheDocument();

				// Why the older provider: an older copy's stack renders the toast's parts in it.
				render(
					<olderContext.Provider value="saved">
						<copy.Action>Dismiss</copy.Action>
					</olderContext.Provider>,
				);
				await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

				await waitFor(() => {
					expect(screen.queryByText("Saved")).toBeNull();
				});
			});

			test("creates no store without an ID context when a bundle loads only dismissToast", async () => {
				host[storeKey] = undefined;
				vi.resetModules();
				const store = await import("./toast-store.js");
				store.dismissToast("saved");
				store.dismissToast();

				// Why: an older copy that loads later would read `idContext` from that store as `undefined`.
				expect(host[storeKey]).toBeUndefined();
			});

			test("leaves an ID context on the store for an older copy that loads later", async () => {
				host[storeKey] = undefined;
				const copy = await importUnloadedToast();

				// Why `Provider`: an older copy renders it, so the context must exist, not only match.
				expect(copy.ToastIdContext.Provider).toBeDefined();
				expect((host[storeKey] as { idContext?: unknown }).idContext).toBe(copy.ToastIdContext);
			});
		});

		test("shows the toasts made before the chunk loads and while it loads, newest first", async () => {
			const unloaded = await importUnloadedToast();
			const toast = (message: string) => (
				<unloaded.Root intent="info">
					<unloaded.Message>{message}</unloaded.Message>
				</unloaded.Root>
			);

			// The first call starts the load, so the second waits for the chunk.
			unloaded.makeToast(toast("Queued first"));
			unloaded.makeToast(toast("Queued second"));
			render(<unloaded.Toaster />);
			unloaded.makeToast(toast("Queued third"));

			await waitFor(() => {
				expect(toastTexts()).toEqual(["Queued third", "Queued second", "Queued first"]);
			});
		});

		test("updates a waiting toast in place when a later call reuses its id", async () => {
			const unloaded = await importUnloadedToast();

			expect(unloaded.makeToast(<p>Uploading</p>, { id: "upload" })).toBe("upload");
			unloaded.makeToast(<p>Uploaded</p>, { id: "upload" });
			render(<unloaded.Toaster />);

			expect(await screen.findByText("Uploaded")).toBeInTheDocument();
			expect(screen.queryByText("Uploading")).toBeNull();
		});

		test("keeps the page, the landmark, and the waiting toasts when the chunk fails to load", async () => {
			const chunkError = new Error("Failed to fetch dynamically imported module");
			vi.doMock("./toast-stack.js", () => {
				throw chunkError;
			});
			// Why the stub: happy-dom has no `reportError`, and the report is the only trace of the failure.
			const reportError = vi.fn<(error: unknown) => void>();
			vi.stubGlobal("reportError", reportError);
			const unloaded = await importUnloadedToast();

			unloaded.makeToast(<p>Saved before the outage</p>);
			await vi.dynamicImportSettled();
			expect(reportError).toHaveBeenCalledTimes(1);
			// Why `cause`: vitest wraps the error that a mock factory throws.
			expect(reportError).toHaveBeenLastCalledWith(expect.objectContaining({ cause: chunkError }));
			render(<unloaded.Toaster />);
			expect(screen.getByRole("region", { name: "Notifications alt+T" })).toBeInTheDocument();

			vi.doUnmock("./toast-stack.js");
			unloaded.makeToast(<p>Saved after the outage</p>);

			expect(await screen.findByText("Saved after the outage")).toBeInTheDocument();
			expect(screen.getByText("Saved before the outage")).toBeInTheDocument();
		});

		test("renders the notifications landmark while the chunk loads", async () => {
			vi.doMock("./toast-stack.js", () => new Promise(() => {}));
			const unloaded = await importUnloadedToast();
			render(<unloaded.Toaster containerAriaLabel="Alerts" />);

			// Why the hotkey in the name: the label tells a screen reader user how to reach the toasts.
			expect(screen.getByRole("region", { name: "Alerts alt+T" })).toBeInTheDocument();
			vi.doUnmock("./toast-stack.js");
		});

		test("loads the chunk when the browser is idle, so a later toast shows in the same update", async () => {
			vi.useFakeTimers({ shouldAdvanceTime: true });
			const unloaded = await importUnloadedToast();
			render(<unloaded.Toaster />);
			// Why the timers: happy-dom has no `requestIdleCallback`, so the `Toaster` loads on a timeout.
			await act(() => vi.runOnlyPendingTimersAsync());
			await vi.dynamicImportSettled();

			act(() => {
				unloaded.makeToast(<p>Copied</p>);
			});

			// Why `getByText`: a toast that waited for the chunk would not be in the document yet.
			expect(screen.getByText("Copied")).toBeInTheDocument();
			vi.useRealTimers();
		});

		test("gives every generated id a value no other toast holds, across module copies", async () => {
			const first = await importUnloadedToast();
			const second = await importUnloadedToast();
			render(<first.Toaster />);

			const firstId = first.makeToast(<p>From copy one</p>);
			second.makeToast(<p>From copy two</p>);
			first.makeToast(<p>With a look-alike custom id</p>, { id: String(firstId) });

			expect(await screen.findByText("With a look-alike custom id")).toBeInTheDocument();
			expect(screen.getByText("From copy one")).toBeInTheDocument();
			expect(screen.getByText("From copy two")).toBeInTheDocument();
		});
	});

	describe("resolveToastDuration", () => {
		test.each([
			[0, Number.POSITIVE_INFINITY],
			[-1, Number.POSITIVE_INFINITY],
			[5000, 5000],
			[undefined, undefined],
			[Number.NaN, undefined],
		])("resolves %s to %s", (input, expected) => {
			expect(resolveToastDuration(input)).toBe(expected);
		});
	});
});

describe("Toast.Root label slot", () => {
	function Harness({ children }: { children: ReactNode }) {
		return <Toast.Root intent="info">{children}</Toast.Root>;
	}

	test("wraps children in a contents label div directly under the root", () => {
		const { container } = render(
			<Toast.Root intent="info">
				<Toast.Message>Saved</Toast.Message>
			</Toast.Root>,
		);

		const root = getToastRoot(container);
		const label = root?.querySelector('[data-slot="toast-label"]');
		expect(label).toHaveTextContent("Saved");
		expect(label?.parentElement).toBe(root);
		// A `<span>` may not contain the `<p>` that `Toast.Message` renders.
		expect(label?.tagName).toBe("DIV");
	});

	test("keeps rendering when a translated text child swaps to an element", () => {
		const { container, rerender } = render(<Harness>Saving…</Harness>);
		const root = getToastRoot(container);
		if (root == null) {
			throw new Error("expected a mounted toast root");
		}
		translateTextNodes(root);
		expect(root).toHaveTextContent("[Saving…-es]");

		rerender(
			<Harness>
				<Toast.Message>Saved</Toast.Message>
			</Harness>,
		);

		expect(findTranslatedFont(root)).toBeNull();
		expect(root).toHaveTextContent("Saved");
	});

	test("keeps rendering when a translated text child unmounts", () => {
		const { container, rerender } = render(<Harness>Saving…</Harness>);
		const root = getToastRoot(container);
		if (root == null) {
			throw new Error("expected a mounted toast root");
		}
		translateTextNodes(root);
		expect(root).toHaveTextContent("[Saving…-es]");

		rerender(<Harness>{null}</Harness>);

		expect(root).toHaveTextContent("");
	});
});

describe("Toast.Action", () => {
	function renderToast(message: string, action: ReactNode) {
		render(<Toaster />);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>{message}</Toast.Message>
					{action}
				</Toast.Root>,
			);
		});
	}

	test("dismisses the toast on click", async () => {
		const user = userEvent.setup();
		renderToast("Saved", <Toast.Action>Dismiss</Toast.Action>);

		await user.click(await screen.findByRole("button", { name: "Dismiss" }));

		// Why `waitFor`: a dismissed toast stays for its exit.
		await waitFor(() => {
			expect(screen.queryByText("Saved")).toBeNull();
		});
	});

	test("runs a consumer `onClick` and still dismisses the toast", async () => {
		const user = userEvent.setup();
		const handleClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>();
		renderToast("Changes saved", <Toast.Action onClick={handleClick}>Undo</Toast.Action>);

		await user.click(await screen.findByRole("button", { name: "Undo" }));

		expect(handleClick).toHaveBeenCalledTimes(1);
		await waitFor(() => {
			expect(screen.queryByText("Changes saved")).toBeNull();
		});
	});

	test("keeps the toast when `onClick` calls `preventDefault`", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const handleClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>((event) => {
			event.preventDefault();
		});
		renderToast("Draft kept", <Toast.Action onClick={handleClick}>Keep</Toast.Action>);

		await user.click(await screen.findByRole("button", { name: "Keep" }));
		// Why past the exit: a dismissed toast leaves the document after its 200ms exit.
		await act(() => vi.advanceTimersByTimeAsync(500));

		expect(handleClick).toHaveBeenCalledTimes(1);
		expect(screen.getByText("Draft kept")).toBeInTheDocument();
		vi.useRealTimers();
	});
});

describe("Toaster", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	function showToast(message: string, options?: { duration_ms?: number; id?: string }) {
		// Why an object: TypeScript narrows a `let` to its first value, since it does not see the assignment inside the callback.
		const made: { id: string | number } = { id: "" };
		act(() => {
			made.id = makeToast(<p>{message}</p>, options);
		});
		return made.id;
	}

	test("registers no effect on the server, so it does not make the page start React", () => {
		renderToString(<Toaster />);
		expect(useEffect).toHaveBeenCalledTimes(0);
		expect(useLayoutEffect).toHaveBeenCalledTimes(0);
	});

	test("marks its list as an overlay prompt, so a toast interaction cannot close a modal", async () => {
		render(<Toaster />);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>File uploaded</Toast.Message>
					<Toast.Action>View file</Toast.Action>
				</Toast.Root>,
			);
		});
		const action = await screen.findByRole("button", { name: "View file" });

		const list = document.querySelector('[data-slot="toaster"]');
		expect(list).not.toBeNull();
		expect(list).toContainElement(action);

		// Why both halves: every mantle modal routes its outside-interaction
		// events through this guard, and only the class `Toaster` stamps makes it
		// match. Asserting one side leaves the pair one rename from a dialog that
		// closes under a toast action.
		const pointerDown = new MouseEvent("pointerdown", { bubbles: true, cancelable: true });
		action.dispatchEvent(pointerDown);
		preventCloseOnPromptInteraction(pointerDown);
		expect(pointerDown.defaultPrevented).toBe(true);
	});

	test("dismisses a toast after its duration, and a hover pauses the time that is left", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster />);
		showToast("Saved", { duration_ms: 1000 });
		const list = await screen.findByRole("list");

		await act(() => vi.advanceTimersByTimeAsync(600));
		fireEvent.pointerEnter(list, { pointerType: "mouse" });
		await act(() => vi.advanceTimersByTimeAsync(5000));
		expect(screen.getByText("Saved")).toBeInTheDocument();

		fireEvent.pointerLeave(list, { pointerType: "mouse" });
		// Why 650: the 400ms left, plus the 200ms exit. A timer that started over would still run.
		await act(() => vi.advanceTimersByTimeAsync(650));
		expect(screen.queryByText("Saved")).toBeNull();
	});

	test("keeps a toast with a `duration_ms` of 0 open until it is dismissed", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster duration_ms={1000} />);
		const id = showToast("Action required", { duration_ms: 0 });
		await screen.findByText("Action required");

		await act(() => vi.advanceTimersByTimeAsync(60_000));
		expect(screen.getByText("Action required")).toBeInTheDocument();

		act(() => dismissToast(id));
		await act(() => vi.advanceTimersByTimeAsync(250));
		expect(screen.queryByText("Action required")).toBeNull();
	});

	test("a `makeToast` with the same id and a new duration starts the timer over", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster />);
		showToast("Uploading", { id: "upload", duration_ms: 0 });
		await screen.findByText("Uploading");
		await act(() => vi.advanceTimersByTimeAsync(5000));

		showToast("Uploaded", { id: "upload", duration_ms: 1000 });
		await act(() => vi.advanceTimersByTimeAsync(1250));

		expect(screen.queryByText("Uploaded")).toBeNull();
	});

	test("keeps the timer paused while keyboard focus stays in a toast after the mouse leaves", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(<Toaster duration_ms={1000} />);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>Saved</Toast.Message>
					<Toast.Action>Undo</Toast.Action>
				</Toast.Root>,
			);
		});
		const list = await screen.findByRole("list");
		fireEvent.pointerEnter(list, { pointerType: "mouse" });
		await user.keyboard("{Alt>}t{/Alt}");
		await user.tab();
		expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();

		fireEvent.pointerLeave(list, { pointerType: "mouse" });
		await act(() => vi.advanceTimersByTimeAsync(5000));

		expect(screen.getByText("Saved")).toBeInTheDocument();
	});

	test("a `makeToast` with the same id and the same duration starts the timer over", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster />);
		showToast("Saving", { id: "save", duration_ms: 1000 });
		await screen.findByText("Saving");
		await act(() => vi.advanceTimersByTimeAsync(800));

		showToast("Saved", { id: "save", duration_ms: 1000 });
		await act(() => vi.advanceTimersByTimeAsync(800));

		expect(screen.getByText("Saved")).toBeInTheDocument();
	});

	test("keeps a toast with a custom id that looks like a generated id apart from it", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster duration_ms={0} />);
		const id = showToast("Generated");
		showToast("Look-alike", { id: String(id) });
		showToast("Third", { id: "third" });
		await screen.findByText("Third");

		act(() => dismissToast(String(id)));
		await act(() => vi.advanceTimersByTimeAsync(250));

		expect(screen.queryByText("Look-alike")).toBeNull();
		expect(screen.getByText("Generated")).toBeInTheDocument();
	});

	test("moves focus out of the stack on Escape, so no hidden control keeps it", async () => {
		const user = userEvent.setup();
		render(
			<>
				<button type="button">Save</button>
				<Toaster duration_ms={0} />
			</>,
		);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>Older</Toast.Message>
					<Toast.Action>Undo older</Toast.Action>
				</Toast.Root>,
			);
		});
		showToast("Newer");
		await screen.findByText("Newer");
		await user.click(screen.getByRole("button", { name: "Save" }));
		await user.keyboard("{Alt>}t{/Alt}");
		await user.tab();
		expect(screen.getByRole("button", { name: "Undo older" })).toHaveFocus();

		await user.keyboard("{Escape}");

		expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
	});

	test("returns focus to where it came from when Tab leaves the toasts", async () => {
		const user = userEvent.setup();
		render(
			<>
				<button type="button">First</button>
				<button type="button">Save</button>
				<Toaster duration_ms={0} />
			</>,
		);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>Saved</Toast.Message>
					<Toast.Action>Undo</Toast.Action>
				</Toast.Root>,
			);
		});
		await screen.findByText("Saved");
		await user.click(screen.getByRole("button", { name: "Save" }));
		await user.keyboard("{Alt>}t{/Alt}");
		await user.tab();
		expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();

		await user.tab();

		expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
	});

	test("a hovering pen pauses the timer as a mouse does", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		render(<Toaster duration_ms={500} />);
		showToast("Saved");
		const list = await screen.findByRole("list");

		fireEvent.pointerEnter(list, { pointerType: "pen" });
		await act(() => vi.advanceTimersByTimeAsync(2000));

		expect(screen.getByText("Saved")).toBeInTheDocument();
	});

	test("resumes the timers when a `makeToast` with the same id removes the focused action", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(
			<>
				<button type="button">Save</button>
				<Toaster />
			</>,
		);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>Uploading</Toast.Message>
					<Toast.Action>Cancel</Toast.Action>
				</Toast.Root>,
				{ id: "upload", duration_ms: 0 },
			);
		});
		await screen.findByText("Uploading");
		await user.click(screen.getByRole("button", { name: "Save" }));
		await user.keyboard("{Alt>}t{/Alt}");
		await user.tab();
		expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();

		showToast("Uploaded", { id: "upload", duration_ms: 250 });
		// Why a first short step: the lost focus surfaces in a mutation observer, and `act` applies its update when the step ends.
		await act(() => vi.advanceTimersByTimeAsync(10));
		await act(() => vi.advanceTimersByTimeAsync(600));

		expect(screen.queryByText("Uploaded")).toBeNull();
	});

	test("keeps the timer paused under the mouse after Escape collapses the stack", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		render(<Toaster duration_ms={500} />);
		showToast("Saved");
		const list = await screen.findByRole("list");
		fireEvent.pointerEnter(list, { pointerType: "mouse" });
		await user.keyboard("{Alt>}t{/Alt}");
		await user.keyboard("{Escape}");

		await act(() => vi.advanceTimersByTimeAsync(2000));

		expect(screen.getByText("Saved")).toBeInTheDocument();
	});

	test("`dismissToast` with no id removes every toast at once", async () => {
		render(<Toaster />);
		showToast("First");
		showToast("Second");
		await screen.findByText("Second");

		act(() => dismissToast());

		expect(screen.queryByText("First")).toBeNull();
		expect(screen.queryByText("Second")).toBeNull();
	});

	test("shows a toast made before the `Toaster` mounts", async () => {
		showToast("Made early");

		render(<Toaster />);

		expect(await screen.findByText("Made early")).toBeInTheDocument();
	});

	test("moves focus to the toasts on alt+T, and back when the focused toast closes", async () => {
		const user = userEvent.setup();
		render(
			<>
				<button type="button">Save</button>
				<Toaster />
			</>,
		);
		act(() => {
			makeToast(
				<Toast.Root intent="info">
					<Toast.Message>Saved</Toast.Message>
					<Toast.Action>Dismiss</Toast.Action>
				</Toast.Root>,
			);
		});
		const list = await screen.findByRole("list");
		await user.click(screen.getByRole("button", { name: "Save" }));

		await user.keyboard("{Alt>}t{/Alt}");
		expect(list).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("button", { name: "Dismiss" })).toHaveFocus();
		await user.keyboard("{Enter}");

		expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
	});
});

/**
 * Type-level contracts, owned by `pnpm typecheck` and not by a `test()`. A
 * `@ts-expect-error` that compiles is the assertion; a runtime `expect` beside
 * it reads as coverage the vitest run does not have.
 */
export function typeLevelContracts() {
	return (
		// @ts-expect-error -- intent is required on Toast.Root
		<Toast.Root>
			<Toast.Message>message</Toast.Message>
		</Toast.Root>
	);
}
