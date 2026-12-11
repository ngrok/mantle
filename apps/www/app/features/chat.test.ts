// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
	type ChatAnswer,
	type ChatEvent,
	ChatLimitError,
	ChatRefusalError,
	type Respond,
	applyChatEvent,
	isChatRefusal,
	useChat,
} from "./chat";

/** A stream that waits until its request aborts, so each answer stays in flight. */
const respond: Respond = async function* ({ signal }) {
	await new Promise((_, reject) => {
		signal.addEventListener("abort", () => reject(signal.reason));
	});
	yield { type: "text", text: "never" };
};

/**
 * A stream the test drives: `push` sends an event, `end` closes the stream,
 * and `fail` makes it throw. Each call to `respond` starts a new stream.
 * A step resolves when the stream asks for its next event or closes, so the
 * hook has read the event by then.
 */
function controlledStream() {
	let next: ((result: IteratorResult<ChatEvent> | Error) => void) | null = null;
	let settled: (() => void) | null = null;
	const pending: (IteratorResult<ChatEvent> | Error)[] = [];
	const notify = () => {
		settled?.();
		settled = null;
	};
	const respond: Respond = async function* () {
		try {
			while (true) {
				const result =
					pending.shift() ??
					(await new Promise<IteratorResult<ChatEvent> | Error>((resolve) => {
						next = resolve;
						notify();
					}));
				if (result instanceof Error) {
					throw result;
				}
				if (result.done === true) {
					return;
				}
				yield result.value;
			}
		} finally {
			notify();
		}
	};
	const step = (result: IteratorResult<ChatEvent> | Error) =>
		act(async () => {
			const done = new Promise<void>((resolve) => {
				settled = resolve;
			});
			if (next == null) {
				pending.push(result);
			} else {
				const resolve = next;
				next = null;
				resolve(result);
			}
			await done;
		});
	return {
		respond,
		push: (event: ChatEvent) => step({ done: false, value: event }),
		end: () => step({ done: true, value: undefined }),
		fail: () => step(new Error("network")),
	};
}

