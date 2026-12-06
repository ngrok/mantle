import { useEffect, useRef, useState } from "react";

/**
 * One piece of an answer as it streams. Text arrives as deltas. An answer that
 * wants to change the account ends with `approval`, which asks the person
 * first, or with `blocked`, when the permission level forbids the change.
 */
export type ChatEvent =
	| { type: "reasoning"; text: string }
	| { type: "tool-start"; id: string; name: string; args: unknown }
	| { type: "tool-end"; id: string; result: unknown; failed?: boolean }
	| { type: "text"; text: string }
	| { type: "approval"; change: string; risk: string | null }
	| { type: "blocked"; change: string }
	| { type: "allowance"; allowance: ChatAllowance };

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
	/** How long the model reasoned, once its reasoning ends. */
	reasoningSeconds: number | null;
	tools: ChatToolCall[];
	text: string;
	request: ChatChangeRequest | null;
	/** What the server said is left of today's allowance after this answer. */
	allowance: ChatAllowance | null;
	/** `limited` when `respond` threw `ChatLimitError`, and a limit refused the message. */
	status: "streaming" | "done" | "stopped" | "failed" | "limited";
	/** The limit that refused the message, for a `limited` answer. `null` in every other status. */
	limit: ChatLimit | null;
};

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
	permission: string;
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
	const endReasoning =
		event.type !== "reasoning" && answer.reasoning !== "" && answer.reasoningSeconds == null
			? { reasoningSeconds: Math.max(1, Math.round(elapsedMs / 1000)) }
			: null;
	switch (event.type) {
		case "reasoning":
			return { ...answer, reasoning: answer.reasoning + event.text };
		case "tool-start":
			return {
				...answer,
				...endReasoning,
				tools: [
					...answer.tools,
					{ id: event.id, name: event.name, args: event.args, result: null, status: "running" },
				],
			};
		case "tool-end":
			return {
				...answer,
				...endReasoning,
				tools: answer.tools.map((tool) =>
					tool.id === event.id
						? { ...tool, result: event.result, status: event.failed ? "failed" : "done" }
						: tool,
				),
			};
		case "text":
			return { ...answer, ...endReasoning, text: answer.text + event.text };
		case "approval":
			return {
				...answer,
				...endReasoning,
				request: { type: "approval", change: event.change, risk: event.risk, decision: "pending" },
			};
		case "blocked":
			return { ...answer, ...endReasoning, request: { type: "blocked", change: event.change } };
		case "allowance":
			return { ...answer, allowance: event.allowance };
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
	if (answer.status === "streaming") {
		return endAnswer(answer, "stopped");
	}
	if (answer.request?.type === "approval" && answer.request.decision === "pending") {
		return { ...answer, request: { ...answer.request, decision: "denied" } };
	}
	return answer;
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
		reasoningSeconds: null,
		tools: [],
		text: "",
		request: null,
		allowance: null,
		status: "streaming",
		limit: null,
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

	useEffect(() => () => abortRef.current?.abort(), []);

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

	async function stream(history: ChatMessage[], permission: string) {
		abortRef.current?.abort();
		const controller = new AbortController();
		abortRef.current = controller;
		commit([...history, newAnswer()]);

		const startedAt = Date.now();
		let status: ChatAnswer["status"] = "done";
		let limit: ChatLimit | null = null;
		try {
			await readAnswer(
				respond({ messages: history, permission, signal: controller.signal }),
				(event) => updateAnswer((answer) => applyChatEvent(answer, event, Date.now() - startedAt)),
				controller.signal,
			);
		} catch (error) {
			if (error instanceof ChatLimitError) {
				status = "limited";
				limit = error.limit;
			} else {
				status = "failed";
			}
		}
		// Why: a stop or a newer message already ended this answer.
		if (controller.signal.aborted) {
			return;
		}
		abortRef.current = null;
		updateAnswer((answer) => ({ ...endAnswer(answer, status), limit }));
	}

	const last = messages.at(-1);
	const streaming = last?.from === "assistant" && last.status === "streaming";

	return {
		messages,
		/** True while an answer streams. Hand it to `Chat.Root` and `PromptInput.Root`. */
		streaming,
		/** Sends a message and streams its answer. */
		send: ({ text, permission }: { text: string; permission: string }) => {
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
		 * Answers the last answer's approval request. An approval streams a new
		 * answer that makes the change; a denial changes nothing.
		 */
		decide: ({ approved, permission }: { approved: boolean; permission: string }) => {
			const current = messagesRef.current;
			const last = current.at(-1);
			if (
				last?.from !== "assistant" ||
				last.request?.type !== "approval" ||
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
		/** Streams a new answer in place of the last one. */
		retry: ({ permission }: { permission: string }) => {
			const current = messagesRef.current;
			const history = current.at(-1)?.from === "assistant" ? current.slice(0, -1) : current;
			if (expectsAnswer(history.at(-1))) {
				void stream(history, permission);
			}
		},
		/** Drops the answer in flight and every message, for a new conversation. */
		reset: () => {
			abortRef.current?.abort();
			abortRef.current = null;
			commit([]);
		},
	};
}
