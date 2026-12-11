import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useEffect, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent as browserUser } from "vitest/browser";
import * as Popover from "../popover/popover-parts.js";
import * as DropdownMenu from "./dropdown-menu-parts.js";

/**
 * Mirrors the CSS Tailwind 4 emits for the one utility every item's label span
 * carries. Inlined so the test stays hermetic and needs no Tailwind build step:
 * a browser test loads no stylesheet, so without this the wrapper would report
 * its initial `display` and the assertion would pass for the wrong reason.
 */
const MENU_LAYOUT_STYLE = `
@layer utilities {
	.contents { display: contents; }
}
`;

/** The three parts that wrap the label a consumer passes. */
const wrappedParts = [
	{ slot: "dropdown-menu-sub-trigger", text: "Share" },
	{ slot: "dropdown-menu-checkbox-item", text: "Errors" },
	{ slot: "dropdown-menu-radio-item", text: "Small" },
] as const;

describe("DropdownMenu label slots (browser)", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(() => {
		styleElement = document.createElement("style");
		styleElement.textContent = MENU_LAYOUT_STYLE;
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test.each(wrappedParts)("$slot's label span generates no box", ({ slot, text }) => {
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub open>
						<DropdownMenu.SubTrigger>Share</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Copy link</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
					<DropdownMenu.CheckboxItem checked>Errors</DropdownMenu.CheckboxItem>
					<DropdownMenu.RadioGroup value="small">
						<DropdownMenu.RadioItem value="small">Small</DropdownMenu.RadioItem>
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		const label = document.querySelector(`[data-slot="${slot}-label"]`);
		if (label == null) {
			throw new Error(`No element carries data-slot="${slot}-label".`);
		}

		expect(label).toHaveTextContent(text);
		expect(getComputedStyle(label).display).toBe("contents");
		expect(label.getClientRects()).toHaveLength(0);
	});
});

describe("DropdownMenu icon size (browser)", () => {
	test.each(["Item", "SubTrigger", "CheckboxItem", "RadioItem"] as const)(
		"%s sizes `icon` at size-5, lets a size class on it win, and keeps a child icon at size-5",
		async (part) => {
			// Why compiled CSS: the browser project loads no Tailwind stylesheet. `Icon` sets
			// the default size, and this file carries the caller's `size-4`.
			const css = await commands.tailwindCss([
				"./dropdown-menu.tsx",
				"../icon/icon.tsx",
				"./dropdown-menu.browser.test.tsx",
			]);
			const renderPart = (icon: ReactNode, label: ReactNode) => {
				switch (part) {
					case "Item":
						return <DropdownMenu.Item icon={icon}>{label}</DropdownMenu.Item>;
					case "SubTrigger":
						return (
							<DropdownMenu.Sub>
								<DropdownMenu.SubTrigger icon={icon}>{label}</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent>
									<DropdownMenu.Item>Copy link</DropdownMenu.Item>
								</DropdownMenu.SubContent>
							</DropdownMenu.Sub>
						);
					case "CheckboxItem":
						return <DropdownMenu.CheckboxItem icon={icon}>{label}</DropdownMenu.CheckboxItem>;
					case "RadioItem":
						return (
							<DropdownMenu.RadioGroup>
								<DropdownMenu.RadioItem value="item" icon={icon}>
									{label}
								</DropdownMenu.RadioItem>
							</DropdownMenu.RadioGroup>
						);
				}
			};
			render(
				<>
					<style>{css}</style>
					<DropdownMenu.Root open modal={false}>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							{renderPart(<svg data-testid="icon" />, "One")}
							{renderPart(<svg data-testid="small-icon" className="size-4" />, "Two")}
							{renderPart(
								undefined,
								<>
									<svg data-testid="child-icon" />
									Three
								</>,
							)}
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</>,
			);

			const width = (testId: string) => screen.getByTestId(testId).getBoundingClientRect().width;
			expect(width("icon")).toBe(20);
			expect(width("small-icon")).toBe(16);
			expect(width("child-icon")).toBe(20);
		},
	);
});

test.each(["CheckboxItem", "RadioItem"] as const)(
	"%s centers its check on the first line of a two-line label",
	async (part) => {
		const css = await commands.tailwindCss([
			"./dropdown-menu.tsx",
			"../icon/icon.tsx",
			"./dropdown-menu.browser.test.tsx",
		]);
		const label = (
			<span data-testid="label" className="flex flex-col">
				<span>Ask for approval</span>
				<span>Asks before every change</span>
			</span>
		);
		render(
			<>
				<style>{css}</style>
				<DropdownMenu.Root open modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{part === "CheckboxItem" ? (
							<DropdownMenu.CheckboxItem checked>{label}</DropdownMenu.CheckboxItem>
						) : (
							<DropdownMenu.RadioGroup value="ask">
								<DropdownMenu.RadioItem value="ask">{label}</DropdownMenu.RadioItem>
							</DropdownMenu.RadioGroup>
						)}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</>,
		);

		const labelElement = screen.getByTestId("label");
		const labelRect = labelElement.getBoundingClientRect();
		const lineHeight = Number.parseFloat(getComputedStyle(labelElement).lineHeight);
		const check = labelElement.closest("[role^=menuitem]")?.querySelector("svg");
		const checkRect = check?.getBoundingClientRect();

		expect(labelRect.height).toBeGreaterThanOrEqual(lineHeight * 2);
		expect(checkRect && checkRect.top + checkRect.height / 2).toBeCloseTo(
			labelRect.top + lineHeight / 2,
			0,
		);
	},
);

test("an Item with no icon lets a caller's [&>svg]:size-4 resize a child icon", async () => {
	// Why compiled CSS: the browser project loads no Tailwind stylesheet. This file
	// carries the caller's class.
	const css = await commands.tailwindCss([
		"./dropdown-menu.tsx",
		"../icon/icon.tsx",
		"./dropdown-menu.browser.test.tsx",
	]);
	render(
		<>
			<style>{css}</style>
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item className="[&>svg]:size-4">
						<svg data-testid="child-icon" />
						Docs
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</>,
	);

	expect(screen.getByTestId("child-icon").getBoundingClientRect().width).toBe(16);
});

/** A menu with a submenu, a disabled item, and items that typeahead can tell apart. */
function FruitMenu({
	modal,
	onSelect,
	onCloseAutoFocus,
	onOutsideClick,
}: {
	modal?: boolean;
	onSelect?: (event: Event) => void;
	onCloseAutoFocus?: (event: Event) => void;
	onOutsideClick?: () => void;
}) {
	return (
		<>
			<DropdownMenu.Root modal={modal}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content onCloseAutoFocus={onCloseAutoFocus}>
					<DropdownMenu.Item onSelect={onSelect}>Apple</DropdownMenu.Item>
					<DropdownMenu.Item disabled>Avocado</DropdownMenu.Item>
					<DropdownMenu.Item>Banana</DropdownMenu.Item>
					<DropdownMenu.Item>Blueberry</DropdownMenu.Item>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item onSelect={onSelect}>Cherry</DropdownMenu.Item>
							<DropdownMenu.Item>Date</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<button type="button" onClick={onOutsideClick}>
				Outside
			</button>
		</>
	);
}

const item = (name: string) => screen.getByRole("menuitem", { name });

describe("DropdownMenu keyboard (browser)", () => {
	test("ArrowDown on the trigger opens the menu on its first item, ArrowUp on its last", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });
		trigger.focus();

		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());

		await user.keyboard("{Escape}");
		await waitFor(() => expect(trigger).toHaveFocus());
		await user.keyboard("{ArrowUp}");
		await waitFor(() => expect(item("More")).toHaveFocus());
	});

	test("a click with no press, as a screen reader sends, toggles the menu; a pointer click opens it once", async () => {
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });

		act(() => trigger.click());
		await waitFor(() => expect(item("Apple")).toHaveFocus());
		act(() => trigger.click());
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));

		await browserUser.click(trigger);
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));

		// A click with no press on a sub-trigger moves focus into its submenu.
		act(() => item("More").click());
		await waitFor(() => expect(item("Cherry")).toHaveFocus());
	});

	test("a click with a detail but no press, as a label sends, opens the menu", async () => {
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });

		fireEvent.click(trigger, { detail: 1 });
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
	});

	test("arrow keys skip a disabled item, and Home and End move to the ends", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());

		await user.keyboard("{ArrowDown}");
		expect(item("Banana")).toHaveFocus();
		await user.keyboard("{End}");
		expect(item("More")).toHaveFocus();
		await user.keyboard("{Home}");
		expect(item("Apple")).toHaveFocus();
	});

	test("typeahead moves to the next match and steps through items on a repeated letter", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());

		await user.keyboard("b");
		expect(item("Banana")).toHaveFocus();
		await user.keyboard("b");
		expect(item("Blueberry")).toHaveFocus();
	});

	test("Escape closes the menu and returns focus to the trigger", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });
		await user.click(trigger);
		await screen.findByRole("menu");

		await user.keyboard("{Escape}");

		await waitFor(() => expect(trigger).toHaveFocus());
		expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	test("onCloseAutoFocus can keep focus from returning to the trigger", async () => {
		const user = userEvent.setup();
		render(<FruitMenu onCloseAutoFocus={(event) => event.preventDefault()} />);
		const trigger = screen.getByRole("button", { name: "Open" });
		await user.click(trigger);
		await screen.findByRole("menu");

		await user.keyboard("{Escape}");

		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
		expect(trigger).not.toHaveFocus();
	});
});

