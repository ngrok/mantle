import { act, fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { createRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as Field from "../field/field-parts.js";
import * as SearchSelect from "./search-select-parts.js";

const Vaults = ({
	clearable = true,
	...props
}: Partial<ComponentProps<typeof SearchSelect.Root>> & { clearable?: boolean }) => (
	<SearchSelect.Root {...props}>
		<SearchSelect.Trigger>
			<SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
			{clearable && <SearchSelect.Clear />}
		</SearchSelect.Trigger>
		<SearchSelect.Content>
			<SearchSelect.Group>
				<SearchSelect.GroupLabel>Production</SearchSelect.GroupLabel>
				<SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
				<SearchSelect.Item value="v2">prod-database</SearchSelect.Item>
			</SearchSelect.Group>
			<SearchSelect.Separator />
			<SearchSelect.Item value="v3" keywords={["vault_3"]}>
				staging-deploy-keys
			</SearchSelect.Item>
			<SearchSelect.Empty>No vaults match</SearchSelect.Empty>
		</SearchSelect.Content>
	</SearchSelect.Root>
);

const input = () => screen.getByRole("combobox", { name: "Vault" });
const shownOptions = () => screen.queryAllByRole("option").map((option) => option.textContent);

describe("SearchSelect", () => {
	// Red if the match reads only the start of a label, as the native typeahead does.
	test("typing filters by text anywhere in a label, and Enter picks the first match", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults onValueChange={onValueChange} />);
		await user.click(input());
		expect(input()).toHaveAttribute("aria-expanded", "true");
		expect(shownOptions()).toHaveLength(3);
		await user.keyboard("ploy");
		expect(shownOptions()).toEqual(["prod-deploy-keys", "staging-deploy-keys"]);
		await user.keyboard("{ArrowDown}{Enter}");
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith("v3");
		expect(input()).toHaveValue("staging-deploy-keys");
		expect(input()).toHaveAttribute("aria-expanded", "false");
	});

	test("matches a keyword that does not show, and shows Empty while nothing matches", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		await user.type(input(), "vault_3");
		expect(shownOptions()).toEqual(["staging-deploy-keys"]);
		await user.type(input(), "x");
		expect(shownOptions()).toEqual([]);
		expect(screen.getByText("No vaults match")).not.toHaveAttribute("hidden");
	});

	// Red if typed text becomes the value, as in a free-text Combobox.
	test("Escape or a blur without a pick shows the picked text again and keeps the value", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(
			<>
				<Vaults defaultValue="v2" onValueChange={onValueChange} />
				<button type="button">After</button>
			</>,
		);
		expect(input()).toHaveValue("prod-database");
		await user.click(input());
		await user.keyboard("stag{Escape}");
		expect(input()).toHaveValue("prod-database");
		await user.click(input());
		await user.keyboard("stag");
		await user.tab();
		expect(input()).toHaveValue("prod-database");
		expect(onValueChange).toHaveBeenCalledTimes(0);
	});

	test("an open list after a pick empties the input, shows the pick as the placeholder, and highlights it", async () => {
		const user = userEvent.setup();
		render(<Vaults defaultValue="v2" />);
		await user.click(input());
		expect(input()).toHaveValue("");
		expect(input()).toHaveAttribute("placeholder", "prod-database");
		const picked = screen.getByRole("option", { name: "prod-database" });
		expect(input()).toHaveAttribute("aria-activedescendant", picked.id);
		expect(picked).toHaveAttribute("data-selected");
	});

	test("Clear removes the pick and keeps focus on the input, and it renders only while there is a pick", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults defaultValue="v1" onValueChange={onValueChange} />);
		await user.click(screen.getByRole("button", { name: "Clear selection" }));
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(input()).toHaveValue("");
		expect(input()).toHaveFocus();
		expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
	});

	test("Backspace in the empty input of an open list removes the pick", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults defaultValue="v1" onValueChange={onValueChange} clearable={false} />);
		await user.click(input());
		await user.keyboard("{Backspace}");
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(screen.getByRole("option", { name: "prod-deploy-keys" })).not.toHaveAttribute(
			"data-selected",
		);
	});

	test("a controlled value shows the text of the parent's value", async () => {
		const Controlled = () => {
			const [value, setValue] = useState("v1");
			return (
				<>
					<Vaults value={value} onValueChange={setValue} />
					<button type="button" onClick={() => setValue("v3")}>
						Use staging
					</button>
				</>
			);
		};
		const user = userEvent.setup();
		render(<Controlled />);
		expect(input()).toHaveValue("prod-deploy-keys");
		await user.click(screen.getByRole("button", { name: "Use staging" }));
		expect(input()).toHaveValue("staging-deploy-keys");
	});

	test("a press on the trigger box opens and closes the list, and focuses the input", async () => {
		const user = userEvent.setup();
		const { container } = render(<Vaults />);
		const trigger = container.querySelector<HTMLElement>('[data-slot~="search-select-trigger"]');
		if (trigger == null) {
			throw new Error("no trigger");
		}
		await user.click(trigger);
		expect(input()).toHaveFocus();
		expect(input()).toHaveAttribute("aria-expanded", "true");
		await user.click(trigger);
		expect(input()).toHaveAttribute("aria-expanded", "false");
	});

	// Red if the filter ref changes with the query: the popup then hides and shows on each key.
	test("typing keeps the open popup shown, with no new showPopover call", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		await user.click(input());
		const show = vi.spyOn(HTMLElement.prototype, "showPopover");
		await user.keyboard("dep");
		expect(show).not.toHaveBeenCalled();
		expect(shownOptions()).toEqual(["prod-deploy-keys", "staging-deploy-keys"]);
		show.mockRestore();
	});

	test("a change of shouldFilter or filter with the same query runs the filter again", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Vaults />);
		await user.type(input(), "ploy");
		expect(shownOptions()).toHaveLength(2);
		rerender(<Vaults shouldFilter={false} />);
		expect(shownOptions()).toHaveLength(3);
		rerender(<Vaults />);
		expect(shownOptions()).toHaveLength(2);
		rerender(<Vaults filter={(text) => (text.startsWith("prod") ? 1 : 0)} />);
		expect(shownOptions()).toEqual(["prod-deploy-keys", "prod-database"]);
	});

	test("a parent that closes a controlled list clears the typed text", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Vaults open />);
		await user.type(input(), "ploy");
		expect(shownOptions()).toHaveLength(2);
		rerender(<Vaults open={false} />);
		rerender(<Vaults open />);
		expect(input()).toHaveValue("");
		expect(shownOptions()).toHaveLength(3);
	});

	test("a list that reopens after an abandoned search highlights the pick, and only it is selected", async () => {
		const user = userEvent.setup();
		render(<Vaults defaultValue="v2" />);
		await user.click(input());
		await user.keyboard("staging{Escape}");
		await user.click(input());
		await user.click(input());
		const picked = screen.getByRole("option", { name: "prod-database" });
		expect(input()).toHaveAttribute("aria-activedescendant", picked.id);
		await user.keyboard("{ArrowDown}");
		expect(
			screen
				.getAllByRole("option")
				.filter((option) => option.getAttribute("aria-selected") === "true"),
		).toHaveLength(1);
	});

	test("required and an error on the trigger reach the combobox", () => {
		render(
			<SearchSelect.Root required>
				<SearchSelect.Trigger validation="error">
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
			</SearchSelect.Root>,
		);
		expect(input()).toHaveAttribute("aria-required", "true");
		expect(input()).toHaveAttribute("aria-invalid", "true");
	});

	test("an edit to the closed field after a pick searches only the new text", async () => {
		const user = userEvent.setup();
		render(<Vaults />);
		await user.click(input());
		await user.keyboard("{Enter}");
		expect(input()).toHaveValue("prod-deploy-keys");
		await user.keyboard("staging");
		expect(input()).toHaveValue("staging");
		expect(shownOptions()).toEqual(["staging-deploy-keys"]);
	});

	test("an item the caller hides stays hidden, and a new keyword reveals an item", async () => {
		const user = userEvent.setup();
		const List = ({ keywords }: { keywords?: string[] }) => (
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="a" hidden>
						alpha
					</SearchSelect.Item>
					<SearchSelect.Item value="b" keywords={keywords}>
						beta
					</SearchSelect.Item>
					<SearchSelect.Item value="">none</SearchSelect.Item>
					<SearchSelect.Empty>No vaults match</SearchSelect.Empty>
				</SearchSelect.Content>
			</SearchSelect.Root>
		);
		const { rerender } = render(<List />);
		await user.click(input());
		expect(shownOptions()).toEqual(["beta", "none"]);
		await user.keyboard("code");
		expect(shownOptions()).toEqual([]);
		expect(screen.getByText("No vaults match")).not.toHaveAttribute("hidden");
		rerender(<List keywords={["codename"]} />);
		await act(async () => {});
		expect(shownOptions()).toEqual(["beta"]);
	});

	test("a disabled root takes no pick from an open list", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults disabled defaultOpen defaultValue="v1" onValueChange={onValueChange} />);
		await user.click(screen.getByRole("option", { name: "prod-database" }));
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("an item a component renders keeps its shown text after a pick, not its value", async () => {
		const Name = ({ children }: { children: string }) => <b>{children}</b>;
		const user = userEvent.setup();
		render(
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="a">
						<Name>Apple</Name>
					</SearchSelect.Item>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		await user.click(input());
		await user.keyboard("{Enter}");
		expect(input()).toHaveValue("Apple");
	});

	test("a group keeps its name when its label has an id of its own", () => {
		render(
			<SearchSelect.Root defaultOpen>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Group>
						<SearchSelect.GroupLabel id="fruit">Fruit</SearchSelect.GroupLabel>
						<SearchSelect.Item value="a">Apple</SearchSelect.Item>
					</SearchSelect.Group>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		expect(screen.getByRole("group")).toHaveAccessibleName("Fruit");
	});

	// Red if items read the root's state: each keystroke would render every item again.
	// A pick changes the selection that each item reads, so each item renders once.
	test("typing renders no item again, and a pick renders each item once", async () => {
		const renders = new Map<string, number>();
		const Row = ({ name, ...props }: ComponentProps<"div"> & { name: string }) => {
			renders.set(name, (renders.get(name) ?? 0) + 1);
			return <div {...props}>{name}</div>;
		};
		const user = userEvent.setup();
		render(
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					{["alpha", "beta", "gamma"].map((name) => (
						<SearchSelect.Item key={name} value={name} asChild>
							<Row name={name} />
						</SearchSelect.Item>
					))}
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		await user.click(input());
		renders.clear();
		await user.keyboard("al");
		expect(Object.fromEntries(renders)).toEqual({});
		await user.keyboard("{Enter}");
		expect(Object.fromEntries(renders)).toEqual({ alpha: 1, beta: 1, gamma: 1 });
	});

	test("a disabled root disables the input, even with disabled={false} on it", () => {
		render(
			<SearchSelect.Root disabled>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" disabled={false} />
				</SearchSelect.Trigger>
			</SearchSelect.Root>,
		);
		expect(input()).toBeDisabled();
	});

	// Why: a translation engine swaps the label's text node, and the filter and pick must still read the item.
	test("a translated item still filters and picks", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		render(<Vaults onValueChange={onValueChange} />);
		await user.click(input());
		for (const option of screen.getAllByRole("option")) {
			translateTextNodes(option);
		}
		await user.keyboard("database");
		expect(screen.getAllByRole("option").filter((option) => !option.hidden)).toHaveLength(1);
		await user.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("v2");
	});
});

