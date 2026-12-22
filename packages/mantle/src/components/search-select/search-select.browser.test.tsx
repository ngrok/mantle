import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import * as Dialog from "../dialog/dialog-parts.js";
import * as SearchSelect from "./search-select-parts.js";

const Vaults = ({ defaultValue }: { defaultValue?: string }) => (
	<SearchSelect.Root defaultValue={defaultValue}>
		<SearchSelect.Trigger style={{ display: "flex", width: 320 }}>
			<SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
			<SearchSelect.Clear />
		</SearchSelect.Trigger>
		<SearchSelect.Content>
			<SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
			<SearchSelect.Item value="v2">prod-database</SearchSelect.Item>
			<SearchSelect.Item value="v3">staging-deploy-keys</SearchSelect.Item>
			<SearchSelect.Empty>No vaults match</SearchSelect.Empty>
		</SearchSelect.Content>
	</SearchSelect.Root>
);

const axeViolations = async () => {
	// Why WCAG tags only: `region` is a best practice for whole pages, and a test page has no landmarks.
	// Why no `target-size`: the test page loads no Tailwind, so an option is one bare line of text.
	const results = await axe.run(document.body, {
		resultTypes: ["violations"],
		rules: { "target-size": { enabled: false } },
		runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
	});
	return results.violations.map((violation) => violation.id);
};

const input = () => screen.getByRole("combobox", { name: "Vault" });

describe("SearchSelect keyboard, focus, and ARIA contract", () => {
	test("a list that reopens scrolls its highlighted item into view", async () => {
		const rows = Array.from({ length: 40 }, (_, index) => `row-${index}`);
		render(
			<SearchSelect.Root defaultValue="row-39">
				<SearchSelect.Trigger style={{ display: "flex", width: 320 }}>
					<SearchSelect.Input aria-label="Vault" />
				</SearchSelect.Trigger>
				<SearchSelect.Content style={{ maxHeight: 100, overflowY: "auto", position: "relative" }}>
					{rows.map((row) => (
						<SearchSelect.Item key={row} value={row} style={{ height: 25 }}>
							{row}
						</SearchSelect.Item>
					))}
				</SearchSelect.Content>
			</SearchSelect.Root>,
		);
		await userEvent.click(input());
		await userEvent.keyboard("{Escape}{ArrowUp}");
		const list = screen.getByRole("listbox");
		const picked = screen.getByRole("option", { name: "row-39" });
		expect(input()).toHaveAttribute("aria-activedescendant", picked.id);
		await expect.poll(() => list.scrollTop).toBeGreaterThan(0);
		const listBox = list.getBoundingClientRect();
		const pickedBox = picked.getBoundingClientRect();
		expect(pickedBox.bottom).toBeLessThanOrEqual(listBox.bottom + 1);
	});

	test("the open list is in the top layer, and its popup matches the trigger's width", async () => {
		render(<Vaults />);
		await userEvent.click(input());
		const popup = document.querySelector<HTMLElement>('[data-slot="search-select-popup"]');
		expect(popup?.matches(":popover-open")).toBe(true);
		expect(popup?.style.getPropertyValue("--anchor-width")).toBe("320px");
		await userEvent.keyboard("{Escape}");
		expect(popup?.matches(":popover-open")).toBe(false);
		expect(popup).toHaveAttribute("hidden");
	});

	test("typing filters, arrows move over the matches, and Enter picks and keeps focus", async () => {
		render(<Vaults />);
		await userEvent.click(input());
		await userEvent.keyboard("deploy");
		expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
			"prod-deploy-keys",
			"staging-deploy-keys",
		]);
		await userEvent.keyboard("{ArrowDown}{Enter}");
		expect(input()).toHaveValue("staging-deploy-keys");
		expect(input()).toHaveFocus();
		expect(input()).toHaveAttribute("aria-expanded", "false");
	});

	test("a press on Clear removes the pick and keeps focus on the input", async () => {
		render(<Vaults defaultValue="v2" />);
		await userEvent.click(input());
		await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));
		expect(input()).toHaveValue("");
		expect(input()).toHaveFocus();
	});

	test("inside a Dialog, the first Escape closes only the list and the second closes the dialog", async () => {
		render(
			<Dialog.Root defaultOpen>
				<Dialog.Content>
					<Dialog.Title>Settings</Dialog.Title>
					<Vaults />
				</Dialog.Content>
			</Dialog.Root>,
		);
		await userEvent.click(input());
		expect(screen.getByRole("listbox")).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		expect(input()).toHaveAttribute("aria-expanded", "false");
		expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		expect(screen.queryByRole("dialog", { name: "Settings" })).not.toBeInTheDocument();
	});

	test("has no axe violations closed, open, or with no match", async () => {
		render(<Vaults defaultValue="v1" />);
		expect(await axeViolations()).toEqual([]);
		await userEvent.click(input());
		expect(await axeViolations()).toEqual([]);
		await userEvent.keyboard("zzz");
		expect(await axeViolations()).toEqual([]);
	});
});

describe("SearchSelect form reset", () => {
	// Red if the reset runs in a microtask: a trusted click runs it before React's `onReset` can cancel it.
	test("an onReset that cancels a clicked reset button keeps the pick", async () => {
		render(
			<form aria-label="vault form" onReset={(event) => event.preventDefault()}>
				<SearchSelect.Root name="vault" defaultValue="v1">
					<SearchSelect.Trigger>
						<SearchSelect.Input aria-label="Vault" />
					</SearchSelect.Trigger>
					<SearchSelect.Content>
						<SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
						<SearchSelect.Item value="v2">prod-database</SearchSelect.Item>
					</SearchSelect.Content>
				</SearchSelect.Root>
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("combobox", { name: "Vault" }));
		await userEvent.keyboard("database{Enter}");
		await expect
			.element(screen.getByRole("combobox", { name: "Vault" }))
			.toHaveValue("prod-database");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => resolve());
		});
		expect(screen.getByRole("combobox", { name: "Vault" })).toHaveValue("prod-database");
	});
});
