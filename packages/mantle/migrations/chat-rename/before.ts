import { Conversation } from "@ngrok/mantle/conversation";
import type { ConversationOutlineItemProps } from "@ngrok/mantle/conversation-outline";

export { ConversationOutline } from "@ngrok/mantle/conversation-outline";

export const parts = [Conversation.Root, Conversation.Viewport];

export type ItemProps = ConversationOutlineItemProps;

// A local under the import's name shadows it.
export function pick(Conversation: { Root: unknown }) {
	return Conversation.Root;
}
