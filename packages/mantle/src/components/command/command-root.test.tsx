import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { StrictMode, useState, type ComponentProps, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { streamed } from "../../test-utils/streamed.js";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Button } from "../button/button.js";
import * as Command from "./command-parts.js";
import { useCommandState } from "./command.js";

const ActiveValue = () => (
	<output aria-label="active">{useCommandState((state) => state.value)}</output>
);

/** An inline palette: two groups and one ungrouped item, in a fixed order. */
const Palette = ({
	children,
	onSelect,
	...props
}: Omit<ComponentProps<typeof Command.Root>, "onSelect"> & {
	onSelect?: (value: string) => void;
}) => (
	<Command.Root {...props}>
		<Command.Input placeholder="Search" />
		<Command.List>
			<Command.Empty>No results found.</Command.Empty>
			<Command.Group heading="Suggestions">
				<Command.Item onSelect={onSelect}>Calendar</Command.Item>
				<Command.Item onSelect={onSelect} disabled>
					Calculator
				</Command.Item>
				<Command.Item onSelect={onSelect} keywords={["face"]}>
					Search Emoji
				</Command.Item>
			</Command.Group>
			<Command.Separator />
			<Command.Group heading="Settings">
				<Command.Item onSelect={onSelect}>Profile</Command.Item>
				<Command.Item onSelect={onSelect}>Billing</Command.Item>
			</Command.Group>
		</Command.List>
		<ActiveValue />
		{children}
	</Command.Root>
);

const input = () => screen.getByRole("combobox");
const optionNames = () => screen.getAllByRole("option").map((option) => option.textContent);
const active = () => {
	const id = input().getAttribute("aria-activedescendant");
	return id == null ? null : document.getElementById(id);
};

describe("Command.Input name", () => {
	test("is Search with no other name, and the input's own name replaces it", () => {
		render(
			<>
				<Command.Root>
					<Command.Input />
				</Command.Root>
				<Command.Root>
					<Command.Input aria-label="Find a command" />
				</Command.Root>
				<label htmlFor="palette-input">Jump to</label>
				<Command.Root>
					<Command.Input id="palette-input" />
				</Command.Root>
			</>,
		);
		expect(screen.getByRole("combobox", { name: "Search" })).toBeInTheDocument();
		expect(screen.getByRole("combobox", { name: "Find a command" })).toBeInTheDocument();
		expect(screen.getByRole("combobox", { name: "Jump to" })).toBeInTheDocument();
	});
});

