import { beforeEach, describe, expect, test, vi } from "vitest";
import type { HighlightRequest, HighlightResponse } from "./highlight-protocol.js";
import type { HtmlLineResult, ResultLine } from "./line-html.js";

/** A worker that records each request and replies only when a test tells it to. */
class FakeWorker extends EventTarget {
	static instances: FakeWorker[] = [];
	requests: HighlightRequest[] = [];
	terminated = false;

	constructor() {
		super();
		FakeWorker.instances.push(this);
	}

	postMessage(request: HighlightRequest) {
		this.requests.push(request);
	}

	terminate() {
		this.terminated = true;
	}

	highlights() {
		return this.requests.filter((request) => request.type === "highlight");
	}

	reply(response: HighlightResponse) {
		this.dispatchEvent(new MessageEvent("message", { data: response }));
	}
}

function linesOf(code: string): HtmlLineResult {
	const lines = code.split("\n").map((content) => [{ content }]);
	return { start: 0, lines, lineCount: lines.length };
}

/** The text of a result line, as tokens or as HTML. */
function textOfLine(line: ResultLine): string {
	return "html" in line ? line.text : line.map((token) => token.content).join("");
}

function textOf(result: HtmlLineResult | undefined): string[] | undefined {
	return result?.lines.map(textOfLine);
}

