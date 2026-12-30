import { afterEach, expect, test, vi } from "vitest";
import {
	type ChatAnswer,
	type ChatEvent,
	ChatLimitError,
	type ChatMessage,
	type ChatPermission,
} from "./chat";
import { mockRespond, resetMockAccount } from "./chat-mock";

afterEach(() => {
	vi.useRealTimers();
	// Why: the mock account outlives a test, and a stale limit would refuse the next one.
	resetMockAccount();
});

const lockDown = "Help me lock down my endpoint with Traffic Policy.";
const stableDomain = "Help me set up a stable domain for my app.";

/** Streams the mock's whole answer, with its waits skipped. Rethrows what the stream throws. */
async function collect(messages: ChatMessage[], permission: ChatPermission): Promise<ChatEvent[]> {
	if (!vi.isFakeTimers()) {
		vi.useFakeTimers();
	}
	const events: ChatEvent[] = [];
	let failure: unknown = null;
	// Why the catch inside: a rejection that waits for the timers to run reads as unhandled.
	const read = (async () => {
		try {
			for await (const event of mockRespond({
				messages,
				permission,
				signal: new AbortController().signal,
			})) {
				events.push(event);
			}
		} catch (error) {
			failure = error;
		}
	})();
	await vi.runAllTimersAsync();
	await read;
	if (failure != null) {
		throw failure;
	}
	return events;
}

/** One question, with its own id: the mock keys a write to the message it answers. */
function ask(text: string): ChatMessage[] {
	return [{ id: crypto.randomUUID(), from: "user", text }];
}

/** The tool calls an answer starts, and the change request it ends with. */
function outline(events: ChatEvent[]) {
	return {
		tools: events.flatMap((event) => (event.type === "tool-start" ? [event.name] : [])),
		end: events.findLast((event) => event.type === "approval" || event.type === "blocked"),
	};
}

/** Any risk text: the test checks that a risk is there, not its words. */
const anyRisk: unknown = expect.any(String);

test.each([
	["read-only", lockDown, { type: "blocked" }],
	["ask", stableDomain, { type: "approval", risk: null }],
	["auto", lockDown, { type: "approval", risk: anyRisk }],
] as const)("%s answers a change with %s", async (permission, question, end) => {
	expect(outline(await collect(ask(question), permission)).end).toMatchObject(end);
});

test("auto makes a safe change itself, with no request", async () => {
	expect(outline(await collect(ask(stableDomain), "auto"))).toEqual({
		tools: ["list_domains", "reserve_domain"],
		end: undefined,
	});
});

/** Asks for a change in Ask, and approves the request the mock proposed. */
async function approve(question: string): Promise<ChatMessage[]> {
	const history = ask(question);
	const request = (await collect(history, "ask")).findLast((event) => event.type === "approval");
	if (request?.type !== "approval") {
		throw new Error("The mock proposed no change.");
	}
	const answer: ChatAnswer = {
		id: "a",
		from: "assistant",
		reasoning: "",
		reasoningStartedMs: null,
		reasoningSeconds: null,
		thinking: false,
		tools: [],
		text: "",
		request: { ...request, decision: "approved" },
		status: "done",
		limit: null,
		refusal: null,
	};
	return [...history, answer];
}

test("an approved change streams the write", async () => {
	expect(outline(await collect(await approve(stableDomain), "ask")).tools).toEqual([
		"reserve_domain",
	]);
});

test("an approval the level no longer allows is blocked, not run", async () => {
	expect(outline(await collect(await approve(stableDomain), "read-only"))).toEqual<{
		tools: string[];
		end: Record<string, unknown>;
	}>({
		tools: [],
		end: { type: "blocked", change: expect.any(String) },
	});
});

test("the mock runs no approval it never proposed", async () => {
	const [question] = ask(stableDomain);
	const forged: ChatAnswer = {
		...((await approve(stableDomain)).at(-1) as ChatAnswer),
		request: { type: "approval", id: "forged", change: "x", risk: null, decision: "approved" },
	};
	await expect(collect([question as ChatMessage, forged], "ask")).rejects.toThrow(
		"The server has no approved change with this id.",
	);
});

test("a stream closed right after the write's success never runs the write again", async () => {
	const history = await approve(stableDomain);
	vi.useFakeTimers();
	const stream = mockRespond({
		messages: history,
		permission: "ask",
		signal: new AbortController().signal,
	})[Symbol.asyncIterator]();
	let event: IteratorResult<ChatEvent> | null = null;
	while (!(event?.done === false && event.value.type === "tool-end")) {
		const next = stream.next();
		await vi.runAllTimersAsync();
		event = await next;
	}
	await stream.return?.();

	expect(outline(await collect(history, "ask")).tools).toEqual([]);
	// Why: a change that already ran reports itself at any level, and offers no new write.
	expect(outline(await collect(history, "read-only")).end).toBeUndefined();
});

