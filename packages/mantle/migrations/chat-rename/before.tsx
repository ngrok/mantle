import { Conversation, type ConversationRootProps } from "@ngrok/mantle/conversation";
import { ConversationOutline } from '@ngrok/mantle/conversation-outline';
import { Conversation as Transcript } from "@ngrok/mantle/conversation";
import { Conversation as OtherConversation } from "./other-conversation";
import type { ComponentProps } from "react";

// The parts, the props type, and `typeof` read the import.
export function Thread({ streaming, ...props }: ConversationRootProps) {
	return (
		<Conversation.Root streaming={streaming} {...props}>
			<ConversationOutline.Root>
				<ConversationOutline.Trigger />
			</ConversationOutline.Root>
			<Conversation.Viewport>
				<Conversation.Content aria-label="Chat with the assistant" />
			</Conversation.Viewport>
			<Conversation.ScrollButton />
		</Conversation.Root>
	);
}

export type ViewportProps = ComponentProps<typeof Conversation.Viewport>;

// An aliased import keeps its alias.
export const aliased = <Transcript.Root />;

// Another module's Conversation does not change.
export const other = <OtherConversation.Root />;

// A local under the import's name shadows it.
export function Shadowed({ Conversation }: { Conversation: typeof OtherConversation }) {
	return <Conversation.Root />;
}

// A lazy import reads the same entry.
export const lazy = () => import("@ngrok/mantle/conversation");

// A shorthand key keeps its key, and a local export keeps its alias.
export const parts = { Conversation, ConversationOutline };
export { Conversation as ChatTranscript };

// A shorthand key under a shadowing local stays.
export function local() {
	const Conversation = 1;
	return { Conversation };
}
