/**
 * Re-exports for the Message component.
 *
 * @see https://mantle.ngrok.com/components/ai/message
 */

import * as MessageParts from "./message-parts.js";

/**
 * One message of a chat: a person's message in a bubble at the end of the
 * row, or the assistant's answer as full-width prose. Each message renders an
 * `<article>` inside the `Conversation.Content` feed, with a visually hidden
 * speaker label, and takes keyboard focus.
 *
 * @useWhen Show one message of a chat with an assistant or a model, with its actions and a marker while
 * the answer is on its way.
 *
 * @siblings
 * - `Conversation`: the transcript that holds the messages and follows the newest one.
 * - `CodeBlock`: code in an answer, inside `Message.Content`.
 *
 * @do Set `from="user"` or `from="assistant"` on `Message.Root`, and render it inside
 * `Conversation.Content`.
 * @do Set `speaker` on a message that is not plain speech, such as `"Error"` or `"Tool result"`, and on
 * a message with no `Message.Content`.
 * @do Space the children of `Message.Content` with `flex flex-col gap-3`. A child selector such as
 * `space-y-3` does not reach them.
 * @do Keep `Message.Pending` under the part of the answer that arrived until the answer ends.
 * @dont Pass `from="system"` or a `role` prop, as message objects from the Vercel AI SDK and OpenAI
 * carry. `from` takes `"user"` or `"assistant"` only. Map each other role to one of them and name it
 * with `speaker`.
 * @dont Make `Message.Pending` a live region, or add `aria-live` to a message. `Conversation.Root`
 * announces the start and the end of an answer one time each.
 *
 * @see https://mantle.ngrok.com/components/ai/message
 *
 * @example
 * Composition:
 * ```
 * Message.Root
 * ├── Message.Content
 * ├── Message.Pending
 * └── Message.Actions
 * ```
 *
 * @example
 * ```tsx
 * <Conversation.Content>
 *   <Message.Root from="user">
 *     <Message.Content>Which endpoints have no traffic policy?</Message.Content>
 *   </Message.Root>
 *   <Message.Root from="assistant">
 *     <Message.Content>{answer}</Message.Content>
 *     {isAnswering && <Message.Pending>Thinking…</Message.Pending>}
 *     <Message.Actions>
 *       <IconButton
 *         appearance="ghost"
 *         intent="neutral"
 *         size="sm"
 *         label="Copy the answer"
 *         icon={<CopyIcon />}
 *         onClick={() => copyToClipboard(answer)}
 *       />
 *     </Message.Actions>
 *   </Message.Root>
 * </Conversation.Content>
 * ```
 */
const Message = MessageParts;

export {
	//,
	Message,
};

export type {
	//,
	MessageActionsProps,
	MessageContentProps,
	MessageFrom,
	MessagePendingProps,
	MessageRootProps,
} from "./message.js";
