/**
 * Re-exports for the Reasoning component.
 *
 * @see https://mantle.ngrok.com/components/ai/reasoning
 */

import * as ReasoningParts from "./reasoning-parts.js";

/**
 * A model's reasoning in a chat answer, folded under a one-line label that
 * reads "Thinking…" while it streams. It starts closed, so the answer stays
 * what the reader sees first.
 *
 * @useWhen Show the reasoning a model wrote before its answer, closed by default, with a label that
 * pulses while the model thinks.
 *
 * @siblings
 * - `ToolCall`: a tool the model called while it answered.
 * - `Work`: the toggle that folds every step of one answer.
 * - `Accordion`: titled sections that are not part of a chat answer.
 *
 * @do Set `streaming` on `Reasoning.Root` while the model writes its reasoning. `Reasoning.Trigger`
 * then reads "Thinking…".
 * @do Pass the finished label as the children of `Reasoning.Trigger`, such as "Thought for 4 seconds".
 * With no children it reads "Reasoning".
 * @do Put each `Reasoning` and each `ToolCall` of one answer in `Work.Content` when the answer has
 * more than one step.
 * @dont Pass `isStreaming` or `duration` on the root, or `getThinkingMessage` on the trigger, as the
 * Vercel AI SDK Elements `Reasoning` teaches. Pass `streaming` on the root and the label as the
 * children of the trigger.
 * @dont Expect the reasoning to open while it streams, as the Vercel AI SDK Elements `Reasoning` does.
 * It starts closed, so the answer stays what the reader sees first. To group the steps of a
 * multi-step answer, put them in `Work.Content`. The work stays closed too, and while `Work.Root`
 * has `streaming`, its trigger names the step in progress.
 *
 * @see https://mantle.ngrok.com/components/ai/reasoning
 *
 * @example
 * Composition:
 * ```
 * Reasoning.Root
 * ├── Reasoning.Trigger
 * └── Reasoning.Content
 * ```
 *
 * @example
 * ```tsx
 * <Reasoning.Root streaming={isThinking}>
 *   <Reasoning.Trigger>Thought for 4 seconds</Reasoning.Trigger>
 *   <Reasoning.Content>{reasoning}</Reasoning.Content>
 * </Reasoning.Root>
 * ```
 */
const Reasoning = ReasoningParts;

export {
	//,
	Reasoning,
};

export type {
	//,
	ReasoningContentProps,
	ReasoningRootProps,
	ReasoningTriggerProps,
} from "./reasoning.js";