const emptyAnswer: ChatAnswer = {
	id: "a",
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

test("a tool end with no start leaves the reasoning clock running", () => {
	const reasoned = applyChatEvent(emptyAnswer, { type: "reasoning", text: "Think" }, 100);
	const unmatched = applyChatEvent(reasoned, { type: "tool-end", id: "ghost", result: null }, 2100);
	const answered = applyChatEvent(unmatched, { type: "text", text: "Hi" }, 7100);

	expect(unmatched).toBe(reasoned);
	expect(answered.reasoningSeconds).toBe(7);
});

/** Sends a message and ends its answer with an approval request. */
async function askForApproval(
	stream: ReturnType<typeof controlledStream>,
	respond: Respond = stream.respond,
) {
	const hook = renderHook(() => useChat({ respond }));
	act(() => hook.result.current.send({ text: "change it", permission: "ask" }));
	await stream.push({ type: "approval", id: "r1", change: "Reserve a domain", risk: null });
	await stream.end();
	await waitFor(() => expect(hook.result.current.streaming).toBe(false));
	return hook.result;
}

function lastAnswer(messages: ReturnType<typeof useChat>["messages"]) {
	const last = messages.at(-1);
	if (last?.from !== "assistant") {
		throw new Error("The last message is not an answer.");
	}
	return last;
}

test("reasoning ends at the first other event, and its length rounds to whole seconds", () => {
	const reasoned = applyChatEvent(emptyAnswer, { type: "reasoning", text: "Think" }, 100);
	const stillReasoning = applyChatEvent(reasoned, { type: "reasoning", text: "ing" }, 900);
	expect(stillReasoning).toMatchObject({ reasoning: "Thinking", reasoningSeconds: null });

	const answered = applyChatEvent(stillReasoning, { type: "text", text: "Hi" }, 2600);
	expect(answered).toMatchObject({ reasoningSeconds: 3, text: "Hi" });
	// A later event keeps the first length.
	expect(applyChatEvent(answered, { type: "text", text: "!" }, 9000)).toMatchObject({
		reasoningSeconds: 3,
		text: "Hi!",
	});
	// An answer with no reasoning never gets a length.
	expect(
		applyChatEvent(emptyAnswer, { type: "text", text: "Hi" }, 5000).reasoningSeconds,
	).toBeNull();
});

test("reasoning after text and a tool call makes the answer think again", () => {
	const events: ChatEvent[] = [
		{ type: "text", text: "Let me check." },
		{ type: "tool-start", id: "1", name: "lookup", args: {} },
		{ type: "tool-end", id: "1", result: null },
		{ type: "reasoning", text: "The result says" },
	];
	const answer = events.reduce((current, event) => applyChatEvent(current, event, 0), emptyAnswer);
	expect(answer.thinking).toBe(true);
	expect(applyChatEvent(answer, { type: "text", text: " Done." }, 0).thinking).toBe(false);
});

test("a tool end updates only its own call, and marks a failure", () => {
	let answer = applyChatEvent(emptyAnswer, { type: "tool-start", id: "1", name: "a", args: {} }, 0);
	answer = applyChatEvent(answer, { type: "tool-start", id: "2", name: "b", args: {} }, 0);
	answer = applyChatEvent(answer, { type: "tool-end", id: "2", result: "x", failed: true }, 0);
	expect(answer.tools.map((tool) => [tool.id, tool.status, tool.result])).toEqual([
		["1", "running", null],
		["2", "failed", "x"],
	]);
});

test("an approval event ends the answer with a pending request", () => {
	const answer = applyChatEvent(
		emptyAnswer,
		{ type: "approval", id: "r1", change: "Reserve a domain", risk: "Live traffic" },
		0,
	);
	expect(answer.request).toEqual({
		type: "approval",
		id: "r1",
		change: "Reserve a domain",
		risk: "Live traffic",
		decision: "pending",
	});
});

test("a blocked event ends the answer with the change it could not make", () => {
	const answer = applyChatEvent(emptyAnswer, { type: "blocked", change: "Reserve a domain" }, 0);
	expect(answer.request).toEqual({ type: "blocked", change: "Reserve a domain" });
});

test("the account's allowance outlives the conversation that reported it", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));
	const allowance = { plan: "free", remaining: 0.1, messagesLeft: 2 } as const;

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "allowance", allowance });
	await stream.end();
	act(() => result.current.reset());

	expect(result.current.allowance).toEqual(allowance);
});

