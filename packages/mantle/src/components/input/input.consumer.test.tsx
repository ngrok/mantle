import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { NumberInput } from "./number-input.js";
import { SearchInput } from "./search-input.js";

test("a consumer types a number into the field by role", async () => {
	const user = userEvent.setup();
	const onValueChange = vi.fn<(value: number | null) => void>();
	render(<NumberInput aria-label="Replicas" onValueChange={onValueChange} />);

	await user.type(screen.getByRole("spinbutton", { name: "Replicas" }), "4");

	expect(screen.getByRole("spinbutton", { name: "Replicas" })).toHaveValue(4);
	expect(onValueChange).toHaveBeenLastCalledWith(4);
});

test("a consumer types a search term into the field by role", async () => {
	const user = userEvent.setup();
	render(<SearchInput aria-label="Search models" />);

	await user.type(screen.getByRole("searchbox", { name: "Search models" }), "claude");

	expect(screen.getByRole("searchbox", { name: "Search models" })).toHaveValue("claude");
});