describe("SearchSelect edits", () => {
	const Fruits = ({
		appleKeywords,
		appleText = "Apple",
		...props
	}: Partial<ComponentProps<typeof SearchSelect.Root>> & {
		appleKeywords?: string[];
		appleText?: string;
	}) => (
		<SearchSelect.Root {...props}>
			<SearchSelect.Trigger>
				<SearchSelect.Input aria-label="Vault" />
			</SearchSelect.Trigger>
			<SearchSelect.Content>
				<SearchSelect.Item value="abc" textValue={appleText} keywords={appleKeywords}>
					{appleText}
				</SearchSelect.Item>
				<SearchSelect.Item value="berry">Berry</SearchSelect.Item>
			</SearchSelect.Content>
		</SearchSelect.Root>
	);

	// Red if a closed edit reads only the text around the pick: "A" over "Apple" reads as a deletion.
	test("text typed over the whole pick starts a search for that text", async () => {
		const user = userEvent.setup();
		render(<Fruits />);
		await user.click(input());
		await user.keyboard("{Enter}");
		expect(input()).toHaveValue("Apple");
		await user.keyboard("{Escape}");
		const field = input();
		expect(field).toBeInstanceOf(HTMLInputElement);
		if (field instanceof HTMLInputElement) {
			field.setSelectionRange(0, field.value.length);
		}
		await user.keyboard("A");
		expect(shownOptions()).toEqual(["Apple"]);
	});

	// Red if a closed edit reads only the text around the pick: "B" before "Apple" searches "BApple".
	test("text typed before the pick starts a search for that text", async () => {
		const user = userEvent.setup();
		render(<Fruits />);
		await user.click(input());
		await user.keyboard("{Enter}{Escape}{Home}B");
		expect(shownOptions()).toEqual(["Berry"]);
	});

	// Red if a paste over the pick reads as text added after it: it would search " K".
	test("text pasted over the whole pick starts a search for that text", async () => {
		const user = userEvent.setup();
		render(
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="us">United</SearchSelect.Item>
					<SearchSelect.Item value="uk">United Kingdom</SearchSelect.Item>
					<SearchSelect.Item value="ke">Kenya</SearchSelect.Item>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		await user.click(input());
		await user.keyboard("{Enter}{Escape}");
		expect(input()).toHaveValue("United");
		const field = input();
		if (field instanceof HTMLInputElement) {
			field.setSelectionRange(0, field.value.length);
		}
		await user.paste("United K");
		expect(shownOptions()).toEqual(["United Kingdom"]);
	});

	// Red if the text kept at the pick wins over the item's new text.
	test("a renamed pick shows its new text", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Fruits />);
		await user.click(input());
		await user.keyboard("{Enter}");
		rerender(<Fruits appleText="Londres" />);
		expect(input()).toHaveValue("Londres");
	});

	// Red if a move that found no option waits for options that mount, not for options that show again.
	test("a match that shows in place takes the highlight, so Enter picks it", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const user = userEvent.setup();
		const { rerender } = render(<Fruits onValueChange={onValueChange} />);
		await user.type(input(), "mac");
		expect(shownOptions()).toEqual([]);
		rerender(<Fruits onValueChange={onValueChange} appleKeywords={["mac"]} />);
		await vi.waitFor(() => expect(input()).toHaveAttribute("aria-activedescendant"));
		await user.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("abc");
	});
});

