// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, isRunnableDevEnvironment, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Why a real Flight round trip: Flight sends a server part as the element it renders, not as its
// component type. Two server parts that render the same root tag then reuse one DOM node when one
// takes the other's place, and a browser translation engine that wrapped the text in `<font>`
// makes that update throw `NotFoundError`. COMPONENT_SPEC.md §3.1 allows at most one server part
// in such a pair. This test swaps each pair of server parts with the same root tag in each
// `*-parts.js` entry of server-exports.json, on a translated page, and expects no error.
const packageRoot = path.resolve(import.meta.dirname, "..");
const serverExports: Record<string, string[]> = JSON.parse(
	readFileSync(path.join(packageRoot, "../mantle/server-exports.json"), "utf8"),
);
const groups = Object.entries(serverExports).flatMap(([file, parts]) => {
	const name = file.match(/^(.+)-parts\.js$/)?.[1];
	return name == null ? [] : [{ name, parts }];
});

/**
 * Same-tag pairs that cannot take each other's place in one slot, each with why. The swap test
 * skips them in both directions.
 */
const notInOneSlot = new Set([
	// A segment only renders inside the strip root.
	"status-strip.Root status-strip.Segment",
]);

type Swap = { from: string; to: string; issues: string[] };

let root: string;
let server: ViteDevServer;
let swapGroup: (
	name: string,
	parts: string[],
) => Promise<{ errors: string[]; tags: string[]; swaps: Swap[] }>;

const rscEntry = `
import { renderToReadableStream } from "@vitejs/plugin-rsc/rsc";
import { createElement as h } from "react";
${groups.map(({ name }, index) => `import * as m${index} from "@ngrok/mantle/${name}";`).join("\n")}

const modules = { ${groups.map(({ name }, index) => `"${name}": m${index}`).join(", ")} };

/** The compound object that holds every listed part, such as \`Alert\` for \`Alert.Root\`. */
const compound = (name, parts) =>
	Object.values(modules[name]).find((value) => value != null && typeof value === "object" && parts.every((part) => part in value));

/** The props a part requires to render. */
const required = {
	"empty.Icon": { svg: h("svg") },
	"status-strip.Root": { "aria-label": "Uptime" },
	"status-strip.Segment": { value: 0.5, children: undefined },
};

export function encode(name, parts) {
	const object = compound(name, parts);
	return parts.map((part) => {
		const errors = [];
		// Why two strings: React keeps one string child as \`textContent\`, but makes a text node for each of two.
		const props = { children: ["Text", " more"], ...required[name + "." + part] };
		const stream = renderToReadableStream(h(object[part], props), {
			onError: (error) => { errors.push(String(error?.message ?? error)); },
		});
		return { part, errors, stream };
	});
}
`;

const ssrEntry = `
import { createFromReadableStream } from "@vitejs/plugin-rsc/ssr";
import { act } from "react";
import { createRoot } from "react-dom/client";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/** An error's name and message, or its first inner error's for an \`AggregateError\`. */
const describeError = (error) => {
	const cause = error?.errors?.[0] ?? error;
	return cause?.name + ": " + cause?.message;
};

/** Wrap each text node in \`<font><font>\`, as a browser translation engine does. */
function translate(container) {
	const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
	const texts = [];
	for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
		texts.push(node);
	}
	for (const text of texts) {
		const outer = document.createElement("font");
		const inner = document.createElement("font");
		text.replaceWith(outer);
		outer.append(inner);
		inner.append(text);
	}
}

/** Render \`element\` into \`root\`, and wait for its client chunks, so the container holds its DOM. */
async function show(root, container, element) {
	await act(async () => root.render(element));
	for (let attempt = 0; attempt < 50 && container.firstElementChild == null; attempt++) {
		await act(() => new Promise((done) => setTimeout(done, 0)));
	}
}

export async function swapGroup(flights) {
	const errors = flights.flatMap(({ part, errors }) => errors.map((error) => part + ": " + error));
	const elements = await Promise.all(flights.map(({ stream }) => createFromReadableStream(stream)));
	const parts = flights.map(({ part }) => part);
	const tags = [];
	for (const element of elements) {
		const container = document.body.appendChild(document.createElement("div"));
		const root = createRoot(container);
		await show(root, container, element);
		tags.push(container.firstElementChild?.localName ?? "none");
		await act(async () => root.unmount());
		container.remove();
	}
	const swaps = [];
	for (let a = 0; a < parts.length; a++) {
		for (let b = 0; b < parts.length; b++) {
			if (a === b || tags[a] !== tags[b] || tags[a] === "none") {
				continue;
			}
			const issues = [];
			const container = document.body.appendChild(document.createElement("div"));
			const root = createRoot(container, {
				onUncaughtError: (error) => { issues.push(describeError(error)); },
				onRecoverableError: (error) => { issues.push(describeError(error)); },
			});
			await show(root, container, elements[a]);
			translate(container);
			try {
				await show(root, container, elements[b]);
			} catch (error) {
				issues.push(describeError(error));
			}
			try {
				await act(async () => root.unmount());
			} catch {}
			container.remove();
			swaps.push({ from: parts[a], to: parts[b], issues });
		}
	}
	return { errors, tags: parts.map((part, index) => part + ":" + tags[index]), swaps };
}
`;

