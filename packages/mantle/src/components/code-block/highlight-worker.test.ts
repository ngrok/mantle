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

	/** A JSON array of `lineCount` lines: `[`, then numbers, then `]`. */
	const arrayOf = (lineCount: number) =>
		["[", ...Array.from({ length: lineCount - 2 }, (_, index) => `${index},`), "]"].join("\n");

	const highlight = (request: Omit<Extract<HighlightRequest, { type: "highlight" }>, "type">) => {
		onMessage?.(new MessageEvent("message", { data: { type: "highlight", ...request } }));
	};

	test("replies with the first screen of a long block, with no folds, before the whole block", async () => {
		highlight({ id: 1, keep: 0, code: arrayOf(129), grammar: "json", foldLanguage: "json" });
		await vi.waitFor(() => expect(replies).toHaveLength(2));
		const [first, last] = replies;
		expect(first).toMatchObject({ type: "lines", partial: true, start: 0, lineCount: 64 });
		expect(first?.type === "lines" && first.foldableRanges).toBeUndefined();
		// Why HTML for the last line too: the first screen ends at a line break, so its last line is finished.
		const lastOfScreen = first?.type === "lines" ? first.lines[63] : undefined;
		expect(lastOfScreen != null && "html" in lastOfScreen && lastOfScreen.text).toBe("62,");
		expect(last).toMatchObject({ type: "lines", start: 64, lineCount: 129 });
		expect(last).not.toHaveProperty("partial");
		expect(last?.type === "lines" && last.foldableRanges).toContainEqual(
			expect.objectContaining({ startLine: 1, endLine: 129 }),
		);
	});

	test("a line that a line break finishes comes again as HTML, and the line that grows as tokens", async () => {
		highlight({ id: 1, keep: 0, code: "[", grammar: "json" });
		highlight({ id: 1, keep: 1, code: "\n1", grammar: "json" });
		highlight({ id: 1, keep: 3, code: "\n]", grammar: "json" });
		await vi.waitFor(() => expect(replies).toHaveLength(3));
		const last = replies[2];
		expect(last).toMatchObject({ type: "lines", start: 1, lineCount: 3 });
		const [finished, grows] = last?.type === "lines" ? last.lines : [];
		expect(finished != null && "html" in finished && finished.text).toBe("1");
		expect(Array.isArray(grows)).toBe(true);
	});

	test("replies once for a block of up to two screens, and once for each later update", async () => {
		const code = arrayOf(128);
		highlight({ id: 1, keep: 0, code, grammar: "json" });
		await vi.waitFor(() => expect(replies).toHaveLength(1));
		expect(replies[0]).toMatchObject({ type: "lines", start: 0, lineCount: 128 });

		highlight({ id: 1, keep: code.length, code: "\n[\n1\n]", grammar: "json" });
		await vi.waitFor(() => expect(replies).toHaveLength(2));
		// Why from line 127: the update finishes the old last line, which the first reply left growing.
		expect(replies[1]).toMatchObject({ type: "lines", start: 127, lineCount: 131 });
		expect(replies.some((reply) => reply.type === "lines" && reply.partial)).toBe(false);
	});
});
