import { readFile } from "node:fs/promises";
import path from "node:path";
import { parentPort } from "node:worker_threads";
import type { MessagePort } from "node:worker_threads";
import { __unstable__loadDesignSystem, compile } from "@tailwindcss/node";
import type { Verdict, WorkerRequest, WorkerResponse } from "./tailwind-design-system.ts";

type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>;
type Theme = { designSystem: DesignSystem; plainClasses: ReadonlySet<string> };

const themes = new Map<string, Promise<Theme>>();

/** A class selector in a stylesheet, such as `.notranslate`. Escaped names never match, so they never skip a report. */
const CLASS_SELECTOR = /\.(-?[_a-zA-Z][\w-]*)/g;

/**
 * Loads the design system of a CSS entry, and the class names its stylesheets define with plain
 * CSS. Tailwind does not report a plain CSS class, so a name such as `.text-underline {}` in the
 * entry must not count as a class that generates no CSS.
 */
async function loadTheme(cssEntry: string): Promise<Theme> {
	const css = await readFile(cssEntry, "utf8");
	const base = path.dirname(cssEntry);
	const stylesheets = [cssEntry];
	const [designSystem] = await Promise.all([
		__unstable__loadDesignSystem(css, { base }),
		compile(css, { base, onDependency: (file) => stylesheets.push(file) }),
	]);
	const plainClasses = new Set<string>();
	for (const file of stylesheets.filter((name) => name.endsWith(".css"))) {
		for (const [, name] of (await readFile(file, "utf8")).matchAll(CLASS_SELECTOR)) {
			plainClasses.add(name ?? "");
		}
	}
	return { designSystem, plainClasses };
}

/** Whether Tailwind generates CSS for a class, as {@link Verdict}. */
function verdictFor({ designSystem, plainClasses }: Theme, className: string): Verdict {
	if (plainClasses.has(className)) {
		return "ok";
	}
	if (designSystem.parseCandidate(className).length > 0) {
		const [css] = designSystem.candidatesToCss([className]);
		return css == null || css.trim() === "" ? "empty" : "ok";
	}
	// Why no `[`: an arbitrary value or variant can hold a colon, so the last colon does not split it.
	const separator = className.lastIndexOf(":");
	if (separator === -1 || className.includes("[")) {
		return "ok";
	}
	return designSystem.parseCandidate(className.slice(separator + 1)).length > 0
		? "unknown-variant"
		: "ok";
}

async function answer(request: WorkerRequest): Promise<WorkerResponse> {
	try {
		let theme = themes.get(request.cssEntry);
		if (theme == null) {
			theme = loadTheme(request.cssEntry);
			themes.set(request.cssEntry, theme);
		}
		const loaded = await theme;
		return { verdicts: request.classNames.map((className) => verdictFor(loaded, className)) };
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
}

/** One request at a time: the caller blocks on `signal` until the answer is on the port. */
parentPort?.once("message", ({ port, signal }: { port: MessagePort; signal: Int32Array }) => {
	port.on("message", (request: WorkerRequest) => {
		void answer(request).then((response) => {
			port.postMessage(response);
			Atomics.store(signal, 0, 1);
			return Atomics.notify(signal, 0);
		});
	});
});