describe("SearchSelect round 3", () => {
	// Red if the highlight stays on the reused element: Enter would pick another row than the one it shows.
	test("after a reorder in place, Enter picks the row that shows the highlight", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		const Items = ({ names }: { names: string[] }) => (
			<SearchSelect.Root onValueChange={onValueChange}>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					{names.map((name, index) => (
						// oxlint-disable-next-line react/no-array-index-key -- Why: the case under test reuses each element.
						<SearchSelect.Item key={index} id={name} value={name}>
							{name}
						</SearchSelect.Item>
					))}
				</SearchSelect.Content>
			</SearchSelect.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Items names={["Apple", "Apricot"]} />);
		await user.type(input(), "ap");
		rerender(<Items names={["Apricot", "Apple"]} />);
		await vi.waitFor(() =>
			expect(document.querySelector("[data-highlighted]")).toHaveAttribute(
				"id",
				input().getAttribute("aria-activedescendant"),
			),
		);
		const shown = document.querySelector("[data-highlighted]")?.getAttribute("data-value");
		await user.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith(shown);
	});

	// Red if `textValue` is one more keyword beside the text: a description would match.
	test("an item with textValue matches it, not the rest of its text", async () => {
		const user = userEvent.setup();
		render(
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="v1" textValue="Production">
						Production (legacy)
					</SearchSelect.Item>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		await user.type(input(), "legacy");
		expect(shownOptions()).toEqual([]);
	});

	// Red if text typed while a parent keeps the list closed waits for the next open.
	test("text typed while a parent keeps the list closed does not filter the next open", async () => {
		const Items = ({ open }: { open: boolean }) => (
			<SearchSelect.Root open={open} onOpenChange={() => {}} defaultValue="abc">
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="abc">Apple</SearchSelect.Item>
					<SearchSelect.Item value="berry">Berry</SearchSelect.Item>
				</SearchSelect.Content>
			</SearchSelect.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Items open={false} />);
		await user.type(input(), "b");
		rerender(<Items open />);
		expect(shownOptions()).toEqual(["Apple", "Berry"]);
	});
});