test("the daily limit outlives a new conversation and lifts at its reset time", async () => {
	// Why a controlled clock: a slow worker could pass a wall-clock reset before the first check.
	vi.useFakeTimers({ shouldAdvanceTime: true });
	const resetsAt = new Date(Date.now() + 60_000);
	const limited: Respond = async function* () {
		yield* [];
		throw new ChatLimitError({ type: "daily", plan: "free", resetsAt });
	};
	const { result } = renderHook(() => useChat({ respond: limited }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await waitFor(() => expect(result.current.dailyLimit).toMatchObject({ resetsAt }));
	act(() => result.current.reset());
	expect(result.current.dailyLimit).not.toBeNull();

	act(() => {
		vi.advanceTimersByTime(60_000);
	});
	expect(result.current.dailyLimit).toBeNull();
});

test("an approval streams a new answer that follows the approved one", async () => {
	const stream = controlledStream();
	const result = await askForApproval(stream);

	act(() => result.current.decide({ id: "r1", approved: true, permission: "auto" }));
	await stream.push({ type: "text", text: "Done." });
	await stream.end();

	await waitFor(() =>
		expect(
			result.current.messages.map((message) =>
				message.from === "user" ? message.text : [message.text, message.request],
			),
		).toEqual([
			"change it",
			[
				"",
				{
					type: "approval",
					id: "r1",
					change: "Reserve a domain",
					risk: null,
					decision: "approved",
				},
			],
			["Done.", null],
		]),
	);
});

test("a denial marks the request denied and streams nothing", async () => {
	const stream = controlledStream();
	const spy = vi.fn<Respond>(stream.respond);
	const result = await askForApproval(stream, spy);

	act(() => result.current.decide({ id: "r1", approved: false, permission: "ask" }));

	expect(spy).toHaveBeenCalledTimes(1);
	expect(lastAnswer(result.current.messages).request).toMatchObject({ decision: "denied" });
});

test("a new message denies the approval the person did not give", async () => {
	const result = await askForApproval(controlledStream());

	act(() => result.current.send({ text: "never mind", permission: "ask" }));

	const [, skipped] = result.current.messages;
	expect(skipped?.from === "assistant" && skipped.request).toMatchObject({ decision: "denied" });
});

test("a new message mid-stream stops the answer and denies its approval, which no button can decide later", async () => {
	const stream = controlledStream();
	const spy = vi.fn<Respond>(stream.respond);
	const { result } = renderHook(() => useChat({ respond: spy }));
	act(() => result.current.send({ text: "change it", permission: "ask" }));
	await stream.push({ type: "approval", id: "r1", change: "Reserve a domain", risk: null });

	// Why before the end: the decision waits for the turn to end, as the server reads it in a new request.
	act(() => result.current.decide({ id: "r1", approved: true, permission: "ask" }));
	act(() => result.current.send({ text: "never mind", permission: "ask" }));
	act(() => result.current.decide({ id: "r1", approved: true, permission: "ask" }));

	const [, first] = result.current.messages;
	expect(first?.from === "assistant" && [first.status, first.request]).toEqual([
		"stopped",
		expect.objectContaining({ decision: "denied" }),
	]);
	expect(spy).toHaveBeenCalledTimes(2);
});

test("retry after an approval asks again with the same approval", async () => {
	const stream = controlledStream();
	const result = await askForApproval(stream);
	act(() => result.current.decide({ id: "r1", approved: true, permission: "ask" }));
	await stream.fail();
	await waitFor(() => expect(result.current.streaming).toBe(false));

	act(() => result.current.retry({ permission: "ask" }));
	await stream.push({ type: "text", text: "Done." });
	await stream.end();

	await waitFor(() =>
		expect(result.current.messages.map((message) => message.from)).toEqual([
			"user",
			"assistant",
			"assistant",
		]),
	);
	expect(lastAnswer(result.current.messages)).toMatchObject({ text: "Done.", status: "done" });
});

test("an answer with no text and no request ends as failed", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.end();

	await waitFor(() => expect(lastAnswer(result.current.messages).status).toBe("failed"));
});

test("an answer that ends on reasoning ends as done and sums up its reasoning", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "reasoning", text: "" });
	expect(lastAnswer(result.current.messages).thinking).toBe(false);
	await stream.push({ type: "reasoning", text: "Checking" });
	await stream.end();

	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({
			status: "done",
			reasoningSeconds: 1,
		}),
	);
});

test("a replaced stream's late daily limit changes nothing", async () => {
	let reject: (error: Error) => void = () => {};
	let calls = 0;
	const respond: Respond = async function* () {
		calls += 1;
		if (calls === 1) {
			await new Promise((_, fail) => {
				reject = fail;
			});
		}
		yield { type: "text", text: "OK" };
	};
	const { result } = renderHook(() => useChat({ respond }));
	act(() => result.current.send({ text: "first", permission: "ask" }));
	act(() => result.current.send({ text: "second", permission: "ask" }));
	await waitFor(() => expect(result.current.streaming).toBe(false));

	await act(async () => {
		reject(
			new ChatLimitError({ type: "daily", plan: "free", resetsAt: new Date(Date.now() + 60_000) }),
		);
	});

	expect(result.current.dailyLimit).toBeNull();
});

