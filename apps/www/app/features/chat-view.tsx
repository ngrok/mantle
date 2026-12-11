import { Alert } from "@ngrok/mantle/alert";
import { Anchor } from "@ngrok/mantle/anchor";
import { AppLayout } from "@ngrok/mantle/app-layout";
import { Button, IconButton } from "@ngrok/mantle/button";
import { Card } from "@ngrok/mantle/card";
import { CodeBlock, jsonCodeBlockValue } from "@ngrok/mantle/code-block";
import { Chat } from "@ngrok/mantle/chat";
import { ChatOutline } from "@ngrok/mantle/chat-outline";
import { cx } from "@ngrok/mantle/cx";
import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";
import { Empty } from "@ngrok/mantle/empty";
import { Icon } from "@ngrok/mantle/icon";
import { Markdown } from "@ngrok/mantle/markdown";
import { Message } from "@ngrok/mantle/message";
import { Panel } from "@ngrok/mantle/panel";
import { PromptInput } from "@ngrok/mantle/prompt-input";
import { Reasoning } from "@ngrok/mantle/reasoning";
import { type ScrollAnchor, useCopyToClipboard, useScrollAnchor } from "@ngrok/mantle/hooks";
import { Toast, makeToast } from "@ngrok/mantle/toast";
import { ToolCall } from "@ngrok/mantle/tool-call";
import { Tooltip } from "@ngrok/mantle/tooltip";
import { Work } from "@ngrok/mantle/work";
import { ArrowClockwiseIcon } from "@ngrok/mantle-icons/ArrowClockwise";
import { BugIcon } from "@ngrok/mantle-icons/Bug";
import { ChatsCircleIcon } from "@ngrok/mantle-icons/ChatsCircle";
import { CopyIcon } from "@ngrok/mantle-icons/Copy";
import { EyeIcon } from "@ngrok/mantle-icons/Eye";
import { GaugeIcon } from "@ngrok/mantle-icons/Gauge";
import { GlobeIcon } from "@ngrok/mantle-icons/Globe";
import { HandIcon } from "@ngrok/mantle-icons/Hand";
import { LightningAIcon } from "@ngrok/mantle-icons/LightningA";
import { PlugsConnectedIcon } from "@ngrok/mantle-icons/PlugsConnected";
import { ShieldCheckIcon } from "@ngrok/mantle-icons/ShieldCheck";
import { SquaresFourIcon } from "@ngrok/mantle-icons/SquaresFour";
import { WarningCircleIcon } from "@ngrok/mantle-icons/WarningCircle";
import { WarningIcon } from "@ngrok/mantle-icons/Warning";
import {
	createContext,
	memo,
	useCallback,
	useContext,
	useId,
	useRef,
	useState,
	type ReactNode,
	type Ref,
	type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
	type ChatAllowance,
	type ChatAnswer,
	type ChatChangeRequest,
	type ChatLimit,
	type ChatRefusal,
	type ChatPermission,
	type ChatPlan,
	type ChatToolCall,
	type ChatUserMessage,
	useChat,
} from "~/features/chat";
import { mockRespond } from "~/features/chat-mock";

/**
 * The starting points on the empty state, from what people ask ngrok's MCP
 * server most. The first four read the account; the last two change it, so the
 * permission level decides what they do. A card puts its prompt in the
 * composer, for the person to edit and send.
 */
const starters = [
	{
		label: "Why are requests to my endpoint failing?",
		prompt:
			"Requests to my endpoint are failing. Check my endpoints and recent errors, tell me the most likely cause, and walk me through the fix.",
		icon: <BugIcon />,
		accent: "bg-amber-600/10 text-amber-600",
	},
	{
		label: "Is my agent connected and my endpoint online?",
		prompt:
			"Check whether my ngrok agents are connected and my endpoints are online. List each one with its status, and tell me how to fix any that are down.",
		icon: <PlugsConnectedIcon />,
		accent: "bg-sky-600/10 text-sky-600",
	},
	{
		label: "Give me an overview of my account",
		prompt:
			"Give me an overview of my ngrok account: my plan, endpoints, domains, and agents, and anything that needs my attention.",
		icon: <SquaresFourIcon />,
		accent: "bg-purple-600/10 text-purple-600",
	},
	{
		label: "How close am I to my plan limits?",
		prompt:
			"How close am I to my plan limits this billing period? Show my usage against each limit, and tell me which ones I'm likely to hit first.",
		icon: <GaugeIcon />,
		accent: "bg-lime-600/10 text-lime-600",
	},
	{
		label: "Help me set up a stable domain for my app",
		prompt:
			"Help me set up a stable domain for my app, so its URL stays the same each time I start ngrok and I can share it. My app runs locally on port 3000.",
		icon: <GlobeIcon />,
		accent: "bg-fuchsia-600/10 text-fuchsia-600",
	},
	{
		label: "Lock down my endpoint so only certain paths or IPs can reach it",
		prompt:
			"Help me lock down my endpoint with Traffic Policy: allow only requests to /api/* from 203.0.113.0/24, and block everything else.",
		icon: <ShieldCheckIcon />,
		accent: "bg-emerald-600/10 text-emerald-600",
	},
];