describe("SearchSelect wrapped items", () => {
	// Red if the closed input keeps the text read at the pick: a rename of a wrapped item would not show.
	test("a picked item in a component of your own shows its new text after a rename", async () => {
		const VaultItem = ({ id, name }: { id: string; name: string }) => (
			<SearchSelect.Item value={id}>{name}</SearchSelect.Item>
		);
		const Vaults = ({ name }: { name: string }) => (
			<SearchSelect.Root>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<VaultItem id="v1" name={name} />
					<VaultItem id="v2" name="staging" />
				</SearchSelect.Content>
			</SearchSelect.Root>
		);
		const user = userEvent.setup();
		const { rerender } = render(<Vaults name="prod" />);
		await user.click(input());
		await user.keyboard("{Enter}");
		expect(input()).toHaveValue("prod");
		rerender(<Vaults name="production" />);
		expect(input()).toHaveValue("production");
	});
});

describe("SearchSelect forms", () => {
	const Form = (props: Partial<ComponentProps<typeof SearchSelect.Root>>) => (
		<form aria-label="vault form">
			<Vaults name="vault" {...props} />
			<button type="reset">Reset</button>
		</form>
	);
	const form = () => screen.getByRole<HTMLFormElement>("form", { name: "vault form" });

	test("submits the picked value, not the typed text, and a reset returns the default", async () => {
		const user = userEvent.setup();
		render(<Form defaultValue="v1" />);
		expect(new FormData(form()).get("vault")).toBe("v1");
		await user.click(input());
		await user.keyboard("database{Enter}");
		expect(new FormData(form()).get("vault")).toBe("v2");
		await user.click(screen.getByRole("button", { name: "Reset" }));
		expect(input()).toHaveValue("prod-deploy-keys");
		expect(new FormData(form()).get("vault")).toBe("v1");
	});

	test("a reset while the list is open clears the typed text", async () => {
		const user = userEvent.setup();
		render(<Form defaultValue="v1" />);
		await user.click(input());
		await user.keyboard("data");
		expect(shownOptions()).toHaveLength(1);
		// Why the timers: the reset waits a task, so an `onReset` can cancel it.
		vi.useFakeTimers({ toFake: ["setTimeout"] });
		act(() => {
			form().reset();
		});
		act(() => {
			vi.runAllTimers();
		});
		vi.useRealTimers();
		expect(input()).toHaveValue("");
		expect(shownOptions()).toHaveLength(3);
	});

	test("a canceled reset keeps the pick", async () => {
		const user = userEvent.setup();
		render(
			<form aria-label="vault form" onReset={(event) => event.preventDefault()}>
				<Vaults name="vault" defaultValue="v1" />
			</form>,
		);
		await user.click(input());
		await user.keyboard("database{Enter}");
		vi.useFakeTimers({ toFake: ["setTimeout"] });
		act(() => {
			form().reset();
		});
		act(() => {
			vi.runAllTimers();
		});
		vi.useRealTimers();
		expect(new FormData(form()).get("vault")).toBe("v2");
	});

	test("the form input takes only a listed, enabled value, as from autofill", () => {
		render(<Form />);
		const proxy = form().elements.namedItem("vault");
		if (!(proxy instanceof HTMLInputElement)) {
			throw new Error("no form input");
		}
		fireEvent.change(proxy, { target: { value: "unlisted" } });
		expect(new FormData(form()).get("vault")).toBe("");
		fireEvent.change(proxy, { target: { value: "v3" } });
		expect(new FormData(form()).get("vault")).toBe("v3");
	});

	test("required blocks a submit with no pick", async () => {
		const user = userEvent.setup();
		render(<Form required />);
		expect(form().checkValidity()).toBe(false);
		await user.click(input());
		await user.keyboard("{Enter}");
		expect(form().checkValidity()).toBe(true);
	});

	test("Field.Control gives the input its label and description, and the hidden input its name", () => {
		render(
			<form aria-label="vault form">
				<Field.Item name="vault">
					<Field.Label>Vault</Field.Label>
					<Field.Control>
						<SearchSelect.Root defaultValue="v1">
							<SearchSelect.Trigger>
								<SearchSelect.Input />
							</SearchSelect.Trigger>
							<SearchSelect.Content>
								<SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
							</SearchSelect.Content>
						</SearchSelect.Root>
					</Field.Control>
					<Field.Description>Where the secrets live.</Field.Description>
				</Field.Item>
			</form>,
		);
		expect(input()).toHaveAccessibleDescription("Where the secrets live.");
		expect(new FormData(form()).get("vault")).toBe("v1");
	});
});

