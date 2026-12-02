import { render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import * as Dialog from "../dialog/dialog-parts.js";
import * as Command from "./command-parts.js";

const edges = (list: Element) =>
	[list.hasAttribute("data-overflow-top"), list.hasAttribute("data-overflow-bottom")].join();

const Palette = () => (
	<Command.Root>
		<Command.Input placeholder="Search" />
		{/* Why the style: the compiled CSS holds only the classes in command.tsx. */}
		<Command.List style={{ maxHeight: 200 }}>
			<Command.Empty>No results</Command.Empty>
			<Command.Group heading="Fruits">
				{Array.from({ length: 15 }, (_, index) => (
					<Command.Item key={index} value={`apple ${index}`}>{`apple ${index}`}</Command.Item>
				))}
			</Command.Group>
			<Command.Group heading="Vegetables">
				{Array.from({ length: 15 }, (_, index) => (
					<Command.Item key={index} value={`carrot ${index}`}>{`carrot ${index}`}</Command.Item>
				))}
			</Command.Group>
		</Command.List>
	</Command.Root>
);

describe("Command.List edge cue (browser)", () => {
	let style: HTMLStyleElement;

	beforeAll(async () => {
		style = document.createElement("style");
		// Why the [hidden] rule: the compiled CSS has no preflight, and `flex` on
		// an item beats the browser's own `[hidden]` style.
		style.textContent = `${await commands.tailwindCss(["./command.tsx", "./presentation.tsx"])}\n[hidden] { display: none !important; }`;
		document.head.append(style);
	});

	afterAll(() => {
		style.remove();
	});

	test("the cue follows the query, and the active item stays clear of it", async () => {
		render(<Palette />);
		const list = screen.getByRole("listbox");
		const input = screen.getByPlaceholderText("Search");
		await expect.poll(() => edges(list)).toBe("false,true");

		await userEvent.type(input, "carrot 14");
		await expect.poll(() => edges(list)).toBe("false,false");
		await userEvent.clear(input);
		await expect.poll(() => edges(list)).toBe("false,true");

		await userEvent.type(input, "carrot");
		await userEvent.keyboard("{End}");
		await expect.poll(() => edges(list)).toBe("true,false");
		await userEvent.keyboard("{Home}");
		await expect.poll(() => edges(list)).toBe("false,true");
		for (let step = 0; step < 8; step++) {
			await userEvent.keyboard("{ArrowDown}");
		}
		// Why 24: the cue is 1.5rem tall.
		const active = list.querySelector("[data-highlighted]") as HTMLElement;
		expect(active.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			list.getBoundingClientRect().bottom - 24 + 0.5,
		);
	});

	test("a list that mounts in a hidden panel cues its edges once the panel shows", async () => {
		const Panel = () => {
			const [hidden, setHidden] = useState(true);
			return (
				<>
					<button type="button" onClick={() => setHidden(false)}>
						Show
					</button>
					<div hidden={hidden}>
						<Palette />
					</div>
				</>
			);
		};
		render(<Panel />);
		await userEvent.click(screen.getByRole("button", { name: "Show" }));
		await expect.poll(() => edges(screen.getByRole("listbox"))).toBe("false,true");
	});
});

describe("Command.DialogContent motion (browser)", () => {
	let style: HTMLStyleElement;

	beforeAll(async () => {
		style = document.createElement("style");
		style.textContent = await commands.tailwindCss(
			[
				"./command.tsx",
				"./presentation.tsx",
				"../dialog/dialog.tsx",
				"../dialog/native-primitive.tsx",
			],
			{ mantleCss: true },
		);
		document.head.append(style);
	});

	afterAll(() => {
		style.remove();
	});

	test("the palette opens and closes with no panel or backdrop animation", async () => {
		const Subject = () => {
			const [open, setOpen] = useState(false);
			return (
				<Command.DialogRoot open={open} onOpenChange={setOpen}>
					<button type="button" onClick={() => setOpen(true)}>
						Open
					</button>
					<Command.DialogContent>
						<Command.Input placeholder="Search" />
					</Command.DialogContent>
				</Command.DialogRoot>
			);
		};
		render(<Subject />);

		await userEvent.click(screen.getByRole("button", { name: "Open" }));
		const dialog = await vi.waitFor(() => {
			const element = document.querySelector("dialog[open]");
			expect(element).not.toBeNull();
			return element as HTMLDialogElement;
		});
		// The subtree includes `::backdrop`.
		expect(dialog.getAnimations({ subtree: true })).toHaveLength(0);

		await userEvent.keyboard("{Escape}");
		// No exit holds the close, so the `<dialog>` closes in the next frame.
		await new Promise((resolve) => {
			requestAnimationFrame(resolve);
		});
		expect(dialog.open).toBe(false);
	});

	test("a palette inside a Dialog leaves the outer backdrop's motion alone", async () => {
		render(
			<Dialog.Root defaultOpen>
				<Dialog.Content>
					<Dialog.Title>Outer</Dialog.Title>
					<Command.DialogRoot defaultOpen>
						<Command.DialogContent>
							<Command.Input placeholder="Search" />
						</Command.DialogContent>
					</Command.DialogRoot>
				</Dialog.Content>
			</Dialog.Root>,
		);

		const backdrops = await vi.waitFor(() => {
			const open = document.querySelectorAll("dialog[open]");
			expect(open).toHaveLength(2);
			return [...open].map((dialog) => getComputedStyle(dialog, "::backdrop").animationName);
		});
		// The outer Dialog renders first, and the palette portals into it.
		expect(backdrops[0]).not.toBe("none");
		expect(backdrops[1]).toBe("none");
	});
});