describe("DropdownMenu submenus (browser)", () => {
	test("ArrowRight opens a submenu on its first item and ArrowLeft returns to its trigger", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowUp}");
		await waitFor(() => expect(item("More")).toHaveFocus());

		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(item("Cherry")).toHaveFocus());
		expect(item("More")).toHaveAttribute("aria-expanded", "true");
		// The submenu takes its name from its trigger.
		expect(screen.getByRole("menu", { name: "More" })).toContainElement(item("Cherry"));

		await user.keyboard("{ArrowLeft}");
		await waitFor(() => expect(item("More")).toHaveFocus());
		expect(item("More")).toHaveAttribute("aria-expanded", "false");
	});

	test("Escape in a submenu closes the whole menu", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });
		trigger.focus();
		await user.keyboard("{ArrowUp}{ArrowRight}");
		await waitFor(() => expect(item("Cherry")).toHaveFocus());

		await user.keyboard("{Escape}");

		await waitFor(() => expect(trigger).toHaveFocus());
		expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	test("a pointer that rests on a sub-trigger opens its submenu", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		await user.click(screen.getByRole("button", { name: "Open" }));
		await screen.findByRole("menu");

		await user.hover(item("More"));

		await waitFor(() => expect(item("More")).toHaveAttribute("aria-expanded", "true"));
		expect(await screen.findByRole("menuitem", { name: "Cherry" })).toBeVisible();
	});

	test("selecting an item in a submenu fires onSelect and closes the whole menu", async () => {
		const user = userEvent.setup();
		const selected: string[] = [];
		render(<FruitMenu onSelect={(event) => selected.push(event.type)} />);
		const trigger = screen.getByRole("button", { name: "Open" });
		trigger.focus();
		await user.keyboard("{ArrowUp}{ArrowRight}");
		await waitFor(() => expect(item("Cherry")).toHaveFocus());

		await user.keyboard("{Enter}");

		expect(selected).toHaveLength(1);
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
		expect(trigger).toHaveFocus();
	});
});