describe("SearchSelect server render", () => {
	test("sends a default-open list hidden, since the server cannot filter or place it", () => {
		const html = renderToString(<Vaults defaultOpen />);
		const container = document.createElement("div");
		container.innerHTML = html;
		expect(container.querySelector('[data-slot="search-select-popup"]')).toHaveAttribute("hidden");
	});

	test("puts the picked text and each option in the server HTML, and hydrates with no mismatch", () => {
		const element = <Vaults defaultValue="v3" />;
		const container = document.createElement("div");
		container.innerHTML = renderToString(element);
		document.body.append(container);
		const serverInput = container.querySelector("input");
		expect(serverInput).toHaveValue("staging-deploy-keys");
		expect(container.querySelector('[data-slot="search-select-popup"]')).toHaveAttribute("hidden");
		// Why: hydration keeps the server attributes, so `usePopup` sets `popover` at open.
		expect(container.querySelector('[data-slot="search-select-popup"]')).not.toHaveAttribute(
			"popover",
		);
		expect(container.querySelectorAll('[role="option"]')).toHaveLength(3);
		const onRecoverableError = vi.fn<(error: unknown) => void>();
		let root: ReturnType<typeof hydrateRoot> | undefined;
		act(() => {
			root = hydrateRoot(container, element, { onRecoverableError });
		});
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(container.querySelector("input")).toBe(serverInput);
		act(() => {
			root?.unmount();
		});
		container.remove();
	});
});