describe("Command.Root filtering", () => {
	test("hides the items and groups that the query does not match, and names the active item", async () => {
		const user = userEvent.setup();
		render(<Palette />);

		await user.type(input(), "bil");

		expect(optionNames()).toEqual(["Billing"]);
		expect(screen.queryByRole("group", { name: "Suggestions" })).not.toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Settings" })).toBeInTheDocument();
		expect(active()).toHaveTextContent("Billing");
		expect(active()).toHaveAttribute("aria-selected", "true");
		expect(active()).toHaveAttribute("data-highlighted");
	});

	test("matches an item by its keywords", async () => {
		const user = userEvent.setup();
		render(<Palette />);

		await user.type(input(), "face");

		expect(optionNames()).toEqual(["Search Emoji"]);
	});

	test("sorts the matches by score, the groups by their best item", async () => {
		const user = userEvent.setup();
		render(<Palette />);

		// "e" starts the word "Emoji", and only matches a letter inside "Calendar" and "Profile".
		await user.type(input(), "e");
		expect(optionNames()).toEqual(["Search Emoji", "Calendar", "Profile"]);

		// "ro" starts a syllable of "Profile" (0.17), and scores lower in "Calculator" and "Search Emoji".
		await user.clear(input());
		await user.type(input(), "ro");
		expect(optionNames()).toEqual(["Profile", "Calculator", "Search Emoji"]);
		const groups = screen
			.getAllByRole("group")
			.map((group) => group.getAttribute("aria-labelledby"));
		expect(groups.map((id) => document.getElementById(id ?? "")?.textContent)).toEqual([
			"Settings",
			"Suggestions",
		]);
	});

	test("an empty query restores the items to their first order", async () => {
		const user = userEvent.setup();
		render(<Palette />);

		await user.type(input(), "ro");
		expect(optionNames()[0]).toBe("Profile");
		await user.clear(input());

		expect(optionNames()).toEqual(["Calendar", "Calculator", "Search Emoji", "Profile", "Billing"]);
		expect(active()).toHaveTextContent("Calendar");
	});

	test("an item appended during a query stays after the others when the query clears", async () => {
		const user = userEvent.setup();
		const Items = ({ names }: { names: string[] }) => (
			<Command.Root>
				<Command.Input />
				<Command.List>
					{names.map((name) => (
						<Command.Item key={name}>{name}</Command.Item>
					))}
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items names={["Xab", "Abx"]} />);
		await user.type(input(), "a");
		expect(optionNames()).toEqual(["Abx", "Xab"]);

		rerender(<Items names={["Xab", "Abx", "Zed"]} />);
		// A new query after the mount sorts again, and the last match must not move past the new item.
		await user.type(input(), "x", { initialSelectionStart: 0, initialSelectionEnd: 1 });
		expect(optionNames()).toEqual(["Xab", "Abx"]);
		await user.clear(input());

		await vi.waitFor(() => expect(optionNames()).toEqual(["Xab", "Abx", "Zed"]));
	});

	test("an item prepended during a query goes first when the query clears", async () => {
		const user = userEvent.setup();
		const scores: Record<string, number> = { Bee: 1, Cat: 0.9, Ant: 0.5 };
		const Items = ({ names }: { names: string[] }) => (
			<Command.Root filter={(value) => scores[value] ?? 0}>
				<Command.Input />
				<Command.List>
					{names.map((name) => (
						<Command.Item key={name}>{name}</Command.Item>
					))}
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items names={["Ant", "Bee", "Cat"]} />);
		await user.type(input(), "q");
		expect(optionNames()).toEqual(["Bee", "Cat", "Ant"]);

		// React puts "New" before the node of "Ant", which the sort moved to the end.
		rerender(<Items names={["New", "Ant", "Bee", "Cat"]} />);
		await user.clear(input());

		await vi.waitFor(() => expect(optionNames()).toEqual(["New", "Ant", "Bee", "Cat"]));
	});

	test("shows the empty state and counts no match for a query that matches nothing", async () => {
		const user = userEvent.setup();
		const Count = () => (
			<output aria-label="count">{useCommandState((state) => state.filtered.count)}</output>
		);
		render(
			<Palette>
				<Count />
			</Palette>,
		);
		expect(screen.getByLabelText("count")).toHaveTextContent("5");

		await user.type(input(), "zzz");

		expect(screen.getByText("No results found.")).toBeInTheDocument();
		expect(screen.getByLabelText("count")).toHaveTextContent("0");
		expect(screen.queryAllByRole("option")).toHaveLength(0);
	});

	test("a forceMount item shows for every query and does not count as a match", async () => {
		const user = userEvent.setup();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Empty>No results found.</Command.Empty>
					<Command.Item>Calendar</Command.Item>
					<Command.Item forceMount>Search everything</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "zzz");

		expect(optionNames()).toEqual(["Search everything"]);
		expect(screen.getByText("No results found.")).toBeInTheDocument();
	});

	test("a forceMount group stays visible for every query, with no matching item", async () => {
		const user = userEvent.setup();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item>Calendar</Command.Item>
					<Command.Group heading="Results" forceMount>
						<div>Loading…</div>
					</Command.Group>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "zzz");

		expect(screen.getByRole("group", { name: "Results" })).toBeInTheDocument();
	});

	// Red if the group check reads the whole group: the stray option in the heading keeps it shown.
	test("a group with no matching item hides, and is no match, with an option in its heading", async () => {
		const user = userEvent.setup();
		const Groups = () => (
			<output aria-label="groups">{useCommandState((state) => state.filtered.groups.size)}</output>
		);
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item>Calendar</Command.Item>
					<Command.Group
						heading={
							<>
								Settings <span role="option" aria-hidden aria-selected={false} />
							</>
						}
					>
						<Command.Item>Profile</Command.Item>
					</Command.Group>
				</Command.List>
				<Groups />
			</Command.Root>,
		);

		await user.type(input(), "cal");

		expect(screen.queryByRole("group", { name: "Settings" })).not.toBeInTheDocument();
		expect(screen.getByRole("status", { hidden: true, name: "groups" })).toHaveTextContent("0");
	});

	// Red if an item in a hidden group counts: Enter would run an action that does not show.
	test("an item in a group the caller hides does not match, and Enter runs nothing", async () => {
		const onSelect = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item onSelect={onSelect}>Calendar</Command.Item>
					<Command.Group heading="Settings" hidden>
						<Command.Item onSelect={onSelect}>Profile</Command.Item>
					</Command.Group>
				</Command.List>
			</Command.Root>,
		);
		await user.type(input(), "prof{Enter}");
		expect(onSelect).toHaveBeenCalledTimes(0);
	});

	// Red if only the nearest group counts a match: the outer group would hide.
	test("a match in a nested group keeps each enclosing group shown", async () => {
		const user = userEvent.setup();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item>Calendar</Command.Item>
					<Command.Group heading="Settings">
						<Command.Group heading="Account">
							<Command.Item>Profile</Command.Item>
						</Command.Group>
					</Command.Group>
				</Command.List>
			</Command.Root>,
		);
		await user.type(input(), "prof");
		expect(screen.getByRole("group", { name: "Settings" })).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Account" })).toBeInTheDocument();
		expect(active()).toHaveTextContent("Profile");
	});

	// Red if a detached list ref clears the store: a re-render with a new ref would drop the highlight.
	test("a re-render with a new List ref keeps the highlight", async () => {
		const onSelect = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		const Items = () => (
			<Command.Root>
				<Command.Input />
				<Command.List ref={() => {}}>
					<Command.Item onSelect={onSelect}>Apple</Command.Item>
					<Command.Item onSelect={onSelect}>Banana</Command.Item>
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items />);
		await user.click(input());
		await user.keyboard("{ArrowDown}");
		expect(active()).toHaveTextContent("Banana");
		rerender(<Items />);
		await user.keyboard("{Enter}");
		expect(onSelect).toHaveBeenLastCalledWith("Banana");
	});

	// Red if the active item stays active once its group hides: Enter would run it.
	test("an active item whose group the caller hides runs nothing on Enter", async () => {
		const onSelect = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		const Items = ({ hide }: { hide: boolean }) => (
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Group heading="Settings" hidden={hide}>
						<Command.Item onSelect={onSelect}>Profile</Command.Item>
					</Command.Group>
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items hide={false} />);
		await user.click(input());
		expect(active()).toHaveTextContent("Profile");
		rerender(<Items hide />);
		await user.keyboard("{Enter}");
		expect(onSelect).toHaveBeenCalledTimes(0);
	});

	// Red if the search owns a `hidden` the caller wrote: clearing it would show the item again.
	test("an item the caller hides during a search stays hidden once the search clears", async () => {
		const user = userEvent.setup();
		const Items = ({ hideApple }: { hideApple: boolean }) => (
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item hidden={hideApple}>Apple</Command.Item>
					<Command.Item>Berry</Command.Item>
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items hideApple={false} />);
		await user.type(input(), "b");
		rerender(<Items hideApple />);
		await user.clear(input());
		await vi.waitFor(() => expect(optionNames()).toEqual(["Berry"]));
	});

	test("an item that mounts during a query is filtered against it", async () => {
		const user = userEvent.setup();
		const Items = ({ names }: { names: string[] }) => (
			<Command.Root>
				<Command.Input />
				<Command.List>
					{names.map((name) => (
						<Command.Item key={name}>{name}</Command.Item>
					))}
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(<Items names={["Calendar"]} />);
		await user.type(input(), "pro");

		rerender(<Items names={["Calendar", "Profile", "Billing"]} />);

		await vi.waitFor(() => expect(optionNames()).toEqual(["Profile"]));
		expect(active()).toHaveTextContent("Profile");
	});
});

