/**
 * Re-exports for the ConversationOutline component.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation-outline
 */

import * as ConversationOutlineParts from "./conversation-outline-parts.js";

/**
 * A list of the person's messages in a long chat, as Amp's conversation
 * outline does. A press on one jumps to that message and moves focus to it.
 * The items of the messages in view show in the strong color, and the
 * current one carries `aria-current="location"`.
 *
 * @useWhen Let the person find and jump back to one of their own messages in a long chat.
 *
 * @siblings
 * - `Conversation`: the transcript the outline jumps in.
 * - `Message`: give each `Message.Root` an `id` for an item's `target`.
 * - `Popover`: a floating panel with other content.
 *
 * @do Give each `Message.Root` an `id`, and pass it as the `target` of its `ConversationOutline.Item`.
 * @do List only the person's messages, one `ConversationOutline.Item` each, with the message text as
 * its child.
 * @do Put `ConversationOutline.Trigger` in the header of the chat, at every width.
 * @dont Jump with `href="#message-id"` links or with your own `scrollIntoView` call. An item scrolls
 * the message toward the top of the transcript and moves focus to it. It stops the follow of the end
 * unless the message lands at the end, such as in a short chat.
 * @dont List the answers of the assistant too, as a table of contents of the whole transcript would.
 * The outline lists only what the person asked.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation-outline
 *
 * @example
 * Composition:
 * ```
 * ConversationOutline.Root
 * ├── ConversationOutline.Trigger
 * └── ConversationOutline.Content
 *     └── ConversationOutline.Item
 * ```
 *
 * @example
 * ```tsx
 * <ConversationOutline.Root>
 *   <ConversationOutline.Trigger />
 *   <ConversationOutline.Content>
 *     {userMessages.map((message) => (
 *       <ConversationOutline.Item key={message.id} target={`message-${message.id}`}>
 *         {message.text}
 *       </ConversationOutline.Item>
 *     ))}
 *   </ConversationOutline.Content>
 * </ConversationOutline.Root>
 * ```
 */
const ConversationOutline = ConversationOutlineParts;

export {
	//,
	ConversationOutline,
};

export type {
	//,
	ConversationOutlineContentProps,
	ConversationOutlineItemProps,
	ConversationOutlineRootProps,
	ConversationOutlineTriggerProps,
} from "./conversation-outline.js";
