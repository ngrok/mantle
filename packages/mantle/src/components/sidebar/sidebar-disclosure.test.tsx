import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { type ReactNode, useEffect, useState } from "react";
import { expect, test } from "vitest";
import { findTranslatedFont, translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";
import { Icon } from "../icon/icon.js";
import { TooltipProvider } from "../tooltip/index.js";
import * as Sidebar from "./sidebar-parts.js";

test("a translated trigger name survives the consumer's swap from text to an element", async () => {
	const user = userEvent.setup();
	function Page() {
		const [name, setName] = useState<ReactNode>("MCP Gateway");
		return (
			<TooltipProvider>
				<Sidebar.Root>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger>{name}</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList />
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
					<button type="button" onClick={() => setName(<strong>MCP</strong>)}>
						Rename
					</button>
				</Sidebar.Root>
			</TooltipProvider>
		);
	}
	render(<Page />);
	const trigger = screen.getByRole("button", { name: "MCP Gateway" });
	translateTextNodes(trigger);
	expect(findTranslatedFont(trigger)).not.toBeNull();

	// The caret never unmounts. Without the label span, the bare name is not a
	// lone child, and React throws when it removes the text node that the
	// translation engine moved into a `<font>`.
	await user.click(screen.getByRole("button", { name: "Rename" }));

	expect(trigger.querySelector("strong")).toHaveTextContent("MCP");
});

test("a row's translated name survives an icon that mounts before it", async () => {
	const user = userEvent.setup();
	function Page() {
		const [icon, setIcon] = useState(false);
		return (
			<Sidebar.Root>
				<Sidebar.Nav aria-label="Main">
					<Sidebar.List>
						<Sidebar.Item>
							<Sidebar.ItemButton>
								{icon && <svg aria-hidden />}
								Servers
							</Sidebar.ItemButton>
						</Sidebar.Item>
					</Sidebar.List>
				</Sidebar.Nav>
				<button type="button" onClick={() => setIcon(true)}>
					Show icon
				</button>
			</Sidebar.Root>
		);
	}
	render(<Page />);
	const row = screen.getByRole("button", { name: "Servers" });
	translateTextNodes(row);
	expect(findTranslatedFont(row)).not.toBeNull();

	// The name sits in its own span, so React inserts the icon before an
	// element. Before a bare text node that the engine moved, it throws.
	await user.click(screen.getByRole("button", { name: "Show icon" }));

	expect(row.querySelector("svg")).not.toBeNull();
});

test("a row slotted through a menu trigger renders one button with its name in the label", () => {
	const html = renderToString(
		<DropdownMenu.Root>
			<Sidebar.ItemButton asChild>
				<DropdownMenu.Trigger asChild>
					<button type="button">Actions</button>
				</DropdownMenu.Trigger>
			</Sidebar.ItemButton>
		</DropdownMenu.Root>,
	);
	const host = document.createElement("div");
	host.innerHTML = html;

	expect(host.querySelectorAll("button")).toHaveLength(1);
	expect(host.querySelector("button [data-slot=sidebar-item-button-label]")).toHaveTextContent(
		"Actions",
	);
});

test("a row's translated name in a fragment survives an icon that mounts before it", async () => {
	const user = userEvent.setup();
	function Page() {
		const [icon, setIcon] = useState(false);
		return (
			<Sidebar.Root>
				<Sidebar.Nav aria-label="Main">
					<Sidebar.List>
						<Sidebar.Item>
							<Sidebar.ItemButton>
								<>
									{icon && <svg aria-hidden />}
									Servers
								</>
							</Sidebar.ItemButton>
						</Sidebar.Item>
					</Sidebar.List>
				</Sidebar.Nav>
				<button type="button" onClick={() => setIcon(true)}>
					Show icon
				</button>
			</Sidebar.Root>
		);
	}
	render(<Page />);
	const row = screen.getByRole("button", { name: "Servers" });
	translateTextNodes(row);

	await user.click(screen.getByRole("button", { name: "Show icon" }));

	expect(row.querySelector("svg")).not.toBeNull();
});

test.each([
	["bare", false],
	["in a fragment", true],
])(
	"a row's keyed sibling keeps its state when the name comes and goes, %s",
	async (_, fragment) => {
		const user = userEvent.setup();
		let mounts = 0;
		function Count() {
			useEffect(() => {
				mounts += 1;
			}, []);
			return <svg aria-hidden />;
		}
		function Page() {
			const [label, setLabel] = useState(true);
			return (
				<Sidebar.Root>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton aria-label="Inbox">
									{fragment ? (
										<>
											<Count key="count" />
											{label && "Inbox"}
										</>
									) : (
										[<Count key="count" />, label && "Inbox"]
									)}
								</Sidebar.ItemButton>
							</Sidebar.Item>
						</Sidebar.List>
					</Sidebar.Nav>
					<button type="button" onClick={() => setLabel((shown) => !shown)}>
						Toggle name
					</button>
				</Sidebar.Root>
			);
		}
		render(<Page />);

		await user.click(screen.getByRole("button", { name: "Toggle name" }));
		await user.click(screen.getByRole("button", { name: "Toggle name" }));

		expect(mounts).toBe(1);
	},
);

test("a translated label component survives an icon that comes in through false", () => {
	const Label = () => "Settings";
	const row = (icon: ReactNode) => (
		<TooltipProvider>
			<Sidebar.Root>
				<Sidebar.Nav aria-label="Main">
					<Sidebar.List>
						<Sidebar.Item>
							<Sidebar.ItemButton icon={icon}>
								<Label />
							</Sidebar.ItemButton>
						</Sidebar.Item>
					</Sidebar.List>
				</Sidebar.Nav>
			</Sidebar.Root>
		</TooltipProvider>
	);
	const { rerender } = render(row(false));
	translateTextNodes(screen.getByRole("button"));

	rerender(row(<svg data-testid="icon" />));

	const button = screen.getByRole("button");
	expect(button.contains(screen.getByTestId("icon"))).toBe(true);
	expect(findTranslatedFont(button)).not.toBeNull();
});

test("a render-prop link keeps its content mounted when the icon toggles through false", async () => {
	const user = userEvent.setup();
	let mounts = 0;
	function Badge() {
		const [mount] = useState(() => ++mounts);
		return <span>{mount}</span>;
	}
	/** A link that, like a router `NavLink`, takes a render function as its children. */
	const RenderLink = ({ children, ...props }: { children?: unknown; href: string }) => (
		<a {...props}>
			{typeof children === "function" ? (children as () => ReactNode)() : (children as ReactNode)}
		</a>
	);
	function Page() {
		const [shown, setShown] = useState(false);
		return (
			<TooltipProvider>
				<Sidebar.Root>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton asChild icon={shown && <svg />}>
									<RenderLink href="/settings">{() => <Badge />}</RenderLink>
								</Sidebar.ItemButton>
							</Sidebar.Item>
						</Sidebar.List>
					</Sidebar.Nav>
					<button type="button" onClick={() => setShown((value) => !value)}>
						Toggle icon
					</button>
				</Sidebar.Root>
			</TooltipProvider>
		);
	}
	render(<Page />);

	await user.click(screen.getByRole("button", { name: "Toggle icon" }));
	await user.click(screen.getByRole("button", { name: "Toggle icon" }));

	expect(mounts).toBe(1);
});

// Red if a childless slotted link gets an own `children: undefined`: it then overrides the link's default label.
test("a childless slotted link keeps its default label", () => {
	const defaults = { href: "/settings", children: "Settings" };
	const SettingsLink = (props: object) => <a {...defaults} {...props} />;
	render(
		<Sidebar.ItemButton asChild>
			<SettingsLink />
		</Sidebar.ItemButton>,
	);

	expect(screen.getByRole("link")).toHaveTextContent("Settings");
});

// Red if text reading skips any Icon before a label span: Sidebar's own label span then hides the icon's text.
test("menu typeahead keeps a child Icon's text before a sidebar row's label", async () => {
	const user = userEvent.setup();
	render(
		<DropdownMenu.Root defaultOpen>
			<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item>Other</DropdownMenu.Item>
				<DropdownMenu.Item asChild>
					<Sidebar.ItemButton>
						<Icon
							svg={
								<svg role="img" aria-label="A+">
									<text>A+</text>
								</svg>
							}
						/>{" "}
						Grade
					</Sidebar.ItemButton>
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>,
	);
	screen.getByRole("menuitem", { name: "Other" }).focus();

	await user.keyboard("a");

	expect(screen.getByRole("menuitem", { name: /Grade/ })).toHaveFocus();
});