test("the empty state shows once the last item unmounts", async () => {
	const Items = ({ names }: { names: string[] }) => (
		<Command.Root shouldFilter={false}>
			<Command.Input />
			<Command.List>
				<Command.Empty>No results found.</Command.Empty>
				{names.map((name) => (
					<Command.Item key={name}>{name}</Command.Item>
				))}
			</Command.List>
		</Command.Root>
	);
	const { rerender } = render(<Items names={["Calendar"]} />);

	rerender(<Items names={[]} />);

	expect(await screen.findByText("No results found.")).toBeInTheDocument();
});

describe("Command.Root keyboard", () => {
	test("in StrictMode, only the active item has data-highlighted", async () => {
		const user = userEvent.setup();
		render(
			<StrictMode>
				<Palette />
			</StrictMode>,
		);

		await user.type(input(), "{ArrowDown}");

		const selected = document.querySelectorAll("[data-highlighted]");
		expect(Array.from(selected, (option) => option.textContent)).toEqual(["Search Emoji"]);
	});

	test("the arrows move the active item and skip a disabled one, with no wrap", async () => {
		const user = userEvent.setup();
		render(<Palette />);
		expect(active()).toHaveTextContent("Calendar");

		await user.type(input(), "{ArrowDown}");
		expect(active()).toHaveTextContent("Search Emoji");

		await user.type(input(), "{End}{ArrowDown}");
		expect(active()).toHaveTextContent("Billing");

		await user.type(input(), "{Home}{ArrowUp}");
		expect(active()).toHaveTextContent("Calendar");
		expect(screen.getByLabelText("active")).toHaveTextContent("Calendar");
	});

	test("loop wraps the arrows at both ends", async () => {
		const user = userEvent.setup();
		render(<Palette loop />);

		await user.type(input(), "{ArrowUp}");
		expect(active()).toHaveTextContent("Billing");

		await user.type(input(), "{ArrowDown}");
		expect(active()).toHaveTextContent("Calendar");
	});

	test("Alt with an arrow moves to the next or previous group", async () => {
		const user = userEvent.setup();
		render(<Palette />);

		await user.type(input(), "{Alt>}{ArrowDown}{/Alt}");
		expect(active()).toHaveTextContent("Profile");

		await user.type(input(), "{Alt>}{ArrowUp}{/Alt}");
		expect(active()).toHaveTextContent("Calendar");
	});

	test("Ctrl+N and Ctrl+P move like the arrows, unless vimBindings is false", async () => {
		const user = userEvent.setup();
		const { unmount } = render(<Palette />);

		await user.type(input(), "{Control>}n{/Control}");
		expect(active()).toHaveTextContent("Search Emoji");
		await user.type(input(), "{Control>}p{/Control}");
		expect(active()).toHaveTextContent("Calendar");
		unmount();

		render(<Palette vimBindings={false} />);
		await user.type(input(), "{Control>}n{/Control}");
		expect(active()).toHaveTextContent("Calendar");
	});

	test("Enter selects the active item with its value, and a click selects the item under it", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(<Palette onSelect={onSelect} />);

		await user.type(input(), "{ArrowDown}{Enter}");
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenLastCalledWith("Search Emoji");

		await user.click(screen.getByRole("option", { name: "Profile" }));
		expect(onSelect).toHaveBeenCalledTimes(2);
		expect(onSelect).toHaveBeenLastCalledWith("Profile");
		expect(active()).toHaveTextContent("Profile");
		expect(input()).toHaveFocus();
	});

	// Red if a disabled item runs its onClick: a scripted or assistive click then acts.
	test("a disabled item ignores a click and runs no onClick", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item onSelect={onSelect}>Calendar</Command.Item>
					<Command.Item onSelect={onSelect} onClick={onClick} disabled>
						Calculator
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.click(screen.getByRole("option", { name: "Calculator" }));

		expect(onClick).toHaveBeenCalledTimes(0);
		expect(onSelect).toHaveBeenCalledTimes(0);
	});

	// Why: `Slot` runs a child's own `onClickCapture` before a guard on the item.
	test("a disabled asChild link runs no handler of its own and does not navigate", () => {
		const onLinkClick = vi.fn<() => void>();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item asChild disabled onSelect={onSelect} value="/docs">
						<a href="#docs" onClick={onLinkClick} onClickCapture={onLinkClick}>
							Docs
						</a>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		expect(fireEvent.click(screen.getByRole("option", { name: "Docs" }))).toBe(false);
		expect(onLinkClick).toHaveBeenCalledTimes(0);
		expect(onSelect).toHaveBeenCalledTimes(0);
	});

	test("Enter on an asChild link runs onSelect and does not click the link", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<(event: { preventDefault: () => void }) => void>((event) => {
			event.preventDefault();
		});
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item asChild onSelect={onSelect} value="/docs">
						<a href="/docs" onClick={onClick}>
							Docs
						</a>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "{Enter}");

		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenLastCalledWith("/docs");
		expect(onClick).toHaveBeenCalledTimes(0);
	});
});

