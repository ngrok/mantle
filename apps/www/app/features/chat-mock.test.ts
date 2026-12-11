import { afterEach, expect, test, vi } from "vitest";
import {
	type ChatAnswer,
	type ChatEvent,
	ChatLimitError,
	type ChatMessage,
	type ChatPermission,
} from "./chat";
import { mockRespond } from "./chat-mock";

afterEach(() => {
	vi.useRealTimers();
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
] as const)("%s answers a change with %s", async (permission, question, end) => {
	expect(outline(await collect(ask(question), permission)).end).toMatchObject(end);
});

test("auto makes a safe change itself, with no request", async () => {
	expect(outline(await collect(ask(stableDomain), "auto"))).toEqual({
		tools: ["list_domains", "reserve_domain"],
		end: undefined,
	});
});

/** The answer that asked for the change, approved. Each test passes its own `id`. */
function approved(id: string): ChatAnswer {
	return {
		id: "a",
		from: "assistant",
		reasoning: "",
		reasoningSeconds: null,
		thinking: false,
		tools: [],
		text: "",
		request: { type: "approval", id, change: "Reserve", risk: null, decision: "approved" },
		status: "done",
		limit: null,
	};
}

test("an approved change streams the write", async () => {
	expect(
		outline(await collect([...ask(stableDomain), approved("write-once")], "ask")).tools,
	).toEqual(["reserve_domain"]);
});

test("an approval the level no longer allows is blocked, not run", async () => {
	expect(
		outline(await collect([...ask(stableDomain), approved("now-read-only")], "read-only")),
	).toEqual({ tools: [], end: { type: "blocked", change: expect.any(String) } });
});

test("a retry after a dropped connection never runs an approved write twice", async () => {
	const history = [...ask(`${stableDomain} Then disconnect.`), approved("dropped")];
	await expect(collect(history, "ask")).rejects.toThrow("The connection to the model dropped.");

	expect(outline(await collect(history, "ask")).tools).toEqual([]);
});

test("the burst limit lifts for a retry a minute later", async () => {
	const history = ask("Show the burst limit");
	await expect(collect(history, "ask")).rejects.toBeInstanceOf(ChatLimitError);

	vi.setSystemTime(Date.now() + 61_000);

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
