import { Conversation } from "@ngrok/mantle/conversation";
import type { ConversationOutlineItemProps } from "@ngrok/mantle/conversation-outline";

export { ConversationOutline } from "@ngrok/mantle/conversation-outline";

export const parts = [Conversation.Root, Conversation.Viewport];

export type ItemProps = ConversationOutlineItemProps;

// A local under the import's name shadows it.
export function pick(Conversation: { Root: unknown }) {
	return Conversation.Root;
}

// A shorthand key keeps its key, and a local export keeps the name this module exports.
export const named = { Conversation };
export { Conversation as Transcript };
export { Conversation };
export type { ItemProps as ConversationItemProps };

// A nested `Chat` would capture the renamed reference, so the reference stays.
export const pickNested = (Chat = { Root: 0 }) => [Chat.Root, Conversation.Root];

// Another module's type of the same name stays, and so does an exported string.
import type * as Models from "./models";
export type Both = [ConversationOutlineItemProps, Models.ConversationOutlineItemProps];
export const entry = "@ngrok/mantle/conversation";

// A case binding stays in its switch.
export function choose(n: number) {
	switch (n) {
		case 1:
			const Conversation = 1;
			return Conversation;
	}
	return Conversation.Root;
}

// A hoisted `var Chat` would capture the renamed reference, so the reference stays.
export function hoisted() {
	{
		// oxlint-disable-next-line no-var -- the case under test is a hoisted var
		var Chat = { Root: "local" };
	}
	// oxlint-disable-next-line block-scoped-var -- reads the hoisted var on purpose
	return [Chat.Root, Conversation.Root];
}

// A type named `Conversation` is this module's own, so its annotations stay.
type Conversation = { id: string };
export const render = (thread: Conversation) => [thread.id, Conversation.Root];

// A nested type alias of either name keeps the annotation.
export function nestedTypes() {
	type ChatOutlineItemProps = number;
	return (props: ConversationOutlineItemProps): ChatOutlineItemProps => (props ? 1 : 0);
}