describe("Command.Item icon", () => {
	test("an asChild item with an icon survives a refresh that sends its translated streamed label inline", () => {
		const Palette = ({ host }: { host: ReactNode }) => (
			<Command.Root>
				<Command.List>
					<Command.Item asChild icon={<svg />}>
						{host}
					</Command.Item>
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(
			<Palette host={streamed(<a href="/docs">{streamed("Docs")}</a>)} />,
		);
		translateTextNodes(document.body);

		rerender(<Palette host={<a href="/docs">Docs</a>} />);

		expect(screen.getByRole("option")).toHaveTextContent("Docs");
	});

	test.each([{ asChild: false }, { asChild: true }])(
		"renders the icon before the label span (asChild: $asChild)",
		({ asChild }) => {
			render(
				<Command.Root>
					<Command.List>
						<Command.Item asChild={asChild} icon={<svg data-testid="glyph" />}>
							{asChild ? <a href="/docs">Docs</a> : "Docs"}
						</Command.Item>
					</Command.List>
				</Command.Root>,
			);

			const item = screen.getByRole("option", { name: "Docs" });
			const label = item.querySelector('[data-slot="command-item-label"]');
			expect(label).toHaveTextContent("Docs");
			// Why document order: the icon box before the label span is the documented part order.
			expect(screen.getByTestId("glyph").parentElement?.parentElement).toBe(item);
			expect(screen.getByTestId("glyph").parentElement?.nextElementSibling).toBe(label);
		},
	);

	test("icon={false} renders the label span and no icon", () => {
		render(
			<Command.Root>
				<Command.List>
					<Command.Item icon={false}>Docs</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		const item = screen.getByRole("option", { name: "Docs" });
		expect(item.querySelector('[data-slot="command-item-label"]')).toHaveTextContent("Docs");
		expect(item.querySelector("svg")).toBeNull();
	});

	test("an icon adds nothing the query matches and does not change the item's value", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item icon={<svg data-testid="glyph" />} onSelect={onSelect}>
						Calendar
					</Command.Item>
					<Command.Item>Billing</Command.Item>
				</Command.List>
			</Command.Root>,
		);
		expect(screen.getByTestId("glyph")).toBeInTheDocument();

		await user.type(input(), "cal{Enter}");

		expect(optionNames()).toEqual(["Calendar"]);
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenLastCalledWith("Calendar");
	});

	// Red if the implicit value reads the whole item: a titled icon makes it "AdminCalendar".
	test("a titled icon stays out of the implicit value that the query and onSelect see", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item
						icon={
							<svg>
								<title>Admin</title>
							</svg>
						}
						onSelect={onSelect}
					>
						Calendar
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);
		expect(screen.getByRole("option", { name: "Admin Calendar" })).toBeInTheDocument();

		await user.type(input(), "admin");
		expect(screen.queryByRole("option")).not.toBeInTheDocument();
		await user.clear(input());
		await user.type(input(), "cal{Enter}");

		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenLastCalledWith("Calendar");
	});

	// Red if the value with `icon` collapses whitespace: `icon={false}` then changes the selection key.
	test("icon={false} keeps the value's inner spaces", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.List>
					<Command.Item icon={false} onSelect={onSelect}>
						{"ACME\u00a0EU"}
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.click(screen.getByRole("option"));

		expect(onSelect).toHaveBeenLastCalledWith("ACME\u00a0EU");
	});

	// Red if the value reads the icon: its painted text then joins the value.
	test("an icon's painted text stays out of the value", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item
						icon={
							<svg>
								<text>JP</text>
							</svg>
						}
						onSelect={onSelect}
					>
						Japan
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "ja{Enter}");

		expect(onSelect).toHaveBeenLastCalledWith("Japan");
	});

	// Red if the value skips the item's own `hidden`: a filtered-out item then registers "".
	test("an icon item keeps its value after a controlled query hides and shows it", async () => {
		const user = userEvent.setup();
		const Palette = () => {
			const [query, setQuery] = useState("");
			return (
				<Command.Root>
					<Command.Input value={query} onValueChange={setQuery} />
					<Command.List>
						<Command.Item icon={<svg />}>Calendar</Command.Item>
						<Command.Item>Catalog</Command.Item>
					</Command.List>
				</Command.Root>
			);
		};
		render(<Palette />);

		await user.type(input(), "zzz");
		fireEvent.change(input(), { target: { value: "ca" } });

		expect(await screen.findByRole("option", { name: "Calendar" })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Catalog" })).toBeInTheDocument();
	});

	// Red if the value reads only the label span: it then drops the host's own "Archive".
	test("a slotted host's own text stays in the value with icon set", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		const Host = ({ children, ...props }: ComponentProps<"div">) => (
			<div {...props}>Archive {children}</div>
		);
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item asChild icon={<svg />} onSelect={onSelect}>
						<Host>project</Host>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "archive{Enter}");

		expect(onSelect).toHaveBeenLastCalledWith("Archive project");
	});

	// Red if the label search reads only direct children: `Button` wraps the label in its own span.
	test("a titled icon stays out of the value under a slotted Button", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item
						asChild
						icon={
							<svg>
								<title>Admin</title>
							</svg>
						}
						onSelect={onSelect}
					>
						<Button type="button" appearance="ghost" intent="neutral">
							Grace
						</Button>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		await user.type(input(), "gr{Enter}");

		expect(onSelect).toHaveBeenLastCalledWith("Grace");
	});

	test("keeps rendering when a translated item's icon goes from false to an element", () => {
		const renderTree = (icon: ReactNode) => (
			<Command.Root>
				<Command.List>
					<Command.Item icon={icon}>Calendar</Command.Item>
				</Command.List>
			</Command.Root>
		);
		const { rerender } = render(renderTree(false));
		translateTextNodes(screen.getByRole("option"));

		rerender(renderTree(<svg data-testid="glyph" />));

		expect(screen.getByRole("option")).toHaveTextContent("[Calendar-es]");
		expect(screen.getByTestId("glyph")).toBeInTheDocument();
	});
});

