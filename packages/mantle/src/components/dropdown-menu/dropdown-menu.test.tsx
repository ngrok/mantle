import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { type ComponentProps, createRef, type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "../button/button.js";
import { Icon } from "../icon/icon.js";
import { describe, expect, test, vi } from "vitest";
import { streamed } from "../../test-utils/streamed.js";
import { findTranslatedFont, translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as DropdownMenu from "./dropdown-menu-parts.js";

describe("DropdownMenu", () => {
	test('Shortcut locks translate="no" even when a wider props object carries translate', () => {
		const wideProps: Record<string, string> = { translate: "yes" };
		render(<DropdownMenu.Shortcut {...wideProps}>⌘S</DropdownMenu.Shortcut>);
		expect(screen.getByText("⌘S")).toHaveAttribute("translate", "no");
	});

	test("a trigger replaced on the first open does not take focus back from a later field", async () => {
		// The content mounts on the first open. It must listen for a new trigger
		// before that trigger attaches, or its late start pulls focus back inside.
		const Fixture = () => {
			const [seen, setSeen] = useState(false);
			return (
				<>
					<DropdownMenu.Root
						onOpenChange={(open) => {
							if (open) {
								setSeen(true);
							}
						}}
					>
						<DropdownMenu.Content>
							<DropdownMenu.Item>Inside</DropdownMenu.Item>
						</DropdownMenu.Content>
						<DropdownMenu.Trigger key={String(seen)}>Open</DropdownMenu.Trigger>
					</DropdownMenu.Root>
					{/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the field that takes focus is the scenario */}
					{seen && <input aria-label="Later field" autoFocus />}
				</>
			);
		};
		const user = userEvent.setup();
		render(<Fixture />);
		await user.click(screen.getByRole("button", { name: "Open" }));
		await waitFor(() => expect(screen.getByRole("textbox", { name: "Later field" })).toHaveFocus());
		expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-expanded", "false");
	});

	test("a SubContent outside Content throws while the menu is closed", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(
				<DropdownMenu.Root>
					<DropdownMenu.Sub>
						<DropdownMenu.SubContent />
					</DropdownMenu.Sub>
				</DropdownMenu.Root>,
			),
		).toThrow("`DropdownMenu.SubContent` must be rendered inside `DropdownMenu.Content`.");
	});

	describe("asChild", () => {
		test("Trigger renders the child and merges class, data-*, and ref", () => {
			const ref = createRef<HTMLButtonElement>();
			render(
				<DropdownMenu.Root modal={false}>
					<DropdownMenu.Trigger asChild>
						<button type="button" className="mine" data-testid="custom" ref={ref}>
							Open
						</button>
					</DropdownMenu.Trigger>
				</DropdownMenu.Root>,
			);

			const trigger = screen.getByRole("button", { name: "Open" });
			expect(trigger.tagName).toBe("BUTTON");
			expect(trigger).toHaveClass("mine");
			expect(trigger).toHaveAttribute("data-testid", "custom");
			expect(trigger).toHaveAttribute("data-slot", "dropdown-menu-trigger");
			expect(ref.current).toBe(trigger);
		});

		test("Item renders the child anchor and merges class, data-*, and ref", () => {
			const ref = createRef<HTMLAnchorElement>();
			render(
				<DropdownMenu.Root open modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item asChild>
							<a href="/endpoints" className="mine" data-testid="custom" ref={ref}>
								Endpoints
							</a>
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			const item = screen.getByRole("menuitem", { name: "Endpoints" });
			expect(item.tagName).toBe("A");
			expect(item).toHaveAttribute("href", "/endpoints");
			expect(item).toHaveClass("mine");
			expect(item).toHaveAttribute("data-testid", "custom");
			expect(item).toHaveAttribute("data-slot", "dropdown-menu-item");
			expect(ref.current).toBe(item);
		});

		// Why these parts: each one wraps its label in a span beside an icon or an indicator.
		test.each([
			[
				"Item with an icon",
				(host: ReactNode) => (
					<DropdownMenu.Item asChild icon={<svg />}>
						{host}
					</DropdownMenu.Item>
				),
			],
			[
				"CheckboxItem",
				(host: ReactNode) => (
					<DropdownMenu.CheckboxItem asChild checked>
						{host}
					</DropdownMenu.CheckboxItem>
				),
			],
			[
				"RadioItem",
				(host: ReactNode) => (
					<DropdownMenu.RadioGroup value="billing">
						<DropdownMenu.RadioItem asChild value="billing">
							{host}
						</DropdownMenu.RadioItem>
					</DropdownMenu.RadioGroup>
				),
			],
			[
				"SubTrigger",
				(host: ReactNode) => (
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger asChild>{host}</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent />
					</DropdownMenu.Sub>
				),
			],
		])("%s survives a refresh that sends its translated streamed label inline", (_, part) => {
			const Menu = ({ host }: { host: ReactNode }) => (
				<DropdownMenu.Root open modal={false}>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>{part(host)}</DropdownMenu.Content>
				</DropdownMenu.Root>
			);
			const { rerender } = render(
				<Menu host={streamed(<a href="/billing">{streamed("Billing")}</a>)} />,
			);
			translateTextNodes(document.body);

			rerender(<Menu host={<a href="/billing">Billing</a>} />);

			expect(document.querySelector('a[href="/billing"]')).toHaveTextContent("Billing");
		});
	});

	describe("data-slot", () => {
		/**
		 * Every part, with the menu and its submenu open so the structural
		 * assertions need no hover-intent timing. A modal menu hides the rest of
		 * the page behind `aria-hidden`, so the trigger is queried with `hidden`.
		 */
		function renderFullMenu() {
			return render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Group>
							<DropdownMenu.Label>Account</DropdownMenu.Label>
							<DropdownMenu.Item>
								Profile
								<DropdownMenu.Shortcut>⌘P</DropdownMenu.Shortcut>
							</DropdownMenu.Item>
							<DropdownMenu.CheckboxItem checked>Notifications</DropdownMenu.CheckboxItem>
							<DropdownMenu.RadioGroup value="small">
								<DropdownMenu.RadioItem value="small">Small</DropdownMenu.RadioItem>
							</DropdownMenu.RadioGroup>
						</DropdownMenu.Group>
						<DropdownMenu.Separator />
						<DropdownMenu.Sub open>
							<DropdownMenu.SubTrigger>Share</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent>
								<DropdownMenu.Label>Destinations</DropdownMenu.Label>
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);
		}

		test.each([
			{ slot: "dropdown-menu-content", role: "menu" },
			{ slot: "dropdown-menu-group", role: "group" },
			{ slot: "dropdown-menu-item", role: "menuitem" },
			{ slot: "dropdown-menu-checkbox-item", role: "menuitemcheckbox" },
			{ slot: "dropdown-menu-radio-group", role: "group" },
			{ slot: "dropdown-menu-radio-item", role: "menuitemradio" },
			{ slot: "dropdown-menu-separator", role: "none" },
			{ slot: "dropdown-menu-sub-trigger", role: "menuitem" },
			{ slot: "dropdown-menu-sub-content", role: "menu" },
		])("$slot lands on the element with role $role", ({ slot, role }) => {
			renderFullMenu();

			// Why `~=`: `Separator` joins its own slot after the part's, so the value is a chain.
			const elements = document.querySelectorAll(`[data-slot~="${slot}"]`);
			expect(elements).toHaveLength(1);
			expect(elements[0]).toHaveAttribute("role", role);
		});

		test.each([
			{ slot: "dropdown-menu-label", text: "Account" },
			{ slot: "dropdown-menu-label", text: "Destinations" },
			{ slot: "dropdown-menu-shortcut", text: "⌘P" },
		])("$slot lands on the element rendering $text", ({ slot, text }) => {
			renderFullMenu();

			expect(screen.getByText(text)).toHaveAttribute("data-slot", slot);
		});

		test("dropdown-menu-trigger lands on the trigger button", () => {
			renderFullMenu();

			expect(screen.getByRole("button", { name: "Open", hidden: true })).toHaveAttribute(
				"data-slot",
				"dropdown-menu-trigger",
			);
		});

		test("Content joins an incoming data-slot chain ahead of its own slot name", () => {
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content data-slot="row-actions">
						<DropdownMenu.Item>Profile</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			expect(screen.getByRole("menu")).toHaveAttribute(
				"data-slot",
				"row-actions dropdown-menu-content",
			);
		});
	});

	// Red if a disabled item runs its onClick: a pointer click then acts, though the item does not select.
	test("a disabled item runs no onClick and stays open", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		const onSelect = vi.fn<(event: Event) => void>();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Edit</DropdownMenu.Item>
					<DropdownMenu.Item disabled onClick={onClick} onSelect={onSelect}>
						Delete
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		await user.click(screen.getByRole("menuitem", { name: "Delete" }));

		expect(onClick).toHaveBeenCalledTimes(0);
		expect(onSelect).toHaveBeenCalledTimes(0);
		expect(screen.getByRole("menu")).toBeInTheDocument();
	});

	// Why: `Slot` runs a child's own `onClickCapture` before a guard on the item.
	test("a disabled asChild link runs no handler of its own and does not navigate", () => {
		const onLinkClick = vi.fn<() => void>();
		const onSelect = vi.fn<(event: Event) => void>();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item disabled asChild onSelect={onSelect}>
						<a href="#docs" onClick={onLinkClick} onClickCapture={onLinkClick}>
							Docs
						</a>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		expect(fireEvent.click(screen.getByRole("menuitem", { name: "Docs" }))).toBe(false);
		expect(onLinkClick).toHaveBeenCalledTimes(0);
		expect(onSelect).toHaveBeenCalledTimes(0);
		expect(screen.getByRole("menu")).toBeInTheDocument();
	});

	// Red if the guard cancels any `aria-disabled` click: a popup portaled into the
	// menu can hold a control, such as a locked tag, that still handles its click.
	test("a disabled control that is not a menu item keeps its click", () => {
		const onClick = vi.fn<() => void>();
		const onMenuCapture = vi.fn<() => void>();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content onClickCapture={onMenuCapture}>
					<button type="button" aria-disabled="true" onClick={onClick}>
						Locked
					</button>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Locked" }));

		expect(onClick).toHaveBeenCalledTimes(1);
		expect(onMenuCapture).toHaveBeenCalledTimes(1);
	});

	// Red if typeahead skips `aria-hidden` text, which is still on screen, or stops trimming `textValue`.
	test.each([
		[
			"a visible aria-hidden label",
			<DropdownMenu.Item key="row" aria-label="Billing settings">
				<span aria-hidden="true">Billing</span>
			</DropdownMenu.Item>,
		],
		[
			"a padded textValue",
			<DropdownMenu.Item key="row" textValue="  Billing" aria-label="Billing settings">
				Manage subscriptions
			</DropdownMenu.Item>,
		],
	])("typeahead matches %s", async (_, row) => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Home</DropdownMenu.Item>
					{row}
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("menuitem", { name: "Home" }).focus();

		await user.keyboard("b");

		expect(screen.getByRole("menuitem", { name: "Billing settings" })).toHaveFocus();
	});

	// Red if typeahead skips every Icon: a child Icon's text, which main matched, then drops out.
	test("typeahead matches the text of an Icon passed as a child", async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>None</DropdownMenu.Item>
					<DropdownMenu.Item aria-label="A plus">
						<Icon
							svg={
								<svg aria-label="A plus">
									<text>A+</text>
								</svg>
							}
						/>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("menuitem", { name: "None" }).focus();

		await user.keyboard("a");

		expect(screen.getByRole("menuitem", { name: "A plus" })).toHaveFocus();
	});

	test("typeahead lowercases the whole search, so a final sigma matches", () => {
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>ΝΕΟ</DropdownMenu.Item>
					<DropdownMenu.Item>ΝΕΟΣ</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		// Why from the menu: with no current item, "Ν" lands on the first item, so only the
		// whole word moves to "ΝΕΟΣ".
		const menu = screen.getByRole("menu");
		menu.focus();
		// Why `fireEvent`: user-event types a key outside the US layout with no keydown in some engines.
		for (const key of "ΝΕΟΣ") {
			fireEvent.keyDown(document.activeElement ?? menu, { key });
		}
		expect(screen.getByRole("menuitem", { name: "ΝΕΟΣ" })).toHaveFocus();
	});

	test("a checked radio whose onSelect checks another radio does not check itself again", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const Fixture = () => {
			const [value, setValue] = useState("a");
			return (
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.RadioGroup
							value={value}
							onValueChange={(next) => {
								onValueChange(next);
								setValue(next);
							}}
						>
							<DropdownMenu.RadioItem
								value="a"
								onSelect={(event) => {
									event.preventDefault();
									flushSync(() => setValue("b"));
								}}
							>
								A
							</DropdownMenu.RadioItem>
							<DropdownMenu.RadioItem value="b">B</DropdownMenu.RadioItem>
						</DropdownMenu.RadioGroup>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			);
		};
		const user = userEvent.setup();
		render(<Fixture />);
		await user.click(screen.getByRole("menuitemradio", { name: "A" }));
		expect(onValueChange).not.toHaveBeenCalled();
		expect(screen.getByRole("menuitemradio", { name: "B" })).toHaveAttribute(
			"aria-checked",
			"true",
		);
	});

	// Red if typeahead reads only the label span: it then drops the host's own "Show".
	test("typeahead matches text an asChild host renders beside its children", async () => {
		const user = userEvent.setup();
		const Show = ({ children, ...props }: ComponentProps<"button">) => (
			<button type="button" {...props}>
				Show {children}
			</button>
		);
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Home</DropdownMenu.Item>
					<DropdownMenu.CheckboxItem asChild>
						<Show>archived</Show>
					</DropdownMenu.CheckboxItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("menuitem", { name: "Home" }).focus();

		await user.keyboard("s");

		expect(screen.getByRole("menuitemcheckbox", { name: "Show archived" })).toHaveFocus();
	});

	// Red if typeahead reads the whole row: it then matches "GearSettings".
	const gear = (
		<svg aria-hidden="true">
			<title>Gear</title>
		</svg>
	);
	test.each([
		[
			"Item",
			<DropdownMenu.Item key="row" icon={gear}>
				Settings
			</DropdownMenu.Item>,
		],
		[
			"CheckboxItem",
			<DropdownMenu.CheckboxItem key="row" icon={gear}>
				Settings
			</DropdownMenu.CheckboxItem>,
		],
		[
			"RadioItem",
			<DropdownMenu.RadioGroup key="row" value="">
				<DropdownMenu.RadioItem value="settings" icon={gear}>
					Settings
				</DropdownMenu.RadioItem>
			</DropdownMenu.RadioGroup>,
		],
		[
			"SubTrigger",
			<DropdownMenu.Sub key="row">
				<DropdownMenu.SubTrigger icon={gear}>Settings</DropdownMenu.SubTrigger>
			</DropdownMenu.Sub>,
		],
	])("typeahead skips a decorative icon's title on %s", async (_, row) => {
		const user = userEvent.setup();
		render(
			<DropdownMenu.Root defaultOpen>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Home</DropdownMenu.Item>
					{row}
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);
		screen.getByRole("menuitem", { name: "Home" }).focus();

		await user.keyboard("s");

		expect(screen.getByText("Settings").closest("[role^=menuitem]")).toHaveFocus();
	});

	describe("click propagation guard", () => {
		test("a click inside the menu does not reach an ancestor onClick", async () => {
			// React routes portaled events through the React tree, so without
			// Content's `stopPropagation` an item click would also fire the
			// row or card handler the menu is rendered inside.
			const onAncestorClick = vi.fn<() => void>();
			const user = userEvent.setup();
			render(
				<div role="button" tabIndex={0} onClick={onAncestorClick} onKeyDown={onAncestorClick}>
					<DropdownMenu.Root defaultOpen>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							<DropdownMenu.Item>Profile</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>,
			);

			await user.click(screen.getByRole("menuitem", { name: "Profile" }));

			expect(onAncestorClick).toHaveBeenCalledTimes(0);
		});

		test("Content still runs a consumer onClick after stopping propagation", async () => {
			const onContentClick = vi.fn<(event: { target: EventTarget | null }) => void>();
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content onClick={onContentClick}>
						<DropdownMenu.Item>Profile</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			const item = screen.getByRole("menuitem", { name: "Profile" });
			await user.click(item);

			expect(onContentClick).toHaveBeenCalledTimes(1);
			expect(onContentClick.mock.calls[0]?.[0].target).toBe(item);
		});
	});

	test("Enter on the trigger focuses the first item with no scrollIntoView, as in jsdom", async () => {
		const saved = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");
		Object.defineProperty(Element.prototype, "scrollIntoView", {
			configurable: true,
			value: undefined,
		});
		try {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>Rename</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			screen.getByRole("button", { name: "Open" }).focus();
			await user.keyboard("{Enter}");

			expect(await screen.findByRole("menuitem", { name: "Rename" })).toHaveFocus();
		} finally {
			if (saved != null) {
				Object.defineProperty(Element.prototype, "scrollIntoView", saved);
			}
		}
	});

	describe("loop", () => {
		// `loop` defaults to `true`, so the menu wraps around.
		test("ArrowDown from the last item wraps to the first", async () => {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>First</DropdownMenu.Item>
						<DropdownMenu.Item>Last</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			await user.keyboard("{ArrowDown}{ArrowDown}");
			expect(screen.getByRole("menuitem", { name: "Last" })).toHaveFocus();

			await user.keyboard("{ArrowDown}");
			expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus();
		});

		test("ArrowDown wraps inside a submenu too", async () => {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Sub>
							<DropdownMenu.SubTrigger>Share</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent>
								<DropdownMenu.Item>Email</DropdownMenu.Item>
								<DropdownMenu.Item>Copy link</DropdownMenu.Item>
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			await user.keyboard("{ArrowDown}");
			expect(screen.getByRole("menuitem", { name: "Share" })).toHaveFocus();

			// ArrowRight opens the submenu and focuses its first item.
			await user.keyboard("{ArrowRight}");
			expect(await screen.findByRole("menuitem", { name: "Email" })).toHaveFocus();

			await user.keyboard("{ArrowDown}");
			expect(screen.getByRole("menuitem", { name: "Copy link" })).toHaveFocus();

			await user.keyboard("{ArrowDown}");
			expect(screen.getByRole("menuitem", { name: "Email" })).toHaveFocus();
		});

		test("an explicit loop={false} on Content wins over the default", async () => {
			const user = userEvent.setup();
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content loop={false}>
						<DropdownMenu.Item>First</DropdownMenu.Item>
						<DropdownMenu.Item>Last</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");

			expect(screen.getByRole("menuitem", { name: "Last" })).toHaveFocus();
		});
	});

	describe("width", () => {
		// Why the class assertion: `width="trigger"` emits no data attribute. Its only
		// observable is the utility that reads the `--anchor-width`
		// variable the float positioner publishes on the content.
		const triggerWidthClass = "w-(--anchor-width)";

		test('width="trigger" sizes the content from the trigger width variable', () => {
			render(
				<DropdownMenu.Root defaultOpen>
					<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
					<DropdownMenu.Content width="trigger">
						<DropdownMenu.Item>Profile</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>,
			);

			expect(screen.getByRole("menu")).toHaveClass(triggerWidthClass);
		});

		test.each(["content", undefined] as const)(
			"width=%s leaves the content at its intrinsic width",
			(width) => {
				render(
					<DropdownMenu.Root defaultOpen>
						<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
						<DropdownMenu.Content width={width}>
							<DropdownMenu.Item>Profile</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>,
				);

				// Why every width utility: a negated match on one class passes when the
				// regression returns under another width class.
				const widthClasses = Array.from(screen.getByRole("menu").classList).filter((name) =>
					name.startsWith("w-"),
				);
				expect(widthClasses).toEqual([]);
			},
		);
	});
});

