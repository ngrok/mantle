import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, isRunnableDevEnvironment, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Why this package: it already has `@vitejs/plugin-rsc`, and its tests run after
// `@ngrok/mantle` builds, so React Flight renders the published `dist` files.
const packageRoot = path.resolve(import.meta.dirname, "..");

type Render = (name: string) => Promise<{ errors: string[]; wire: string }>;

let root: string;
let server: ViteDevServer;
let render: Render;

beforeAll(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "mantle-rsc-handlers-")));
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
	// Why a client module: a server page can pass a handler only as a client reference.
	await writeFile(
		path.join(root, "src/handler.ts"),
		['"use client";', "export const handler = () => {};"].join("\n"),
	);
	await writeFile(
		path.join(root, "src/entry.rsc.ts"),
		[
			'import { renderToReadableStream } from "@vitejs/plugin-rsc/rsc";',
			'import { Label } from "@ngrok/mantle/label";',
			'import { sandboxedOnClickProps } from "@ngrok/mantle/sandboxed-on-click";',
			'import { SkipToMainLink } from "@ngrok/mantle/skip-to-main-link";',
			'import { createElement as h } from "react";',
			'import { handler } from "./handler.ts";',
			"const pages = {",
			'\tlabel: () => h(Label, { htmlFor: "email" }, "Email"),',
			'\t"label with handler": () => h(Label, { onMouseDown: handler }, "Email"),',
			"\tskip: () => h(SkipToMainLink),",
			'\t"skip with handler": () => h(SkipToMainLink, { onClick: handler }),',
			'\tsandbox: () => h("span", sandboxedOnClickProps()),',
			'\t"sandbox keeping default": () => h("span", sandboxedOnClickProps({ allowClickEventDefault: true })),',
			'\t"sandbox role with handler": () => h("span", { role: sandboxedOnClickProps({ onClick: handler }).role }),',
			"};",
			"export async function render(name) {",
			"\tconst errors = [];",
			"\tconst stream = renderToReadableStream(pages[name](), {",
			"\t\tonError: (error) => { errors.push(String(error?.message ?? error)); },",
			"\t});",
			"\treturn { errors, wire: await new Response(stream).text() };",
			"}",
		].join("\n"),
	);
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
	const environment = server.environments.rsc;
	if (!environment || !isRunnableDevEnvironment(environment)) {
		throw new Error("plugin-rsc did not create a runnable rsc environment");
	}
	const entry = await environment.runner.import<{ render: Render }>(
		path.join(root, "src/entry.rsc.ts"),
	);
	render = entry.render;
}, 60_000);

afterAll(async () => {
	await server?.close();
	await rm(root, { recursive: true, force: true });
});

// Why: React Flight rejects a plain function in element props, and a server
// component cannot call a client reference. Each part must send its handler,
// and a consumer's client handler, as references only.
test.each([
	"label",
	"label with handler",
	"skip",
	"skip with handler",
	"sandbox",
	"sandbox keeping default",
	"sandbox role with handler",
])("a server component renders %s with no Flight error", async (name) => {
	const { errors, wire } = await render(name);
	expect(errors).toEqual([]);
	expect(wire).not.toBe("");
});