test("retry after a change blocked at its approval asks for the decision again", async () => {
	const stream = controlledStream();
	const spy = vi.fn<Respond>(stream.respond);
	const result = await askForApproval(stream, spy);
	act(() => result.current.decide({ id: "r1", approved: true, permission: "read-only" }));
	await stream.push({ type: "blocked", change: "Reserve a domain" });
	await stream.end();
	await waitFor(() => expect(result.current.streaming).toBe(false));

	const calls = spy.mock.calls.length;

	act(() => result.current.retry({ permission: "ask" }));

	expect(spy.mock.calls.length).toBe(calls);
	expect(result.current.messages.map((message) => message.from)).toEqual(["user", "assistant"]);
	expect(lastAnswer(result.current.messages).request).toMatchObject({
		id: "r1",
		decision: "pending",
	});
});

test("a retry of a blocked change cancels its stream, so a late error leaves the approval", async () => {
	const stream = controlledStream();
	const result = await askForApproval(stream);
	act(() => result.current.decide({ id: "r1", approved: true, permission: "read-only" }));
	await stream.push({ type: "blocked", change: "Reserve a domain" });

	act(() => result.current.retry({ permission: "ask" }));
	await stream.fail();

	expect(lastAnswer(result.current.messages)).toMatchObject({
		status: "done",
		request: { id: "r1", decision: "pending" },
	});
});

test("a refusal ends the answer as failed and keeps its code; other failures keep none", async () => {
	const refuse: Respond = async function* ({ messages }) {
		yield { type: "text", text: "Part" };
		throw messages.length === 1
			? new ChatRefusalError("SHIP_CHATBOT_RESTART_IN_PROGRESS")
			: new Error("network");
	};
	const { result } = renderHook(() => useChat({ respond: refuse }));
	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({
			status: "failed",
			refusal: "SHIP_CHATBOT_RESTART_IN_PROGRESS",
		}),
	);

	act(() => result.current.send({ text: "again", permission: "ask" }));
	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({ status: "failed", refusal: null }),
	);
});

test("only a code the view has a notice for counts as a refusal", () => {
	expect(isChatRefusal("SHIP_CHATBOT_RESTART_IN_PROGRESS")).toBe(true);
	expect(isChatRefusal("ERR_NGROK_8012")).toBe(false);
	expect(isChatRefusal(null)).toBe(false);
});

test("a paragraph break alone ends as failed", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));
	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "\n\n" });
	await stream.end();

	await waitFor(() => expect(lastAnswer(result.current.messages).status).toBe("failed"));
});

test("an approval in a turn that then failed cannot be decided", async () => {
	const stream = controlledStream();
	const spy = vi.fn<Respond>(stream.respond);
	const { result } = renderHook(() => useChat({ respond: spy }));
	act(() => result.current.send({ text: "change it", permission: "ask" }));
	await stream.push({ type: "approval", id: "r1", change: "Reserve a domain", risk: null });
	await stream.fail();
	await waitFor(() => expect(result.current.streaming).toBe(false));

	act(() => result.current.decide({ id: "r1", approved: true, permission: "ask" }));

	expect(spy).toHaveBeenCalledTimes(1);
});

afterEach(() => {
	vi.useRealTimers();
});

test("a turn a limit refused late keeps no half answer, work, or change card", async () => {
	const limited: Respond = async function* () {
		yield { type: "reasoning", text: "checking balances" };
		yield { type: "tool-start", id: "lookup", name: "get_usage", args: {} };
		yield { type: "tool-end", id: "lookup", result: { balance: 99 } };
		yield { type: "text", text: "partial plan" };
		yield { type: "blocked", change: "Reserve a domain" };
		throw new ChatLimitError({
			type: "daily",
			plan: "free",
			resetsAt: new Date(Date.now() + 60_000),
		});
	};
	const { result } = renderHook(() => useChat({ respond: limited }));
	act(() => result.current.send({ text: "hi", permission: "ask" }));

	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({
			status: "limited",
			reasoning: "",
			tools: [],
			text: "",
			request: null,
		}),
	);
});