beforeAll(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "mantle-rsc-part-swap-")));
	for (const name of ["@ngrok/mantle", "@vitejs/plugin-rsc", "react", "react-dom"]) {
		const linkPath = path.join(root, "node_modules", name);
		await mkdir(path.dirname(linkPath), { recursive: true });
		await symlink(await realpath(path.join(packageRoot, "node_modules", name)), linkPath, "dir");
	}
	await mkdir(path.join(root, "src"));
	await writeFile(
		path.join(root, "package.json"),
		JSON.stringify({ name: "rsc-app", type: "module", dependencies: { "@ngrok/mantle": "*" } }),
	);
	await writeFile(path.join(root, "src/entry.rsc.js"), rscEntry);
	await writeFile(path.join(root, "src/entry.ssr.js"), ssrEntry);
	const { default: rsc } = await import("@vitejs/plugin-rsc");
	server = await createServer({
		root,
		configFile: false,
		envDir: false,
		logLevel: "error",
		appType: "custom",
		cacheDir: path.join(root, ".vite"),
		// Why `ws: false`: parallel test files must not race for the default HMR port.
		server: { middlewareMode: true, hmr: false, watch: null, ws: false },
		plugins: [rsc({ serverHandler: false })],
	});
	const { rsc: rscEnvironment, ssr: ssrEnvironment } = server.environments;
	if (
		!rscEnvironment ||
		!ssrEnvironment ||
		!isRunnableDevEnvironment(rscEnvironment) ||
		!isRunnableDevEnvironment(ssrEnvironment)
	) {
		throw new Error("plugin-rsc did not create runnable rsc and ssr environments");
	}
	const { encode } = await rscEnvironment.runner.import<{
		encode: (name: string, parts: string[]) => unknown[];
	}>(path.join(root, "src/entry.rsc.js"));
	const ssr = await ssrEnvironment.runner.import<{
		swapGroup: (flights: unknown[]) => Promise<{ errors: string[]; tags: string[]; swaps: Swap[] }>;
	}>(path.join(root, "src/entry.ssr.js"));
	swapGroup = async (name, parts) => {
		return ssr.swapGroup(encode(name, parts));
	};
}, 60_000);

afterAll(async () => {
	await server?.close();
	await rm(root, { recursive: true, force: true });
});

test.each(groups)(
	"server parts of $name with the same root tag swap on a translated page",
	async ({ name, parts }) => {
		const { errors, tags, swaps } = await swapGroup(name, parts);
		expect(errors).toEqual([]);
		expect(tags.filter((tag) => tag.endsWith(":none"))).toEqual([]);
		const failed = swaps
			.filter(
				({ from, to }) =>
					![`${from} ${to}`, `${to} ${from}`].some((pair) =>
						notInOneSlot.has(pair.replace(/(\w+) (\w+)/, `${name}.$1 ${name}.$2`)),
					),
			)
			.filter(({ issues }) => issues.length > 0)
			.map(({ from, to, issues }) => `${from} -> ${to}: ${issues[0]}`);
		expect(failed).toEqual([]);
	},
);
