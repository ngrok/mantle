"use client";

import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import { commands } from "vitest/browser";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";
import * as Drawer from "./drawer-parts.js";

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	// Why all of mantle.css: the exit and enter of the panel read its animations.
	styleElement.textContent = await commands.tailwindCss(
		[
			"./drawer.tsx",
			"./drawer.browser.test.tsx",
			"../dialog/native-primitive.tsx",
			"../dropdown-menu/dropdown-menu.tsx",
		],
		{ mantleCss: true },
	);
	document.head.append(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

function Filters({
	dismissible,
	onOpenChange,
}: {
	dismissible?: boolean;
	onOpenChange?: (open: boolean) => void;
}) {
	return (
		<Drawer.Root dismissible={dismissible} onOpenChange={onOpenChange}>
			<Drawer.Trigger>Filters</Drawer.Trigger>
			<Drawer.Content>
				<Drawer.Header>
					<Drawer.Title>Filters</Drawer.Title>
				</Drawer.Header>
				<Drawer.Body>
					<input aria-label="Search" />
					<p>Status</p>
				</Drawer.Body>
				<Drawer.Footer>
					<Drawer.Close>Done</Drawer.Close>
				</Drawer.Footer>
			</Drawer.Content>
		</Drawer.Root>
	);
}

/** The panel inside an open drawer's `<dialog>`. */
function panelOf(dialog: HTMLElement): HTMLElement {
	const panel = dialog.querySelector("[data-slot='drawer-content']");
	if (!(panel instanceof HTMLElement)) {
		throw new Error("expected a drawer panel");
	}
	return panel;
}

/**
 * Drags the panel down from its grab handle by `distance` pixels, in steps.
 * Returns the release.
 */
function dragDown(panel: HTMLElement, distance: number) {
	const handle = panel.querySelector("[data-slot='drawer-handle']");
	if (!(handle instanceof HTMLElement)) {
		throw new Error("expected a drawer handle");
	}
	const { left, top, width } = handle.getBoundingClientRect();
	const x = left + width / 2;
	const base = { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: x };
	handle.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientY: top }));
	const steps = 10;
	for (let step = 1; step <= steps; step++) {
		document.dispatchEvent(
			new PointerEvent("pointermove", { ...base, clientY: top + (distance * step) / steps }),
		);
	}
	return () =>
		document.dispatchEvent(new PointerEvent("pointerup", { ...base, clientY: top + distance }));
}

/**
 * Makes the exit of the panel and the scrim last 10s for one test. Why: a
 * test that acts during the exit must not race the real 150ms exit. A slow
 * runner can end that exit before the test acts.
 */
function holdExit() {
	const style = document.createElement("style");
	style.textContent = `[data-slot~="drawer-content"][data-closing] { transition-duration: 10s; }
dialog[data-closing]::backdrop { animation-duration: 10s; }`;
	document.head.append(style);
	onTestFinished(() => style.remove());
}

/**
 * Resolves when `dialog` closes. Why not a `waitFor` on the DOM: the dialog
 * closes when its exit animations end, and WebKit on a GitHub runner can
 * render no frame for longer than the 1s that `waitFor` allows.
 */
function closeOf(dialog: HTMLElement) {
	return new Promise((resolve) => {
		dialog.addEventListener("close", resolve, { once: true });
	});
}

/**
 * Ends the enter of the panel and the scrim at once. Why not wait for it: a
 * slow runner can take longer than `waitFor` allows.
 */
function finishEnter(dialog: HTMLElement) {
	for (const animation of dialog.getAnimations({ subtree: true })) {
		animation.finish();
	}
}

