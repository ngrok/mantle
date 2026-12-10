/**
 * Re-exports for the ChatOutline component.
 *
 * @see https://mantle.ngrok.com/components/ai/chat-outline
 */

import * as ChatOutlineParts from "./chat-outline-parts.js";

/**
 * A list of the person's messages in a long chat, as Amp's conversation
 * outline does. A press on one jumps to that message and moves focus to it.
 * The items of the messages in view show in the strong color, and the
 * current one carries `aria-current="location"`.
 *
 * @useWhen Let the person find and jump back to one of their own messages in a long chat.
 *
 * @siblings
 * - `Chat`: the transcript the outline jumps in.
 * - `Message`: give each `Message.Root` an `id` for an item's `target`.
 * - `Popover`: a floating panel with other content.
 *
 * @do Give each `Message.Root` an `id`, and pass it as the `target` of its `ChatOutline.Item`.
 * @do List only the person's messages, one `ChatOutline.Item` each, with the message text as
 * its child.
 * @do Put `ChatOutline.Trigger` in the header of the chat, at every width.
 * @dont Jump with `href="#message-id"` links or with your own `scrollIntoView` call. An item scrolls
 * the message toward the top of the transcript and moves focus to it. It stops the follow of the end
 * unless the message lands at the end, such as in a short chat.
 * @dont List the answers of the assistant too, as a table of contents of the whole transcript would.
 * The outline lists only what the person asked.
 *
 * @see https://mantle.ngrok.com/components/ai/chat-outline
 *
 * @example
 * Composition:
 * ```
 * ChatOutline.Root
 * ├── ChatOutline.Trigger
 * └── ChatOutline.Content
 *     └── ChatOutline.Item
 * ```
 *
 * @example
 * ```tsx
 * <ChatOutline.Root>
 *   <ChatOutline.Trigger />
 *   <ChatOutline.Content>
 *     {userMessages.map((message) => (
 *       <ChatOutline.Item key={message.id} target={`message-${message.id}`}>
 *         {message.text}
 *       </ChatOutline.Item>
 *     ))}
 *   </ChatOutline.Content>
 * </ChatOutline.Root>
 * ```
 */
const ChatOutline = ChatOutlineParts;

export {
	//,
	ChatOutline,
};

export type {
	//,
	ChatOutlineContentProps,
	ChatOutlineItemProps,
	ChatOutlineRootProps,
	ChatOutlineTriggerProps,
} from "./chat-outline.js";