describe("DropdownMenu selection (browser)", () => {
	test("onSelect calling preventDefault keeps the menu open", async () => {
		const user = userEvent.setup();
		render(<FruitMenu onSelect={(event) => event.preventDefault()} />);
		const trigger = screen.getByRole("button", { name: "Open" });
		await user.click(trigger);

		await user.click(await screen.findByRole("menuitem", { name: "Apple" }));

		expect(trigger).toHaveAttribute("aria-expanded", "true");
	});

	test("an uncontrolled CheckboxItem toggles and reports through onCheckedChange", async () => {
		const user = userEvent.setup();
		const changes: Array<boolean | "indeterminate"> = [];
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.CheckboxItem onCheckedChange={(checked) => changes.push(checked)}>
						Errors
					</DropdownMenu.CheckboxItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		const checkbox = await screen.findByRole("menuitemcheckbox", { name: "Errors" });
		expect(checkbox).toHaveAttribute("aria-checked", "false");

		await user.click(checkbox);

		expect(changes).toEqual([true]);
	});

	test("a CheckboxItem that is indeterminate reports mixed and checks on select", async () => {
		const user = userEvent.setup();
		const changes: Array<boolean | "indeterminate"> = [];
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.CheckboxItem
						checked="indeterminate"
						onCheckedChange={(checked) => changes.push(checked)}
						onSelect={(event) => event.preventDefault()}
					>
						All
					</DropdownMenu.CheckboxItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		const checkbox = await screen.findByRole("menuitemcheckbox", { name: "All" });
		expect(checkbox).toHaveAttribute("aria-checked", "mixed");

		await user.click(checkbox);

		expect(changes).toEqual([true]);
		// Why still mixed: the item is controlled, so only the owner changes it.
		expect(checkbox).toHaveAttribute("aria-checked", "mixed");
	});

	test("an uncontrolled RadioGroup moves its check and reports only a new value", async () => {
		const user = userEvent.setup();
		const changes: string[] = [];
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.RadioGroup
						defaultValue="small"
						onValueChange={(value) => changes.push(value)}
					>
						<DropdownMenu.RadioItem value="small" onSelect={(event) => event.preventDefault()}>
							Small
						</DropdownMenu.RadioItem>
						<DropdownMenu.RadioItem value="large" onSelect={(event) => event.preventDefault()}>
							Large
						</DropdownMenu.RadioItem>
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		const small = await screen.findByRole("menuitemradio", { name: "Small" });
		const large = screen.getByRole("menuitemradio", { name: "Large" });
		expect(small).toHaveAttribute("aria-checked", "true");

		await user.click(small);
		await user.click(large);

		expect(changes).toEqual(["large"]);
		expect(large).toHaveAttribute("aria-checked", "true");
		expect(small).toHaveAttribute("aria-checked", "false");
	});
});

describe("DropdownMenu modal (browser)", () => {
	test("a modal menu makes the rest of the page inert while it is open", async () => {
		const user = userEvent.setup();
		render(<FruitMenu modal />);
		await user.click(screen.getByRole("button", { name: "Open" }));
		await screen.findByRole("menu");

		const outside = screen.getByRole("button", { name: "Outside" });
		expect(outside.closest("[inert]")).not.toBeNull();

		await user.keyboard("{Escape}");
		await waitFor(() => expect(outside.closest("[inert]")).toBeNull());
	});

	test("an open modal menu stays open when a rerender replaces its trigger", async () => {
		// The trigger comes before the content, so its new element attaches in the
		// commit's layout phase, before the content's layout effects run.
		const Fixture = ({ replaced }: { replaced: boolean }) => (
			<>
				<DropdownMenu.Root defaultOpen modal>
					<DropdownMenu.Trigger key={String(replaced)}>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content data-replaced={String(replaced)}>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				{/* oxlint-disable-next-line jsx-a11y/no-autofocus -- a field that takes focus in the same commit is the scenario */}
				{replaced && <input aria-label="Later field" autoFocus />}
			</>
		);
		const { rerender } = render(<Fixture replaced={false} />);
		await screen.findByRole("menu");
		rerender(<Fixture replaced />);
		await act(async () => {});
		expect(screen.getByRole("textbox", { name: "Later field", hidden: true })).not.toHaveFocus();
		expect(screen.getByRole("button", { name: "Open", hidden: true })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
	});

	test("a menu is not modal by default: the page stays interactive and scrolls", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		await user.click(screen.getByRole("button", { name: "Open" }));
		await screen.findByRole("menu");

		expect(screen.getByRole("button", { name: "Outside" }).closest("[inert]")).toBeNull();
		expect(document.documentElement.style.overflow).not.toBe("hidden");
	});

	test("a press outside closes the menu, leaves focus where it lands, and does not click what is under it", async () => {
		const clicks: string[] = [];
		render(<FruitMenu onOutsideClick={() => clicks.push("outside")} />);
		const trigger = screen.getByRole("button", { name: "Open" });
		const outside = screen.getByRole("button", { name: "Outside" });
		await browserUser.click(trigger);
		await screen.findByRole("menu");

		await browserUser.click(outside);

		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
		expect(outside).toHaveFocus();
		expect(clicks).toEqual([]);
		// Why: only the press that closed the menu loses its click.
		await browserUser.click(outside);
		expect(clicks).toEqual(["outside"]);
	});

	test.each([false, true])(
		"a Popover opened from a menu item takes keyboard focus and input (modal: %s)",
		async (modal) => {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root modal={modal}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<Popover.Root>
							<Popover.Trigger asChild>
								<DropdownMenu.Item onSelect={(event) => event.preventDefault()}>
									Rename
								</DropdownMenu.Item>
							</Popover.Trigger>
							<Popover.Content>
								<input aria-label="Name" />
							</Popover.Content>
						</Popover.Root>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
			await user.click(screen.getByRole("button", { name: "Open" }));
			await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
			const input = await screen.findByRole("textbox", { name: "Name" });

			await user.click(input);
			await user.keyboard("bb");

			expect(input).toHaveFocus();
			expect(input).toHaveValue("bb");
		},
	);

	test("a touch scroll that starts outside keeps the menu open, and a tap outside closes it", async () => {
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });
		const outside = screen.getByRole("button", { name: "Outside" });
		await browserUser.click(trigger);
		await screen.findByRole("menu");
		const touch = { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, button: 0 };

		// Why `pointercancel`: the browser cancels a touch press when it turns into a scroll.
		outside.dispatchEvent(new PointerEvent("pointerdown", touch));
		outside.dispatchEvent(new PointerEvent("pointercancel", touch));
		await new Promise(requestAnimationFrame);
		expect(trigger).toHaveAttribute("aria-expanded", "true");

		outside.dispatchEvent(new PointerEvent("pointerdown", touch));
		outside.dispatchEvent(new PointerEvent("pointerup", touch));
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
	});

	test("an outside press closes the menu when the page stops its pointerup, and a press that ends in the menu does not", async () => {
		render(
			<>
				<FruitMenu />
				<button type="button" onPointerUp={(event) => event.stopPropagation()}>
					Stops pointerup
				</button>
			</>,
		);
		const trigger = screen.getByRole("button", { name: "Open" });
		const outside = screen.getByRole("button", { name: "Outside" });
		await browserUser.click(trigger);
		const menu = await screen.findByRole("menu");
		const mouse = { bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0 };

		// Why the menu, not an item: a release on an item selects it.
		outside.dispatchEvent(new PointerEvent("pointerdown", mouse));
		menu.dispatchEvent(new PointerEvent("pointerup", mouse));
		await new Promise(requestAnimationFrame);
		expect(trigger).toHaveAttribute("aria-expanded", "true");

		await browserUser.click(screen.getByRole("button", { name: "Stops pointerup" }));
		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
	});

	test("a controlled menu that refuses to close is asked again on the next outside press", async () => {
		const changes: boolean[] = [];
		render(
			<>
				<DropdownMenu.Root open onOpenChange={(open) => changes.push(open)}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<div>Blank</div>
			</>,
		);
		await screen.findByRole("menu");

		await browserUser.click(screen.getByText("Blank"));
		await browserUser.click(screen.getByText("Blank"));

		expect(changes).toEqual([false, false]);
	});

	test("a controlled menu that refuses to close lets the outside click land", async () => {
		const clicks: string[] = [];
		render(
			<>
				<DropdownMenu.Root open onOpenChange={() => {}}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<button type="button" onClick={() => clicks.push("outside")}>
					Outside
				</button>
			</>,
		);
		await screen.findByRole("menu");

		await browserUser.click(screen.getByRole("button", { name: "Outside" }));

		expect(clicks).toEqual(["outside"]);
		expect(screen.getByRole("menu")).toBeInTheDocument();
	});

	test.each(["focus move", "handler focus"])(
		"a press that the consumer keeps from closing the menu still clicks what is under it (%s)",
		async (closer) => {
			const clicks: string[] = [];
			render(
				<>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content
							onPointerDownOutside={(event) => {
								event.preventDefault();
								// Why: a handler that moves focus out closes the menu in this dispatch.
								if (closer === "handler focus") {
									screen.getByRole("button", { name: "Outside" }).focus();
								}
							}}
						>
							<DropdownMenu.Item>Apple</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
					<button type="button" onClick={() => clicks.push("outside")}>
						Outside
					</button>
				</>,
			);
			await browserUser.click(screen.getByRole("button", { name: "Open" }));
			await screen.findByRole("menu");

			// Why it closes: focus outside closes the menu.
			await browserUser.click(screen.getByRole("button", { name: "Outside" }));

			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			expect(clicks).toEqual(["outside"]);
		},
	);
});

