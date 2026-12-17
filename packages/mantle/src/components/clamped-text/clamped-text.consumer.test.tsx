import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import * as ClampedText from "./clamped-text-parts.js";

test("a consumer opens the text by role", async () => {
	const user = userEvent.setup();
	render(
		<ClampedText.Root>
			<ClampedText.Text>A long rule expression</ClampedText.Text>
			<ClampedText.Trigger />
		</ClampedText.Root>,
	);

	await user.click(screen.getByRole("button", { name: "Show all" }));

	expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
		"aria-expanded",
		"true",
	);
});
