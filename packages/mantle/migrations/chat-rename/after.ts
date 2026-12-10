import { Chat } from "@ngrok/mantle/chat";
import type { ChatOutlineItemProps } from "@ngrok/mantle/chat-outline";

export { ChatOutline } from "@ngrok/mantle/chat-outline";

export const parts = [Chat.Root, Chat.Viewport];

export type ItemProps = ChatOutlineItemProps;

// A local under the import's name shadows it.
export function pick(Conversation: { Root: unknown }) {
	return Conversation.Root;
}
