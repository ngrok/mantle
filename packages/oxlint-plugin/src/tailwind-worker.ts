import { readFile } from "node:fs/promises";
import path from "node:path";
import { parentPort } from "node:worker_threads";
import type { MessagePort } from "node:worker_threads";
import type * as TailwindNode from "@tailwindcss/node";
import type { Verdict, WorkerRequest, WorkerResponse } from "./tailwind-design-system.ts";

type DesignSystem = Awaited<ReturnType<typeof TailwindNode.__unstable__loadDesignSystem>>;
type Theme = { designSystem: DesignSystem; plainClasses: ReadonlySet<string> };

const themes = new Map<string, Promise<Theme>>();

/** A class in a selector, such as `.notranslate`. Escaped names never match, so they never skip a report. */
// Why the lookahead: `.bg-gray-150\/50` defines `bg-gray-150/50`, so no shorter name may match before the escape.
const CLASS_SELECTOR = /\.(-?[_a-zA-Z][\w-]*)(?![\w\\-])/g;

/** The prelude of each rule or at-rule: the text before its `{`. */
// Why the lookbehind: a match starts only after a `{`, `}`, or `;`. A long run with none of them,
// such as a data URL, then costs one scan, not one scan from each of its characters.
const PRELUDE = /(?<=^|[{};])([^{};]+)\{/g;

/** The class names that the selectors of a stylesheet name. Comments and declarations name none. */
function selectorClasses(css: string): string[] {
	const code = css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
	return [...code.matchAll(PRELUDE)].flatMap(([, prelude = ""]) =>
		[...prelude.matchAll(CLASS_SELECTOR)].map(([, name = ""]) => name),
	);
}

/**
 * Loads the design system of a CSS entry, and the class names its stylesheets define with plain
 * CSS. Tailwind does not report a plain CSS class, so a name such as `.text-underline {}` in the
 * entry must not count as a class that generates no CSS.
 */
async function loadTheme(cssEntry: string): Promise<Theme> {
	// Why a dynamic import: `@tailwindcss/node` is an optional peer, so a missing one must reach
	// the rule as an error reply, not stop the worker before it can answer.
	const { __unstable__loadDesignSystem, compile } = await import("@tailwindcss/node");
	const css = await readFile(cssEntry, "utf8");
	const base = path.dirname(cssEntry);
	const stylesheets = [cssEntry];
	const [designSystem] = await Promise.all([
		__unstable__loadDesignSystem(css, { base }),
		compile(css, { base, onDependency: (file) => stylesheets.push(file) }),
	]);
	const plainClasses = new Set<string>();
	for (const file of stylesheets.filter((name) => name.endsWith(".css"))) {
		for (const name of selectorClasses(await readFile(file, "utf8"))) {
			plainClasses.add(name);
		}
	}
	return { designSystem, plainClasses };
}

/**
 * Where the last variant ends: the last `:` outside brackets and parentheses, or -1.
 * Why: an arbitrary value or variant can hold a colon, as in `[&:hover]:p-4`.
 */
function variantSeparator(className: string): number {
	let depth = 0;
	let separator = -1;
	for (let index = 0; index < className.length; index++) {
		const character = className[index];
		if (character === "[" || character === "(") {
			depth++;
		} else if (character === "]" || character === ")") {
			depth--;
		} else if (character === ":" && depth === 0) {
			separator = index;
		}
	}
	return separator;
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
	const separator = variantSeparator(className);
	if (separator === -1) {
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
