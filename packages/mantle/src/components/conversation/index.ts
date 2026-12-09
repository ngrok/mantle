/**
 * Re-exports for the Conversation component.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation
 */

import * as ConversationParts from "./conversation-parts.js";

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
 * @do Give `Conversation.Root` a height, such as `className="flex-1"` in a flex column, and set
 * `streaming` while an answer streams.
 * @do Name `Conversation.Content` with `aria-label`, and set the measure and padding there, such as
 * `className="mx-auto max-w-3xl p-4"`.
 * @do Set `stopped` when the reader stopped the answer, so the announcement says "Answer stopped."
 * @dont Put `aria-live` or `role="log"` on the transcript, as many chat examples do. A screen reader
 * then reads each streamed word. `Conversation.Root` announces only the start and the end of an
 * answer.
 * @dont Write your own stick-to-bottom effect with `scrollIntoView` or a library such as
 * `use-stick-to-bottom`. `Conversation.Viewport` follows the end and stops when the reader scrolls up.
 * @dont Render messages straight in `Conversation.Viewport`. Put each `Message.Root` in
 * `Conversation.Content`, the feed that moves focus between messages.
 *
 * @see https://mantle.ngrok.com/components/ai/conversation
 *
 * @example
 * Composition:
 * ```
 * Conversation.Root
 * ├── Conversation.Viewport
 * │   └── Conversation.Content
 * │       └── Message.Root
 * └── Conversation.ScrollButton
 * ```
 *
 * @example
 * ```tsx
 * <Conversation.Root streaming={isAnswering} className="flex-1">
 *   <Conversation.Viewport>
 *     <Conversation.Content
 *       aria-label="Conversation with the assistant"
 *       className="mx-auto max-w-3xl p-4"
 *     >
 *       {messages.map((message) => (
 *         <Message.Root key={message.id} from={message.role}>
 *           <Message.Content>{message.text}</Message.Content>
 *         </Message.Root>
 *       ))}
 *     </Conversation.Content>
 *   </Conversation.Viewport>
 *   <Conversation.ScrollButton />
 * </Conversation.Root>
 * ```
 */
const Conversation = ConversationParts;

export {
	//,
	Conversation,
};

export type {
	//,
	ConversationContentProps,
	ConversationRootProps,
	ConversationScrollButtonProps,
	ConversationViewportProps,
} from "./conversation.js";