type ItemLabels = {
	subTrigger: ReactNode;
	checkboxItem: ReactNode;
	radioItem: ReactNode;
};

const defaultLabels: ItemLabels = {
	subTrigger: "Share",
	checkboxItem: "Errors",
	radioItem: "Small",
};

/**
 * An open, non-modal menu holding the three parts that wrap their children.
 * With `asChild`, each label rides inside a consumer `<a>` the part slots onto.
 */
function WrappedItems({
	labels = defaultLabels,
	asChild = false,
}: {
	labels?: ItemLabels;
	asChild?: boolean;
}) {
	const wrap = (label: ReactNode, href: string) => (asChild ? <a href={href}>{label}</a> : label);
	return (
		<DropdownMenu.Root open modal={false}>
			<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Sub open>
					<DropdownMenu.SubTrigger asChild={asChild}>
						{wrap(labels.subTrigger, "#share")}
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent>
						<DropdownMenu.Item>Copy link</DropdownMenu.Item>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.CheckboxItem checked asChild={asChild}>
					{wrap(labels.checkboxItem, "#errors")}
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.RadioGroup value="small">
					<DropdownMenu.RadioItem value="small" asChild={asChild}>
						{wrap(labels.radioItem, "#small")}
					</DropdownMenu.RadioItem>
				</DropdownMenu.RadioGroup>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
}

/**
 * The three parts that render a permanent element beside the label a consumer
 * passes: the sub-trigger's caret, and the check indicator each selection item
 * keeps mounted while it is checked.
 */
const wrappedParts = [
	{ part: "subTrigger", slot: "dropdown-menu-sub-trigger", text: "Share" },
	{ part: "checkboxItem", slot: "dropdown-menu-checkbox-item", text: "Errors" },
	{ part: "radioItem", slot: "dropdown-menu-radio-item", text: "Small" },
] as const;

function getItem(slot: string): HTMLElement {
	const item = document.querySelector(`[data-slot="${slot}"]`);
	if (!(item instanceof HTMLElement)) {
		throw new Error(`expected a mounted ${slot}`);
	}
	return item;
}

// Cross-file spelling pin: `scroll-cue-y` is the @utility declared in
// packages/mantle/src/mantle.css that fades the scrolled edges. It belongs on
// the element that scrolls, which `observeScrollEdges` marks.
test("the scrolling element in the menu carries the scroll-cue-y edge cue", async () => {
	render(
		<DropdownMenu.Root defaultOpen>
			<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item>Apple</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>,
	);
	const menu = await screen.findByRole("menu");
	const scroller = screen.getByRole("menuitem").parentElement;

	expect(scroller?.className).toContain("scroll-cue-y");
	expect(scroller?.parentElement).toBe(menu);
	expect(menu.className).not.toContain("scroll-cue-y");
});

describe.each([{ asChild: false }, { asChild: true }])(
	"DropdownMenu label slots (asChild: $asChild)",
	({ asChild }) => {
		test.each(wrappedParts)("$slot wraps its children in a label span", ({ slot, text }) => {
			render(<WrappedItems asChild={asChild} />);

			const item = getItem(slot);
			const label = item.querySelector(`[data-slot="${slot}-label"]`);
			expect(label).toHaveTextContent(text);
			expect(label?.parentElement).toBe(item);
		});

		test.each(wrappedParts)(
			"$slot keeps rendering when a translated label unmounts",
			({ part, slot, text }) => {
				const { rerender } = render(<WrappedItems asChild={asChild} />);
				const item = getItem(slot);
				translateTextNodes(item);
				expect(item).toHaveTextContent(`[${text}-es]`);

				// The indicator beside the label stays mounted, so React deletes the
				// label on its own. Without the span that deletion names a text node the
				// engine reparented, and `removeChild` throws.
				rerender(<WrappedItems asChild={asChild} labels={{ ...defaultLabels, [part]: null }} />);

				expect(item).toHaveTextContent("");
			},
		);

		test.each(wrappedParts)(
			"$slot keeps rendering when a translated label swaps to an element",
			({ part, slot, text }) => {
				const { rerender } = render(<WrappedItems asChild={asChild} />);
				const item = getItem(slot);
				translateTextNodes(item);
				expect(item).toHaveTextContent(`[${text}-es]`);

				rerender(
					<WrappedItems
						asChild={asChild}
						labels={{
							...defaultLabels,
							[part]: (
								<span>
									{text} <span data-testid="count">12</span>
								</span>
							),
						}}
					/>,
				);

				expect(findTranslatedFont(item)).toBeNull();
				expect(screen.getByTestId("count")).toHaveTextContent("12");
			},
		);
	},
);

/** The four parts that take an `icon`. */
const iconParts = [
	{ part: "Item", slot: "dropdown-menu-item" },
	{ part: "SubTrigger", slot: "dropdown-menu-sub-trigger" },
	{ part: "CheckboxItem", slot: "dropdown-menu-checkbox-item" },
	{ part: "RadioItem", slot: "dropdown-menu-radio-item" },
] as const;

/**
 * An open, non-modal menu holding one `part` with the label "Endpoints".
 * With `asChild`, the label rides inside a consumer `<a>` the part slots onto.
 */
function IconItem({
	part,
	icon,
	asChild,
	label = "Endpoints",
}: {
	part: (typeof iconParts)[number]["part"];
	icon?: ReactNode;
	asChild: boolean;
	label?: ReactNode;
}) {
	const props = {
		asChild,
		icon,
		children: asChild ? <a href="#endpoints">{label}</a> : label,
	};
	return (
		<DropdownMenu.Root open modal={false}>
			<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				{part === "Item" && <DropdownMenu.Item {...props} />}
				{part === "SubTrigger" && (
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger {...props} />
						<DropdownMenu.SubContent>
							<DropdownMenu.Item>Copy link</DropdownMenu.Item>
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				)}
				{part === "CheckboxItem" && <DropdownMenu.CheckboxItem checked {...props} />}
				{part === "RadioItem" && (
					<DropdownMenu.RadioGroup value="endpoints">
						<DropdownMenu.RadioItem value="endpoints" {...props} />
					</DropdownMenu.RadioGroup>
				)}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	);
}

describe.each([{ asChild: false }, { asChild: true }])(
	"DropdownMenu icon (asChild: $asChild)",
	({ asChild }) => {
		test.each(iconParts)("$part renders `icon` right before its label span", ({ part, slot }) => {
			render(<IconItem part={part} asChild={asChild} icon={<svg data-testid="icon" />} />);

			const item = getItem(slot);
			const label = item.querySelector(`[data-slot="${slot}-label"]`);
			const icon = screen.getByTestId("icon");
			expect(item.tagName).toBe(asChild ? "A" : "DIV");
			expect(label).toHaveTextContent("Endpoints");
			expect(icon.parentElement?.parentElement).toBe(item);
			expect(icon.parentElement?.nextElementSibling).toBe(label);
		});

		test("Item with an icon keeps rendering when a translated label swaps to an element", () => {
			const icon = <svg data-testid="icon" />;
			const { rerender } = render(<IconItem part="Item" asChild={asChild} icon={icon} />);
			const item = getItem("dropdown-menu-item");
			translateTextNodes(item);
			expect(item).toHaveTextContent("[Endpoints-es]");

			// Without the label span, React removes a text node the engine
			// reparented beside the icon, and `removeChild` throws.
			rerender(
				<IconItem
					part="Item"
					asChild={asChild}
					icon={icon}
					label={
						<span>
							Endpoints <span data-testid="count">12</span>
						</span>
					}
				/>,
			);

			expect(findTranslatedFont(item)).toBeNull();
			expect(screen.getByTestId("count")).toHaveTextContent("12");
		});

		test.each(iconParts)("$part treats icon={false} as no icon", ({ part, slot }) => {
			render(<IconItem part={part} asChild={asChild} icon={false} />);

			const item = getItem(slot);
			expect(item).toHaveTextContent("Endpoints");
			// Why direct children: the caret and the check are icons inside their own spans.
			expect(item.querySelector(':scope > [data-slot~="icon"]')).toBeNull();
		});
	},
);

/** A router link stand-in whose children may be a function of its state, as `NavLink`'s are. */
function NavLinkish({
	children,
	...props
}: Omit<ComponentProps<"a">, "children"> & {
	children: ReactNode | ((state: { isActive: boolean }) => ReactNode);
}) {
	return (
		<a {...props}>{typeof children === "function" ? children({ isActive: false }) : children}</a>
	);
}

describe("Item asChild with no icon", () => {
	test("leaves a NavLink-style function child to the link", () => {
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item asChild>
						<NavLinkish href="/endpoints">
							{({ isActive }) => (isActive ? "Endpoints (current)" : "Endpoints")}
						</NavLinkish>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		const item = screen.getByRole("menuitem", { name: "Endpoints" });
		expect(item.tagName).toBe("A");
	});

	test.each([
		["an icon", <svg key="icon" data-testid="icon" />],
		["icon={false}", false],
	])("keeps a NavLink-style function child's label with %s", (_, icon) => {
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item asChild icon={icon}>
						<NavLinkish href="/endpoints">
							{({ isActive }) => (isActive ? "Endpoints (current)" : "Endpoints")}
						</NavLinkish>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		const item = screen.getByRole("menuitem", { name: "Endpoints" });
		expect(item.tagName).toBe("A");
		expect(item.querySelector("[data-slot=dropdown-menu-item-label]")?.textContent).toBe(
			"Endpoints",
		);
	});

	test("chains through a Button asChild onto the anchor", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(event: Event) => void>();
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item asChild onSelect={onSelect}>
						<Button asChild appearance="link" intent="neutral">
							<a href="#docs">Docs</a>
						</Button>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		const item = screen.getByRole("menuitem", { name: "Docs" });
		expect(item.tagName).toBe("A");
		await user.click(item);
		expect(onSelect).toHaveBeenCalledTimes(1);
	});
});

