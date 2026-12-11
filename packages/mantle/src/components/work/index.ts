/**
 * Re-exports for the Work component.
 *
 * @see https://mantle.ngrok.com/components/ai/work
 */

import * as WorkParts from "./work-parts.js";

/**
 * The work behind one chat answer, its reasoning and its tool calls, folded
 * under one line that names the step in progress, then sums up the work. It
 * starts closed, and streaming never opens it, so the answer is what the
 * reader sees.
 *
 * @useWhen Fold the reasoning and the tool calls of one chat answer under one line that pulses
 * with the step in progress while the answer streams, then sums up the work.
 *
 * @siblings
 * - `Reasoning`: one block of reasoning, a step inside `Work.Content`.
 * - `ToolCall`: one tool call, a step inside `Work.Content`.
 * - `Accordion`: titled sections that are not part of a chat answer.
 *
 * @do Set `streaming` on `Work.Root` while a step runs, and pass `Work.Trigger` that step, such as
 * "Running list_endpoints…". Pass a summary once no step runs, such as "Thought for 4 seconds, ran 1
 * tool".
 * @do Put each `Reasoning.Root` and `ToolCall.Root` of the answer in `Work.Content`, above the text of
 * the answer.
 * @do Give each answer its own `Work.Root`, such as with a `key`, so the reader's choice on one answer
 * stays with it.
 * @dont Pass `open={streaming}` alone. The reader cannot open the finished work. To fold it when the
 * answer ends, keep `open` in state, update it in `onOpenChange`, and set it to `false` at the end.
 * @dont Wrap a single step in `Work`. Use `Reasoning` or `ToolCall` alone when an answer has one step.
 *
 * @see https://mantle.ngrok.com/components/ai/work
 *
 * @example
 * Composition:
 * ```
 * Work.Root
 * ├── Work.Trigger
 * └── Work.Content
 *     ├── Reasoning.Root
 *     └── ToolCall.Root
 * ```
 *
 * @example
 * ```tsx
 * <Work.Root streaming={answer.streaming}>
 *   <Work.Trigger>{answer.streaming ? "Running list_endpoints…" : "Thought for 4 seconds, ran 1 tool"}</Work.Trigger>
 *   <Work.Content>
 *     <Reasoning.Root>
 *       <Reasoning.Trigger>Thought for 4 seconds</Reasoning.Trigger>
 *       <Reasoning.Content>{answer.reasoning}</Reasoning.Content>
 *     </Reasoning.Root>
 *     <ToolCall.Root status="done">
 *       <ToolCall.Trigger>
 *         <ToolCall.Name>list_endpoints</ToolCall.Name>
 *       </ToolCall.Trigger>
 *       <ToolCall.Content>{result}</ToolCall.Content>
 *     </ToolCall.Root>
 *   </Work.Content>
 * </Work.Root>
 * ```
 */
const Work = WorkParts;

export {
	//,
	Work,
};

export type {
	//,
	WorkContentProps,
	WorkRootProps,
	WorkTriggerProps,
} from "./work.js";
