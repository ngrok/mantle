/**
 * Re-exports for the Attachment component.
 *
 * @see https://mantle.ngrok.com/components/ai/attachment
 */

import * as AttachmentParts from "./attachment-parts.js";

/**
 * A file attached to a chat message, as a chip with its preview, name, size,
 * and a remove button. Use it in `PromptInput` for a draft, and under a sent
 * message.
 *
 * @useWhen Show the files attached to a chat message, with a remove button while the message is a
 * draft.
 *
 * @siblings
 * - `PromptInput`: the message box that takes the files.
 * - `Badge`: a short status label, not a file.
 *
 * @do Name the list with `aria-label`, such as `aria-label="Attachments"`, and render one
 * `Attachment.Root` for each file.
 * @do Name the file in the `label` of `Attachment.Remove`, such as `"Remove report.pdf"`. The label is
 * required.
 * @do Pass the size in bytes to `Attachment.Size`, such as `bytes={file.size}`. It formats the text,
 * such as "1.5 KB".
 * @do Set `busy` on `Attachment.Root` while the app still reads the file.
 * @dont Pass a `data` object or a file part to one attachment component, as the `Attachment` of the
 * Vercel AI SDK Elements teaches with `data={attachment}`. Compose `Attachment.Preview`,
 * `Attachment.Name`, `Attachment.Size`, and `Attachment.Remove` in `Attachment.Root`.
 * @dont Give `Attachment.Preview` an `alt`. The preview is decorative, and `Attachment.Name` names the
 * file.
 * @dont Render `Attachment.Remove` on a message that is sent. Leave it out where the file cannot be
 * removed.
 *
 * @see https://mantle.ngrok.com/components/ai/attachment
 *
 * @example
 * Composition:
 * ```
 * Attachment.List
 * └── Attachment.Root
 *     ├── Attachment.Preview
 *     ├── Attachment.Name
 *     ├── Attachment.Size
 *     └── Attachment.Remove
 * ```
 *
 * @example
 * ```tsx
 * <Attachment.List aria-label="Attachments">
 *   {files.map((file) => (
 *     <Attachment.Root key={file.id}>
 *       <Attachment.Preview src={file.previewUrl} />
 *       <Attachment.Name>{file.name}</Attachment.Name>
 *       <Attachment.Size bytes={file.size} />
 *       <Attachment.Remove
 *         label={`Remove ${file.name}`}
 *         onClick={() => removeFile(file.id)}
 *       />
 *     </Attachment.Root>
 *   ))}
 * </Attachment.List>
 * ```
 */
const Attachment = AttachmentParts;

export {
	//,
	Attachment,
};

export type {
	//,
	AttachmentListProps,
	AttachmentNameProps,
	AttachmentPreviewProps,
	AttachmentRemoveProps,
	AttachmentRootProps,
	AttachmentSizeProps,
} from "./attachment.js";
