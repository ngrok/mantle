import { useEffect, useRef, useState } from "react";

/**
 * One piece of an answer as it streams, in the order docs/chat-streaming.md
 * sets. Text arrives as deltas. An answer that wants to change the account
 * ends with `approval`, which asks the person first, or with `blocked`, when
 * the permission level forbids the change. `allowance` reports the account's
 * allowance, not the answer's, so `useChat` keeps it apart from the answer.
 */
export type ChatEvent =
	| { type: "reasoning"; text: string }
	| { type: "tool-start"; id: string; name: string; args: unknown }
	| { type: "tool-end"; id: string; result: unknown; failed?: boolean }
	| { type: "text"; text: string }
	| { type: "approval"; id: string; change: string; risk: string | null }
	| { type: "blocked"; change: string }
	| { type: "allowance"; allowance: ChatAllowance };

/**
 * How much the assistant may do on the person's behalf, from least to most:
 * read only, ask before each change, or make safe changes itself.
 */
export type ChatPermission = "read-only" | "ask" | "auto";

/** The account's plan, which decides the assistant's daily limits and what a person sees at them. */
export type ChatPlan = "free" | "hobbyist" | "paygo" | "contract";

/**
 * How much of today's assistant allowance the account has left, which the
 * server reports after an answer.
 */
export type ChatAllowance = {
	plan: ChatPlan;
	/** The share of today's allowance left, from 0 to 1. */
	remaining: number;
	/** The messages left today. */
	messagesLeft: number;
};

/** A limit that refused a message: the account's daily allowance, or a burst of messages. */
export type ChatLimit =
	| {
			type: "daily";
			plan: ChatPlan;
			/** When the allowance resets: the next 00:00 UTC. */
			resetsAt: Date;
	  }
	| {
			/** Too many messages in one minute. A short wait fixes it. */
			type: "burst";
	  };

/** A tool call in an answer, with the status `ToolCall.Root` takes. */
export type ChatToolCall = {
	id: string;
	name: string;
	/** The arguments, as JSON. */
	args: unknown;
	/** The result, as JSON, once the call ends. */
	result: unknown;
	status: "running" | "done" | "failed" | "interrupted";
};

/** A message the person sent. */
export type ChatUserMessage = { id: string; from: "user"; text: string };

/** A change to the account that an answer asks about, at its end. */
export type ChatChangeRequest =
	| {
			type: "approval";
			/** The server's id for the change. The decision names it, so the server runs it once. */
			id: string;
			/** The change in one line, such as "Reserve app.example.ngrok.app". */
			change: string;
			/** Why the change needs care, or `null` for a safe change. */
			risk: string | null;
			decision: "pending" | "approved" | "denied";
	  }
	| {
			/** The permission level forbids the change, so the answer only describes it. */
			type: "blocked";
			change: string;
	  };

/** An answer, with where its stream is. */
export type ChatAnswer = {
	id: string;
	from: "assistant";
	reasoning: string;
	/** When the first reasoning delta arrived, in ms after the send. */
	reasoningStartedMs: number | null;
	/** How long the model reasoned, from its first delta to the first other event. */
	reasoningSeconds: number | null;
	/** True while the last event was reasoning. A provider can reason again after text. */
	thinking: boolean;
	tools: ChatToolCall[];
	text: string;
	request: ChatChangeRequest | null;
	/** `limited` when `respond` threw `ChatLimitError`, and a limit refused the message. */
	status: "streaming" | "done" | "stopped" | "failed" | "limited";
	/** The limit that refused the message, for a `limited` answer. `null` in every other status. */
	limit: ChatLimit | null;
	/**
	 * The code the server refused the message with, for a `failed` answer.
	 * `null` when it failed another way, such as a dropped stream, and in every other status.
	 */
	refusal: ChatRefusal | null;
};

/**
 * The codes the dashboard assistant refuses a message with, in the RPC's
 * `x-ngrok-error-code` header. Each one has its own notice, so the view never
 * shows the server's message, which can hold upstream detail.
 */
export const chatRefusals = [
	"AI_ASSISTANT_ENTITLEMENT_DENIED",
	"AI_ASSISTANT_UNPAID_ACCOUNT_DENIED",
	"AI_ASSISTANT_SUSPENDED_ACCOUNT_DENIED",
	"AI_ASSISTANT_IMPERSONATION_DENIED",
	"AI_ASSISTANT_CONVERSATION_ACCOUNT_CONFLICT",
	"SHIP_CHATBOT_CONVERSATION_HISTORY_TOO_LONG",
	"SHIP_CHATBOT_ANSWER_TIME_LIMIT_EXCEEDED",
	"SHIP_CHATBOT_RESTART_IN_PROGRESS",
] as const;

export type ChatRefusal = (typeof chatRefusals)[number];

