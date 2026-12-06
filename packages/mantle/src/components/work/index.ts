/**
 * Re-exports for the Work component.
 *
 * @see https://mantle.ngrok.com/components/ai/work
 */

import * as WorkParts from "./work-parts.js";

/**
 * The work behind one chat answer, its reasoning and its tool calls, folded
 * under one line that names the step in progress, then sums up the work. It
 * starts closed, and only the reader opens it, so the answer is what the
 * reader sees.
 *
 * @useWhen Fold the reasoning and the tool calls of one chat answer under one line that shimmers
 * with the step in progress while the answer streams, then sums up the work.
 *
 * @siblings
 * - `Reasoning`: one block of reasoning, a step inside `Work.Content`.
 * - `ToolCall`: one tool call, a step inside `Work.Content`.
 * - `Accordion`: titled sections that are not part of a chat answer.
 *
 * @do Set `streaming` on `Work.Root` while the model works on the answer. The work shows, and it folds
 * away when `streaming` turns off.
 * @do Put each `Reasoning.Root` and `ToolCall.Root` of the answer in `Work.Content`, above the text of
 * the answer.
 * @do Give each answer its own `Work.Root`, such as with a `key`, so the reader's choice on one answer
 * stays with it.
 * @dont Pass children to `Work.Trigger`. It takes none, and reads "Show work" or "Hide work".
 * @dont Control its open state with `open` or `onOpenChange`, as an `Accordion` or a `Collapsible`
 * teaches. `streaming` opens it, and a press by the reader wins over `streaming`.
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
