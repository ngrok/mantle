import { act, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { commands, userEvent } from "vitest/browser";
import * as Toast from "./toast-parts.js";
import { makeToast, Toaster } from "./toast.js";

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	// Why all of mantle.css: the stack's transitions read the `ease-out-strong` token.
	styleElement.textContent = await commands.tailwindCss(["./toast.tsx", "./toast-stack.tsx"], {
		mantleCss: true,
	});
	document.head.append(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

function showToast(message: string) {
	act(() => {
		makeToast(
			<Toast.Root intent="info">
				<Toast.Icon />
				<Toast.Message>{message}</Toast.Message>
			</Toast.Root>,
		);
	});
}

/** The list item that holds the toast with `message`. */
async function findItem(message: string): Promise<HTMLElement> {
	const item = (await screen.findByText(message)).closest("li");
	if (item == null) {
		throw new Error(`expected a list item around "${message}"`);
	}
	return item;
}

/**
 * Waits until the expanded stack is at rest: the `ResizeObserver` has measured each toast, and each move has ended.
 *
 * Why not `waitFor`: both steps wait for rendering frames, and Chromium starts a transition only after it draws a frame.
 * Under load, frames come late, and the 1s poll of `waitFor` ends first.
 */
async function waitForStackToSettle(items: readonly HTMLElement[]) {
	expect(items[0]?.parentElement).toHaveAttribute("data-expanded");
	// Why a loop: a new measure, such as after a font swap, replaces a move with a new one, and the old one rejects.
	for (;;) {
		// Why two frames: the observer measures the toasts behind the front toast only after the expand. It reports after the frame callbacks of its frame.
		await new Promise((resolve) => {
			requestAnimationFrame(() => requestAnimationFrame(resolve));
		});
		const animations = items.flatMap((item) => item.getAnimations());
		if (animations.length === 0) {
			return;
		}
		await Promise.allSettled(animations.map((animation) => animation.finished));
	}
}

test("Toast.Root's label div generates no box, so the message stays a flex child of the root", () => {
	const { container } = render(
		<Toast.Root intent="info">
			<Toast.Icon />
			<Toast.Message>Changes saved</Toast.Message>
		</Toast.Root>,
	);

	const root = container.querySelector('[data-slot="toast"]');
	const label = root?.querySelector('[data-slot="toast-label"]');
	if (root == null || label == null) {
		throw new Error("expected a mounted toast root and its label slot");
	}

	expect(getComputedStyle(label).display).toBe("contents");
	expect(label.getClientRects()).toHaveLength(0);

	// Why the right edge: `flex-grow` computes to `1` on any element, so only a
	// message that fills the root's content box to its far edge proves the root lays it out.
	const rootStyle = getComputedStyle(root);
	const contentRight =
		root.getBoundingClientRect().right -
		Number.parseFloat(rootStyle.paddingRight) -
		Number.parseFloat(rootStyle.borderRightWidth);
	const message = screen.getByText("Changes saved");
	expect(message.getBoundingClientRect().right).toBeCloseTo(contentRight, 0);
});

/**
 * Hovers `element` with the real pointer.
 *
 * Why `act`: React commits the update of a real `pointerenter` in a later task, and `act` flushes it before the hover returns.
 */
async function hover(element: Element) {
	await act(() => userEvent.hover(element));
}

/**
 * Moves the real pointer to the top-left corner of the page, where no toast goes.
 *
 * Why: the pointer stays where an earlier test or test file in this page left it, and a toast that slides in past it expands the stack, then collapses it.
 */
async function parkPointer() {
	const corner = document.createElement("div");
	// Why 8px: Playwright refuses a target under 1px², and Vitest can scale the test frame down.
	corner.style.cssText = "position: fixed; top: 0; left: 0; width: 8px; height: 8px";
	document.body.append(corner);
	try {
		await hover(corner);
	} finally {
		corner.remove();
	}
}

describe("Toaster", () => {
	// Why park after each test too: the next test file in this page starts with the pointer where this one left it.
	beforeEach(async () => {
		await parkPointer();
		return parkPointer;
	});

	test("stacks the toasts behind the newest one, and a hover spreads them out with no overlap", async () => {
		render(<Toaster position="top-center" duration_ms={0} />);
		showToast("Oldest");
		showToast("A longer message that wraps onto a second line inside the toast card");
		showToast("Newest");
		const items = await Promise.all(
			[
				"Newest",
				"A longer message that wraps onto a second line inside the toast card",
				"Oldest",
			].map(findItem),
		);

		// Collapsed: each toast behind the front one starts inside the front toast's box, and the
		// two-line toast peeks out no further than the 14px peek, not by its own height.
		await waitFor(() => {
			const [front, second] = items.map((item) => item.getBoundingClientRect());
			expect(second?.top).toBeLessThan(front?.bottom ?? 0);
			expect(second?.bottom).toBeLessThanOrEqual((front?.bottom ?? 0) + 14 + 1);
		});

		await hover(items[0] as HTMLElement);
		await waitForStackToSettle(items);

		// Expanded: each toast starts 12px below the bottom of the toast in front of it.
		const rects = items.map((item) => item.getBoundingClientRect());
		for (let index = 1; index < rects.length; index++) {
			expect(rects[index]?.top).toBeCloseTo((rects[index - 1]?.bottom ?? 0) + 12, 0);
		}
	});

	test("equal toasts made at once spread out with no overlap, and the layout raises no ResizeObserver error", async () => {
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);
		window.addEventListener("error", onError);
		render(<Toaster position="top-center" duration_ms={0} />);
		showToast("First");
		showToast("Second");
		showToast("Third");
		const items = await Promise.all(["Third", "Second", "First"].map(findItem));
		await new Promise((resolve) => {
			requestAnimationFrame(() => requestAnimationFrame(resolve));
		});

		await hover(items[0] as HTMLElement);
		await waitForStackToSettle(items);

		const rects = items.map((item) => item.getBoundingClientRect());
		for (let index = 1; index < rects.length; index++) {
			expect(rects[index]?.top).toBeCloseTo((rects[index - 1]?.bottom ?? 0) + 12, 0);
		}
		window.removeEventListener("error", onError);
		expect(errors).toEqual([]);
	});

	test("a drag toward the right edge dismisses a toast in a right corner, and a drag the other way keeps it", async () => {
		render(<Toaster position="bottom-right" duration_ms={0} />);
		showToast("Copied");
		const item = await findItem("Copied");

		const drag = (distance: number) => {
			const { left, top, height } = item.getBoundingClientRect();
			const base = {
				pointerId: 1,
				isPrimary: true,
				button: 0,
				bubbles: true,
				clientY: top + height / 2,
			};
			item.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientX: left + 10 }));
			for (let step = 1; step <= 10; step++) {
				document.dispatchEvent(
					new PointerEvent("pointermove", { ...base, clientX: left + 10 + (distance * step) / 10 }),
				);
			}
			document.dispatchEvent(
				new PointerEvent("pointerup", { ...base, clientX: left + 10 + distance }),
			);
		};

		act(() => drag(-item.offsetWidth * 0.5));
		expect(item).not.toHaveAttribute("data-closing");

		act(() => drag(item.offsetWidth * 0.5));
		await waitFor(() => expect(screen.queryByText("Copied")).toBeNull());
	});

	test("a drag down dismisses a toast in a bottom corner, as a drag toward the side edge does", async () => {
		render(<Toaster position="bottom-right" duration_ms={0} />);
		showToast("Exported");
		const item = await findItem("Exported");

		// Why 0.8 of the height: the bottom edge dismisses past 0.75 of it. A shorter drag
		// passes only as a flick, and a synthetic burst often lands in one timer tick, where
		// the hook reads no velocity.
		act(() => {
			const { left, top } = item.getBoundingClientRect();
			const base = { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: left + 10 };
			item.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientY: top + 4 }));
			// Why 80% of the height: a slow drag must cross 75%, and the speed of a flick depends on the event times of a busy machine.
			for (let step = 1; step <= 10; step++) {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						...base,
						clientY: top + 4 + item.offsetHeight * 0.08 * step,
					}),
				);
			}
			document.dispatchEvent(
				new PointerEvent("pointerup", { ...base, clientY: top + 4 + item.offsetHeight * 0.8 }),
			);
		});

		await waitFor(() => expect(screen.queryByText("Exported")).toBeNull());
	});
});
