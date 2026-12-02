// @vitest-environment happy-dom
import { Toaster, dismissToast, makeToast } from "@ngrok/mantle/toast";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { CommandPalette } from "./command-palette";

const dialogImport = vi.hoisted(() => ({ calls: 0 }));

// Why: a module factory that throws makes the dialog `import()` reject, as an old chunk does after a deploy.
vi.mock("~/components/command-palette-dialog", () => {
	dialogImport.calls += 1;
	throw new Error("Failed to fetch dynamically imported module");
});

describe("CommandPalette when the dialog fails to load", () => {
	it(
		"stays silent until the palette opens, then keeps the page and shows an error toast",
		{ timeout: 15_000 },
		async () => {
			const Stub = createRoutesStub([
				{
					path: "*",
					Component: () => (
						<>
							<Toaster />
							<CommandPalette />
						</>
					),
				},
			]);
			render(<Stub />);
			// Why a first toast: the `Toaster` shows toasts only after it loads its stack with `import()`, and a cold load on
			// a busy CI shard took longer than the waits below. Until then, an empty page does not prove the palette stayed silent.
			makeToast("Stack ready", { id: "stack-ready" });
			await screen.findByText("Stack ready", {}, { timeout: 10_000 });
			dismissToast("stack-ready");
			const toastText = "Search failed to load. Reload the page to try again.";
			// Why: the dialog must load after hydration, before the first open. Else
			// the first ⌘K suspends and feels slow.
			await waitFor(() => {
				expect(dialogImport.calls).toBe(1);
			});
			// Why: that failure must stay silent, so a `waitFor` for the toast must
			// time out.
			await expect(
				waitFor(
					() => {
						expect(screen.queryByText(toastText)).not.toBeNull();
					},
					{ timeout: 500 },
				),
			).rejects.toThrow("expected null not to be null");

			const [trigger] = screen.getAllByRole("button", { name: /search mantle/i });
			if (trigger == null) {
				throw new Error("expected a palette trigger button");
			}
			fireEvent.click(trigger);

			await waitFor(() => {
				expect(screen.queryByText(toastText)).not.toBeNull();
			});
			expect(screen.getAllByRole("button", { name: /search mantle/i })).toHaveLength(2);
		},
	);
});
