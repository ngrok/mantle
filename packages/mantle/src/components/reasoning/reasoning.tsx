"use client";

import type { ComponentProps } from "react";
import { createContext, use } from "react";
import invariant from "tiny-invariant";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { hasChildren } from "../../utils/has-children.js";
import * as Accordion from "../accordion/accordion-parts.js";
import { FadingText, useRevealedText } from "../markdown/use-reveal.js";

/** Whether the reasoning streams, or `null` outside `Reasoning.Root`. */
const ReasoningContext = createContext<boolean | null>(null);

function useReasoningStreaming(part: string): boolean {
	const streaming = use(ReasoningContext);
	invariant(streaming != null, `Reasoning.${part} must be rendered inside Reasoning.Root.`);
	return streaming;
}

/**
 * The props for `Reasoning.Root`.
 */
type ReasoningRootProps = Omit<ComponentProps<"div">, "defaultValue"> &
	WithDataSlot & {
		/**
		 * True while the model still writes its reasoning. `Reasoning.Trigger`
		 * then reads "Thinking…" and pulses. The Vercel AI SDK Elements call it
		 * `isStreaming`. It does not open the reasoning, which starts closed.
		 *
		 * @default false
		 */
		streaming?: boolean;
	};

/**
 * The model's reasoning, folded under a one-line label so the answer stays
 * what the reader sees first. It starts closed.
 *
 * | Data Attribute   | Value                     | Description                                  |
 * | ---------------- | ------------------------- | -------------------------------------------- |
 * | `data-streaming` | present while `streaming` | Presence-only. Style with `data-streaming:`. |
 *
 * @see https://mantle.ngrok.com/components/ai/reasoning#reasoningroot
 *
 * @example
 * ```tsx
 * <Reasoning.Root streaming={isThinking}>
 *   <Reasoning.Trigger>Thought for 4 seconds</Reasoning.Trigger>
 *   <Reasoning.Content>{reasoning}</Reasoning.Content>
 * </Reasoning.Root>
 * ```
 */
// Why no asChild: Root renders two elements, the accordion and its one item.
function Root({
	"data-slot": dataSlot,
	children,
	className,
	streaming = false,
	...props
}: ReasoningRootProps) {
	return (
		<ReasoningContext value={streaming}>
			<Accordion.Root
				data-slot={joinDataSlot(dataSlot, "reasoning")}
				className={cx("w-full", className)}
				{...props}
				data-streaming={streaming ? "" : undefined}
			>
				<Accordion.Item value="reasoning">{children}</Accordion.Item>
			</Accordion.Root>
		</ReasoningContext>
	);
}

/**
 * The props for `Reasoning.Trigger`.
 */
type ReasoningTriggerProps = Omit<ComponentProps<"button">, "type"> & WithDataSlot;

/**
 * The disclosure label reads "Thinking…" and pulses while streaming, then
 * shows its children or "Reasoning" when empty.
 *
 * The label sits in a `display: contents` wrapper,
 * `data-slot="reasoning-trigger-label"`, so a translated page survives the
 * change from "Thinking…".
 *
 * @see https://mantle.ngrok.com/components/ai/reasoning#reasoningtrigger
 *
 * @example
 * ```tsx
 * <Reasoning.Root streaming={isThinking}>
 *   <Reasoning.Trigger>Thought for 4 seconds</Reasoning.Trigger>
 *   <Reasoning.Content>{reasoning}</Reasoning.Content>
 * </Reasoning.Root>
 * ```
 */
