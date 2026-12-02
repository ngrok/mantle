import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import * as DisclosureNav from "./disclosure-nav-parts.js";

test("a consumer opens a panel by role and follows one of its links", async () => {
	const user = userEvent.setup();
	render(
		<DisclosureNav.Root aria-label="Main">
			<DisclosureNav.List>
				<DisclosureNav.Item>
					<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
					<DisclosureNav.Content>
						<DisclosureNav.List>
							<DisclosureNav.Item>
								<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
							</DisclosureNav.Item>
						</DisclosureNav.List>
					</DisclosureNav.Content>
				</DisclosureNav.Item>
			</DisclosureNav.List>
		</DisclosureNav.Root>,
	);

	expect(screen.queryByRole("link", { name: "API Gateway" })).toBeNull();
	await user.click(screen.getByRole("button", { name: "Products" }));
	expect(screen.getByRole("button", { name: "Products" })).toHaveAttribute("aria-expanded", "true");

	await user.click(screen.getByRole("link", { name: "API Gateway" }));
	expect(screen.getByRole("button", { name: "Products" })).toHaveAttribute(
		"aria-expanded",
		"false",
	);
});