describe("Command.Item with no icon", () => {
	/** A link whose children are a function of its state, as `NavLink` takes them. */
	const StateLink = ({
		children,
		...props
	}: Omit<ComponentProps<"a">, "children"> & {
		children: (state: { isActive: boolean }) => ReactNode;
	}) => <a {...props}>{children({ isActive: true })}</a>;

	// Red if the item wraps an asChild child's children: a function child then renders nothing.
	test("an asChild child keeps a function child", () => {
		render(
			<Command.Root>
				<Command.List>
					<Command.Item asChild>
						<StateLink href="/">
							{({ isActive }) => (isActive ? "Home (current)" : "Home")}
						</StateLink>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		expect(screen.getByRole("option", { name: "Home (current)" })).toHaveAttribute("href", "/");
	});

	// Red if the item wraps the Button's child: Button then slots onto the wrapper, not the link.
	test("a chained asChild Button makes the link the option, and Enter selects it", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn<(value: string) => void>();
		render(
			<Command.Root>
				<Command.Input />
				<Command.List>
					<Command.Item asChild onSelect={onSelect}>
						<Button asChild appearance="ghost" intent="neutral">
							<a href="/settings">Settings</a>
						</Button>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);

		expect(screen.getByRole("option", { name: "Settings" })).toHaveAttribute("href", "/settings");
		await user.type(input(), "{Enter}");
		expect(onSelect).toHaveBeenCalledTimes(1);
		expect(onSelect).toHaveBeenLastCalledWith("Settings");
	});

	// Red if the item passes children beside `dangerouslySetInnerHTML`: React throws.
	test("renders dangerouslySetInnerHTML", () => {
		render(
			<Command.Root>
				<Command.List>
					<Command.Item dangerouslySetInnerHTML={{ __html: "<b>Bold</b>" }} />
				</Command.List>
			</Command.Root>,
		);

		expect(screen.getByRole("option", { name: "Bold" })).toBeInTheDocument();
	});
});

