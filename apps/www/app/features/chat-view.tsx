import { Alert } from "@ngrok/mantle/alert";
import { AppLayout } from "@ngrok/mantle/app-layout";
import { Button, IconButton } from "@ngrok/mantle/button";
import { CodeBlock, jsonCodeBlockValue } from "@ngrok/mantle/code-block";
import { Conversation } from "@ngrok/mantle/conversation";
import { ConversationOutline } from "@ngrok/mantle/conversation-outline";
import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Empty } from "@ngrok/mantle/empty";
import { Markdown } from "@ngrok/mantle/markdown";
import { Message } from "@ngrok/mantle/message";
import { Panel } from "@ngrok/mantle/panel";
import { PromptInput } from "@ngrok/mantle/prompt-input";
import { Reasoning } from "@ngrok/mantle/reasoning";
import { type ScrollAnchor, useCopyToClipboard, useScrollAnchor } from "@ngrok/mantle/hooks";
import { Toast, makeToast } from "@ngrok/mantle/toast";
import { ToolCall } from "@ngrok/mantle/tool-call";
import { Work } from "@ngrok/mantle/work";
import { ArrowClockwiseIcon } from "@ngrok/mantle-icons/ArrowClockwise";
import { ChatsCircleIcon } from "@ngrok/mantle-icons/ChatsCircle";
import { CopyIcon } from "@ngrok/mantle-icons/Copy";
import { EyeIcon } from "@ngrok/mantle-icons/Eye";
import { HandIcon } from "@ngrok/mantle-icons/Hand";
import { LightningAIcon } from "@ngrok/mantle-icons/LightningA";
import {
	createContext,
	useCallback,
	useContext,
	useId,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { type ChatAnswer, type ChatToolCall, type ChatUserMessage, useChat } from "~/features/chat";
import { mockRespond } from "~/features/chat-mock";

const starters = ["Which endpoints have no traffic policy?", "Why did my last request fail?"];

/** How much the assistant may do on the person's behalf, from least to most. */
const permissions = [
	{
		value: "read-only",
		label: "Read only",
		icon: <EyeIcon />,
		description: "Reads your account and changes nothing",
		promise: "The assistant reads your account. It never changes anything.",
	},
	{
		value: "ask",
		label: "Ask for approval",
		icon: <HandIcon className="-scale-x-100" />,
		description: "Asks before every change",
		promise: "The assistant reads your account. It never changes anything without asking.",
	},
	{
		value: "auto",
		label: "Auto",
		icon: <LightningAIcon />,
		description: "Asks only before risky changes",
		promise:
			"The assistant reads your account. It makes safe changes itself and asks before risky ones.",
	},
];

/**
 * The chat state that outlives each place the chat shows. The assistant's page
 * and its side panel each mount their own `Chat`, so the messages, the draft,
 * the picks, the reader's place, and the caret live here, above both, and a
 * navigation between them keeps all of it.
 */
function useChatSessionState() {
	const chat = useChat({ respond: mockRespond });
	const [draft, setDraft] = useState("");
	const [permission, setPermission] = useState("ask");
	// Why refs: each `Chat` writes them as it unmounts and reads them as it mounts.
	const scrollAnchorRef = useRef<ScrollAnchor | null>(null);
	const caretRef = useRef<{ start: number; end: number } | null>(null);

	return {
		...chat,
		// Why: a new conversation starts with an empty composer, too.
		reset: () => {
			chat.reset();
			setDraft("");
		},
		draft,
		setDraft,
		permission,
		setPermission,
		scrollAnchorRef,
		caretRef,
	};
}

type ChatSession = ReturnType<typeof useChatSessionState>;

const ChatSessionContext = createContext<ChatSession | null>(null);

/**
 * Holds one chat for the app. Render it above the routes, so every `Chat` and
 * `ChatOutline` below it shows the same conversation.
 *
 * @example
 * ```tsx
 * <ChatSessionProvider>
 *   <AppShell />
 * </ChatSessionProvider>
 * ```
 */
export function ChatSessionProvider({ children }: { children: ReactNode }) {
	const session = useChatSessionState();
	return <ChatSessionContext value={session}>{children}</ChatSessionContext>;
}

/** The chat that the nearest `ChatSessionProvider` holds. */
export function useChatSession(): ChatSession {
	const session = useContext(ChatSessionContext);
	if (session == null) {
		throw new Error("useChatSession must be used inside ChatSessionProvider.");
	}
	return session;
}

/**
 * The outline of the person's messages, for the chat's header at every width.
 * It shows from the third message: with fewer, a scroll is faster. It renders
 * before the header's other actions, so they do not move when it appears.
 */
export function ChatOutline() {
	const { messages } = useChatSession();
	const questions = messages.filter(
		(message): message is ChatUserMessage => message.from === "user",
	);
	if (questions.length < 3) {
		return null;
	}

	return (
		<ConversationOutline.Root>
			<ConversationOutline.Trigger />
			<ConversationOutline.Content align="end">
				{questions.map((message) => (
					<ConversationOutline.Item key={message.id} target={message.id}>
						{message.text}
					</ConversationOutline.Item>
				))}
			</ConversationOutline.Content>
		</ConversationOutline.Root>
	);
}

/**
 * A full chat: an empty state with starter prompts, a transcript that follows
 * the answer as it streams, and a composer with a permission picker and one
 * send-or-stop button. It fills its container: a page, a
 * side panel, or a phone. The answer comes from a mock, so the demo runs with
 * no network. Ask anything with "fail" in it to see a failed answer.
 *
 * One gutter sets the layout at each width, as Amp does. The composer sits one
 * gutter in from the edge. The transcript sits 1rem further in, the composer's
 * corner radius, so the edge of a code block or a table meets the composer
 * where its corner ends. The gutter is 0.75rem, and 1rem when the chat is
 * wider than 32rem.
 */
export function Chat({
	onSend,
}: {
	/** Runs after a message sends. The assistant's page opens the side panel here. */
	onSend?: () => void;
}) {
	const chat = useChatSession();
	const { draft, setDraft, permission, setPermission, caretRef } = chat;
	const fieldRef = useRef<HTMLTextAreaElement | null>(null);
	// Why: each place the chat shows mounts its own transcript at its own width.
	// The transcript writes the reader's place as it unmounts, and the next one
	// scrolls back to it before its first paint. A new message drops the place.
	const anchorContent = useScrollAnchor({
		anchorRef: chat.scrollAnchorRef,
		key: chat.messages.at(-1)?.id,
	});
	// Why: a navigation from the keyboard swaps this field for the other place's
	// while it has focus. The new field takes focus back with the same caret.
	const keepCaret = useCallback(
		(field: HTMLTextAreaElement) => {
			fieldRef.current = field;
			const caret = caretRef.current;
			caretRef.current = null;
			if (caret != null) {
				field.focus({ preventScroll: true });
				field.setSelectionRange(caret.start, caret.end);
			}
			return () => {
				fieldRef.current = null;
				if (document.activeElement === field) {
					caretRef.current = { start: field.selectionStart, end: field.selectionEnd };
				}
			};
		},
		[caretRef],
	);

	function send(text: string) {
		if (text.trim() === "") {
			return;
		}
		chat.send({ text, permission });
		setDraft("");
		// Why: a starter button leaves with the empty state, so focus must not fall to the page.
		fieldRef.current?.focus();
		onSend?.();
	}

	const lastAnswer = chat.messages.findLast((message) => message.from === "assistant");

	return (
		<div className="@container flex min-h-0 flex-1 flex-col">
			{/* Why a second element: a container query reads an ancestor, so the gutter sits inside the container. */}
			<div className="flex min-h-0 flex-1 flex-col [--gutter:--spacing(3)] @lg:[--gutter:--spacing(4)]">
				{/* Why no scroll here: `Conversation.Viewport` scrolls, so it can follow the answer as it streams. */}
				<Panel.Body className="flex flex-col overflow-visible">
					<Conversation.Root
						streaming={chat.streaming}
						stopped={lastAnswer?.status === "stopped"}
						className="min-h-0 flex-1"
					>
						{chat.messages.length === 0 ? (
							<Empty.Root className="m-auto">
								<Empty.Icon svg={<ChatsCircleIcon />} />
								<Empty.Title>Ask about your endpoints</Empty.Title>
								<Empty.Description>
									<p>{permissions.find((option) => option.value === permission)?.promise}</p>
								</Empty.Description>
								<Empty.Actions className="flex-wrap justify-center">
									{starters.map((starter) => (
										<Button
											key={starter}
											type="button"
											appearance="outlined"
											intent="neutral"
											onClick={() => send(starter)}
										>
											{starter}
										</Button>
									))}
								</Empty.Actions>
							</Empty.Root>
						) : (
							<Conversation.Viewport>
								<Conversation.Content
									ref={anchorContent}
									aria-label="Conversation with the assistant"
									className="mx-auto w-full max-w-3xl px-[calc(var(--gutter)+(--spacing(4)))] py-6"
								>
									{chat.messages.map((message) =>
										message.from === "user" ? (
											<Message.Root
												key={message.id}
												id={message.id}
												from="user"
												className="scroll-mt-4"
											>
												<Message.Content>
													<p className="whitespace-pre-wrap">{message.text}</p>
												</Message.Content>
											</Message.Root>
										) : (
											<Answer
												key={message.id}
												answer={message}
												onRetry={
													message === lastAnswer
														? () => {
																chat.retry({ permission });
																// Why: Retry leaves while the new answer streams, so focus moves to the field.
																fieldRef.current?.focus();
															}
														: undefined
												}
											/>
										),
									)}
								</Conversation.Content>
							</Conversation.Viewport>
						)}
						{/* Why the column: the button's right edge sits just inside the composer's, as in Amp, not at the window's. */}
						{/* Why the gutters: the band reserves the scrollbar's space as the viewport does, so the column matches. */}
						<div className="scrollbar-gutter-both pointer-events-none absolute inset-x-0 bottom-0 h-14 overflow-y-hidden">
							<div className="relative mx-auto h-full max-w-3xl">
								<Conversation.ScrollButton className="pointer-events-auto right-[calc(var(--gutter)+(--spacing(1)))] bottom-3" />
							</div>
						</div>
					</Conversation.Root>
				</Panel.Body>
				{/* Why the gutters: the footer reserves the scrollbar's space as the viewport does, so the composer's edges line up with the transcript's. */}
				{/* Why the negative margin: a hidden overflow would clip the composer's focus ring. */}
				<Panel.Footer className="scrollbar-gutter-both -mt-1 overflow-y-hidden px-(--gutter) pt-1 pb-(--gutter)">
					{/* Why a shared part: on a navigation between the page and the side panel, the composer glides to its new place. */}
					<AppLayout.SharedPart name="composer">
						<PromptInput.Root
							className="mx-auto w-full max-w-[calc(var(--container-3xl)-2*var(--gutter))]"
							streaming={chat.streaming}
							onStop={chat.stop}
							onSubmit={(event) => {
								event.preventDefault();
								send(draft);
							}}
						>
							<PromptInput.TextArea
								ref={keepCaret}
								aria-label="Message the assistant"
								name="message"
								placeholder="Ask about your endpoints…"
								value={draft}
								onChange={(event) => setDraft(event.target.value)}
							/>
							<PromptInput.Footer>
								<PermissionPicker permission={permission} onPermissionChange={setPermission} />
								<PromptInput.Submit />
							</PromptInput.Footer>
						</PromptInput.Root>
					</AppLayout.SharedPart>
				</Panel.Footer>
			</div>
		</div>
	);
}

/**
 * The permission picker, after Claude's: a quiet button that names how much the
 * assistant may do, and a menu with one row for each level. A hidden input
 * submits the level with the message.
 */
function PermissionPicker({
	permission,
	onPermissionChange,
}: {
	permission: string;
	onPermissionChange: (permission: string) => void;
}) {
	const labelId = useId();
	const selected = permissions.find((option) => option.value === permission);

	return (
		<>
			<input type="hidden" name="permission" value={permission} />
			<DropdownMenu.Root>
				<DropdownMenu.Trigger asChild>
					<Button type="button" appearance="ghost" intent="neutral" size="sm" className="shrink-0">
						<span className="sr-only">Permissions: </span>
						<span>{selected?.label}</span>
					</Button>
				</DropdownMenu.Trigger>
				<DropdownMenu.Content
					side="top"
					align="start"
					className="max-w-[min(24rem,var(--available-width))]"
				>
					<DropdownMenu.Label id={labelId} className="text-muted text-xs font-normal">
						What can the assistant do?
					</DropdownMenu.Label>
					<DropdownMenu.RadioGroup
						aria-labelledby={labelId}
						value={permission}
						onValueChange={onPermissionChange}
					>
						{permissions.map((option) => (
							<DropdownMenu.RadioItem
								key={option.value}
								value={option.value}
								textValue={option.label}
								icon={option.icon}
							>
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="truncate font-medium">{option.label}</span>
									<span className="text-muted truncate text-xs">{option.description}</span>
								</span>
							</DropdownMenu.RadioItem>
						))}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</>
	);
}

/** One answer: its reasoning, its tool calls, its text, and how it ended. */
function Answer({ answer, onRetry }: { answer: ChatAnswer; onRetry: (() => void) | undefined }) {
	const streaming = answer.status === "streaming";
	const reasoningStreams = streaming && answer.reasoningSeconds == null;
	const copy = useCopyToClipboard();

	return (
		<Message.Root from="assistant">
			<Message.Content className="flex flex-col gap-3">
				{(answer.reasoning !== "" || answer.tools.length > 0) && (
					<Work.Root streaming={streaming}>
						<Work.Trigger />
						<Work.Content>
							{answer.reasoning !== "" && (
								<Reasoning.Root streaming={reasoningStreams}>
									<Reasoning.Trigger>
										{answer.reasoningSeconds == null
											? "Reasoning"
											: `Thought for ${answer.reasoningSeconds} ${answer.reasoningSeconds === 1 ? "second" : "seconds"}`}
									</Reasoning.Trigger>
									<Reasoning.Content>{answer.reasoning}</Reasoning.Content>
								</Reasoning.Root>
							)}
							{answer.tools.map((tool) => (
								<Tool key={tool.id} tool={tool} />
							))}
						</Work.Content>
					</Work.Root>
				)}
				{answer.text !== "" && (
					<Markdown
						streaming={streaming}
						truncated={answer.status === "stopped" || answer.status === "failed"}
					>
						{answer.text}
					</Markdown>
				)}
				{answer.status === "failed" && (
					<Alert.Root intent="danger" role="alert">
						<Alert.Icon />
						<Alert.Content>
							<Alert.Title>The answer stopped partway</Alert.Title>
							<Alert.Description>
								The connection to the model dropped. Retry to ask again.
							</Alert.Description>
						</Alert.Content>
					</Alert.Root>
				)}
				{answer.status === "stopped" && (
					<p className="text-muted text-sm">You stopped this answer.</p>
				)}
			</Message.Content>
			{/* Why the reasoning check: Reasoning already reads "Thinking…" while it streams. */}
			{streaming && !(reasoningStreams && answer.reasoning !== "") && (
				<Message.Pending>Thinking…</Message.Pending>
			)}
			{!streaming && (
				<Message.Actions>
					<IconButton
						type="button"
						appearance="ghost"
						intent="neutral"
						size="sm"
						label="Copy the answer"
						icon={<CopyIcon />}
						onClick={() => {
							copy(answer.text).catch(() => {
								makeToast(
									<Toast.Root intent="danger">
										<Toast.Icon />
										<Toast.Message>Could not copy the answer.</Toast.Message>
									</Toast.Root>,
								);
							});
						}}
					/>
					{onRetry != null && (
						<IconButton
							type="button"
							appearance="ghost"
							intent="neutral"
							size="sm"
							label="Retry"
							icon={<ArrowClockwiseIcon />}
							onClick={onRetry}
						/>
					)}
				</Message.Actions>
			)}
		</Message.Root>
	);
}

/** One tool call, with its arguments and, once it ends, its result. */
function Tool({ tool }: { tool: ChatToolCall }) {
	return (
		<ToolCall.Root status={tool.status}>
			<ToolCall.Trigger>
				<ToolCall.Name>{tool.name}</ToolCall.Name>
			</ToolCall.Trigger>
			<ToolCall.Content>
				<CodeBlock.Root>
					<CodeBlock.Header>
						<CodeBlock.Title>Arguments</CodeBlock.Title>
					</CodeBlock.Header>
					<CodeBlock.Body>
						<CodeBlock.CopyButton />
						<CodeBlock.Code value={jsonCodeBlockValue(tool.args)} />
					</CodeBlock.Body>
				</CodeBlock.Root>
				{tool.result != null && (
					<CodeBlock.Root>
						<CodeBlock.Header>
							<CodeBlock.Title>Result</CodeBlock.Title>
						</CodeBlock.Header>
						<CodeBlock.Body>
							<CodeBlock.CopyButton />
							<CodeBlock.Code value={jsonCodeBlockValue(tool.result)} />
						</CodeBlock.Body>
					</CodeBlock.Root>
				)}
			</ToolCall.Content>
		</ToolCall.Root>
	);
}