/** The box of the menu that holds `element`. */
function menuBoxOf(element: HTMLElement): DOMRect {
	const menu = element.closest("[role='menu']");
	if (menu == null) {
		throw new Error("The element is not in a menu.");
	}
	return menu.getBoundingClientRect();
}

describe("DropdownMenu parity with its former Radix menu (browser)", () => {
	test("Content and SubContent with asChild render the menu on the child and forward the ref", async () => {
		const user = userEvent.setup();
		let content: HTMLElement | null = null;
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content
					asChild
					ref={(node: HTMLElement | null) => {
						content = node;
					}}
				>
					<section data-testid="content">
						<DropdownMenu.Sub>
							<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent asChild>
								<section data-testid="sub-content">
									<DropdownMenu.Item>Nested</DropdownMenu.Item>
								</section>
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					</section>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("More")).toHaveFocus());
		expect(screen.getByTestId("content")).toHaveAttribute("role", "menu");
		expect(content).toBe(screen.getByTestId("content"));

		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(item("Nested")).toHaveFocus());
		expect(screen.getByTestId("sub-content")).toHaveAttribute("role", "menu");
	});

	test("keyboard focus scrolls the item into the visible menu", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content style={{ maxHeight: 90, overflowY: "auto", width: 180 }}>
					{Array.from({ length: 20 }, (_, index) => (
						<DropdownMenu.Item key={index} style={{ height: 30 }}>
							Item {index}
						</DropdownMenu.Item>
					))}
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Item 0")).toHaveFocus());

		await user.keyboard("{End}");

		await waitFor(() => expect(item("Item 19")).toHaveFocus());
		const menu = screen.getByRole("menu");
		expect(menu.scrollTop).toBeGreaterThan(0);
		expect(item("Item 19").getBoundingClientRect().bottom).toBeLessThanOrEqual(
			menu.getBoundingClientRect().bottom,
		);
	});

	test("a space in a typeahead search does not open a submenu", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Alpha</DropdownMenu.Item>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>Save project</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Project option</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>Save workspace</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Workspace option</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Alpha")).toHaveFocus());

		await user.keyboard("save w");

		expect(item("Save project")).toHaveAttribute("aria-expanded", "false");
		await waitFor(() => expect(item("Save workspace")).toHaveFocus());
	});

	test("closing the menu closes a controlled Sub through onOpenChange", async () => {
		const user = userEvent.setup();
		function Fixture() {
			const [subOpen, setSubOpen] = useState(false);
			return (
				<>
					<output data-testid="sub-open">{String(subOpen)}</output>
					<DropdownMenu.Root modal={false}>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							<DropdownMenu.Sub open={subOpen} onOpenChange={setSubOpen}>
								<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent>
									<DropdownMenu.Item>Nested</DropdownMenu.Item>
								</DropdownMenu.SubContent>
							</DropdownMenu.Sub>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</>
			);
		}
		render(<Fixture />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Nested")).toHaveFocus());

		await user.keyboard("{Escape}");

		await waitFor(() => expect(screen.getByTestId("sub-open")).toHaveTextContent("false"));
	});

	test("ArrowLeft in a popover input inside a submenu moves the caret and keeps the submenu open", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<Popover.Root>
								<Popover.Trigger asChild>
									<DropdownMenu.Item onSelect={(event) => event.preventDefault()}>
										Edit
									</DropdownMenu.Item>
								</Popover.Trigger>
								<Popover.Content>
									<input aria-label="Name" defaultValue="abcd" />
								</Popover.Content>
							</Popover.Root>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Edit")).toHaveFocus());
		await user.keyboard("{Enter}");
		const input = await screen.findByRole("textbox", { name: "Name" });
		await waitFor(() => expect(input).toHaveFocus());
		if (!(input instanceof HTMLInputElement)) {
			throw new Error("expected an input");
		}
		input.setSelectionRange(3, 3);

		await user.keyboard("{ArrowLeft}");

		expect(item("More")).toHaveAttribute("aria-expanded", "true");
		expect(input).toHaveFocus();
		expect(input.selectionStart).toBe(2);
	});

	test("a press outside a modal menu returns focus to its trigger", async () => {
		const user = userEvent.setup();
		render(<FruitMenu modal />);
		const trigger = screen.getByRole("button", { name: "Open" });
		trigger.focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());

		// Why force: the outside button is inert, so the press lands on the page.
		await browserUser.click(screen.getByRole("button", { name: "Outside" }), { force: true });

		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	test("closing an earlier modal menu keeps a later one's inert boundary", async () => {
		function Fixture({ first, second }: { first: boolean; second: boolean }) {
			return (
				<>
					<button type="button">Outside</button>
					<DropdownMenu.Root modal open={first}>
						<DropdownMenu.Trigger>First</DropdownMenu.Trigger>
						<DropdownMenu.Content onInteractOutside={(event) => event.preventDefault()}>
							<DropdownMenu.Item>A</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
					<DropdownMenu.Root modal open={second}>
						<DropdownMenu.Trigger>Second</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							<DropdownMenu.Item>B</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</>
			);
		}
		const { rerender } = render(<Fixture first second={false} />);
		await screen.findByRole("menuitem", { name: "A" });
		rerender(<Fixture first second />);
		await screen.findByRole("menuitem", { name: "B" });

		rerender(<Fixture first={false} second />);
		await waitFor(() => expect(screen.queryByRole("menuitem", { name: "A" })).toBeNull());

		const outside = screen.getByRole("button", { name: "Outside" });
		outside.focus();
		expect(outside).not.toHaveFocus();
		expect(document.documentElement.style.overflow).toBe("hidden");
	});

	test("unmounting a menu stops the pointer path to its submenu", async () => {
		const user = userEvent.setup();
		const { unmount } = render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Nested</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Nested")).toHaveFocus());
		const add = vi.spyOn(document, "addEventListener");
		const remove = vi.spyOn(document, "removeEventListener");
		const trigger = item("More");
		const box = trigger.getBoundingClientRect();
		fireEvent.pointerOut(trigger, {
			pointerType: "mouse",
			clientX: box.right,
			clientY: box.bottom,
			relatedTarget: document.body,
		});
		const added = add.mock.calls.filter(([type]) => type === "pointermove").map(([, fn]) => fn);
		expect(added).toHaveLength(1);

		unmount();

		expect(remove.mock.calls.some(([type, fn]) => type === "pointermove" && fn === added[0])).toBe(
			true,
		);
	});

	test("a pointer on its way to an open submenu can cross a sibling sub-trigger", async () => {
		render(
			<DropdownMenu.Root defaultOpen modal={false}>
				<DropdownMenu.Trigger style={{ marginLeft: 100 }}>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content style={{ width: 150 }}>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger style={{ height: 30 }}>First</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent style={{ width: 120 }}>
							{Array.from({ length: 8 }, (_, index) => (
								<DropdownMenu.Item key={index} style={{ height: 30 }}>
									Child {index}
								</DropdownMenu.Item>
							))}
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger style={{ height: 30 }}>Second</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Other</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const first = item("First");
		const second = item("Second");
		const start = first.getBoundingClientRect();
		fireEvent.pointerMove(first, {
			pointerType: "mouse",
			clientX: start.left + 10,
			clientY: start.top + 15,
		});
		await vi.advanceTimersByTimeAsync(150);
		await waitFor(() => expect(first).toHaveAttribute("aria-expanded", "true"));
		await screen.findByRole("menuitem", { name: "Child 7" });
		const from = first.getBoundingClientRect();
		const to = second.getBoundingClientRect();
		const exit = { x: from.left + 15, y: from.bottom - 1 };

		fireEvent.pointerMove(first, { pointerType: "mouse", clientX: exit.x - 1, clientY: exit.y });
		fireEvent.pointerOut(first, {
			pointerType: "mouse",
			clientX: exit.x,
			clientY: exit.y,
			relatedTarget: second,
		});
		fireEvent.pointerMove(second, {
			pointerType: "mouse",
			clientX: to.right - 1,
			clientY: to.top + 5,
		});
		// Why advance past the hover delay: an unguarded sibling opens after 100 ms.
		await vi.advanceTimersByTimeAsync(150);

		expect(first).toHaveAttribute("aria-expanded", "true");
		expect(second).toHaveAttribute("aria-expanded", "false");
		vi.useRealTimers();
	});

	test("Root dir='rtl' aligns start to the trigger's right edge", async () => {
		render(
			<DropdownMenu.Root defaultOpen dir="rtl" modal={false}>
				<DropdownMenu.Trigger style={{ position: "absolute", left: 180, top: 20, width: 70 }}>
					Open
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="start" style={{ width: 140, boxSizing: "border-box" }}>
					<DropdownMenu.Item>Apple</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		const triggerRight = screen.getByRole("button", { name: "Open" }).getBoundingClientRect().right;

		await expect
			.poll(() => Math.round(screen.getByRole("menu").getBoundingClientRect().right))
			.toBe(Math.round(triggerRight));
	});

	test("in a right-to-left document, a submenu opens with ArrowLeft on the trigger's left", async () => {
		const user = userEvent.setup();
		document.documentElement.dir = "rtl";
		try {
			render(
				<DropdownMenu.Root modal={false}>
					<DropdownMenu.Trigger style={{ position: "fixed", left: "45%", top: 20 }}>
						Open
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Sub>
							<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent>
								<DropdownMenu.Item>Nested</DropdownMenu.Item>
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
			screen.getByRole("button", { name: "Open" }).focus();
			await user.keyboard("{ArrowDown}{ArrowLeft}");
			await waitFor(() => expect(item("Nested")).toHaveFocus());
			const triggerLeft = item("More").getBoundingClientRect().left;

			await expect.poll(() => menuBoxOf(item("Nested")).right).toBeLessThanOrEqual(triggerLeft);
		} finally {
			document.documentElement.removeAttribute("dir");
		}
	});

	test("SubContent align='end' lines up its bottom edge with its trigger's", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger style={{ position: "absolute", left: 100, top: 300 }}>
					Open
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger style={{ height: 30 }}>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent align="end" style={{ height: 90, boxSizing: "border-box" }}>
							<DropdownMenu.Item>Nested</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Nested")).toHaveFocus());

		await expect
			.poll(() => Math.round(menuBoxOf(item("Nested")).bottom))
			.toBe(Math.round(item("More").getBoundingClientRect().bottom));
	});

	test("losing window focus closes the menu", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		const trigger = screen.getByRole("button", { name: "Open" });
		await user.click(trigger);
		await screen.findByRole("menu");

		act(() => {
			window.dispatchEvent(new Event("blur"));
		});

		await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
	});

	test("does not place the open menu or submenu again when they render again", async () => {
		const user = userEvent.setup();
		const tree = (label: string) => (
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>{label}</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		);
		const { rerender } = render(tree("First"));
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "More" })).toHaveFocus());
		await user.keyboard("{ArrowRight}");
		await screen.findByText("First");
		const menus = screen.getAllByRole("menu");
		expect(menus).toHaveLength(2);
		await waitFor(() => {
			for (const menu of menus) {
				expect(getComputedStyle(menu).opacity).toBe("1");
			}
		});
		const observer = new MutationObserver(() => {});
		for (const menu of menus) {
			observer.observe(menu, { attributeFilter: ["style"] });
		}

		rerender(tree("Second"));
		// Why right after the render: see the same test for Popover.
		const styleWrites = observer.takeRecords();
		observer.disconnect();

		expect(screen.getByText("Second")).toBeInTheDocument();
		expect(styleWrites).toHaveLength(0);
	});

	test("a custom Content asChild component can render its own items", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content asChild>
					<PanelWithItem>
						<DropdownMenu.Item>Consumer action</DropdownMenu.Item>
					</PanelWithItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Embedded action")).toHaveFocus());
		await user.keyboard("{ArrowDown}");
		expect(item("Consumer action")).toHaveFocus();
	});

	test("a custom SubContent asChild component gives its own items the submenu", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent asChild>
							<PanelWithItem />
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Embedded action")).toHaveFocus());
		const submenu = item("Embedded action").closest("[role=menu]");
		fireEvent.pointerOut(item("Embedded action"), { pointerType: "mouse", relatedTarget: submenu });

		expect(item("More")).toHaveAttribute("aria-expanded", "true");
		expect(submenu?.contains(document.activeElement)).toBe(true);
	});

	test("unmounting a controlled Sub sets its state to closed", async () => {
		const user = userEvent.setup();
		function Fixture({ show }: { show: boolean }) {
			const [sub, setSub] = useState(false);
			return (
				<>
					<output data-testid="sub-state">{String(sub)}</output>
					<DropdownMenu.Root modal={false}>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							{show && (
								<DropdownMenu.Sub open={sub} onOpenChange={setSub}>
									<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
									<DropdownMenu.SubContent>
										<DropdownMenu.Item>Nested</DropdownMenu.Item>
									</DropdownMenu.SubContent>
								</DropdownMenu.Sub>
							)}
							<DropdownMenu.Item>Sibling</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</>
			);
		}
		const { rerender } = render(<Fixture show />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Nested")).toHaveFocus());

		rerender(<Fixture show={false} />);
		await waitFor(() => expect(screen.getByTestId("sub-state")).toHaveTextContent("false"));
		rerender(<Fixture show />);

		expect(item("More")).toHaveAttribute("aria-expanded", "false");
	});

	test("keyboard entry and navigation skip items that CSS hides", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item style={{ display: "none" }}>Hidden first</DropdownMenu.Item>
					<DropdownMenu.Item>Apple</DropdownMenu.Item>
					<DropdownMenu.Item style={{ display: "none" }}>Hidden middle</DropdownMenu.Item>
					<DropdownMenu.Item>Cherry</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());
		await user.keyboard("{ArrowDown}");
		expect(item("Cherry")).toHaveFocus();
	});

	test.each([false, true])(
		"changing modal from %s while open moves the focus boundary",
		async (initialModal) => {
			const tree = (modal: boolean) => (
				<>
					<button type="button">Outside</button>
					<DropdownMenu.Root open modal={modal}>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							<DropdownMenu.Item>Apple</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</>
			);
			const { rerender } = render(tree(initialModal));
			await screen.findByRole("menu");
			rerender(tree(!initialModal));
			const outside = screen.getByText("Outside");

			await waitFor(() => expect(outside.closest("[inert]") == null).toBe(initialModal));
		},
	);

	test.each(["visibility", "disabled-button", "inert"])(
		"keyboard entry skips a first item that cannot take focus (%s)",
		async (mode) => {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{mode === "visibility" && (
							<DropdownMenu.Item style={{ visibility: "hidden" }}>Unavailable</DropdownMenu.Item>
						)}
						{mode === "disabled-button" && (
							<DropdownMenu.Item asChild>
								<button type="button" disabled>
									Unavailable
								</button>
							</DropdownMenu.Item>
						)}
						{mode === "inert" && (
							<div inert>
								<DropdownMenu.Item>Unavailable</DropdownMenu.Item>
							</div>
						)}
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
						<DropdownMenu.Item>Banana</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
			screen.getByRole("button", { name: "Open" }).focus();
			await user.keyboard("{ArrowDown}");

			await waitFor(() => expect(item("Apple")).toHaveFocus());
		},
	);

	test("reopening the menu starts a new typeahead search", async () => {
		const user = userEvent.setup();
		const selected: string[] = [];
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item onSelect={() => selected.push("apple")}>Apple</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => selected.push("banana")}>Banana</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}b");
		await waitFor(() => expect(item("Banana")).toHaveFocus());
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByText("Apple")).toBeNull());
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Apple")).toHaveFocus());

		await user.keyboard(" ");

		expect(selected).toEqual(["apple"]);
	});

	test("a modified arrow key does not move focus", async () => {
		const user = userEvent.setup();
		render(<FruitMenu />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		const first = screen.getAllByRole("menuitem")[0];
		await waitFor(() => expect(first).toHaveFocus());

		await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

		expect(first).toHaveFocus();
	});

	test("a new asChild host for an open modal menu keeps the page inert", async () => {
		const tree = (section: boolean) => (
			<>
				<button type="button">Outside</button>
				<DropdownMenu.Root defaultOpen modal>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content asChild>
						{section ? (
							<section>
								<DropdownMenu.Item>Apple</DropdownMenu.Item>
							</section>
						) : (
							<div>
								<DropdownMenu.Item>Apple</DropdownMenu.Item>
							</div>
						)}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</>
		);
		const { rerender } = render(tree(false));
		await screen.findByRole("menu");
		const outside = screen.getByText("Outside");
		await waitFor(() => expect(outside.closest("[inert]")).not.toBeNull());

		rerender(tree(true));
		await act(async () => {});

		expect(screen.getByRole("menu").tagName).toBe("SECTION");
		expect(outside.closest("[inert]")).not.toBeNull();
	});

	test("a new trigger element for an open modal menu is not inert", async () => {
		const tree = (changed: boolean) => (
			<DropdownMenu.Root defaultOpen modal>
				<DropdownMenu.Trigger key={String(changed)}>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Apple</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		);
		const { rerender } = render(tree(false));
		await screen.findByRole("menu");

		rerender(tree(true));
		await act(async () => {});

		const trigger = screen.getByRole("button", { name: "Open" });
		expect(trigger).toHaveAttribute("aria-expanded", "true");
		expect(trigger.closest("[inert]")).toBeNull();
	});

	test.each(["Content", "SubContent"])(
		"a new asChild element for an open %s keeps focus in the menu",
		async (part) => {
			const user = userEvent.setup();
			const host = (changed: boolean) =>
				changed ? (
					<section>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</section>
				) : (
					<div>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</div>
				);
			const tree = (changed: boolean) => (
				<DropdownMenu.Root modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					{part === "Content" ? (
						<DropdownMenu.Content asChild>{host(changed)}</DropdownMenu.Content>
					) : (
						<DropdownMenu.Content>
							<DropdownMenu.Sub>
								<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent asChild>{host(changed)}</DropdownMenu.SubContent>
							</DropdownMenu.Sub>
						</DropdownMenu.Content>
					)}
				</DropdownMenu.Root>
			);
			const { rerender } = render(tree(false));
			screen.getByRole("button", { name: "Open" }).focus();
			await user.keyboard(part === "Content" ? "{ArrowDown}" : "{ArrowDown}{ArrowRight}");
			await waitFor(() => expect(item("Apple")).toHaveFocus());

			rerender(tree(true));
			await act(async () => {});

			const menu = item("Apple").closest("[role='menu']");
			expect(menu?.tagName).toBe("SECTION");
			await waitFor(() => expect(menu?.contains(document.activeElement)).toBe(true));
		},
	);

	test.each([false, true])(
		"a default-open Popover in a default-open menu mounts without an error (submenu: %s)",
		async (submenu) => {
			const editor = (
				<Popover.Root defaultOpen>
					<Popover.Trigger asChild>
						<DropdownMenu.Item onSelect={(event) => event.preventDefault()}>Edit</DropdownMenu.Item>
					</Popover.Trigger>
					<Popover.Content>
						<input aria-label="Name" />
					</Popover.Content>
				</Popover.Root>
			);
			render(
				<DropdownMenu.Root defaultOpen modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{submenu ? (
							<DropdownMenu.Sub defaultOpen>
								<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent>{editor}</DropdownMenu.SubContent>
							</DropdownMenu.Sub>
						) : (
							editor
						)}
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			expect(await screen.findByRole("menu", { name: "Open" })).toBeInTheDocument();
		},
	);

	test("a new asChild element for a submenu with an open Popover keeps the menus open", async () => {
		const user = userEvent.setup();
		function Fixture({ replacement }: { replacement: boolean }) {
			const [editing, setEditing] = useState(false);
			const nested = (
				<Popover.Root open={editing} onOpenChange={setEditing}>
					<Popover.Trigger asChild>
						<DropdownMenu.Item onSelect={(event) => event.preventDefault()}>Edit</DropdownMenu.Item>
					</Popover.Trigger>
					<Popover.Content>
						<input aria-label="Name" />
					</Popover.Content>
				</Popover.Root>
			);
			return (
				<DropdownMenu.Root modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Sub>
							<DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent asChild>
								{replacement ? <section>{nested}</section> : <div>{nested}</div>}
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			);
		}
		const { rerender } = render(<Fixture replacement={false} />);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}{ArrowRight}{Enter}");
		await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus());

		rerender(<Fixture replacement />);
		await act(async () => {});

		expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-expanded", "true");
		expect(item("More")).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByRole("menu", { name: "More" })).toBeInTheDocument();
	});

	test("a new trigger element for an earlier modal menu leaves a later modal menu live", async () => {
		const keepOpen = (event: Event) => event.preventDefault();
		const tree = ({ second, replacement }: { second: boolean; replacement: boolean }) => (
			<>
				<DropdownMenu.Root open modal>
					<DropdownMenu.Trigger key={String(replacement)}>First</DropdownMenu.Trigger>
					<DropdownMenu.Content onInteractOutside={keepOpen}>
						<DropdownMenu.Item>Alpha</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<DropdownMenu.Root open={second} modal>
					<DropdownMenu.Trigger>Second</DropdownMenu.Trigger>
					<DropdownMenu.Content onInteractOutside={keepOpen}>
						<DropdownMenu.Item>Beta</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</>
		);
		const { rerender } = render(tree({ second: false, replacement: false }));
		await screen.findByText("Alpha");
		rerender(tree({ second: true, replacement: false }));
		const beta = await screen.findByText("Beta");
		await waitFor(() => expect(beta.closest("[inert]")).toBeNull());

		rerender(tree({ second: true, replacement: true }));
		await act(async () => {});

		expect(beta.closest("[inert]")).toBeNull();
		beta.focus();
		expect(beta).toHaveFocus();
	});
});

