import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import * as Message from "../message/message-parts.js";
import * as Chat from "./chat-parts.js";

test.each([
	{ name: "plain jsdom", stub: false },
	{ name: "a stubbed ResizeObserver", stub: true },
])("a consumer renders a transcript in $name and finds its message by role", ({ stub }) => {
	if (stub) {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	}
	render(
		<Chat.Root>
			<Chat.Viewport>
				<Chat.Content aria-label="Chat">
					<Message.Root from="user">
						<Message.Content>Which endpoints have no traffic policy?</Message.Content>
					</Message.Root>
				</Chat.Content>
			</Chat.Viewport>
			<Chat.ScrollButton />
		</Chat.Root>,
	);

	const message = screen.getByRole("article");
	expect(screen.getByRole("feed", { name: "Chat" })).toContainElement(message);
	expect(message).toHaveTextContent("Which endpoints have no traffic policy?");
	// Why: a consumer's keyboard test tabs to the newest message with no layout.
	expect(message).toHaveAttribute("tabindex", "0");
});