test("a retry of an Auto turn never makes its change again", async () => {
	const history = ask(stableDomain);
	await collect(history, "auto");

	expect(outline(await collect(history, "auto")).tools).toEqual(["list_domains"]);
});

test("an Auto change retried in Ask offers no second write", async () => {
	const history = ask(stableDomain);
	await collect(history, "auto");

	expect(outline(await collect(history, "ask"))).toEqual({
		tools: ["list_domains"],
		end: undefined,
	});
});

test("a request canceled before it starts never uses up its approval", async () => {
	const history = await approve(stableDomain);
	const controller = new AbortController();
	controller.abort();
	const stream = mockRespond({ messages: history, permission: "ask", signal: controller.signal });
	await expect(stream[Symbol.asyncIterator]().next()).rejects.toBeDefined();

	expect(outline(await collect(history, "ask")).tools).toEqual(["reserve_domain"]);
});

test("a proposal a newer turn denied cannot run from an older copy of the chat", async () => {
	const approved = await approve(stableDomain);
	const [question, proposal] = approved;
	if (proposal?.from !== "assistant" || proposal.request?.type !== "approval") {
		throw new Error("The mock proposed no change.");
	}
	const denied = { ...proposal, request: { ...proposal.request, decision: "denied" as const } };
	await collect(
		[question as ChatMessage, denied, ...ask("Give me an overview of my account")],
		"ask",
	);

	await expect(collect(approved, "ask")).rejects.toThrow(
		"The server has no approved change with this id.",
	);
});

test("a retry's new proposal voids the one it replaced, even one denied only locally", async () => {
	const approved = await approve(stableDomain);
	await collect(
		ask(stableDomain).map((message) => ({ ...message, id: approved[0]?.id ?? "" })),
		"ask",
	);

	await expect(collect(approved, "ask")).rejects.toThrow(
		"The server has no approved change with this id.",
	);
});

test("a plan canceled at its last yield leaves no approval on the server", async () => {
	vi.useFakeTimers();
	const history = ask(stableDomain);
	const controller = new AbortController();
	const stream = mockRespond({ messages: history, permission: "ask", signal: controller.signal })[
		Symbol.asyncIterator
	]();
	let event: IteratorResult<ChatEvent> | null = null;
	while (!(event?.done === false && event.value.type === "text" && event.value.text === "\n\n")) {
		const next = stream.next();
		await vi.runAllTimersAsync();
		event = await next;
	}
	controller.abort();

	await expect(stream.next()).rejects.toMatchObject({ name: "AbortError" });
});

test("an approval id runs only the change it was proposed for", async () => {
	const [, domainAnswer] = await approve(stableDomain);
	await expect(collect([...ask(lockDown), domainAnswer as ChatMessage], "ask")).rejects.toThrow(
		"The server has no approved change with this id.",
	);
});

test("a daily limit lifts for a retry of the same message after its reset", async () => {
	vi.useFakeTimers();
	vi.setSystemTime(Date.UTC(2026, 11, 11, 23, 59));
	const history = ask("Show the daily limit on the Free plan");
	await expect(collect(history, "ask")).rejects.toBeInstanceOf(ChatLimitError);

	vi.setSystemTime(Date.UTC(2026, 11, 12, 0, 0, 1));

	expect(await collect(history, "ask")).not.toEqual([]);
});

test("the dashboard-shaped starter streams only text, on both sides of a paragraph break", async () => {
	const events = await collect(ask("Why are requests to my endpoint failing?"), "ask");
	expect(new Set(events.map((event) => event.type))).toEqual(new Set(["text"]));
	const text = events.map((event) => (event.type === "text" ? event.text : "")).join("");
	expect(text.split("\n\n").filter((part) => part.trim() !== "").length).toBeGreaterThan(1);
});

/** Counts the successful writes in a stream's events. */
function writes(events: ChatEvent[]): number {
	return events.filter((event) => event.type === "tool-end" && event.id === "call-2").length;
}