/** True when `code` is a refusal the view has a notice for. Read the header once, in `respond`. */
export function isChatRefusal(code: string | null | undefined): code is ChatRefusal {
	return chatRefusals.some((refusal) => refusal === code);
}

/**
 * Thrown by `respond` when the server refuses the message with a known code.
 * The answer ends as `"failed"` and keeps the code in `refusal`, so the view
 * says why and what to do, and offers Retry only where a retry can help.
 *
 * @example
 * ```ts
 * } catch (error) {
 *   const code = ConnectError.from(error).metadata.get("x-ngrok-error-code");
 *   throw isChatRefusal(code) ? new ChatRefusalError(code) : error;
 * }
 * ```
 */
export class ChatRefusalError extends Error {
	readonly refusal: ChatRefusal;

	constructor(refusal: ChatRefusal) {
		super(`The assistant refused the message: ${refusal}.`);
		this.name = "ChatRefusalError";
		this.refusal = refusal;
	}
}

/**
 * Thrown by `respond` when a limit refuses the message: the account's daily
 * allowance, or too many messages in one minute. The answer ends as
 * `"limited"`, not `"failed"`, so the view can say what to do instead of retry.
 *
 * @example
 * ```ts
 * if (response.status === 429) {
 *   throw new ChatLimitError({ type: "daily", plan: "paygo", resetsAt: new Date(body.resets_at) });
 * }
 * ```
 */
export class ChatLimitError extends Error {
	readonly limit: ChatLimit;

	constructor(limit: ChatLimit) {
		super(`The assistant's ${limit.type} limit is reached.`);
		this.name = "ChatLimitError";
		this.limit = limit;
	}
}

export type ChatMessage = ChatUserMessage | ChatAnswer;

/** Streams the answer to the last message. The demo mocks it; an app calls its server. */
export type Respond = (request: {
	messages: ChatMessage[];
	/** The permission level the person picked. Enforce it on the server: the client only reports it. */
	permission: ChatPermission;
	signal: AbortSignal;
}) => AsyncIterable<ChatEvent>;

/**
 * Applies one event to the answer it belongs to. Pure, so a test can drive an
 * answer with no stream.
 */
export function applyChatEvent(
	answer: ChatAnswer,
	event: ChatEvent,
	elapsedMs: number,
): ChatAnswer {
	// Why: the contract ignores an end with no start, so it does not stop the reasoning clock, and an
	// empty reasoning delta, so it does not hide the pending marker with no work line in its place.
	if (
		(event.type === "tool-end" && !answer.tools.some((tool) => tool.id === event.id)) ||
		(event.type === "reasoning" && event.text === "")
	) {
		return answer;
	}
	const next = applyEvent(answer, event, elapsedMs);
	const thinking = event.type === "reasoning";
	return next.thinking === thinking ? next : { ...next, thinking };
}

/** Stops the reasoning clock, once: the first step after reasoning, or the end of the answer. */
function stopReasoningClock(answer: ChatAnswer, elapsedMs: number): ChatAnswer {
	if (answer.reasoning === "" || answer.reasoningSeconds != null) {
		return answer;
	}
	const startedMs = answer.reasoningStartedMs ?? elapsedMs;
	return { ...answer, reasoningSeconds: Math.max(1, Math.round((elapsedMs - startedMs) / 1000)) };
}

function applyEvent(answer: ChatAnswer, event: ChatEvent, elapsedMs: number): ChatAnswer {
	// Why: any step after reasoning ends it.
	const base = event.type === "reasoning" ? answer : stopReasoningClock(answer, elapsedMs);
	switch (event.type) {
		case "reasoning":
			return {
				...answer,
				reasoning: answer.reasoning + event.text,
				reasoningStartedMs: answer.reasoningStartedMs ?? elapsedMs,
			};
		case "tool-start":
			return {
				...base,
				tools: [
					...answer.tools,
					{ id: event.id, name: event.name, args: event.args, result: null, status: "running" },
				],
			};
		case "tool-end":
			return {
				...base,
				tools: answer.tools.map((tool) =>
					tool.id === event.id
						? { ...tool, result: event.result, status: event.failed ? "failed" : "done" }
						: tool,
				),
			};
		case "text":
			return { ...base, text: answer.text + event.text };
		case "approval":
			return {
				...base,
				request: {
					type: "approval",
					id: event.id,
					change: event.change,
					risk: event.risk,
					decision: "pending",
				},
			};
		case "blocked":
			return { ...base, request: { type: "blocked", change: event.change } };
		case "allowance":
			return answer;
	}
}

/** Reads one answer's events. A module function, because React Compiler cannot compile `for await`. */
async function readAnswer(
	events: AsyncIterable<ChatEvent>,
	onEvent: (event: ChatEvent) => void,
	signal: AbortSignal,
): Promise<void> {
	for await (const event of events) {
		if (signal.aborted) {
			return;
		}
		onEvent(event);
	}
}

