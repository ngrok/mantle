"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, use, useMemo, useState } from "react";
import invariant from "tiny-invariant";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import * as Accordion from "../accordion/accordion-parts.js";

type WorkContextValue = {
	open: boolean;
	streaming: boolean;
};

const WorkContext = createContext<WorkContextValue | null>(null);

function useWorkContext(part: string): WorkContextValue {
	const context = use(WorkContext);
	invariant(context != null, `Work.${part} must be rendered inside Work.Root.`);
	return context;
}

// Hoisted so the accordion gets one array for each state, not a new one each render.
const openValues = ["work"];
const closedValues: string[] = [];

/**
 * The props for `Work.Root`.
 */
type WorkRootProps = Omit<ComponentProps<"div">, "defaultValue"> &
	WithDataSlot & {
		/**
		 * True while the model still works on the answer. `Work.Trigger` then
		 * shimmers. The work stays folded either way until the reader opens it.
		 *
		 * @default false
		 */
		streaming?: boolean;
	};

/**
 * The work behind one answer: its reasoning and its tool calls, folded under
 * one line that names the step in progress, then sums up the work. It starts
 * closed, and only the reader opens it.
 *
 * | Data Attribute   | Value                     | Description                                  |
 * | ---------------- | ------------------------- | -------------------------------------------- |
 * | `data-streaming` | present while `streaming` | Presence-only. Style with `data-streaming:`. |
 *
 * @see https://mantle.ngrok.com/components/ai/work#workroot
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
// Why no asChild: Root renders two elements, the accordion and its one item.
function Root({
	"data-slot": dataSlot,
	children,
	className,
	streaming = false,
	...props
}: WorkRootProps) {
	const [open, setOpen] = useState(false);
	const context = useMemo(() => ({ open, streaming }), [open, streaming]);

	return (
		<WorkContext value={context}>
			<Accordion.Root
				data-slot={joinDataSlot(dataSlot, "work")}
				className={cx("w-full", className)}
				{...props}
				value={open ? openValues : closedValues}
				onValueChange={(values) => setOpen(values.length > 0)}
				data-streaming={streaming ? "" : undefined}
			>
				<Accordion.Item value="work">{children}</Accordion.Item>
			</Accordion.Root>
		</WorkContext>
	);
}

/**
 * The props for `Work.Trigger`.
 */
type WorkTriggerProps = Omit<ComponentProps<"button">, "type" | "children"> &
	WithDataSlot & {
		/**
		 * The one line the work folds under: the step in progress while the
		 * answer streams, then a summary of the work. When omitted, the line reads
		 * "Show work" or "Hide work".
		 */
		children?: ReactNode;
	};

/**
 * The work's one line, with a caret. The caller writes the line: the step in
 * progress while the answer streams, then a summary. It shimmers while
 * `Work.Root` streams, and truncates to one line.
 *
 * The label sits in `data-slot="work-trigger-label"`, so a translated page
 * survives the change.
 *
 * @see https://mantle.ngrok.com/components/ai/work#worktrigger
 *
 * @example
 * ```tsx
 * <Work.Root streaming={answer.streaming}>
 *   <Work.Trigger>{answer.streaming ? "Thinking…" : "Thought for 4 seconds"}</Work.Trigger>
 *   <Work.Content>{steps}</Work.Content>
 * </Work.Root>
 * ```
 */
// Why no asChild: the trigger renders its own label and caret.
function Trigger({ "data-slot": dataSlot, children, className, ...props }: WorkTriggerProps) {
	const { open, streaming } = useWorkContext("Trigger");
	const label = typeof children === "boolean" || children === "" ? undefined : children;
	const fallback = open ? "Hide work" : "Show work";

	return (
		<Accordion.Trigger
			data-slot={joinDataSlot(dataSlot, "work-trigger")}
			className={cx(
				"text-muted pointer-coarse:py-2 w-auto max-w-full justify-start gap-1 py-1 text-sm font-normal",
				className,
			)}
			{...props}
		>
			{/* Why a keyed host: a translator can replace the text node, so React swaps the element instead. */}
			<span
				key={label == null ? fallback : "label"}
				data-slot="work-trigger-label"
				className={cx(
					"min-w-0 truncate",
					// Why motion-safe on the fill too: a still gradient would park a bright band mid-label.
					streaming &&
						"motion-safe:animate-[mantle-shimmer_2s_linear_infinite] motion-safe:bg-[linear-gradient(90deg,var(--text-color-muted)_45%,var(--text-color-strong)_50%,var(--text-color-muted)_55%)] motion-safe:bg-size-[250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent",
				)}
			>
				{label ?? fallback}
			</span>
			{/* Why w-3 only: size-3 would drop the icon's h-lh, which centers it in the first line. */}
			<Accordion.TriggerIcon className="w-3" />
		</Accordion.Trigger>
	);
}

/**
 * The props for `Work.Content`.
 */
type WorkContentProps = ComponentProps<"div"> & WithDataSlot;

/**
 * The steps of the answer, such as a `Reasoning` and each `ToolCall`, in a
 * column. Find-in-page reaches them while the work is closed, and a match
 * opens it.
 *
 * @see https://mantle.ngrok.com/components/ai/work#workcontent
 *
 * @example
 * ```tsx
 * <Work.Root streaming={answer.streaming}>
 *   <Work.Trigger>{summary}</Work.Trigger>
 *   <Work.Content>{steps}</Work.Content>
 * </Work.Root>
 * ```
 */
// Why no asChild: the content renders two elements, the region that opens and its body.
function Content({ "data-slot": dataSlot, className, ...props }: WorkContentProps) {
	useWorkContext("Content");

	return (
		// Why -mx-3 px-3 on the region: it clips, and a step's focus ring reaches 12px past its text.
		<Accordion.Content className="-mx-3 px-3">
			<Accordion.Body
				data-slot={joinDataSlot(dataSlot, "work-content")}
				className={cx("flex flex-col gap-1 pb-1", className)}
				{...props}
			/>
		</Accordion.Content>
	);
}

export {
	//,
	Root,
	Trigger,
	Content,
};

export type {
	//,
	WorkRootProps,
	WorkTriggerProps,
	WorkContentProps,
};