describe("Drawer", () => {
	test("opens as a modal named by its title, and a long drag down closes it", async () => {
		const user = userEvent.setup();
		render(<Filters />);
		const trigger = screen.getByRole("button", { name: "Filters" });
		await user.click(trigger);
		const dialog = await screen.findByRole("dialog", { name: "Filters" });
		expect(dialog.matches(":modal")).toBe(true);
		// Why: focus on the field would open the on-screen keyboard over the drawer.
		expect(document.activeElement).toBe(dialog);
		const panel = panelOf(dialog);

		const release = dragDown(panel, panel.offsetHeight * 0.6);
		// Why the swipe value: the scrim fades with the drag.
		expect(Number(dialog.style.getPropertyValue("--drawer-swipe"))).toBeGreaterThan(0.4);
		const closed = closeOf(dialog);
		release();

		await closed;
		// Why a `waitFor` after the close: React unmounts the content in a later task.
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
		expect(document.activeElement).toBe(trigger);
	});

	test("stays open after a long drag, Escape, and back when not dismissible", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(<Filters dismissible={false} onOpenChange={onOpenChange} />);
		await user.click(screen.getByRole("button", { name: "Filters" }));
		const dialog = await screen.findByRole("dialog", { name: "Filters" });
		const panel = panelOf(dialog);
		dragDown(panel, panel.offsetHeight * 0.8)();
		// Why: the drag turns off text selection, and the spring back restores it.
		expect(panel.style.userSelect).toBe("");
		await user.keyboard("{Escape}");
		// Why a `cancel` event: the back gesture sends it, with no Escape keydown.
		dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
		// Why the one call: the open. The drag, Escape, and back ask for no close.
		expect(onOpenChange.mock.calls).toEqual([[true]]);
		expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
		const closed = closeOf(dialog);
		await user.click(screen.getByRole("button", { name: "Done" }));
		await closed;
		await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
	});

	test("goes back to rest when a controlled owner keeps it open after a long drag", async () => {
		render(
			<Drawer.Root open onOpenChange={() => {}}>
				<Drawer.Content aria-label="Edit">
					<Drawer.Body>Name</Drawer.Body>
				</Drawer.Content>
			</Drawer.Root>,
		);
		const dialog = await screen.findByRole("dialog", { name: "Edit" });
		const panel = panelOf(dialog);
		dragDown(panel, panel.offsetHeight * 0.8)();
		await waitFor(() => expect(dialog.style.getPropertyValue("--drawer-swipe")).toBe("0"));
		expect(panel.style.translate).toBe("");
		expect(dialog.matches(":modal")).toBe(true);
	});

	test("gives a press on a menu trigger in the header to the menu, not to a drag", async () => {
		const onSelect = vi.fn<() => void>();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(
			<Drawer.Root open onOpenChange={onOpenChange}>
				<Drawer.Content aria-label="Edit">
					<Drawer.Header>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>Sort</DropdownMenu.Trigger>
							<DropdownMenu.Content>
								<DropdownMenu.Item>Name</DropdownMenu.Item>
								<DropdownMenu.Item onSelect={onSelect}>Date</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Drawer.Header>
					<Drawer.Body style={{ minHeight: 300 }} />
				</Drawer.Content>
			</Drawer.Root>,
		);
		const dialog = await screen.findByRole("dialog", { name: "Edit" });
		await waitFor(() => expect(panelOf(dialog).getAnimations()).toHaveLength(0));
		const trigger = screen.getByRole("button", { name: "Sort" });
		const { left, top } = trigger.getBoundingClientRect();
		const base = { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: left + 4 };
		trigger.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientY: top + 4 }));
		const item = await screen.findByRole("menuitem", { name: "Date" });
		const itemTop = item.getBoundingClientRect().top;
		for (let step = 1; step <= 10; step++) {
			document.dispatchEvent(
				new PointerEvent("pointermove", { ...base, clientY: top + ((itemTop - top) * step) / 10 }),
			);
		}
		item.dispatchEvent(new PointerEvent("pointerup", { ...base, clientY: itemTop + 4 }));

		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(panelOf(dialog).style.translate).toBe("");
	});

	test("lets a drag on a control with no popup move the panel", async () => {
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(
			<Drawer.Root open onOpenChange={onOpenChange}>
				<Drawer.Content aria-label="Edit">
					<Drawer.Header>
						<button type="button" aria-haspopup={false}>
							Mark
						</button>
					</Drawer.Header>
					<Drawer.Body style={{ minHeight: 200 }} />
				</Drawer.Content>
			</Drawer.Root>,
		);
		const panel = panelOf(await screen.findByRole("dialog", { name: "Edit" }));
		await waitFor(() => expect(panel.getAnimations()).toHaveLength(0));
		const mark = screen.getByRole("button", { name: "Mark" });
		const { left, top } = mark.getBoundingClientRect();
		const base = { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: left + 4 };
		mark.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientY: top + 4 }));
		for (let step = 1; step <= 10; step++) {
			document.dispatchEvent(
				new PointerEvent("pointermove", {
					...base,
					clientY: top + 4 + panel.offsetHeight * 0.06 * step,
				}),
			);
		}
		document.dispatchEvent(
			new PointerEvent("pointerup", { ...base, clientY: top + 4 + panel.offsetHeight * 0.6 }),
		);

		expect(onOpenChange.mock.calls).toEqual([[false]]);
	});

	test.each([
		["pan-x pinch-zoom", []],
		["none", []],
		["pan-y pinch-zoom", [[false]]],
	] as const)(
		"a drag down on content with `touch-action: %s` closes the drawer: %j",
		async (touchAction, calls) => {
			const onOpenChange = vi.fn<(open: boolean) => void>();
			render(
				<Drawer.Root open onOpenChange={onOpenChange}>
					<Drawer.Content aria-label="Edit">
						<Drawer.Body style={{ minHeight: 200 }}>
							<div data-testid="control" style={{ touchAction, height: 80 }} />
						</Drawer.Body>
					</Drawer.Content>
				</Drawer.Root>,
			);
			const panel = panelOf(await screen.findByRole("dialog", { name: "Edit" }));
			await waitFor(() => expect(panel.getAnimations()).toHaveLength(0));
			const control = screen.getByTestId("control");
			const { left, top } = control.getBoundingClientRect();
			const base = { pointerId: 1, isPrimary: true, button: 0, bubbles: true, clientX: left + 4 };
			control.dispatchEvent(new PointerEvent("pointerdown", { ...base, clientY: top + 4 }));
			for (let step = 1; step <= 10; step++) {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						...base,
						clientY: top + 4 + panel.offsetHeight * 0.06 * step,
					}),
				);
			}
			document.dispatchEvent(
				new PointerEvent("pointerup", { ...base, clientY: top + 4 + panel.offsetHeight * 0.6 }),
			);

			expect(onOpenChange.mock.calls).toEqual(calls);
		},
	);

	test("puts the scrim back on a reopen during the exit with no panel transition", async () => {
		function Controlled() {
			const [open, setOpen] = useState(true);
			return (
				<>
					<button type="button" onClick={() => setOpen(true)}>
						Reopen
					</button>
					<Drawer.Root open={open} onOpenChange={setOpen}>
						<Drawer.Content aria-label="Edit" className="transition-none">
							<Drawer.Body style={{ minHeight: 300 }}>Name</Drawer.Body>
						</Drawer.Content>
					</Drawer.Root>
				</>
			);
		}
		holdExit();
		render(<Controlled />);
		const dialog = await screen.findByRole("dialog", { name: "Edit" });
		const panel = panelOf(dialog);
		finishEnter(dialog);
		dragDown(panel, panel.offsetHeight * 0.5)();
		await waitFor(() => expect(dialog).toHaveAttribute("data-closing"));
		// Why two frames: the reopen comes after the release's own cleanup frame.
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		expect(dialog).toHaveAttribute("data-closing");
		screen.getByRole("button", { name: "Reopen" }).click();

		await waitFor(() => expect(dialog.style.getPropertyValue("--drawer-swipe")).toBe("0"));
		expect(panel.style.userSelect).toBe("");
	});

	test("reverses from where it is when a controlled owner reopens it during the exit", async () => {
		function Controlled() {
			const [open, setOpen] = useState(true);
			return (
				<>
					<button type="button" onClick={() => setOpen((value) => !value)}>
						Toggle
					</button>
					<Drawer.Root open={open} onOpenChange={setOpen}>
						<Drawer.Content aria-label="Edit">
							<Drawer.Body style={{ minHeight: 300 }}>Name</Drawer.Body>
						</Drawer.Content>
					</Drawer.Root>
				</>
			);
		}
		holdExit();
		render(<Controlled />);
		const dialog = await screen.findByRole("dialog", { name: "Edit" });
		const panel = panelOf(dialog);
		const toggle = screen.getByRole("button", { name: "Toggle" });
		// Why: the exit must start from rest.
		finishEnter(dialog);
		const rest = panel.getBoundingClientRect().top;

		toggle.click();
		// Why a quarter: the reverse must have a distance to cover over the frames below.
		await expect
			.poll(() => panel.getBoundingClientRect().top, { timeout: 5000 })
			.toBeGreaterThan(rest + panel.offsetHeight / 4);
		toggle.click();
		const tops: number[] = [];
		for (let frame = 0; frame < 4; frame++) {
			await new Promise(requestAnimationFrame);
			tops.push(panel.getBoundingClientRect().top);
		}

		// Why: an enter that starts over jumps to the closed pose, a full height down.
		expect(Math.max(...tops)).toBeLessThan(rest + panel.offsetHeight - 1);
		expect(tops.at(-1)).toBeLessThan(Math.max(...tops));
		await waitFor(() => expect(panel.getBoundingClientRect().top).toBe(rest));
	});

	test("stays on the bottom edge while a drag pulls it up", async () => {
		render(
			<Drawer.Root open>
				<Drawer.Content aria-label="Edit" style={{ backgroundColor: "rgb(10, 32, 64)" }}>
					<Drawer.Body>Name</Drawer.Body>
				</Drawer.Content>
			</Drawer.Root>,
		);
		const dialog = await screen.findByRole("dialog", { name: "Edit" });
		const panel = panelOf(dialog);
		await waitFor(() => expect(panel.getAnimations()).toHaveLength(0));
		const release = dragDown(panel, -120);
		expect(panel.getBoundingClientRect().bottom).toBeLessThan(innerHeight);

		// Why the hit test: a gap under the panel would show the page.
		const { left, width } = panel.getBoundingClientRect();
		expect(panel.contains(document.elementFromPoint(left + width / 2, innerHeight - 2))).toBe(true);
		// Why: the stretch shows the panel's own color, not a default.
		expect(getComputedStyle(panel, "::after").backgroundColor).toBe("rgb(10, 32, 64)");
		release();
	});

	test("keeps the consumer's own inline styles through a drag", async () => {
		render(
			<Drawer.Root open>
				<Drawer.Content aria-label="Edit" style={{ userSelect: "none" }}>
					<Drawer.Body>Name</Drawer.Body>
				</Drawer.Content>
			</Drawer.Root>,
		);
		const panel = panelOf(await screen.findByRole("dialog", { name: "Edit" }));
		dragDown(panel, -24)();
		dragDown(panel, panel.offsetHeight * 0.1)();
		expect(panel.style.userSelect).toBe("none");
	});
});
