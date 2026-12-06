import { afterEach, expect, test, vi } from "vitest";
import type { ChatAnswer, ChatEvent, ChatMessage } from "./chat";
import { mockRespond } from "./chat-mock";

afterEach(() => {
	vi.useRealTimers();
});

const lockDown = "Help me lock down my endpoint with Traffic Policy.";
const stableDomain = "Help me set up a stable domain for my app.";

/** Streams the mock's whole answer, with its waits skipped. */
async function collect(messages: ChatMessage[], permission: string): Promise<ChatEvent[]> {
	vi.useFakeTimers();
	const events: ChatEvent[] = [];
	const read = (async () => {
		for await (const event of mockRespond({
			messages,
			permission,
			signal: new AbortController().signal,
		})) {
			events.push(event);
		}
	})();
	await vi.runAllTimersAsync();
	await read;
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
		resetsAt: null,
	};

	expect(outline(await collect([...ask(stableDomain), approved], "ask")).tools).toEqual([
		"reserve_domain",
	]);
});