describe("Command.Root value", () => {
	test("defaultValue makes its item active on mount", () => {
		render(<Palette defaultValue="Profile" />);

		expect(active()).toHaveTextContent("Profile");
		expect(screen.getByLabelText("active")).toHaveTextContent("Profile");
	});

	test("onValueChange reports each new active item", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: string) => void>();
		render(<Palette onValueChange={onValueChange} />);

		await user.type(input(), "{ArrowDown}");

		expect(onValueChange).toHaveBeenLastCalledWith("Search Emoji");
	});

	test("a controlled value activates its item", () => {
		const { rerender } = render(<Palette value="Calendar" />);

		rerender(<Palette value="Billing" />);

		expect(active()).toHaveTextContent("Billing");
	});

	test.for(["Nothing", ""])(
		"a controlled value %j with no item leaves no item active, so Enter selects nothing",
		async (value) => {
			const user = userEvent.setup();
			const onSelect = vi.fn<(value: string) => void>();
			const onValueChange = vi.fn<(value: string) => void>();
			const { rerender } = render(
				<Palette value="Billing" onValueChange={onValueChange} onSelect={onSelect} />,
			);

			rerender(<Palette value={value} onValueChange={onValueChange} onSelect={onSelect} />);
			await user.type(input(), "{Enter}");

			expect(active()).toBeNull();
			expect(onSelect).not.toHaveBeenCalled();
			expect(onValueChange).not.toHaveBeenCalled();
		},
	);
});
