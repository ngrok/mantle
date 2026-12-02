import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { MessageActionsProps } from "./message.js";

/**
 * A row of small actions and facts under a message, such as a copy button and
 * a count of tool calls.
 *
 * @see https://mantle.ngrok.com/components/ai/message#messageactions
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
function Actions({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: MessageActionsProps) {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "message-actions")}
			className={cx("text-muted flex items-center gap-1 text-xs", className)}
			{...props}
		/>
	);
}

export {
	//,
	Actions,
};