/**
 * Each card's resting tilt and vertical nudge, in deal order. No rule runs from
 * one card to the next, so the deck reads as dealt by hand. Four degrees is the
 * ceiling: past it, the corners of neighboring cards meet.
 */
const starterTilts = [
	"@xl:rotate-[-3.5deg] @xl:-translate-y-1",
	"@xl:rotate-[2.5deg] @xl:translate-y-0.5",
	"@xl:rotate-[-1.5deg] @xl:-translate-y-1.5",
	"@xl:-rotate-2 @xl:translate-y-1",
	"@xl:rotate-3 @xl:-translate-y-px",
	"@xl:rotate-1 @xl:translate-y-0.5",
];

/**
 * Each card in a row sits on top of the one to its left, as a hand dealt left
 * to right does. The other way, a card would cover its neighbor's icon.
 */
const starterDepths = ["@xl:z-10", "@xl:z-20", "@xl:z-30"];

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
] as const satisfies ReadonlyArray<{ value: ChatPermission } & Record<string, unknown>>;

/**
 * The chat state that outlives each place the chat shows. The assistant's page
 * and its side panel each mount their own `AssistantChat`, so the messages, the draft,
 * the picks, the reader's place, and the caret live here, above both, and a
 * navigation between them keeps all of it.
 */
