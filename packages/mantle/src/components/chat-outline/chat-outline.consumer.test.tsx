import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import * as Chat from "../chat/chat-parts.js";
import * as Message from "../message/message-parts.js";
import * as ChatOutline from "./chat-outline-parts.js";

test("in plain jsdom, an item press closes the outline and focuses its message", async () => {
	const user = userEvent.setup();
	render(
		<>
			<ChatOutline.Root>
				<ChatOutline.Trigger />
				<ChatOutline.Content>
					<ChatOutline.Item target="q1">What is live?</ChatOutline.Item>
				</ChatOutline.Content>
			</ChatOutline.Root>
			<Chat.Root>
				<Chat.Viewport>
					<Chat.Content aria-label="Chat">
						<Message.Root id="q1" from="user">
							<Message.Content>What is live?</Message.Content>
						</Message.Root>
					</Chat.Content>
				</Chat.Viewport>
			</Chat.Root>
		</>,
	);

	await user.click(screen.getByRole("button", { name: "Chat outline" }));
	await user.click(screen.getByRole("button", { name: "What is live?" }));

	expect(screen.getByRole("button", { name: "Chat outline" })).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	expect(document.getElementById("q1")).toHaveFocus();
});