// Why no asChild: the trigger renders its caret beside the label.
function Trigger({ "data-slot": dataSlot, children, className, ...props }: ReasoningTriggerProps) {
	const streaming = useReasoningStreaming("Trigger");
	// Why only when settled: a streaming trigger reads "Thinking…", so its children stay unread.
	const label = !streaming && hasChildren(children) ? children : undefined;

	return (
		<Accordion.Trigger
			data-slot={joinDataSlot(dataSlot, "reasoning-trigger")}
			className={cx(
				"text-muted pointer-coarse:py-2 justify-start gap-1 py-1 text-sm font-normal",
				// Why: a pointer that hovers sees the caret on hover, focus, or open. A device with any
				// touch input always sees it, because a tap has no hover to reveal it first.
				"[@media(hover:hover)_and_(not_(any-pointer:coarse))]:[&:not(:hover,:focus-visible)[aria-expanded=false]>[data-slot~=accordion-trigger-icon]]:opacity-0",
				className,
			)}
			{...props}
		>
			{/* Why a key: React swaps one host element, not a multi-node label that a translator has moved. */}
			<span
				key={streaming ? "thinking" : "label"}
				data-slot="reasoning-trigger-label"
				// Why the label, not the trigger: the caret stays still. Why opacity: the compositor runs it.
				// Why strong while it pulses: the pulse fades it, and it must stay legible.
				// Why contents when settled: the label's children take the trigger's gap.
				className={cx(
					streaming && "motion-safe:animate-pending motion-safe:text-strong",
					!streaming && "contents",
				)}
			>
				{streaming ? "Thinking…" : (label ?? "Reasoning")}
			</span>
			{/* Why w-3 only: size-3 would drop the icon's h-lh, which centers it in the first line. */}
			<Accordion.TriggerIcon className="w-3" />
		</Accordion.Trigger>
	);
}

/**
 * The props for `Reasoning.Content`.
 */
type ReasoningContentProps = ComponentProps<"div"> & WithDataSlot;

/**
 * The model's summary, as plain text or Markdown in muted type.
 * Find-in-page reaches it while it is closed.
 *
 * Plain text paces as `Markdown` does: text that arrives in a burst shows a
 * phrase at a time, and each new phrase fades in. The body is `aria-busy` until all
 * of the text shows.
 *
 * | Data Attribute     | Value | Description                                       |
 * | ------------------ | ----- | ------------------------------------------------- |
 * | `data-reveal-phrase` | `""`  | On the text of each reveal of plain text that streamed. It fades in. |
 *
 * @see https://mantle.ngrok.com/components/ai/reasoning#reasoningcontent
 *
 * @example
 * ```tsx
 * <Reasoning.Root streaming={isThinking}>
 *   <Reasoning.Trigger>Thought for 4 seconds</Reasoning.Trigger>
 *   <Reasoning.Content>{reasoning}</Reasoning.Content>
 * </Reasoning.Root>
 * ```
 */
// Why no asChild: the content renders two elements, the region that opens and its body.
function Content({
	"data-slot": dataSlot,
	children,
	className,
	ref,
	...props
}: ReasoningContentProps) {
	const streaming = useReasoningStreaming("Content");
	// Why no children counts as text: a summary that streams can start with none, such as
	// `{hasSummary && text}`, and its text must still pace.
	const isText = typeof children === "string" || children == null || typeof children === "boolean";
	// Why always called: a hook runs on each render. Other children, such as `Markdown`, pace themselves.
	const reveal = useRevealedText(typeof children === "string" ? children : "", {
		streaming: isText && streaming,
		truncated: false,
	});
	const composedRef = useComposedRefs(reveal.rootRef, ref);
	let content = isText ? undefined : children;
	// Why only with text to show: a body with no children can take `dangerouslySetInnerHTML`.
	// Why not `children` until then: the text that has not shown yet must stay out of the page.
	if (isText && reveal.shown !== "") {
		content =
			reveal.fade == null ? reveal.shown : <FadingText text={reveal.shown} fade={reveal.fade} />;
	}

	return (
		<Accordion.Content>
			<Accordion.Body
				ref={composedRef}
				data-slot={joinDataSlot(dataSlot, "reasoning-content")}
				aria-busy={reveal.revealing || undefined}
				className={cx("text-muted text-sm", className)}
				{...props}
			>
				{content}
			</Accordion.Body>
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
	ReasoningRootProps,
	ReasoningTriggerProps,
	ReasoningContentProps,
};
