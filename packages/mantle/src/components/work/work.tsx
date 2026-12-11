"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, use } from "react";
import invariant from "tiny-invariant";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { hasChildren } from "../../utils/has-children.js";
import { useAccordionItemContext } from "../accordion/accordion.js";
import * as Accordion from "../accordion/accordion-parts.js";

/**
 * True inside `Work.Root`. Why a constant: the parts only check where they
 * render, so a change to `streaming` re-renders no part.
 */
const WorkContext = createContext(false);

function useWorkContext(part: string) {
	invariant(use(WorkContext), `Work.${part} must be rendered inside Work.Root.`);
}

/**
 * The props for `Work.Root`.
 */
/** The value of the work's one accordion item. */
const itemValue = "work";

/** The accordion's open items for an open state. */
const openValue = (open: boolean): string[] => (open ? [itemValue] : []);

type WorkRootProps = Omit<ComponentProps<"div">, "defaultValue"> &
	WithDataSlot & {
		/**
		 * True while a step of the answer runs. `Work.Trigger` then pulses. The
		 * work stays folded either way until the reader opens it.
		 *
		 * @default false
		 */
		streaming?: boolean;
		/**
		 * Whether the work is open, for controlled work. Pair it with
		 * `onOpenChange`. Most callers leave it unset, so the reader opens it.
		 */
		open?: boolean;
		/**
		 * Whether the work is open on the first render, for uncontrolled work.
		 * @default false
		 */
		defaultOpen?: boolean;
		/** Runs when the reader, or a find-in-page match, opens or closes the work. */
		onOpenChange?: (open: boolean) => void;
	};

/**
 * The work behind one answer: its reasoning and its tool calls, folded under
 * one line that names the step in progress, then sums up the work. It starts
 * closed, and only the reader opens it, unless `open` or `defaultOpen` says
 * otherwise. Streaming never opens it.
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
	open,
	defaultOpen = false,
	onOpenChange,
	...props
}: WorkRootProps) {
	return (
		<WorkContext value>
			<Accordion.Root
				data-slot={joinDataSlot(dataSlot, "work")}
				className={cx("group/work w-full", className)}
				{...props}
				value={open == null ? undefined : openValue(open)}
				defaultValue={openValue(defaultOpen)}
				onValueChange={
					onOpenChange == null ? undefined : (value) => onOpenChange(value.includes(itemValue))
				}
				data-streaming={streaming ? "" : undefined}
			>
				<Accordion.Item value={itemValue}>{children}</Accordion.Item>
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
 * progress while the answer streams, then a summary. It pulses while
 * `Work.Root` streams, stays still under reduced motion, and truncates to one
 * line.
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
	useWorkContext("Trigger");
	const { open } = useAccordionItemContext("Work.Trigger");
	const label = hasChildren(children) ? children : undefined;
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
				// Why CSS from this root's `data-streaming`: a change to `streaming` renders nothing again,
				// and a streaming `Chat.Root` above a finished answer does not match.
				// Why strong while it pulses: the pulse fades it, and it must stay legible.
				className="group-data-streaming/work:motion-safe:animate-pending group-data-streaming/work:motion-safe:text-strong min-w-0 truncate"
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
 * column. In browsers that support `hidden="until-found"`, find-in-page
 * reaches them while the work is closed, and a match opens it.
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
