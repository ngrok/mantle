/**
 * Re-exports for the Prompt Input component.
 *
 * @see https://mantle.ngrok.com/components/ai/prompt-input
 */

import * as PromptInputParts from "./prompt-input-parts.js";

/**
 * The message box of a chat: a text field that grows with its text and a
 * button that sends the message, or stops the answer while one streams.
 * Enter sends and Shift+Enter adds a line.
 *
 * @useWhen Let a person write and send a message to an assistant or a model, and stop the answer while
 * it streams.
 *
 * @siblings
 * - `TextArea`: a form field for free-form text that a form submits with its other fields.
 * - `Input`: a single-line field, such as a search box.
 *
 * @do Handle the message in `onSubmit` on `PromptInput.Root`, a native `<form>`: call
 * `event.preventDefault()`, then send the text from your own state, or from `FormData` with
 * `name="message"` on `PromptInput.TextArea`.
 * @do Set `streaming` and `onStop` on `PromptInput.Root` while an answer streams. `PromptInput.Submit`
 * then stops the answer.
 * @do Name `PromptInput.TextArea` with `aria-label` or a `Label`.
 * @do Pass `onFilesAdd` to `PromptInput.Root` to take files from `PromptInput.AttachButton`, a drop, or
 * a paste, and show them with `Attachment` parts.
 * @dont Pass `status` to the submit button, or expect `onSubmit` to receive a message object, as the
 * Vercel AI SDK Elements `PromptInput` teaches. `onSubmit` receives the form event, and `streaming`
 * goes on `PromptInput.Root`.
 * @dont Disable `PromptInput.Submit` while the field is empty. A gray button reads as a broken message
 * box, so in `onSubmit` ignore a message with no text and no files.
 * @dont Build the message box from a `TextArea` and a `Button` with your own Enter handler. Use
 * `PromptInput.TextArea`, which sends on Enter, adds a line on Shift+Enter, and skips the Enter that
 * confirms an IME candidate. On a touch keyboard, Return adds a line, so keep `PromptInput.Submit`.
 *
 * @see https://mantle.ngrok.com/components/ai/prompt-input
 *
 * @example
 * Composition:
 * ```
 * PromptInput.Root
 * ├── PromptInput.TextArea
 * └── PromptInput.Footer
 *     ├── PromptInput.AttachButton
 *     ├── PromptInput.Dictate
 *     └── PromptInput.Submit
 * ```
 *
 * @example
 * ```tsx
 * <PromptInput.Root
 *   streaming={isAnswering}
 *   onStop={stop}
 *   onSubmit={(event) => {
 *     event.preventDefault();
 *     send(draft);
 *   }}
 * >
 *   <PromptInput.TextArea
 *     aria-label="Message the assistant"
 *     name="message"
 *     placeholder="Ask about your endpoints…"
 *     value={draft}
 *     onChange={(event) => setDraft(event.target.value)}
 *   />
 *   <PromptInput.Footer>
 *     <PromptInput.Submit />
 *   </PromptInput.Footer>
 * </PromptInput.Root>
 * ```
 */
const PromptInput = PromptInputParts;

export {
	//,
	PromptInput,
};

export type {
	//,
	PromptInputAttachButtonProps,
	PromptInputDictateProps,
	PromptInputFooterProps,
	PromptInputRootProps,
	PromptInputSubmitProps,
	PromptInputTextAreaProps,
} from "./prompt-input.js";
