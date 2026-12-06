import { afterEach, expect, test, vi } from "vitest";
import { type ChatAnswer, type ChatEvent, ChatLimitError, type ChatMessage } from "./chat";
import { mockRespond } from "./chat-mock";

afterEach(() => {
	vi.useRealTimers();
});

const lockDown = "Help me lock down my endpoint with Traffic Policy.";
const stableDomain = "Help me set up a stable domain for my app.";

/** Streams the mock's whole answer, with its waits skipped. Rethrows what the stream throws. */
async function collect(messages: ChatMessage[], permission: string): Promise<ChatEvent[]> {
	vi.useFakeTimers();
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

function ask(text: string): ChatMessage[] {
	return [{ id: "q", from: "user", text }];
}

/** The tool calls an answer starts, and the change request it ends with. */
function outline(events: ChatEvent[]) {
	return {
		tools: events.flatMap((event) => (event.type === "tool-start" ? [event.name] : [])),
		end: events.findLast((event) => event.type === "approval" || event.type === "blocked"),
	};
}

test.each([
	["read-only", lockDown, { type: "blocked" }],
	["ask", stableDomain, { type: "approval", risk: null }],
	["auto", lockDown, { type: "approval", risk: expect.any(String) }],
])("%s answers a change with %s", async (permission, question, end) => {
	expect(outline(await collect(ask(question), permission)).end).toMatchObject(end);
});

test("auto makes a safe change itself, with no request", async () => {
	expect(outline(await collect(ask(stableDomain), "auto"))).toEqual({
		tools: ["list_domains", "reserve_domain"],
		end: undefined,
	});
});

test("an approved change streams the write", async () => {
	const approved: ChatAnswer = {
		id: "a",
		from: "assistant",
		reasoning: "",
		reasoningSeconds: null,
		tools: [],
		text: "",
		request: { type: "approval", change: "Reserve", risk: null, decision: "approved" },
		status: "done",
		allowance: null,
		limit: null,
	};

	expect(outline(await collect([...ask(stableDomain), approved], "ask")).tools).toEqual([
		"reserve_domain",
	]);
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