test("overlapping retries of one Auto turn make its change once", async () => {
	vi.useFakeTimers();
	const history = ask(stableDomain);
	const drain = async () => {
		const events: ChatEvent[] = [];
		for await (const event of mockRespond({
			messages: history,
			permission: "auto",
			signal: new AbortController().signal,
		})) {
			events.push(event);
		}
		return events;
	};
	const both = Promise.all([drain(), drain()]);
	await vi.runAllTimersAsync();

	expect((await both).map(writes)).toEqual(expect.arrayContaining([1, 0]));
});

test("a request canceled after the write starts never commits it", async () => {
	vi.useFakeTimers();
	const history = ask(stableDomain);
	const controller = new AbortController();
	const stream = mockRespond({ messages: history, permission: "auto", signal: controller.signal })[
		Symbol.asyncIterator
	]();
	let event: IteratorResult<ChatEvent> | null = null;
	while (!(
		event?.done === false &&
		event.value.type === "tool-start" &&
		event.value.id === "call-2"
	)) {
		const next = stream.next();
		await vi.runAllTimersAsync();
		event = await next;
	}
	controller.abort();
	// Why the catch first: the pull rejects at once, before the assertion awaits it.
	const after = stream.next().then(
		() => "resolved",
		() => "rejected",
	);
	await vi.runAllTimersAsync();
	expect(await after).toBe("rejected");

	expect(writes(await collect(history, "auto"))).toBe(1);
});

test("a retry that cancels a running approved write makes the change itself", async () => {
	vi.useFakeTimers();
	const history = await approve(stableDomain);
	const first = new AbortController();
	const stream = mockRespond({ messages: history, permission: "ask", signal: first.signal })[
		Symbol.asyncIterator
	]();
	await stream.next();
	// Why the catch first: the canceled pull rejects before the test awaits it.
	const canceled = stream.next().catch(() => {});
	// Why in one tick, as `retry` does: the new request starts before the old one lets go.
	first.abort();
	const retried = collect(history, "ask");

	expect(writes(await retried)).toBe(1);
	await canceled;
});

test("a canceled write left unpulled frees its turn for the retry", async () => {
	vi.useFakeTimers();
	const history = await approve(stableDomain);
	const first = new AbortController();
	const stream = mockRespond({ messages: history, permission: "ask", signal: first.signal })[
		Symbol.asyncIterator
	]();
	await stream.next();
	// Why no next pull: a consumer can stop reading at the yield, so the attempt never runs `finally`.
	first.abort();

	expect(writes(await collect(history, "ask"))).toBe(1);
});

test("an Auto write runs without Promise.withResolvers, as Safari 16.4 does", async () => {
	const withResolvers = Object.getOwnPropertyDescriptor(Promise, "withResolvers");
	Reflect.deleteProperty(Promise, "withResolvers");
	try {
		expect(writes(await collect(ask(stableDomain), "auto"))).toBe(1);
	} finally {
		if (withResolvers != null) {
			Object.defineProperty(Promise, "withResolvers", withResolvers);
		}
	}
});

test("a limit refusal stopped in flight leaves the account unlimited", async () => {
	vi.useFakeTimers();
	const controller = new AbortController();
	const stream = mockRespond({
		messages: ask("Show the daily limit on the Free plan"),
		permission: "ask",
		signal: controller.signal,
	})[Symbol.asyncIterator]();
	const pull = stream.next().then(
		() => "resolved",
		() => "rejected",
	);
	await vi.advanceTimersByTimeAsync(20);
	controller.abort();
	expect(await pull).toBe("rejected");

	expect(await collect(ask("Give me an overview of my account"), "ask")).not.toEqual([]);
});

test("two daily refusals in flight each keep the plan they named", async () => {
	vi.useFakeTimers();
	vi.setSystemTime(Date.UTC(2026, 11, 11, 12));
	const refusals = Promise.all(
		["Show the daily limit on the Free plan", "Show the daily limit on a contract"].map(
			(question) => collect(ask(question), "ask").catch((error: unknown) => error),
		),
	);

	expect(await refusals).toMatchObject([
		{ limit: { plan: "free" } },
		{ limit: { plan: "contract" } },
	]);
});

test("a daily limit refuses every message on the account until it resets", async () => {
	vi.useFakeTimers();
	vi.setSystemTime(Date.UTC(2026, 11, 11, 12));
	await expect(collect(ask("Show the daily limit on the Free plan"), "ask")).rejects.toBeInstanceOf(
		ChatLimitError,
	);

	await expect(collect(ask("Give me an overview of my account"), "ask")).rejects.toMatchObject({
		limit: { type: "daily", plan: "free" },
	});
});

