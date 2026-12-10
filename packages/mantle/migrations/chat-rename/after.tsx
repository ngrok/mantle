import { Chat, type ChatRootProps } from "@ngrok/mantle/chat";
import { ChatOutline } from "@ngrok/mantle/chat-outline";
import { Chat as Transcript } from "@ngrok/mantle/chat";
import { Conversation as OtherConversation } from "./other-conversation";
import type { ComponentProps } from "react";

// The parts, the props type, and `typeof` read the import.
export function Thread({ streaming, ...props }: ChatRootProps) {
	return (
		<Chat.Root streaming={streaming} {...props}>
			<ChatOutline.Root>
				<ChatOutline.Trigger />
			</ChatOutline.Root>
			<Chat.Viewport>
				<Chat.Content aria-label="Chat with the assistant" />
			</Chat.Viewport>
			<Chat.ScrollButton />
		</Chat.Root>
	);
}

export type ViewportProps = ComponentProps<typeof Chat.Viewport>;

// An aliased import keeps its alias.
export const aliased = <Transcript.Root />;

// Another module's Conversation does not change.
export const other = <OtherConversation.Root />;

// A local under the import's name shadows it.
export function Shadowed({ Conversation }: { Conversation: typeof OtherConversation }) {
	return <Conversation.Root />;
}

// A lazy import reads the same entry.
export const lazy = () => import("@ngrok/mantle/chat");
