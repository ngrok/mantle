import { beforeEach, describe, expect, test, vi } from "vitest";
import { loadGrammar } from "./grammars.js";
import type { HighlightRequest, HighlightResponse } from "./highlight-protocol.js";

describe("highlight worker", () => {
	let onMessage: ((event: MessageEvent<HighlightRequest>) => void) | undefined;
	let replies: HighlightResponse[];

	beforeEach(async () => {
		replies = [];
		vi.resetModules();
		vi.stubGlobal("addEventListener", (_type: string, listener: typeof onMessage) => {
			onMessage = listener;
		});
		vi.stubGlobal("postMessage", (response: HighlightResponse) => replies.push(response));
		await import("./highlight-worker.js");
		onMessage?.(
			new MessageEvent("message", {
				data: { type: "grammar", grammar: "json", registrations: await loadGrammar("json") },
			}),
		);
	});

	const highlight = (id: number, lineCount: number) => {
		const code = Array.from({ length: lineCount }, (_, index) => `${index},`).join("\n");
		onMessage?.(
			new MessageEvent("message", {
				data: { type: "highlight", id, keep: 0, code, grammar: "json" },
			}),
		);
	};

	test("replies with the first screen of a long block before the whole block", async () => {
		highlight(1, 121);
		await vi.waitFor(() => expect(replies).toHaveLength(2));
		const [first, last] = replies;
		expect(first).toMatchObject({ type: "lines", partial: true, start: 0, lineCount: 60 });
		expect(last).toMatchObject({ type: "lines", start: 60, lineCount: 121 });
		expect(last).not.toHaveProperty("partial");
		expect(first?.type === "lines" && first.lines[59]?.map((token) => token.content).join("")).toBe(
			"59,",
		);
	});

	test("replies once for a block of up to two screens", async () => {
		highlight(1, 120);
		// Why a second block: the worker replies in request order, so its reply marks the end of the first.
		highlight(2, 1);
		await vi.waitFor(() => expect(replies.map((reply) => reply.id)).toContain(2));
		expect(replies.map((reply) => reply.id)).toEqual([1, 2]);
		expect(replies[0]).toMatchObject({ type: "lines", start: 0, lineCount: 120 });
		expect(replies[0]).not.toHaveProperty("partial");
	});
});