/** A consumer panel for `asChild` that adds an item of its own before its children. */
function PanelWithItem({ children, ...props }: ComponentProps<"section">) {
	return (
		<section {...props}>
			<DropdownMenu.Item>Embedded action</DropdownMenu.Item>
			{children}
		</section>
	);
}

describe("DropdownMenu with its CSS (browser)", () => {
	let styleElement: HTMLStyleElement;

	beforeAll(async () => {
		styleElement = document.createElement("style");
		styleElement.textContent =
			(await commands.tailwindCss("../../utils/float/use-float.ts")) +
			(await commands.tailwindCss("./dropdown-menu.tsx"));
		document.head.appendChild(styleElement);
	});

	afterAll(() => {
		styleElement.remove();
	});

	test("a custom asChild panel scrolls its own items into view", async () => {
		const user = userEvent.setup();
		function OwnItemsPanel(props: ComponentProps<"section">) {
			return (
				<section {...props}>
					{Array.from({ length: 20 }, (_, index) => (
						<DropdownMenu.Item key={index} style={{ height: 32, flexShrink: 0 }}>
							{`Action ${index + 1}`}
						</DropdownMenu.Item>
					))}
				</section>
			);
		}
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content asChild style={{ maxHeight: 176 }}>
					<OwnItemsPanel />
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Action 1")).toHaveFocus());

		await user.keyboard("{End}");

		const panel = screen.getByRole("menu");
		expect(item("Action 20")).toHaveFocus();
		expect(item("Action 20").getBoundingClientRect().bottom).toBeLessThanOrEqual(
			panel.getBoundingClientRect().bottom,
		);
	});

	test("a long menu cues each edge with more items, and the focused item stays clear of the cue", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content style={{ maxHeight: 176 }}>
					{Array.from({ length: 20 }, (_, index) => (
						<DropdownMenu.Item key={index}>{`Action ${index + 1}`}</DropdownMenu.Item>
					))}
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("button", { name: "Open" }).focus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(item("Action 1")).toHaveFocus());
		const scroller = item("Action 1").parentElement as HTMLElement;
		const edges = () =>
			[
				scroller.hasAttribute("data-overflow-top"),
				scroller.hasAttribute("data-overflow-bottom"),
			].join();
		// Why wait for two frames: the cue updates in the frame after a change, and
		// WebKit in CI can render less than one frame a second, longer than a poll.
		const twoFrames = () =>
			new Promise<void>((resolve) => {
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
			});
		await twoFrames();
		await expect.poll(edges).toBe("false,true");
		expect(getComputedStyle(scroller, "::after").opacity).toBe("1");

		await user.keyboard("{End}");

		await twoFrames();
		await expect.poll(edges).toBe("true,false");
		expect(getComputedStyle(scroller, "::before").opacity).toBe("1");
		expect(getComputedStyle(scroller, "::after").opacity).toBe("0");
		// Why 24: the cue is 1.5rem tall, and the focused item must sit below it.
		await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}");
		await twoFrames();
		await expect.poll(edges).toBe("true,true");
		// Why: the open animation scales the menu, which shrinks the measured gap.
		await Promise.all(document.getAnimations().map((animation) => animation.finished));
		const box = scroller.getBoundingClientRect();
		const focused = item("Action 14").getBoundingClientRect();
		expect(focused.top).toBeGreaterThanOrEqual(box.top + 24 - 0.5);
	});

	test.each([false, true])(
		"a custom trigger that replaces its own element updates the open menu (modal: %s)",
		async (modal) => {
			const control = { replaceElement: () => {} };
			function CustomTrigger(props: ComponentProps<"button">) {
				const [replacement, setReplacement] = useState(false);
				useEffect(() => {
					control.replaceElement = () => setReplacement(true);
				});
				return (
					<button
						type="button"
						key={String(replacement)}
						{...props}
						style={{ position: "fixed", left: replacement ? 240 : 180, top: 200, width: 70 }}
					>
						Open
					</button>
				);
			}
			render(
				<DropdownMenu.Root open modal={modal}>
					<DropdownMenu.Trigger asChild>
						<CustomTrigger />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						align="start"
						onInteractOutside={(event) => event.preventDefault()}
						style={{ width: 140 }}
					>
						<DropdownMenu.Item>Apple</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
			const menu = await screen.findByRole("menu");
			// Why wait for the animations: the open scale moves the box's left edge,
			// and a loaded runner can run it past a poll's timeout.
			await Promise.all(menu.getAnimations().map((animation) => animation.finished));
			await waitFor(() => expect(menu.getBoundingClientRect().left).toBeCloseTo(180, 0));
			const first = screen.getByRole("button", { name: "Open" });

			await act(async () => control.replaceElement());

			const next = screen.getByRole("button", { name: "Open" });
			expect(next).not.toBe(first);
			expect(next.closest("[inert]")).toBeNull();
			await waitFor(() => expect(menu.getBoundingClientRect().left).toBeCloseTo(240, 0));
		},
	);

	test("a custom sub-trigger that replaces its own element moves the open submenu", async () => {
		const control = { replaceElement: () => {} };
		function CustomSubTrigger(props: ComponentProps<"button">) {
			const [replacement, setReplacement] = useState(false);
			useEffect(() => {
				control.replaceElement = () => setReplacement(true);
			});
			return (
				<button
					type="button"
					key={String(replacement)}
					{...props}
					style={{ position: "fixed", left: replacement ? 140 : 80, top: 200, width: 70 }}
				/>
			);
		}
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content onInteractOutside={(event) => event.preventDefault()}>
					<DropdownMenu.Sub open>
						<DropdownMenu.SubTrigger asChild>
							<CustomSubTrigger>More</CustomSubTrigger>
						</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent sideOffset={2} style={{ width: 140 }}>
							<DropdownMenu.Item>Apple</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		const submenu = await screen.findByRole("menu", { name: "More" });
		await Promise.all(submenu.getAnimations().map((animation) => animation.finished));
		await waitFor(() => expect(submenu.getBoundingClientRect().left).toBeCloseTo(152, 0));

		await act(async () => control.replaceElement());

		await waitFor(() => expect(submenu.getBoundingClientRect().left).toBeCloseTo(212, 0));
	});

	test("a long menu above its trigger is next to the trigger on its first frame", async () => {
		const firstFrame = { bottom: Number.NaN };
		const measured = new Promise<void>((resolve) => {
			const onFirstFrame = (menu: HTMLElement | null) => {
				if (menu != null && Number.isNaN(firstFrame.bottom)) {
					requestAnimationFrame(() => {
						firstFrame.bottom = menu.getBoundingClientRect().bottom;
						resolve();
					});
				}
			};
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger style={{ position: "fixed", left: 180, top: 500, height: 30 }}>
						Menu
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						side="top"
						style={{ width: 200, transition: "none" }}
						ref={onFirstFrame}
					>
						{Array.from({ length: 40 }, (_, index) => (
							<DropdownMenu.Item key={index}>{`Item ${index}`}</DropdownMenu.Item>
						))}
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
		});

		await measured;

		// Why 492: the trigger top, 500, less the 8 px side offset.
		expect(firstFrame.bottom).toBeCloseTo(492, 0);
	});
});
