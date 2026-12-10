/**
 * Re-exports for the Chat component.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation
 */

import * as ChatParts from "./chat-parts.js";

/**
 * A chat transcript that follows the newest message while an answer streams,
 * as Amp does. When the reader scrolls up, it stays put and shows a button
 * back to the end. The bottom edge fades when newer text is below the view.
 *
 * @useWhen Show the messages of a chat with an assistant or a model, and keep the newest text in view
 * while an answer streams.
 *
 * @siblings
 * - `Message`: one message inside the conversation.
 * - `List`: a list of items that does not grow at its end while the reader watches.
 *
 * @do Give `Chat.Root` a height, such as `className="flex-1"` in a flex column, and set
 * `streaming` while an answer streams.
 * @do Name `Chat.Content` with `aria-label`, and set the measure and padding there, such as
 * `className="mx-auto max-w-3xl p-4"`.
 * @do Set `stopped` when the reader stopped the answer, so the announcement says "Answer stopped."
 * @dont Put `aria-live` or `role="log"` on the transcript, as many chat examples do. A screen reader
 * then reads each streamed word. `Chat.Root` announces only the start and the end of an
 * answer.
 * @dont Write your own stick-to-bottom effect with `scrollIntoView` or a library such as
 * `use-stick-to-bottom`. `Chat.Viewport` follows the end and stops when the reader scrolls up.
 * @dont Render messages straight in `Chat.Viewport`. Put each `Message.Root` in
 * `Chat.Content`, the feed that moves focus between messages.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation
 *
 * @example
 * Composition:
 * ```
 * Chat.Root
 * ├── Chat.Viewport
 * │   └── Chat.Content
 * │       └── Message.Root
 * └── Chat.ScrollButton
 * ```
 *
 * @example
 * ```tsx
 * <Chat.Root streaming={isAnswering} className="flex-1">
 *   <Chat.Viewport>
 *     <Chat.Content
 *       aria-label="Chat with the assistant"
 *       className="mx-auto max-w-3xl p-4"
 *     >
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Chat.Content>
 *   </Chat.Viewport>
 *   <Chat.ScrollButton />
 * </Chat.Root>
 * ```
 */
const Chat = ChatParts;

export {
	//,
	Chat,
};

export type {
	//,
	ChatContentProps,
	ChatRootProps,
	ChatScrollButtonProps,
	ChatViewportProps,
} from "./chat.js";
