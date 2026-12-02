import { cloneElement, type ComponentProps, isValidElement } from "react";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";
import type { ToolCallNameProps } from "./tool-call.js";

/**
 * The tool's name, as the model called it, in code type. It truncates when
 * the row is narrow, and never translates.
 *
 * @see https://mantle.ngrok.com/components/ai/tool-call#toolcallname
 *
 * @example
 * ```tsx
 * <ToolCall.Root status="done">
 *   <ToolCall.Trigger>
 *     <ToolCall.Name>list_endpoints</ToolCall.Name>
 *   </ToolCall.Trigger>
 *   <ToolCall.Content>
 *     <CodeBlock.Root>
 *       <CodeBlock.Body>
 *         <CodeBlock.Code value={jsonCodeBlockValue({ limit: 5 })} />
 *       </CodeBlock.Body>
 *     </CodeBlock.Root>
 *   </ToolCall.Content>
 * </ToolCall.Root>
 * ```
 */
function Name({
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	...props
}: ToolCallNameProps) {
	const Component = asChild ? Slot : "code";
	// Why: Slot gives child props precedence, so the identifier's lock must also reach the child.
	const content =
		asChild && isValidElement<ComponentProps<"code">>(children)
			? cloneElement(children, { translate: "no" })
			: children;

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "tool-call-name")}
			className={cx("text-strong min-w-0 truncate font-mono", className)}
			{...props}
			translate="no"
		>
			{content}
		</Component>
	);
}

export {
	//,
	Name,
};
