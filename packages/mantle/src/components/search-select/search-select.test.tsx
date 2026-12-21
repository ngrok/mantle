import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { createRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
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
	test("each part sets its data-slot", () => {
		const { container } = render(<Vaults defaultValue="v1" />);
		const slots = [
			"search-select-trigger",
			"search-select-input",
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