/** Ends an answer: running tools are interrupted unless the answer finished. */
function endAnswer(answer: ChatAnswer, status: ChatAnswer["status"]): ChatAnswer {
	return {
		...answer,
		status,
		tools: answer.tools.map((tool) =>
			tool.status === "running" ? { ...tool, status: "interrupted" } : tool,
		),
	};
}

/**
 * Ends the last answer when the person sends a new message: a stream stops, as
 * the stop button would, and an approval they did not give counts as denied.
 */
function settleAnswer(answer: ChatAnswer): ChatAnswer {
	const ended = answer.status === "streaming" ? endAnswer(answer, "stopped") : answer;
	if (ended.request?.type === "approval" && ended.request.decision === "pending") {
		return { ...ended, request: { ...ended.request, decision: "denied" } };
	}
	return ended;
}

/** True for a message that an answer follows: a question, or an approved change. */
function expectsAnswer(message: ChatMessage | undefined): boolean {
	if (message?.from === "assistant") {
		return message.request?.type === "approval" && message.request.decision === "approved";
	}
	return message?.from === "user";
}

function newAnswer(): ChatAnswer {
	return {
		id: crypto.randomUUID(),
		from: "assistant",
		reasoning: "",
		reasoningStartedMs: null,
		reasoningSeconds: null,
		thinking: false,
		tools: [],
		text: "",
		request: null,
		status: "streaming",
		limit: null,
		refusal: null,
	};
}

/**
 * Holds a chat's messages and streams each answer from `respond`.
 *
 * One answer streams at a time. `stop` keeps the text so far, `retry`
 * replaces the last answer with a new one, and a new message, a stop, a
 * retry, or an unmount aborts the stream in flight. An answer whose stream
 * throws ends as `"failed"` with its text so far. An answer that asks to
 * change the account waits for `decide`, and a new message denies it.
 * `allowance` and `dailyLimit` belong to the account, so a new conversation
 * keeps them, and the daily limit ends at its reset time.
 *
 * @example
 * ```tsx
 * const chat = useChat({ respond });
 * <PromptInput.Root streaming={chat.streaming} onStop={chat.stop} onSubmit={…}>…</PromptInput.Root>
 * ```
 */
