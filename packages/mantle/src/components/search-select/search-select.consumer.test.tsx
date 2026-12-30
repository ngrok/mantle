import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import * as SearchSelect from "./search-select-parts.js";

test("a consumer finds the input by role, types to filter, and picks an option by its name", async () => {
	const user = userEvent.setup();
	render(
		<SearchSelect.Root>
			<SearchSelect.Trigger>
				<SearchSelect.Input aria-label="Vault" />
			</SearchSelect.Trigger>
			<SearchSelect.Content>
				<SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
				<SearchSelect.Item value="v2">staging-database</SearchSelect.Item>
			</SearchSelect.Content>
		</SearchSelect.Root>,
	);
	const input = screen.getByRole("combobox", { name: "Vault" });
	await user.type(input, "deploy");
	expect(screen.queryByRole("option", { name: "staging-database" })).not.toBeInTheDocument();
	await user.click(screen.getByRole("option", { name: "prod-deploy-keys" }));
	expect(input).toHaveValue("prod-deploy-keys");
});
