// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, isRunnableDevEnvironment, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Why a real Flight round trip: Flight sends a server part as the element it renders, not as its
// component type. Two server parts with the same root tag then arrive as the same element type,
// and React reuses one DOM node when one takes the other's place. On a page that a browser
// translation engine rewrote, that update can throw `NotFoundError`. docs/browser-translation.md
// tells the consumer to key a slot whose part changes (COMPONENT_SPEC.md §3.1). This test swaps
// each pair of server components with the same root tag in each entry of server-exports.json, with
// a key on each, on a translated page, and expects the swap to replace the node with no error.
const packageRoot = path.resolve(import.meta.dirname, "..");
const serverExports: unknown = JSON.parse(
	readFileSync(path.join(packageRoot, "../mantle/server-exports.json"), "utf8"),
);
if (!isServerExports(serverExports)) {
	throw new Error("server-exports.json is not a JSON object of export name lists.");
}
// A `*-parts.js` entry lists the parts of one compound component. Another entry can export
// several standalone components, such as `Separator` and `HorizontalSeparatorGroup`.
const groups = Object.entries(serverExports).flatMap(([file, names]) => {
	const parts = names.filter((name) => /^[A-Z][a-z]/.test(name));
	const name = file.replace(/(-parts)?\.js$/, "");
	return parts.length < 2 ? [] : [{ name, compound: file.endsWith("-parts.js"), parts }];
});

/** Whether `value` maps each entry to a list of export names. */
function isServerExports(value: unknown): value is Record<string, string[]> {
	return (
		typeof value === "object" &&
		value != null &&
		Object.values(value).every(
			(names) => Array.isArray(names) && names.every((name) => typeof name === "string"),
		)
	);
}

/** Parts that render nothing in place, each with why. */
const hoisted = new Set([
	// React hoists a `<link rel="preload">` into `<head>`.
	"PreloadFont:none",
]);

type Swap = { from: string; to: string; issues: string[] };
type Result = { errors: string[]; tags: string[]; swaps: Swap[] };

let root: string;
let server: ViteDevServer;
let swapGroup: (name: string, compound: boolean, parts: string[]) => Promise<Result>;

const rscEntry = `
import { renderToReadableStream } from "@vitejs/plugin-rsc/rsc";
import { createElement as h } from "react";
${groups.map(({ name }, index) => `import * as m${index} from "@ngrok/mantle/${name}";`).join("\n")}

const modules = { ${groups.map(({ name }, index) => `"${name}": m${index}`).join(", ")} };

/**
 * The object that holds each listed export: the compound object, such as \`Alert\` for
 * \`Alert.Root\`, or the module itself for standalone components.
 */
const owner = (name, compound, parts) =>
	compound
		? Object.values(modules[name]).find((value) => value != null && typeof value === "object" && parts.every((part) => part in value))
		: modules[name];

/** The props a part requires to render. */
const required = {
	"button.IconButton": { icon: h("svg"), label: "Edit" },
	"empty.Icon": { svg: h("svg") },
	"icon.Icon": { svg: h("svg") },
	"icon.SvgOnly": { svg: h("svg") },
	"icons.SortIcon": { mode: "alphanumeric", direction: "asc" },
	"pagination.PaginationRange": { offset: 0, pageSize: 10, total: 25 },
	"theme.PreloadFont": { name: "roobert" },
	"status-strip.Root": { "aria-label": "Uptime" },
	"status-strip.Segment": { value: 0.5, children: undefined },
};

/**
 * Each part twice, keyed with its name: with two text nodes, the shape a translation engine wraps,
 * and with one element child. A swap goes from the first to the second, so a reused node would
 * have to replace the translated text.
 */
export function encode(name, compound, parts) {
	const object = owner(name, compound, parts);
	const errors = [];
	const onError = (error) => { errors.push(String(error?.message ?? error)); };
	const render = (part, children) =>
		renderToReadableStream(h(object[part], { key: part, children, ...required[name + "." + part] }), { onError });
	const flights = parts
		.filter((part) => typeof object[part] === "function")
		.map((part) => ({ part, text: render(part, ["Text", " more"]), element: render(part, h("b", null, "Other")) }));
	return { errors, flights };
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

/**
 * Render \`element\` into \`root\`, and wait until \`done\` holds, so a client chunk can load.
 * Returns whether it did, so a slow commit fails the swap instead of passing it.
 */
async function show(root, element, done) {
	await act(async () => root.render(element));
	for (let attempt = 0; attempt < 200 && !done(); attempt++) {
		await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
	}
	return done();
}

export async function swapGroup({ errors, flights }) {
	const parts = flights.map(({ part }) => part);
	const text = await Promise.all(flights.map((flight) => createFromReadableStream(flight.text)));
	const element = await Promise.all(flights.map((flight) => createFromReadableStream(flight.element)));
	const tags = [];
	for (const node of text) {
		const container = document.body.appendChild(document.createElement("div"));
		const root = createRoot(container);
		await show(root, node, () => container.firstElementChild != null);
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
			await show(root, text[a], () => container.firstElementChild != null);
			const before = container.firstElementChild;
			translate(container);
			try {
				// Why wait for a new node: the old one stays mounted while the update suspends.
				const replaced = () => container.firstElementChild != null && container.firstElementChild !== before;
				if (!(await show(root, element[b], replaced))) {
					issues.push("the swap kept the node of " + parts[a]);
				}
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
	// Why last: Flight reports a render error while the client reads the stream.
	return { errors: [...errors], tags: parts.map((part, index) => part + ":" + tags[index]), swaps };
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
		encode: (name: string, compound: boolean, parts: string[]) => unknown;
	}>(path.join(root, "src/entry.rsc.js"));
	const ssr = await ssrEnvironment.runner.import<{
		swapGroup: (group: unknown) => Promise<Result>;
	}>(path.join(root, "src/entry.ssr.js"));
	swapGroup = async (name, compound, parts) => ssr.swapGroup(encode(name, compound, parts));
}, 60_000);

afterAll(async () => {
	await server?.close();
	await rm(root, { recursive: true, force: true });
});

test.each(groups)(
	"keyed server parts of $name with the same root tag swap on a translated page",
	async ({ name, compound, parts }) => {
		const { errors, tags, swaps } = await swapGroup(name, compound, parts);
		expect(errors).toEqual([]);
		expect(tags.filter((tag) => tag.endsWith(":none") && !hoisted.has(tag))).toEqual([]);
		const failed = swaps
			.filter(({ issues }) => issues.length > 0)
			.map(({ from, to, issues }) => `${from} -> ${to}: ${issues[0]}`);
		expect(failed).toEqual([]);
	},
);
