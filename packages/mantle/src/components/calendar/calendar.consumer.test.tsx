import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import * as Calendar from "./calendar-parts.js";

test("a consumer picks a range by role, with clicks and with the keyboard", async () => {
	const user = userEvent.setup();
	render(
		<Calendar.Root mode="range" today={new Date(2024, 4, 15)}>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>,
	);

	await user.click(screen.getByRole("button", { name: "Next month" }));
	await user.click(screen.getByRole("button", { name: /June 3, 2024/ }));
	await user.keyboard("{ArrowRight}{ArrowRight}{Enter}");

	expect(screen.getByRole("grid", { name: "June 2024" })).toBeInTheDocument();
	const cell = (name: RegExp) => screen.getByRole("button", { name }).closest("td");
	expect(cell(/June 4, 2024/)).toHaveAttribute("aria-selected", "true");
	expect(cell(/June 5, 2024/)).toHaveAttribute("aria-selected", "true");
	expect(cell(/June 6, 2024/)).toHaveAttribute("aria-selected", "false");
});
