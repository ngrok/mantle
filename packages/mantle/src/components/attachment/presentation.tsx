import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { AttachmentListProps } from "./attachment.js";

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

export {
	//,
	List,
};