export function useChat({ respond }: { respond: Respond }) {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	// Why a ref too: two sends before a render must each build on the other, not on the rendered array.
	const messagesRef = useRef<ChatMessage[]>([]);
	const abortRef = useRef<AbortController | null>(null);
	const [allowance, setAllowance] = useState<ChatAllowance | null>(null);
	// Why a ref set with the event: the reset is the midnight after the report, not after a late render.
	const allowanceResetsAt = useRef(0);
	const [dailyLimit, setDailyLimit] = useState<Extract<ChatLimit, { type: "daily" }> | null>(null);

	useEffect(() => () => abortRef.current?.abort(), []);

	// Why a timer: the allowance resets at 00:00 UTC, and no event says so.
	useEffect(() => {
		if (dailyLimit == null && allowance == null) {
			return;
		}
		const resetsAt = dailyLimit?.resetsAt.getTime() ?? allowanceResetsAt.current;
		const timer = setTimeout(
			() => {
				setDailyLimit(null);
				setAllowance(null);
			},
			Math.max(0, resetsAt - Date.now()),
		);
		return () => clearTimeout(timer);
	}, [dailyLimit, allowance]);

	function commit(next: ChatMessage[]) {
		messagesRef.current = next;
		setMessages(next);
	}

	/** Updates the last message, which is the answer that streams. */
	function updateAnswer(update: (answer: ChatAnswer) => ChatAnswer) {
		const current = messagesRef.current;
		const last = current.at(-1);
		if (last?.from === "assistant") {
			commit([...current.slice(0, -1), update(last)]);
		}
	}

	async function stream(history: ChatMessage[], permission: ChatPermission) {
		abortRef.current?.abort();
		const controller = new AbortController();
		abortRef.current = controller;
		commit([...history, newAnswer()]);

		const startedAt = Date.now();
		let status: ChatAnswer["status"] = "done";
		let limit: ChatLimit | null = null;
		let refusal: ChatRefusal | null = null;
		try {
			await readAnswer(
				respond({ messages: history, permission, signal: controller.signal }),
				(event) => {
					if (event.type === "allowance") {
						const now = new Date();
						allowanceResetsAt.current = Date.UTC(
							now.getUTCFullYear(),
							now.getUTCMonth(),
							now.getUTCDate() + 1,
						);
						setAllowance(event.allowance);
						return;
					}
					updateAnswer((answer) => applyChatEvent(answer, event, Date.now() - startedAt));
				},
				controller.signal,
			);
		} catch (error) {
			if (error instanceof ChatLimitError) {
				status = "limited";
				limit = error.limit;
			} else {
				status = "failed";
				// Why keep the code: the notice and whether Retry can help depend on it.
				refusal = error instanceof ChatRefusalError ? error.refusal : null;
			}
		}
		// Why: a stop or a newer message already ended this answer, so its late error is stale too.
		if (controller.signal.aborted) {
			return;
		}
		abortRef.current = null;
		if (limit?.type === "daily") {
			setDailyLimit(limit);
		}
		const endedMs = Date.now() - startedAt;
		updateAnswer((streamed) => {
			// Why: an answer can end on reasoning, and its work line still sums up how long it took.
			const answer = stopReasoningClock(streamed, endedMs);
			// Why: an answer with no text, no reasoning, and no request says nothing, so the dashboard counts
			// it failed. A gateway model can spend its whole budget on reasoning, and that answer stands.
			const empty =
				status === "done" &&
				answer.text.trim() === "" &&
				answer.reasoning.trim() === "" &&
				answer.request == null;
			// Why a blank answer: a limit refused the turn, so it shows only the notice, with no half
			// answer, work, or card, and the next request sends none of them.
			if (status === "limited") {
				return { ...newAnswer(), id: answer.id, status, limit };
			}
			return { ...endAnswer(answer, empty ? "failed" : status), limit, refusal };
		});
	}

	const last = messages.at(-1);
	const streaming = last?.from === "assistant" && last.status === "streaming";

	return {
		messages,
		/** True while an answer streams. Hand it to `Chat.Root` and `PromptInput.Root`. */
		streaming,
		/** The account's allowance from the server's latest report, or `null` before one. */
		allowance,
		/** The daily limit that refused the latest message, until it resets. */
		dailyLimit,
		/** Sends a message and streams its answer. */
		send: ({ text, permission }: { text: string; permission: ChatPermission }) => {
			const message: ChatUserMessage = { id: crypto.randomUUID(), from: "user", text };
			const current = messagesRef.current;
			const previous = current.at(-1);
			const history =
				previous?.from === "assistant"
					? [...current.slice(0, -1), settleAnswer(previous)]
					: current;
			void stream([...history, message], permission);
		},
		/**
		 * Answers the approval request `id` on the last answer, once its stream
		 * ends. An approval streams a new answer that makes the change; a denial
		 * changes nothing.
		 */
		decide: ({
			id,
			approved,
			permission,
		}: {
			id: string;
			approved: boolean;
			permission: ChatPermission;
		}) => {
			const current = messagesRef.current;
			const last = current.at(-1);
			if (
				last?.from !== "assistant" ||
				// Why done only: a turn that failed or hit a limit never finished its request.
				last.status !== "done" ||
				last.request?.type !== "approval" ||
				last.request.id !== id ||
				last.request.decision !== "pending"
			) {
				return;
			}
			const decided: ChatAnswer = {
				...last,
				request: { ...last.request, decision: approved ? "approved" : "denied" },
			};
			const history = [...current.slice(0, -1), decided];
			if (approved) {
				void stream(history, permission);
			} else {
				commit(history);
			}
		},
		/** Stops the answer and keeps its text so far. */
		stop: () => {
			abortRef.current?.abort();
			abortRef.current = null;
			updateAnswer((answer) =>
				answer.status === "streaming" ? endAnswer(answer, "stopped") : answer,
			);
		},
		/**
		 * Streams a new answer in place of the last one. A change that the level
		 * blocked at its approval asks again: the approval returns to pending, so
		 * it never runs without a new decision, and the answers before it stay.
		 */
		retry: ({ permission }: { permission: ChatPermission }) => {
			const current = messagesRef.current;
			const last = current.at(-1);
			const previous = current.at(-2);
			if (
				last?.from === "assistant" &&
				last.request?.type === "blocked" &&
				previous?.from === "assistant" &&
				previous.request?.type === "approval"
			) {
				// Why: a late event or error from the blocked stream must not reach the restored approval.
				abortRef.current?.abort();
				abortRef.current = null;
				commit([
					...current.slice(0, -2),
					{ ...previous, request: { ...previous.request, decision: "pending" } },
				]);
				return;
			}
			const history = last?.from === "assistant" ? current.slice(0, -1) : current;
			if (expectsAnswer(history.at(-1))) {
				void stream(history, permission);
			}
		},
		/**
		 * Drops the answer in flight and every message, for a new conversation.
		 * The account's allowance stays, unless `account` asks for a new one, as
		 * the demo's scenarios do.
		 */
		reset: ({ account = false }: { account?: boolean } = {}) => {
			abortRef.current?.abort();
			abortRef.current = null;
			commit([]);
			if (account) {
				setAllowance(null);
				setDailyLimit(null);
			}
		},
	};
}