function useChatSessionState() {
	const chat = useChat({ respond: mockRespond });
	const [draft, setDraft] = useState("");
	const [permission, setPermission] = useState<ChatPermission>("ask");
	// Why refs: each `AssistantChat` writes them as it unmounts and reads them as it mounts.
	const scrollAnchorRef = useRef<ScrollAnchor | null>(null);
	const caretRef = useRef<{ start: number; end: number } | null>(null);

	return {
		...chat,
		// Why: a new conversation starts with an empty composer, too.
		reset: (options?: { account?: boolean }) => {
			chat.reset(options);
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
 * Holds one chat for the app. Render it above the routes, so every `AssistantChat` and
 * `AssistantChatOutline` below it shows the same conversation.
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
export function AssistantChatOutline() {
	const { messages } = useChatSession();
	const questions = messages.filter(
		(message): message is ChatUserMessage => message.from === "user",
	);
	if (questions.length < 3) {
		return null;
	}

	return (
		<ChatOutline.Root>
			<ChatOutline.Trigger />
			<ChatOutline.Content align="end">
				{questions.map((message) => (
					<ChatOutline.Item key={message.id} target={message.id}>
						{message.text}
					</ChatOutline.Item>
				))}
			</ChatOutline.Content>
		</ChatOutline.Root>
	);
}

/**
 * A full chat: an empty state with starting points, a transcript that follows
 * the answer as it streams, and a composer with a permission picker and one
 * send-or-stop button. An answer that wants to change the account asks for
 * approval, or says that Read only forbids the change. It fills its container:
 * a page, a side panel, or a phone. The answer comes from a mock, so the demo
 * runs with no network. Put "disconnect" in a message to see a failed answer.
 *
 * One gutter sets the layout at each width, as Amp does. The composer sits one
 * gutter in from the edge. The transcript sits 1rem further in, the composer's
 * corner radius, so the edge of a code block or a table meets the composer
 * where its corner ends. The gutter is 0.75rem, and 1rem when the chat is
 * wider than 32rem.
 */
export function AssistantChat({
	onSend,
}: {
	/** Runs after a message sends. The assistant's page opens the side panel here. */
	onSend?: () => void;
}) {
	const chat = useChatSession();
	const { draft, setDraft, permission, setPermission, caretRef } = chat;
	const fieldRef = useRef<HTMLTextAreaElement | null>(null);
	// Why: a retry that restores an approval moves focus to its Approve button, not past it.
	const decisionRef = useRef<HTMLButtonElement | null>(null);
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
		// Why: the send button turns into stop, so focus must not stay on it.
		fieldRef.current?.focus();
		onSend?.();
	}

	function selectStarter(prompt: string) {
		setDraft(prompt);
		// Why: the person edits the prompt and sends it from the field.
		fieldRef.current?.focus();
	}

	const lastAnswer = chat.messages.findLast((message) => message.from === "assistant");
	const dailyLimit = chat.dailyLimit;
	const lowAllowance =
		chat.allowance != null && chat.allowance.remaining <= 0.2 ? chat.allowance : null;
	const allowanceWarningId = useId();

	return (
		<div className="@container flex min-h-0 flex-1 flex-col">
			{/* Why a second element: a container query reads an ancestor, so the gutter sits inside the container. */}
			<div className="flex min-h-0 flex-1 flex-col [--gutter:--spacing(3)] @lg:[--gutter:--spacing(4)]">
				{/* Why no scroll here: `Chat.Viewport` scrolls, so it can follow the answer as it streams. */}
				<Panel.Body className="flex flex-col overflow-visible">
					<Chat.Root
						streaming={chat.streaming}
						stopped={lastAnswer?.status === "stopped"}
						className="min-h-0 flex-1"
					>
						{chat.messages.length === 0 ? (
							// Why `m-auto` in a scroller: it centers the empty state, and a short chat still scrolls it from the top.
							<div className="flex min-h-0 flex-1 overflow-y-auto">
								<Empty.Root className="m-auto w-full max-w-3xl">
									<Empty.Icon svg={<ChatsCircleIcon />} />
									<Empty.Title>What are you working on?</Empty.Title>
									<Empty.Description>
										<p>{permissions.find((option) => option.value === permission)?.promise}</p>
									</Empty.Description>
									{/* Why: a locked composer cannot take a starter's prompt. */}
									{dailyLimit == null && <StarterDeck onSelect={selectStarter} />}
								</Empty.Root>
							</div>
						) : (
							<Chat.Viewport>
								<Chat.Content
									ref={anchorContent}
									aria-label="Chat with the assistant"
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
												onAllowChanges={
													message === lastAnswer
														? () => {
																// Why flushSync: a restored approval's buttons must exist before focus moves.
																flushSync(() => {
																	setPermission("ask");
																	chat.retry({ permission: "ask" });
																});
																(decisionRef.current ?? fieldRef.current)?.focus();
															}
														: undefined
												}
												limitActive={message === lastAnswer && chat.dailyLimit != null}
												decisionRef={message === lastAnswer ? decisionRef : undefined}
												onNewChat={
													message === lastAnswer
														? () => {
																chat.reset();
																fieldRef.current?.focus();
															}
														: undefined
												}
												onDecide={
													message === lastAnswer
														? (id, approved) => {
																chat.decide({ id, approved, permission });
																// Why: the decision buttons leave, so focus moves to the field.
																fieldRef.current?.focus();
															}
														: undefined
												}
											/>
										),
									)}
								</Chat.Content>
							</Chat.Viewport>
						)}
						{/* Why the column: the button's right edge sits just inside the composer's, as in Amp, not at the window's. */}
						{/* Why the gutters: the band reserves the scrollbar's space as the viewport does, so the column matches. */}
						<div className="scrollbar-gutter-both pointer-events-none absolute inset-x-0 bottom-0 h-14 overflow-y-hidden">
							<div className="relative mx-auto h-full max-w-3xl">
								<Chat.ScrollButton className="pointer-events-auto right-[calc(var(--gutter)+(--spacing(1)))] bottom-3" />
							</div>
						</div>
					</Chat.Root>
				</Panel.Body>
				{/* Why the gutters: the footer reserves the scrollbar's space as the viewport does, so the composer's edges line up with the transcript's. */}
				{/* Why the negative margin: a hidden overflow would clip the composer's focus ring. */}
				<Panel.Footer className="scrollbar-gutter-both -mt-1 overflow-y-hidden px-(--gutter) pt-1 pb-(--gutter)">
					{dailyLimit != null && <DailyLimitNotice limit={dailyLimit} fieldRef={fieldRef} />}
					{/* Why mounted while empty: a screen reader announces text added to a live region, not a region that mounts with it. */}
					<div role="status">
						{lowAllowance != null && dailyLimit == null && (
							<AllowanceWarning allowance={lowAllowance} id={allowanceWarningId} />
						)}
					</div>
					{/* Why a shared part: on a navigation between the page and the side panel, the composer glides to its new place. */}
					<AppLayout.SharedPart name="composer">
						<PromptInput.Root
							className={composerColumnClassName}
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
								aria-describedby={
									lowAllowance != null && dailyLimit == null ? allowanceWarningId : undefined
								}
								name="message"
								placeholder="Ask about your endpoints…"
								disabled={dailyLimit != null}
								value={draft}
								onChange={(event) => setDraft(event.target.value)}
							/>
							<PromptInput.Footer>
								<PermissionPicker permission={permission} onPermissionChange={setPermission} />
								<PromptInput.Submit disabled={dailyLimit != null} />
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
	permission: ChatPermission;
	onPermissionChange: (permission: ChatPermission) => void;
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
						onValueChange={(value) => {
							// Why: the menu reports a plain string, so only a listed level gets through.
							const option = permissions.find((candidate) => candidate.value === value);
							if (option != null) {
								onPermissionChange(option.value);
							}
						}}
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

/**
 * The starting points: a list in a narrow chat, and from `@xl` a hand of
 * tilted cards in two overlapping rows. The card under the pointer or focus
 * straightens and lifts above its neighbors.
 */
function StarterDeck({ onSelect }: { onSelect: (prompt: string) => void }) {
	return (
		<ul
			aria-label="Starting points"
			className="mt-6 grid w-full grid-cols-1 gap-2 text-start @md:grid-cols-2 @xl:w-fit @xl:grid-cols-[repeat(3,minmax(0,12.5rem))] @xl:gap-x-0 @xl:gap-y-6 @xl:ps-10"
		>
			{starters.map((starter, index) => (
				<li
					key={starter.label}
					className={cx(
						"relative min-w-0 hover:z-10 focus-within:z-10 @xl:hover:z-40 @xl:focus-within:z-40",
						starterDepths[index % 3],
						// Why every card and the list's padding: each card widens over its left neighbor, and the first one over the padding, so all match.
						"@xl:-ms-10",
						"motion-safe:transition-[rotate] motion-safe:duration-200 motion-safe:ease-out-strong",
						starterTilts[index],
						"@xl:motion-safe:hover:rotate-0 @xl:motion-safe:focus-within:rotate-0",
					)}
				>
					<Card.Root asChild className="border-card-muted h-full rounded-lg shadow-sm">
						<button
							type="button"
							className={cx(
								// Why `pe-14`: the next card covers 40px of this one at its inline end, in either direction, so the covered strip is padding, never text.
								"flex w-full items-center gap-2 p-2 text-start @xl:flex-col @xl:items-start @xl:gap-3 @xl:p-4 @xl:pe-14",
								"transition-[color,background-color,border-color,box-shadow,translate,scale] duration-200 ease-out-strong motion-reduce:transition-none",
								"hover:bg-card-hover hover:border-neutral-500/40 hover:shadow-lg",
								"motion-safe:hover:-translate-y-0.5 @xl:motion-safe:hover:-translate-y-1 @xl:motion-safe:hover:scale-[1.03]",
								"focus-visible:border-accent-600 focus-visible:focus-ring",
							)}
							onClick={() => onSelect(starter.prompt)}
						>
							<span
								className={cx(
									"flex size-8 shrink-0 items-center justify-center rounded-md",
									starter.accent,
								)}
							>
								<Icon svg={starter.icon} className="size-4" />
							</span>
							{/* Why three lines, from the bottom: every card is one height, and a long label grows toward the icon. */}
							<span className="text-strong min-w-0 text-sm leading-snug text-balance @xl:flex @xl:min-h-[3lh] @xl:flex-col @xl:justify-end">
								{starter.label}
							</span>
						</button>
					</Card.Root>
				</li>
			))}
		</ul>
	);
}

/**
 * The box for a change the answer asks about. Why `leading-5`: the answer's
 * relaxed leading spreads a short card's lines apart.
 */
const changeCardClassName = "flex flex-col gap-3 p-4 text-sm leading-5";

/**
 * An answer's approval request: the change, its risk, and Approve and Deny on
 * the last answer. Once the person decides, one line says what they chose.
 */
function ApprovalRequest({
	request,
	onDecide,
	decisionRef,
}: {
	request: Extract<ChatChangeRequest, { type: "approval" }>;
	onDecide: ((id: string, approved: boolean) => void) | undefined;
	decisionRef: Ref<HTMLButtonElement> | undefined;
}) {
	const changeId = useId();

	if (request.decision !== "pending") {
		return (
			<p className="text-muted text-sm">
				{request.decision === "approved"
					? "You approved this change."
					: "You didn't approve this change, so nothing changed."}
			</p>
		);
	}

	return (
		<Card.Root role="group" aria-labelledby={changeId} className={changeCardClassName}>
			<div>
				<p className="text-muted mb-1 text-xs font-medium">Needs your approval</p>
				<p id={changeId} className="text-strong font-medium">
					{request.change}
				</p>
			</div>
			{request.risk != null && (
				<p className="text-body flex items-start gap-2">
					<Icon svg={<WarningIcon />} className="text-warning-600 h-lh w-4 shrink-0" />
					<span>{request.risk}</span>
				</p>
			)}
			{onDecide != null && (
				<div className="flex gap-2">
					<Button
						type="button"
						appearance="filled"
						intent="neutral"
						size="sm"
						ref={decisionRef}
						onClick={() => onDecide(request.id, true)}
					>
						Approve
					</Button>
					<Button
						type="button"
						appearance="outlined"
						intent="neutral"
						size="sm"
						onClick={() => onDecide(request.id, false)}
					>
						Deny
					</Button>
				</div>
			)}
		</Card.Root>
	);
}

/**
 * A change that Read only forbids. The last answer offers the switch to Ask for
 * approval, which asks again at that level.
 */
function BlockedChange({
	change,
	onAllowChanges,
}: {
	change: string;
	onAllowChanges: (() => void) | undefined;
}) {
	return (
		<Card.Root className={changeCardClassName}>
			<div>
				<p className="text-muted mb-1 text-xs font-medium">Read only can&apos;t make changes</p>
				<p className="text-strong font-medium">{change}</p>
			</div>
			<p className="text-body flex items-start gap-2">
				<Icon svg={<EyeIcon />} className="text-muted h-lh w-4 shrink-0" />
				<span>Switch to Ask for approval, and the assistant asks before it makes this change.</span>
			</p>
			{onAllowChanges != null && (
				<Button
					type="button"
					appearance="outlined"
					intent="neutral"
					size="sm"
					className="w-fit"
					onClick={onAllowChanges}
				>
					Switch to Ask for approval
				</Button>
			)}
		</Card.Root>
	);
}

/** The centered column the composer sits in, for a notice above it. */
const composerColumnClassName = "mx-auto w-full max-w-[calc(var(--container-3xl)-2*var(--gutter))]";

/** True for the plans whose daily limit counts messages, not tokens. */
function countsMessages(plan: ChatPlan): boolean {
	return plan === "free" || plan === "hobbyist";
}

/** What each plan can do at the daily limit, after DXP-362, with the action as a link in the sentence. */
function dailyLimitAdvice(plan: ChatPlan, when: string): ReactNode {
	switch (plan) {
		case "free":
		case "hobbyist":
			return (
				<>
					<span>{`They reset ${when}. `}</span>
					<Anchor href="https://ngrok.com/pricing" target="_blank">
						Upgrade your plan
					</Anchor>
					<span> for more.</span>
				</>
			);
		case "paygo":
			return (
				<>
					<span>{`It resets ${when}. Try again after the reset, or `}</span>
					<Anchor href="mailto:support@ngrok.com">contact us</Anchor>
					<span>.</span>
				</>
			);
		case "contract":
			return `It resets ${when}. To raise your limit, contact your ngrok account manager.`;
	}
}

/**
 * The notice above the composer at the daily limit: when the allowance
 * resets, in the person's own time zone, and what their plan can do about it.
 * The composer stays locked until then, and the conversation stays readable.
 */
function DailyLimitNotice({
	limit,
	fieldRef,
}: {
	limit: Extract<ChatLimit, { type: "daily" }>;
	fieldRef: RefObject<HTMLTextAreaElement | null>;
}) {
	return (
		<Alert.Root
			// Why: the limit disables the focused field, so focus moves here, before the plan's link.
			ref={(node) => {
				const active = document.activeElement;
				if (node != null && (active === document.body || active === fieldRef.current)) {
					node.focus();
				}
			}}
			tabIndex={-1}
			intent="warning"
			role="alert"
			className={cx(composerColumnClassName, "mb-2")}
		>
			<Alert.Icon />
			<Alert.Content>
				<Alert.Title>
					{countsMessages(limit.plan)
						? "You've used today's assistant messages"
						: "You've used today's assistant allowance"}
				</Alert.Title>
				<Alert.Description>
					<p>{dailyLimitAdvice(limit.plan, formatReset(limit.resetsAt))}</p>
				</Alert.Description>
			</Alert.Content>
		</Alert.Root>
	);
}

/**
 * The line above the composer once a fifth or less of today's allowance is
 * left. Free and Hobbyist see the messages left; the paid plans see a share,
 * because tokens, not messages, run out first there.
 */
function AllowanceWarning({ allowance, id }: { allowance: ChatAllowance; id: string }) {
	const left = allowance.messagesLeft;
	return (
		<p
			id={id}
			className={cx(
				composerColumnClassName,
				"text-muted mb-2 flex items-center gap-1.5 px-1 text-sm",
			)}
		>
			<Icon svg={<WarningCircleIcon />} className="size-4 shrink-0" />
			<span>
				{countsMessages(allowance.plan)
					? `${left} ${left === 1 ? "message" : "messages"} left today`
					: "You've used most of today's assistant allowance"}
			</span>
		</p>
	);
}

/**
 * The step in progress, for the work's line while it pulses: the tool that
 * runs, or "Thinking…" while reasoning arrives, with a key for each step.
 * `null` once no step runs.
 */
function workStep(
	answer: Pick<ChatAnswer, "status" | "thinking" | "tools">,
): { key: string; line: ReactNode } | null {
	if (answer.status !== "streaming") {
		return null;
	}
	// Why first: reasoning that arrives while a tool runs is the latest step.
	if (answer.thinking) {
		return { key: "thinking", line: "Thinking…" };
	}
	const running = answer.tools.findLast((tool) => tool.status === "running");
	if (running != null) {
		// Why `translate="no"`: the tool name is an identifier, as in the tool row.
		return {
			key: `running:${running.id}`,
			line: (
				<>
					Running <span translate="no">{running.name}</span>…
				</>
			),
		};
	}
	return null;
}

/**
 * The work's line once no step runs, such as "Thought for 2 seconds, ran 1
 * tool". `undefined` when there is nothing to sum up, so the line reads "Show work".
 */
function workSummary(answer: Pick<ChatAnswer, "reasoningSeconds" | "tools">): string | undefined {
	const parts: string[] = [];
	if (answer.reasoningSeconds != null) {
		parts.push(
			`thought for ${answer.reasoningSeconds} ${answer.reasoningSeconds === 1 ? "second" : "seconds"}`,
		);
	}
	const toolCount = answer.tools.length;
	if (toolCount > 0) {
		parts.push(`ran ${toolCount} ${toolCount === 1 ? "tool" : "tools"}`);
	}
	const failedCount = answer.tools.filter((tool) => tool.status === "failed").length;
	if (failedCount > 0) {
		parts.push(`${failedCount} failed`);
	}
	// Why: a call stopped before its result may not have made its change, so the summary says so.
	const interruptedCount = answer.tools.filter((tool) => tool.status === "interrupted").length;
	if (interruptedCount > 0) {
		parts.push(`${interruptedCount} interrupted`);
	}
	const summary = parts.join(", ");
	return summary === "" ? undefined : summary.charAt(0).toUpperCase() + summary.slice(1);
}

/**
 * What each refusal says, and whether it offers a new conversation. It follows
 * the dashboard's notices. No notice shows the server's message.
 */
const refusalNotices = {
	AI_ASSISTANT_ENTITLEMENT_DENIED: {
		intent: "info",
		title: "Your plan doesn't include the assistant",
		description: (
			<>
				<Anchor href="https://ngrok.com/pricing" target="_blank">
					Upgrade your plan
				</Anchor>
				<span> to use it.</span>
			</>
		),
	},
	AI_ASSISTANT_UNPAID_ACCOUNT_DENIED: {
		intent: "warning",
		title: "This account is suspended for non-payment",
		description: (
			<>
				<Anchor href="https://dashboard.ngrok.com/billing" target="_blank">
					Pay the outstanding bill
				</Anchor>
				<span> to use the assistant again.</span>
			</>
		),
	},
	AI_ASSISTANT_SUSPENDED_ACCOUNT_DENIED: {
		intent: "warning",
		title: "This account is suspended",
		description: (
			<>
				<span>For help, contact </span>
				<Anchor href="mailto:support@ngrok.com">support@ngrok.com</Anchor>
				<span>.</span>
			</>
		),
	},
	AI_ASSISTANT_IMPERSONATION_DENIED: {
		intent: "info",
		title: "The assistant isn't available while you impersonate a user",
	},
	AI_ASSISTANT_CONVERSATION_ACCOUNT_CONFLICT: {
		intent: "info",
		title: "This conversation belongs to another account",
		description: "Start a new conversation in this account.",
		startsOver: true,
	},
	SHIP_CHATBOT_CONVERSATION_HISTORY_TOO_LONG: {
		intent: "info",
		title: "This conversation is too long for the assistant",
		description: "Start a new conversation to keep going.",
		startsOver: true,
	},
	SHIP_CHATBOT_ANSWER_TIME_LIMIT_EXCEEDED: {
		intent: "warning",
		title: "The assistant ran out of time",
		description: "Ask a narrower question.",
	},
	SHIP_CHATBOT_RESTART_IN_PROGRESS: {
		intent: "warning",
		title: "The assistant restarted before it finished",
		description: "Retry to get the full answer.",
	},
} as const satisfies Record<
	ChatRefusal,
	{
		intent: "info" | "warning";
		title: string;
		description?: ReactNode;
		startsOver?: boolean;
	}
>;

/**
 * Why an answer failed, and what to do next. A refusal gets its own notice;
 * any other failure says the answer stopped, or never started.
 */
function FailureNotice({
	refusal,
	partial,
	onNewChat,
}: {
	refusal: ChatRefusal | null;
	/** True when some text arrived before the failure. */
	partial: boolean;
	onNewChat: (() => void) | undefined;
}) {
	if (refusal == null) {
		return (
			<Alert.Root intent="danger" role="alert">
				<Alert.Icon />
				<Alert.Content>
					<Alert.Title>
						{partial ? "The answer stopped partway" : "The assistant couldn't answer"}
					</Alert.Title>
					<Alert.Description>Retry to ask again.</Alert.Description>
				</Alert.Content>
			</Alert.Root>
		);
	}
	const notice: {
		intent: "info" | "warning";
		title: string;
		description?: ReactNode;
		startsOver?: boolean;
	} = refusalNotices[refusal];
	return (
		<Alert.Root intent={notice.intent} role="alert">
			<Alert.Icon />
			<Alert.Content>
				<Alert.Title>{notice.title}</Alert.Title>
				{notice.description != null && <Alert.Description>{notice.description}</Alert.Description>}
			</Alert.Content>
			{notice.startsOver === true && onNewChat != null && (
				<Button type="button" appearance="outlined" intent="neutral" size="sm" onClick={onNewChat}>
					Start a new conversation
				</Button>
			)}
		</Alert.Root>
	);
}

/**
 * When a limited answer's allowance resets, in the person's own time zone:
 * "on Dec 12 at 1:00 AM". Why a date, not "today" or "tomorrow": the notice
 * does not render again at midnight, so a relative day can go stale.
 */
function formatReset(resetsAt: Date): string {
	const date = resetsAt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
	const time = resetsAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
	return `on ${date} at ${time}`;
}

/**
 * One answer: its reasoning, its tool calls, its text, and how it ended.
 * Why `memo`: each delta renders the chat, and a finished answer keeps its
 * props, so it renders once, not once per delta.
 */
const Answer = memo(function Answer({
	answer,
	onRetry,
	onAllowChanges,
	onDecide,
	limitActive,
	decisionRef,
	onNewChat,
}: {
	answer: ChatAnswer;
	onRetry: (() => void) | undefined;
	/** Switches to Ask for approval and asks again. Set on the last answer only. */
	onAllowChanges: (() => void) | undefined;
	/** Decides the answer's approval request. Set on the last answer only. */
	onDecide: ((id: string, approved: boolean) => void) | undefined;
	/** True while the daily limit that refused this answer holds. */
	limitActive: boolean;
	/** The approval's Approve button, on the last answer only. */
	decisionRef: Ref<HTMLButtonElement> | undefined;
	/** Starts a new conversation, for a refusal that only a new one gets past. Set on the last answer only. */
	onNewChat: (() => void) | undefined;
}) {
	const streaming = answer.status === "streaming";
	const copy = useCopyToClipboard();
	const hasWork = answer.reasoning !== "" || answer.tools.length > 0;
	// Why: a retry meets the same refusal, except after a restart.
	const retryable = answer.refusal == null || answer.refusal === "SHIP_CHATBOT_RESTART_IN_PROGRESS";

	return (
		<Message.Root from="assistant">
			<Message.Content className="flex flex-col gap-3">
				{hasWork && (
					<AnswerWork
						status={answer.status}
						thinking={answer.thinking}
						reasoning={answer.reasoning}
						reasoningSeconds={answer.reasoningSeconds}
						tools={answer.tools}
					/>
				)}
				{answer.text !== "" && (
					<Markdown
						streaming={streaming}
						truncated={answer.status === "stopped" || answer.status === "failed"}
					>
						{answer.text}
					</Markdown>
				)}
				{/* Why not while it streams: the approval ends the turn, and the server reads the decision in the next request. */}
				{answer.request?.type === "approval" && answer.status === "done" && (
					<ApprovalRequest request={answer.request} onDecide={onDecide} decisionRef={decisionRef} />
				)}
				{answer.request?.type === "blocked" && (
					<BlockedChange
						change={answer.request.change}
						// Why done only: a switch aborts the stream, and an allowance report can still follow.
						onAllowChanges={answer.status === "done" ? onAllowChanges : undefined}
					/>
				)}
				{answer.status === "failed" && (
					<FailureNotice
						refusal={answer.refusal}
						partial={answer.text.trim() !== ""}
						onNewChat={onNewChat}
					/>
				)}
				{answer.limit?.type === "daily" && (
					<p className="text-muted text-sm">
						No answer: this message came after the day&apos;s assistant allowance ran out.
					</p>
				)}
				{answer.limit?.type === "burst" && (
					<Alert.Root intent="warning" role="alert">
						<Alert.Icon />
						<Alert.Content>
							<Alert.Title>Wait a moment and try again</Alert.Title>
							<Alert.Description>You sent several messages in the last minute.</Alert.Description>
						</Alert.Content>
					</Alert.Root>
				)}
				{answer.status === "stopped" && (
					<p className="text-muted text-sm">You stopped this answer.</p>
				)}
			</Message.Content>
			{streaming && (
				<AnswerPending status={answer.status} thinking={answer.thinking} tools={answer.tools} />
			)}
			{/* Why not at the daily limit: nothing to copy, and a retry meets the same limit until it resets. */}
			{!streaming && !(answer.limit?.type === "daily" && (onRetry == null || limitActive)) && (
				<Message.Actions>
					{/* Why trim: a paragraph break alone is no answer to copy. */}
					{answer.text.trim() !== "" && (
						<Tooltip.Root>
							<Tooltip.Trigger asChild>
								<IconButton
									type="button"
									appearance="ghost"
									intent="neutral"
									size="2xs"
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
							</Tooltip.Trigger>
							<Tooltip.Content>Copy</Tooltip.Content>
						</Tooltip.Root>
					)}
					{onRetry != null && retryable && (
						<Tooltip.Root>
							<Tooltip.Trigger asChild>
								<IconButton
									type="button"
									appearance="ghost"
									intent="neutral"
									size="2xs"
									label="Retry"
									icon={<ArrowClockwiseIcon />}
									onClick={onRetry}
								/>
							</Tooltip.Trigger>
							<Tooltip.Content>Retry</Tooltip.Content>
						</Tooltip.Root>
					)}
				</Message.Actions>
			)}
		</Message.Root>
	);
});

/**
 * The answer's pending marker, while no step runs. Why: while a step runs, the
 * work's line names it and pulses, so one marker shows. Why `memo`: a text
 * delta keeps the parts it reads, so it does not rescan the tools.
 */
const AnswerPending = memo(function AnswerPending({
	status,
	thinking,
	tools,
}: Pick<ChatAnswer, "status" | "thinking" | "tools">) {
	return (
		workStep({ status, thinking, tools }) == null && <Message.Pending>Thinking…</Message.Pending>
	);
});

/**
 * An answer's work under its one line. Why `memo` on the parts it reads: a
 * text delta keeps them, so it neither rescans the tools nor renders them again.
 */
const AnswerWork = memo(function AnswerWork({
	status,
	thinking,
	reasoning,
	reasoningSeconds,
	tools,
}: Pick<ChatAnswer, "status" | "thinking" | "reasoning" | "reasoningSeconds" | "tools">) {
	const answer = { status, thinking, reasoning, reasoningSeconds, tools };
	const step = workStep(answer);
	const summary = workSummary(answer);

	return (
		<Work.Root streaming={step != null}>
			<Work.Trigger>
				{/* Why a keyed host for each step: a translator moves the line's text nodes, so React swaps the element, not the nodes. */}
				{step != null ? (
					<span key={step.key}>{step.line}</span>
				) : (
					summary != null && <span key="summary">{summary}</span>
				)}
			</Work.Trigger>
			<Work.Content>
				{reasoning !== "" && (
					<Reasoning.Root
						streaming={status === "streaming" && (reasoningSeconds == null || thinking)}
					>
						<Reasoning.Trigger>
							{reasoningSeconds == null
								? "Reasoning"
								: `Thought for ${reasoningSeconds} ${reasoningSeconds === 1 ? "second" : "seconds"}`}
						</Reasoning.Trigger>
						<Reasoning.Content>{reasoning}</Reasoning.Content>
					</Reasoning.Root>
				)}
				{tools.map((tool) => (
					<Tool key={tool.id} tool={tool} />
				))}
			</Work.Content>
		</Work.Root>
	);
});

/**
 * One tool call, with its arguments and, once it ends, its result. Why `memo`:
 * an unchanged call keeps its object, so a reasoning delta does not highlight it again.
 */
const Tool = memo(function Tool({ tool }: { tool: ChatToolCall }) {
	return (
		<ToolCall.Root status={tool.status}>
			<ToolCall.Trigger>
				{/* Why no word while it runs: the trigger reads "Running" itself. */}
				{tool.status !== "running" && <span className="text-muted">Ran</span>}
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
});
