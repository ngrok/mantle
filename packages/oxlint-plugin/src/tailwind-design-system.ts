import { MessageChannel, receiveMessageOnPort, Worker } from "node:worker_threads";
import type { MessagePort } from "node:worker_threads";

/**
 * What Tailwind makes of one class: `ok` (it generates CSS, or it is not a utility),
 * `empty` (it parses as a utility but generates no CSS), or `unknown-variant` (its utility
 * parses, but its variant does not).
 */
export type Verdict = "ok" | "empty" | "unknown-variant";

/** A batch of classes to check against one CSS entry, by absolute path. */
export type WorkerRequest = { cssEntry: string; classNames: readonly string[] };

/** The verdicts in request order, or the error that stopped the theme from loading. */
export type WorkerResponse = { verdicts: Verdict[] } | { error: string };

type Connection = { port: MessagePort; signal: Int32Array };

let connection: Connection | null = null;

/**
 * The error that ended the worker, if one did. Why keep it: a dead worker never answers, so each
 * later file would wait out the timeout again. A late answer would also pair with the wrong batch.
 */
let failure: Error | null = null;

/** Starts the worker once per process. Why `unref`: an idle worker must not keep oxlint alive. */
function connect(): Connection {
	if (connection == null) {
		const workerUrl = new URL(
			import.meta.url.endsWith(".ts") ? "./tailwind-worker.ts" : "./tailwind-worker.js",
			import.meta.url,
		);
		const worker = new Worker(workerUrl);
		worker.unref();
		const { port1, port2 } = new MessageChannel();
		port1.unref();
		const signal = new Int32Array(new SharedArrayBuffer(4));
		worker.postMessage({ port: port2, signal }, [port2]);
		connection = { port: port1, signal };
	}
	return connection;
}

/** How long one batch may take, cold start included, before the rule fails loudly. */
const TIMEOUT_MS = 60_000;

const cache = new Map<string, Verdict>();

/** Whether a worker answer holds one verdict for each class sent. */
function isVerdicts(response: unknown, count: number): response is { verdicts: Verdict[] } {
	return (
		typeof response === "object" &&
		response != null &&
		"verdicts" in response &&
		Array.isArray(response.verdicts) &&
		response.verdicts.length === count
	);
}

function errorText(response: unknown): string {
	return typeof response === "object" && response != null && "error" in response
		? String(response.error)
		: "no answer";
}

/**
 * Checks classes against the Tailwind theme of a CSS entry, and blocks until the answer is in.
 * Each class is sent once per process and entry; later calls read the cache.
 *
 * Why a blocking call: an oxlint rule runs synchronously, and Tailwind loads its design system
 * asynchronously. A worker loads it once, and `Atomics.wait` blocks this thread for each answer.
 *
 * @throws When the theme fails to load, or the worker does not answer in time.
 *
 * @example
 * checkClasses("/repo/app/global.css", ["p-4", "bg-gray-150"]); // => ["ok", "empty"]
 */
export function checkClasses(cssEntry: string, classNames: readonly string[]): Verdict[] {
	const missing = [...new Set(classNames)].filter(
		(className) => !cache.has(`${cssEntry}\0${className}`),
	);
	if (failure != null) {
		throw failure;
	}
	if (missing.length > 0) {
		const { port, signal } = connect();
		Atomics.store(signal, 0, 0);
		port.postMessage({ cssEntry, classNames: missing } satisfies WorkerRequest);
		if (Atomics.wait(signal, 0, 0, TIMEOUT_MS) === "timed-out") {
			failure = new Error(`Tailwind did not load ${cssEntry} in ${TIMEOUT_MS / 1000} s.`);
			throw failure;
		}
		const response: unknown = receiveMessageOnPort(port)?.message;
		if (!isVerdicts(response, missing.length)) {
			failure = new Error(`Tailwind could not load ${cssEntry}: ${errorText(response)}`);
			throw failure;
		}
		for (const [index, className] of missing.entries()) {
			cache.set(`${cssEntry}\0${className}`, response.verdicts[index] ?? "ok");
		}
	}
	return classNames.map((className) => cache.get(`${cssEntry}\0${className}`) ?? "ok");
}
