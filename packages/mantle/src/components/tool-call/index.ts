/**
 * Re-exports for the Tool Call component.
 *
 * @see https://mantle.ngrok.com/components/ai/tool-call
 */

import * as ToolCallParts from "./tool-call-parts.js";

/**
 * One tool call of a chat answer, folded under a row with the tool's name and
 * its state: running, done, failed, interrupted, or requested. Open it to
 * read what the model sent the tool and what came back.
 *
 * @useWhen Show a tool that a model called while it answered, with its state, and its arguments and
 * result behind a disclosure.
 *
 * @siblings
 * - `Reasoning`: the reasoning a model wrote before its answer.
 * - `Work`: the toggle that folds every step of one answer.
 * - `Accordion`: titled sections that are not part of a chat answer.
 *
 * @do Set `status` on `ToolCall.Root`: `"running"` until the result arrives, then `"done"` or
 * `"failed"`. It is required.
 * @do Set `status="interrupted"` when the answer ended before the result arrived, and
 * `status="requested"` when the view never gets the result.
 * @do Put the tool's name in `ToolCall.Name` inside `ToolCall.Trigger`, and what the model sent and
 * what came back, such as two `CodeBlock`s, in `ToolCall.Content`.
 * @dont Pass the AI SDK states, such as `"input-streaming"`, `"output-available"`, or
 * `"output-error"`, as the Vercel AI SDK Elements `ToolHeader` teaches. Map them to `"running"`,
 * `"done"`, and `"failed"`. An `"output-available"` part with `preliminary: true` is still `"running"`.
 * @dont Pass `type`, `state`, `input`, or `output` props, as the Vercel AI SDK Elements `Tool` parts
 * teach. Compose the name and the content as children.
 *
 * @see https://mantle.ngrok.com/components/ai/tool-call
 *
 * @example
 * Composition:
 * ```
 * ToolCall.Root
 * ├── ToolCall.Trigger
 * │   └── ToolCall.Name
 * └── ToolCall.Content
 * ```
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
const ToolCall = ToolCallParts;

export {
	//,
	ToolCall,
};

export type {
	//,
	ToolCallContentProps,
	ToolCallNameProps,
	ToolCallRootProps,
	ToolCallStatus,
	ToolCallTriggerProps,
} from "./tool-call.js";
