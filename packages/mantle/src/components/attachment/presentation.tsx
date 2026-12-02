import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import { formatFileSize } from "./format-file-size.js";
import type {
	AttachmentListProps,
	AttachmentRootProps,
	AttachmentSizeProps,
} from "./attachment.js";

/**
 * The list of files attached to a message, as chips that wrap. Name it, such
 * as `aria-label="Attachments"`.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"attachment-list"` | On the list, joined with ancestor slots. |
 *
 * @see https://mantle.ngrok.com/components/ai/attachment#attachmentlist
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
function List({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: AttachmentListProps) {
	const Component = asChild ? Slot : "ul";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "attachment-list")}
			className={cx("flex flex-wrap gap-2", className)}
			{...props}
		/>
	);
}

/**
 * One attached file: a chip with its preview, its name over its size, and a
 * remove button. The chip lays its parts out by their `data-slot`, so they
 * can come in any order.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"attachment"` | On the chip, joined with ancestor slots. |
 *
 * @see https://mantle.ngrok.com/components/ai/attachment#attachmentroot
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
function Root({
	"data-slot": dataSlot,
	asChild = false,
	busy = false,
	className,
	...props
}: AttachmentRootProps) {
	const Component = asChild ? Slot : "li";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "attachment")}
			aria-busy={busy || undefined}
			className={cx(
				"border-card bg-card grid max-w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center rounded-xl border py-1.5 ps-1.5 pe-1",
				// Why margins, not a gap: a grid keeps the gap beside an empty track, so a chip without a preview or remove button would gain space.
				"[&>[data-slot~=attachment-preview]]:me-2 [&>[data-slot~=attachment-remove]]:ms-2",
				"[&>[data-slot~=attachment-preview]]:col-start-1 [&>[data-slot~=attachment-preview]]:row-span-2 [&>[data-slot~=attachment-preview]]:row-start-1",
				"[&>[data-slot~=attachment-name]]:col-start-2 [&>[data-slot~=attachment-name]]:row-start-1 [&>[data-slot~=attachment-size]]:col-start-2 [&>[data-slot~=attachment-size]]:row-start-2",
				"[&>[data-slot~=attachment-remove]]:col-start-3 [&>[data-slot~=attachment-remove]]:row-span-2 [&>[data-slot~=attachment-remove]]:row-start-1",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * The file's size, such as "1.5 KB", under its name.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"attachment-size"` | On the size, joined with ancestor slots. |
 *
 * @see https://mantle.ngrok.com/components/ai/attachment#attachmentsize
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
// Why no asChild: the part renders its own text from `bytes`.
function Size({ "data-slot": dataSlot, bytes, className, ...props }: AttachmentSizeProps) {
	return (
		<span
			data-slot={joinDataSlot(dataSlot, "attachment-size")}
			className={cx("text-muted text-xs", className)}
			{...props}
		>
			{formatFileSize(bytes)}
		</span>
	);
}

export {
	//,
	List,
	Root,
	Size,
};