describe("highlight client", () => {
	beforeEach(() => {
		FakeWorker.instances = [];
		vi.resetModules();
		vi.stubGlobal("Worker", FakeWorker);
	});

	test("sends only the newest code while a request is in flight, and drops a reply after dispose", async () => {
		const { createStreamId, dispose, openStream, send } = await import("./highlight-client.js");
		const results: HtmlLineResult[] = [];
		const id = createStreamId();
		openStream(id, "json", (result) => results.push(result));
		send(id, "{");
		const worker = FakeWorker.instances[0];
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(1));
		send(id, "{\n");
		send(id, '{\n  "a": 1');
		expect(worker?.highlights()).toHaveLength(1);

		const first = worker?.highlights()[0];
		worker?.reply({
			type: "lines",
			id: first?.type === "highlight" ? first.id : -1,
			...linesOf("{"),
		});
		expect(results.map(textOf)).toEqual([["{"]]);
		await vi.waitFor(() =>
			expect(worker?.highlights().map((request) => request.code)).toEqual(["{", '\n  "a": 1']),
		);

		dispose(id);
		const second = worker?.highlights()[1];
		worker?.reply({
			type: "lines",
			id: second?.type === "highlight" ? second.id : -1,
			...linesOf('{\n  "a": 1'),
		});
		expect(results).toHaveLength(1);
	});

	test("sends only the text that a block adds, and the whole code after an edit", async () => {
		const { createStreamId, openStream, send } = await import("./highlight-client.js");
		const id = createStreamId();
		openStream(id, "json", () => {});
		send(id, "[1");
		const worker = FakeWorker.instances[0];
		const replyTo = (index: number, code: string) => {
			const request = worker?.highlights()[index];
			worker?.reply({
				type: "lines",
				id: request?.type === "highlight" ? request.id : -1,
				...linesOf(code),
			});
		};
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(1));
		replyTo(0, "[1");
		send(id, "[1, 2");
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(2));
		replyTo(1, "[1, 2");
		send(id, "[3]");
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(3));

		// The worker reads each request's code as `keep` characters of the last one, then `code`.
		let code = "";
		const codes = worker?.highlights().map((request) => {
			code = request.type === "highlight" ? code.slice(0, request.keep) + request.code : code;
			return code;
		});
		expect(codes).toEqual(["[1", "[1, 2", "[3]"]);
		expect(
			worker?.highlights().map((request) => request.type === "highlight" && request.code),
		).toEqual(["[1", ", 2", "[3]"]);
	});

	test("shows a partial reply, and sends the queued code only after the full reply", async () => {
		const { createStreamId, openStream, send } = await import("./highlight-client.js");
		const results: HtmlLineResult[] = [];
		const codes: string[] = [];
		const id = createStreamId();
		openStream(id, "json", (result, code) => {
			results.push(result);
			codes.push(code);
		});
		send(id, "[\n1");
		const worker = FakeWorker.instances[0];
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(1));
		send(id, "[\n1]");
		const request = worker?.highlights()[0];
		const key = request?.type === "highlight" ? request.id : -1;

		worker?.reply({ type: "lines", id: key, partial: true, ...linesOf("[") });
		expect(results.map(textOf)).toEqual([["["]]);
		// If the partial reply ended the request, the queued code would be in flight for the full reply.
		worker?.reply({ type: "lines", id: key, start: 1, lines: [[{ content: "1" }]], lineCount: 2 });
		expect(results.map(textOf)).toEqual([["["], ["1"]]);
		expect(codes).toEqual(["[\n1", "[\n1"]);
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(2));
	});

	test("drops a reply for the old grammar after a block changes its grammar", async () => {
		const { createStreamId, openStream, send } = await import("./highlight-client.js");
		const results: HtmlLineResult[] = [];
		const id = createStreamId();
		openStream(id, "json", (result) => results.push(result));
		send(id, "{}");
		const worker = FakeWorker.instances[0];
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(1));
		const old = worker?.highlights()[0];

		openStream(id, "yaml", (result) => results.push(result));
		worker?.reply({ type: "lines", id: old?.type === "highlight" ? old.id : -1, ...linesOf("{}") });
		expect(results).toEqual([]);
	});

	test("highlights on the main thread after the worker fails, with the newest code", async () => {
		const { createStreamId, openStream, send } = await import("./highlight-client.js");
		const results: HtmlLineResult[] = [];
		const id = createStreamId();
		openStream(id, "json", (result) => results.push(result));
		send(id, "{");
		const worker = FakeWorker.instances[0];
		await vi.waitFor(() => expect(worker?.highlights()).toHaveLength(1));
		send(id, '{"a": 1}');

		worker?.dispatchEvent(new Event("error"));
		expect(worker?.terminated).toBe(true);
		await vi.waitFor(() => expect(results.map(textOf)).toEqual([['{"a": 1}']]), { timeout: 5000 });
		// The main thread tokenizes: the line that can grow has more than one colored token.
		const line = results[0]?.lines[0];
		expect(Array.isArray(line) ? line.length : 0).toBeGreaterThan(1);

		send(id, '{"a": 2}');
		await vi.waitFor(() => expect(results).toHaveLength(2), { timeout: 5000 });
		expect(FakeWorker.instances).toHaveLength(1);
	});

	// Why random edits: a block resolves only the lines after the first change, and an
	// edit before the tail, a shorter code, or a new grammar must still resolve every line again.
	test("resolves the same lines as a full pass while code and tokens change", async () => {
		const { resolveLines } = await import("./highlight-client.js");
		const full = (code: string, highlighted: readonly ResultLine[]) =>
			code.split("\n").map((text, index) => {
				const line = highlighted[index];
				return line != null && textOfLine(line) === text ? line : text;
			});
		let seed = 7;
		const random = (count: number) => {
			seed = (seed * 1103515245 + 12345) & 0x7fffffff;
			// Why the high bits: the low bits of this generator repeat in a short cycle.
			return (seed >>> 16) % count;
		};
		// Why count: a switch from colored lines to none must happen, or the test proves nothing about it.
		let cleared = 0;
		for (let run = 0; run < 300; run++) {
			const owner = {};
			let code = "";
			let highlighted: ResultLine[] = [];
			for (let step = 0; step < 60; step++) {
				const edit = random(10);
				if (edit < 5) {
					code += ["a", "b ", "\n", "x\ny", "\n\n", ""][random(6)];
				} else if (edit < 6) {
					code = code.slice(0, random(code.length + 1));
				} else if (edit < 7) {
					const at = random(code.length + 1);
					code = `${code.slice(0, at)}Z${code.slice(at)}`;
				} else if (edit < 9) {
					// A result from a random line on, with some tokens for older text.
					const lines = code.split("\n");
					const start = random(lines.length + 1);
					// A new color each step, so a kept line with old tokens fails the compare.
					highlighted = [
						...highlighted.slice(0, start),
						...lines.slice(start).map((text): ResultLine => {
							const content = random(4) > 0 ? text : `${text}?`;
							// Why both kinds: a finished line arrives as HTML, and the line that grows as tokens.
							return random(2) > 0
								? { html: `<i>${step}</i>`, text: content }
								: [{ content, color: `#${step}` }];
						}),
					];
					// Why: a worker result and an append can reach the same render.
					if (random(2) > 0) {
						code += ["a", "\n", "x\ny"][random(3)];
					}
				} else if (random(2) > 0) {
					cleared += highlighted.length > 0 ? 1 : 0;
					highlighted = [];
				} else {
					highlighted = [...highlighted];
				}
				expect(resolveLines(owner, code, highlighted)).toEqual(full(code, highlighted));
			}
		}
		expect(cleared).toBeGreaterThan(10);
	});
});