test("an answer streams its events and ends as done", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "Hel" });
	await stream.push({ type: "text", text: "lo" });
	expect(result.current.streaming).toBe(true);
	expect(lastAnswer(result.current.messages).text).toBe("Hello");

	await stream.end();
	await waitFor(() => expect(result.current.streaming).toBe(false));
	expect(lastAnswer(result.current.messages)).toMatchObject({ text: "Hello", status: "done" });
});

test("a stream that throws ends as failed, keeps its text, and interrupts a running tool", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "Partial" });
	await stream.push({ type: "tool-start", id: "1", name: "lookup", args: {} });
	await stream.fail();

	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({
			text: "Partial",
			status: "failed",
			tools: [{ id: "1", status: "interrupted" }],
		}),
	);
});

test("a stream that throws ChatLimitError ends as limited, not failed, and keeps the limit", async () => {
	const limited: Respond = async function* () {
		yield* [];
		throw new ChatLimitError({
			type: "daily",
			plan: "paygo",
			resetsAt: new Date(Date.UTC(2026, 11, 7)),
		});
	};
	const { result } = renderHook(() => useChat({ respond: limited }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));

	await waitFor(() =>
		expect(lastAnswer(result.current.messages)).toMatchObject({
			status: "limited",
			limit: { type: "daily", plan: "paygo", resetsAt: new Date(Date.UTC(2026, 11, 7)) },
		}),
	);
});

test("stop keeps the text so far and ignores events that arrive later", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "Before" });
	await stream.push({ type: "tool-start", id: "1", name: "lookup", args: {} });
	act(() => result.current.stop());
	// Why no `end`: the stop already closed the stream, so this event is the last it reads.
	await stream.push({ type: "text", text: " after" });

	expect(lastAnswer(result.current.messages)).toMatchObject({
		text: "Before",
		status: "stopped",
		tools: [{ id: "1", status: "interrupted" }],
	});
});

test("reset clears the conversation and ignores events from the dropped answer", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "Before" });
	act(() => result.current.reset());
	await stream.push({ type: "text", text: " after" });

	expect(result.current.messages).toEqual([]);
	expect(result.current.streaming).toBe(false);
});

test("retry replaces the last answer and keeps the question", async () => {
	const stream = controlledStream();
	const { result } = renderHook(() => useChat({ respond: stream.respond }));

	act(() => result.current.send({ text: "hi", permission: "ask" }));
	await stream.push({ type: "text", text: "Wrong" });
	await stream.fail();
	await waitFor(() => expect(result.current.streaming).toBe(false));
	act(() => result.current.retry({ permission: "ask" }));
	await stream.push({ type: "text", text: "Right" });
	await stream.end();

	await waitFor(() =>
		expect(
			result.current.messages.map((message) =>
				message.from === "user" ? message.text : [message.text, message.status],
			),
		).toEqual(["hi", ["Right", "done"]]),
	);
});

test("send and retry hand the picked permission level to respond", () => {
	const spy = vi.fn<Respond>(respond);
	const { result } = renderHook(() => useChat({ respond: spy }));

	act(() => result.current.send({ text: "hi", permission: "read-only" }));
	act(() => result.current.retry({ permission: "auto" }));

	expect(spy.mock.calls.map(([request]) => request.permission)).toEqual(["read-only", "auto"]);
});

test("two sends before a render keep both turns, and the first answer ends as stopped", () => {
	const { result } = renderHook(() => useChat({ respond }));

	act(() => {
		result.current.send({ text: "first", permission: "ask" });
		result.current.send({ text: "second", permission: "ask" });
	});

	expect(
		result.current.messages.map((message) =>
			message.from === "user" ? message.text : message.status,
		),
	).toEqual(["first", "stopped", "second", "streaming"]);
});