describe("SearchSelect parts", () => {
	// Red if the host's own id wins: the group would name itself with an id that is not in the page.
	test("GroupLabel asChild names its group", () => {
		render(
			<SearchSelect.Root defaultOpen>
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Fruit" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Group>
						<SearchSelect.GroupLabel asChild>
							<h3 id="fruits">Fruits</h3>
						</SearchSelect.GroupLabel>
						<SearchSelect.Item value="apple">Apple</SearchSelect.Item>
					</SearchSelect.Group>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		expect(screen.getByRole("group")).toHaveAccessibleName("Fruits");
	});

	test("each part sets its data-slot", () => {
		// Why open: a closed list renders no Empty.
		const { container } = render(<Vaults defaultValue="v1" defaultOpen />);
		const slots = [
			"search-select-trigger",
			"search-select-input",
			"search-select-trigger-label",
			"search-select-clear",
			"search-select-content",
			"search-select-group",
			"search-select-group-label",
			"search-select-item",
			"search-select-item-label",
			"search-select-separator",
			"search-select-empty",
		];
		const missing = slots.filter((slot) => !container.querySelector(`[data-slot~="${slot}"]`));
		expect(missing).toEqual([]);
	});

	test("Item asChild renders the child as the option, with the props, class, and ref merged", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<SearchSelect.Root defaultValue="docs">
				<SearchSelect.Trigger>
					<SearchSelect.Input aria-label="Page" />
				</SearchSelect.Trigger>
				<SearchSelect.Content>
					<SearchSelect.Item value="docs" asChild className="extra" data-test="yes" ref={ref}>
						<a href="#docs">Docs</a>
					</SearchSelect.Item>
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		const option = screen.getByRole("option", { hidden: true, name: "Docs" });
		expect(option.tagName).toBe("A");
		expect(option).toHaveClass("extra");
		expect(option).toHaveAttribute("data-test", "yes");
		expect(option).toHaveAttribute("data-slot", "search-select-item");
		expect(ref.current).toBe(option);
	});

	test("a part outside SearchSelect.Root throws with the reason", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<SearchSelect.Input aria-label="Vault" />)).toThrow(
			"SearchSelect parts must be rendered inside SearchSelect.Root.",
		);
	});
});