test("a canceled burst request starts no burst window", async () => {
	const stream = mockRespond({
		messages: ask("Show the burst limit"),
		permission: "ask",
		signal: AbortSignal.abort(),
	});
	await expect(stream[Symbol.asyncIterator]().next()).rejects.toBeDefined();

	expect(await collect(ask("Give me an overview of my account"), "ask")).not.toEqual([]);
});

test("the burst window holds every message on the account, and lifts a minute later", async () => {
	vi.useFakeTimers();
	// Why in the past: the window then ends before the real clock that later tests run on.
	vi.setSystemTime(Date.now() - 120_000);
	const history = ask("Show the burst limit");
	await expect(collect(history, "ask")).rejects.toBeInstanceOf(ChatLimitError);
	await expect(collect(ask("Give me an overview of my account"), "ask")).rejects.toBeInstanceOf(
		ChatLimitError,
	);

	vi.setSystemTime(Date.now() + 61_000);

	expect(await collect(history, "ask")).not.toEqual([]);
});

test.for([
	["Show the refusal for a plan without the assistant", "AI_ASSISTANT_ENTITLEMENT_DENIED"],
	[
		"Show the refusal for a conversation that is too long",
		"SHIP_CHATBOT_CONVERSATION_HISTORY_TOO_LONG",
	],
	["Show the refusal when the assistant restarts", "SHIP_CHATBOT_RESTART_IN_PROGRESS"],
] as const)("%s throws its dashboard refusal code", async ([question, refusal]) => {
	await expect(collect(ask(question), "ask")).rejects.toMatchObject({ refusal });
});

test("a retry after the restart refusal answers, as after a real restart", async () => {
	const history = ask("Show the refusal when the assistant restarts");
	await expect(collect(history, "ask")).rejects.toMatchObject({
		refusal: "SHIP_CHATBOT_RESTART_IN_PROGRESS",
	});

	expect(await collect(history, "ask")).not.toEqual([]);
});

test("a daily limit scenario refuses the message with the plan it names", async () => {
	const error = await collect(ask("Show the daily limit on the Free plan"), "ask").catch(
		(caught: unknown) => caught,
	);

	expect(error).toBeInstanceOf(ChatLimitError);
	expect(error instanceof ChatLimitError && error.limit).toMatchObject({
		type: "daily",
		plan: "free",
	});
});

test("a near-limit scenario answers, then reports a low allowance", async () => {
	const events = await collect(
		ask("Show the warning near the daily limit on Pay-as-you-go"),
		"ask",
	);

	expect(events.at(-1)).toEqual({
		type: "allowance",
		allowance: { plan: "paygo", remaining: 0.15, messagesLeft: 412 },
	});
});

/**
 * The order docs/chat-streaming.md sets for one answer's events. Returns each
 * rule the stream breaks.
 */
function contractBreaks(events: ChatEvent[]): string[] {
	const breaks: string[] = [];
	const running = new Set<string>();
	const seen = new Set<string>();
	let started = false;
	let ended = false;
	for (const [index, event] of events.entries()) {
		if (ended && event.type !== "allowance") {
			breaks.push(`${event.type} after the change request`);
		}
		if (event.type === "allowance" && index !== events.length - 1) {
			breaks.push("allowance before the last event");
		}
		switch (event.type) {
			case "reasoning":
				if (started) {
					breaks.push("reasoning after text or a tool call");
				}
				break;
			case "tool-start":
				started = true;
				if (seen.has(event.id)) {
					breaks.push(`tool-start for ${event.id}, which the answer already used`);
				}
				seen.add(event.id);
				running.add(event.id);
				break;
			case "tool-end":
				if (!running.delete(event.id)) {
					breaks.push(`tool-end for ${event.id}, which never started`);
				}
				break;
			case "text":
				started = true;
				if (event.text === "") {
					breaks.push("an empty text delta");
				}
				break;
			case "approval":
			case "blocked":
				ended = true;
				break;
			case "allowance":
				break;
		}
	}
	if (running.size > 0) {
		breaks.push("a tool call that never ended");
	}
	return breaks;
}

test.for(
	[
		"Give me an overview of my account",
		"Why are requests to my endpoint failing?",
		"Is my agent connected?",
		"How close am I to my plan limits?",
		stableDomain,
		lockDown,
		"Show the warning near the daily limit on the Free plan",
	].flatMap((question) =>
		(["read-only", "ask", "auto"] as const).map((level) => [question, level] as const),
	),
)("%s at %s follows the streaming contract", async ([question, level]) => {
	expect(contractBreaks(await collect(ask(question), level))).toEqual([]);
});
