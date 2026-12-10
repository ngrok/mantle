import { Chat } from "@ngrok/mantle/chat";
import type { ChatOutlineItemProps } from "@ngrok/mantle/chat-outline";

export { ChatOutline } from "@ngrok/mantle/chat-outline";

export const parts = [Chat.Root, Chat.Viewport];

export type ItemProps = ChatOutlineItemProps;

// A local under the import's name shadows it.
export function pick(Conversation: { Root: unknown }) {
	return Conversation.Root;
}

// A shorthand key keeps its key, and a local export keeps the name this module exports.
export const named = { Conversation: Chat };
export { Chat as Transcript };
export { Chat };
export type { ItemProps as ConversationItemProps };

// A nested `Chat` would capture the renamed reference, so the reference stays.
export const pickNested = (Chat = { Root: 0 }) => [Chat.Root, Conversation.Root];

// Another module's type of the same name stays, and so does an exported string.
import type * as Models from "./models";
export type Both = [ChatOutlineItemProps, Models.ConversationOutlineItemProps];
export const entry = "@ngrok/mantle/conversation";

// A case binding stays in its switch.
export function choose(n: number) {
	switch (n) {
		case 1:
			const Conversation = 1;
			return Conversation;
	}
	return Chat.Root;
}
