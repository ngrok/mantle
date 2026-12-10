// oxlint-disable typescript/consistent-type-exports -- the fixture exports names a codemod leaves for a person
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

// A class expression's own name and a local enum keep their reads.
export const Named = class Conversation {
	label = "local";
	static Root = 3;
	static pick() {
		return Conversation.Root;
	}
};
export function withEnum() {
	enum Chat {
		Root = 73,
	}
	return [Chat.Root, Conversation.Root];
}

// Type variables named like the new props type keep the reference.
export class Options<ChatOutlineItemProps> {
	props!: ConversationOutlineItemProps;
	extra?: ChatOutlineItemProps;
	pick(value: ChatOutlineItemProps) {
		return value;
	}
}
export type Mapped<K extends string> = {
	[ChatOutlineItemProps in K]: ConversationOutlineItemProps;
};
export type Inferred<T> = T extends infer ChatOutlineItemProps
	? [ChatOutlineItemProps, ConversationOutlineItemProps]
	: never;

// A comment in a loop header does not hide a hoisted `var Chat`.
export function last(values: unknown[]) {
	// oxlint-disable-next-line no-var -- the case under test is a hoisted var
	for (/* last value */ var Chat of values) {
	}
	// oxlint-disable-next-line block-scoped-var -- reads the hoisted var on purpose
	return [Chat, Conversation];
}

// A type-only export reads the local `type Conversation`, so it stays.
export type { Conversation as Model };

// A `typeof` read in an exported type alias reads the import.
export type RootComponent = typeof Conversation.Root;

// An export of a name that also names a local type or value stays for a person.
export { Conversation as ThreadModel };
type ChatOutlineDefaults = { open: boolean };
const ConversationOutlineItemProps = { open: false } satisfies ChatOutlineDefaults;
export { ConversationOutlineItemProps as itemDefaults };

// A signature's own type parameter keeps the reference.
export declare function pair<ChatOutlineItemProps>(
	props: ConversationOutlineItemProps,
	other: ChatOutlineItemProps,
): ChatOutlineItemProps;