describe("asChild on the parts that wrap their children", () => {
	test.each([
		{ slot: "dropdown-menu-sub-trigger", role: "menuitem", href: "#share", text: "Share" },
		{
			slot: "dropdown-menu-checkbox-item",
			role: "menuitemcheckbox",
			href: "#errors",
			text: "Errors",
		},
		{ slot: "dropdown-menu-radio-item", role: "menuitemradio", href: "#small", text: "Small" },
	])(
		"$slot slots onto the anchor and leaves no bare text node inside it",
		({ slot, role, href, text }) => {
			render(<WrappedItems asChild />);

			const item = screen.getByRole(role, { name: text });
			expect(item.tagName).toBe("A");
			expect(item).toHaveAttribute("href", href);
			expect(item).toHaveAttribute("data-slot", slot);
			expect(getItem(slot)).toBe(item);
			// The caret or indicator moved inside the anchor beside the span, and no
			// bare text node sits at the anchor's top level for a translation engine to reparent.
			expect(item.childElementCount).toBe(2);
			expect(Array.from(item.childNodes).every((node) => node instanceof Element)).toBe(true);
		},
	);

	test("CheckboxItem asChild merges class, data-*, and ref onto the anchor", () => {
		const ref = createRef<HTMLAnchorElement>();
		render(
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.CheckboxItem checked asChild className="mine" data-testid="custom">
						<a href="#errors" className="theirs" ref={ref}>
							Errors
						</a>
					</DropdownMenu.CheckboxItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>,
		);

		const item = screen.getByRole("menuitemcheckbox", { name: "Errors" });
		expect(item).toHaveAttribute("aria-checked", "true");
		expect(item).toHaveClass("mine", "theirs");
		expect(item).toHaveAttribute("data-testid", "custom");
		expect(ref.current).toBe(item);
	});
});

describe("a forwarded `type: undefined` keeps the default button type", () => {
	test.each([
		{ type: undefined, expected: "button" },
		{ type: "submit" as const, expected: "submit" },
	])('Actions: type $type renders type="$expected"', ({ type, expected }) => {
		render(
			<form aria-label="Settings">
				<DropdownMenu.Root>
					<DropdownMenu.Trigger type={type}>Actions</DropdownMenu.Trigger>
				</DropdownMenu.Root>
			</form>,
		);
		expect(screen.getByRole("button", { name: "Actions" })).toHaveAttribute("type", expected);
	});
});
