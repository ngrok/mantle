import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, isRunnableDevEnvironment, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Why a real Flight round trip: React Flight sends a server child to a client part as a lazy
// node when it streams in its own row, and as a keyed one-item array when a server component
// returns a list. A fabricated payload in a unit test does not match the wire. These cases
// encode a server page, decode it on the SSR side, and render the HTML.
const packageRoot = path.resolve(import.meta.dirname, "..");

type Render = (page: string, wrap: string) => Promise<{ errors: string[]; html: string }>;

let root: string;
let server: ViteDevServer;
let render: Render;

// Why a client module: a part in a client component gets its server children over Flight.
const clientEntry = `"use client";
import { Anchor } from "@ngrok/mantle/anchor";
import { Badge } from "@ngrok/mantle/badge";
import { Breadcrumb } from "@ngrok/mantle/breadcrumb";
import { Button, IconButton } from "@ngrok/mantle/button";
import { Chip } from "@ngrok/mantle/chip";
import { Combobox } from "@ngrok/mantle/combobox";
import { Field } from "@ngrok/mantle/field";
import { PaginationRange } from "@ngrok/mantle/pagination";
import { Select } from "@ngrok/mantle/select";
import { Sidebar } from "@ngrok/mantle/sidebar";
import { FocusShortcut } from "@ngrok/mantle/focus-shortcut";
import { StatusStrip } from "@ngrok/mantle/status-strip";
import { HeadlessTabs, Tabs } from "@ngrok/mantle/tabs";
import { createElement as h } from "react";

const parts = {
	button: (children) => h(Button, { appearance: "filled", asChild: true }, children),
	"icon-button disabled": (children) =>
		h(IconButton, { appearance: "ghost", asChild: true, disabled: true, label: "Plan settings", icon: h("svg", { "data-glyph": "button" }) }, children),
	anchor: (children) => h(Anchor, { asChild: true }, children),
	badge: (children) => h(Badge, { appearance: "muted", color: "info", asChild: true }, children),
	"status-strip": (children) => h(StatusStrip.Root, { asChild: true, "aria-label": "Uptime" }, children),
	"focus-shortcut hint": (children) => h(FocusShortcut.Root, null, h(FocusShortcut.Hint, { asChild: true }, children)),
	"nested tab": (children) =>
		h(Tabs.Root, { defaultValue: "a" }, h(Tabs.List, null,
			h(Tabs.Trigger, { value: "a", asChild: true, icon: h("svg", { "data-glyph": "tab" }) }, h(Button, { appearance: "ghost", asChild: true }, children)))),

	"nested chip": (children) =>
		h(Sidebar.ItemButton, { asChild: true }, h(Chip, { asChild: true, onRemove: () => {}, removeLabel: "Remove Write" }, children)),
	field: (children) => h(Field.Item, { name: "email" }, h(Field.Label, null, "Email"), h(Field.Control, null, children)),
	pagination: (children) => h(PaginationRange, { asChild: true, offset: 0, pageSize: 10, total: 25 }, children),
	"select value": (children) =>
		h(Select.Root, { defaultValue: "a" }, h(Select.Trigger, null, h(Select.Value)),
			h(Select.Content, null, h(Select.Item, { value: "a", asChild: true }, children))),
	"breadcrumb page in sidebar": (children) =>
		h(Sidebar.ItemButton, { asChild: true, icon: h("svg", { "data-glyph": "sidebar" }) }, h(Breadcrumb.Page, { asChild: true }, children)),
	"disabled tab over button": (children) =>
		h(Tabs.Root, { defaultValue: "a" }, h(Tabs.List, null, h(Tabs.Trigger, { value: "b", asChild: true, disabled: true, icon: h("svg", { "data-glyph": "tab" }) }, children))),
	"iconless disabled tab over button": (children) =>
		h(Tabs.Root, { defaultValue: "a" }, h(Tabs.List, null, h(Tabs.Trigger, { value: "b", asChild: true, disabled: true }, children))),
	"headless disabled tab over button": (children) =>
		h(HeadlessTabs.Root, { defaultValue: "a" }, h(HeadlessTabs.List, null,
			h(HeadlessTabs.Trigger, { value: "b", asChild: true, disabled: true }, h(Button, { appearance: "ghost", asChild: true }, children)))),
	"disabled icon-only tab": (children) =>
		h(Tabs.Root, { defaultValue: "a" }, h(Tabs.List, null, h(Tabs.Trigger, { value: "b", asChild: true, disabled: true, icon: h("svg", { "data-glyph": "tab" }) }, children))),
	combobox: (children) =>
		h(Combobox.Root, { defaultValue: "usr_2a" }, h(Combobox.Input, { "aria-label": "User" }),
			h(Combobox.Content, null, h(Combobox.Item, { value: "usr_2a", asChild: true }, children))),
	"disabled tab": (children) =>
		h(Tabs.Root, { defaultValue: "a" }, h(Tabs.List, null, h(Tabs.Trigger, { value: "b", asChild: true, disabled: true }, children))),
};

export function ClientButton(props) {
	return h(Button, props);
}

export function Part({ page, children }) {
	return parts[page](children);
}
`;

const rscEntry = `
import { renderToReadableStream } from "@vitejs/plugin-rsc/rsc";
import { Select } from "@ngrok/mantle/select";
import { StatusStrip } from "@ngrok/mantle/status-strip";
import { cloneElement, createElement as h, Fragment } from "react";
import { ClientButton, Part } from "./client.js";

async function Later({ node }) { await new Promise((done) => setTimeout(done, 20)); return node; }
function KeyedRow({ node }) { return [cloneElement(node, { key: "inner" })]; }

// Each wrap sends the same host over Flight in a different shape.
const wraps = {
	plain: (node) => node,
	slow: (node) => h(Later, { node }),
	"key-list": (node) => h(KeyedRow, { node }),
	"keyed-fragment": (node) => h(Fragment, { key: "fixed" }, h(Later, { node })),
};

const link = () => h("a", { href: "#plan" }, "Plan");
const hosts = {
	button: link,
	"icon-button disabled": link,
	anchor: link,
	badge: link,
	"status-strip": () => h("section", null, h(StatusStrip.Segment, { value: 1, title: "up" })),
	"focus-shortcut hint": () => h("kbd", { "aria-hidden": "false", translate: "yes", hidden: false }, "/"),
	"nested tab": link,
	"nested chip": () => h("span", { "data-host": "chip" }, "Write"),
	field: () => h("input", { type: "email" }),
	pagination: () => h("p"),
	"select value": () => h("button", { type: "button" }, "Alpha"),
	"disabled tab": () => h("a", { href: "#billing" }, "Billing"),
	combobox: () => h("div", null, "Ada Lovelace"),
	"iconless disabled tab over button": () =>
		h(ClientButton, { appearance: "ghost", asChild: true }, h("button", { type: "button" }, "Ada Lovelace")),
	"headless disabled tab over button": () => h("a", { href: "#ada" }, "Ada Lovelace"),
	"disabled icon-only tab": () => h("a", { href: "#plan", "aria-label": "Plan settings" }),
	// Why a client Button from the server: the outer \`asChild\` element itself streams.
	"disabled tab over button": () =>
		h(ClientButton, { appearance: "ghost", asChild: true }, h("button", { type: "button" }, "Ada Lovelace")),
	"breadcrumb page in sidebar": () => h("a", { href: "#billing" }, "Billing"),
};

// Why a page of its own: a server page that writes a Select sends each part as a client reference.
const serverSelect = (wrap) =>
	h(Select.Root, { defaultValue: "a" }, h(Select.Trigger, null, h(Select.Value)),
		h(Select.Content, null, h(Select.Item, { value: "a", asChild: true }, wrap(h("div", null, "Alpha")))));

export async function render(page, wrap) {
	const errors = [];
	const root = page === "server select" ? serverSelect(wraps[wrap]) : h(Part, { page }, wraps[wrap](hosts[page]()));
	const stream = renderToReadableStream(root, {
		onError: (error) => { errors.push(String(error?.message ?? error)); },
	});
	return { errors, stream };
}
`;

const ssrEntry = `
import { createFromReadableStream } from "@vitejs/plugin-rsc/ssr";
import { createElement as h, use } from "react";
import { renderToReadableStream } from "react-dom/server.edge";

export async function toHtml({ errors, stream }) {
	const page = createFromReadableStream(stream);
	const Page = () => use(page);
	const html = await renderToReadableStream(h(Page), {
		onError: (error) => { errors.push(String(error?.message ?? error)); },
	});
	await html.allReady;
	return { errors, html: await new Response(html).text() };
}
`;

beforeAll(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "mantle-rsc-slot-")));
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
	await writeFile(path.join(root, "src/client.js"), clientEntry);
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
	const encode = await rscEnvironment.runner.import<{
		render: (page: string, wrap: string) => Promise<{ errors: string[]; stream: ReadableStream }>;
	}>(path.join(root, "src/entry.rsc.js"));
	const decode = await ssrEnvironment.runner.import<{
		toHtml: (flight: {
			errors: string[];
			stream: ReadableStream;
		}) => Promise<{ errors: string[]; html: string }>;
	}>(path.join(root, "src/entry.ssr.js"));
	render = async (page, wrap) => decode.toHtml(await encode.render(page, wrap));
}, 60_000);

afterAll(async () => {
	await server?.close();
	await rm(root, { recursive: true, force: true });
});

const wraps = ["plain", "slow", "key-list", "keyed-fragment"];

/** The start tag of the first `tag` element in `html`. */
const startTag = (html: string, tag: string) =>
	html.match(new RegExp(`<${tag}\\b[^>]*>`))?.[0] ?? "";

test.each(wraps)("Button asChild merges onto a %s host", async (wrap) => {
	const { errors, html } = await render("button", wrap);
	expect(errors).toEqual([]);
	expect(startTag(html, "a")).toMatch(/data-slot="button"/);
	expect(html).toContain("Plan</");
});

test.each(wraps)("a disabled IconButton asChild makes a %s host inert", async (wrap) => {
	const { errors, html } = await render("icon-button disabled", wrap);
	expect(errors).toEqual([]);
	const anchor = startTag(html, "a");
	expect(anchor).toContain('tabindex="-1"');
	expect(anchor).toContain('aria-disabled="true"');
	expect(html).toContain('data-glyph="button"');
});

test.each(["anchor", "badge", "status-strip"])(
	"%s asChild renders every Flight shape",
	async (page) => {
		for (const wrap of wraps) {
			const { errors, html } = await render(page, wrap);
			expect({ wrap, errors }).toEqual({ wrap, errors: [] });
			expect(html).not.toBe("");
		}
	},
);

test.each(wraps)("FocusShortcut.Hint keeps its own overrides on a %s host", async (wrap) => {
	const { errors, html } = await render("focus-shortcut hint", wrap);
	expect(errors).toEqual([]);
	const kbd = startTag(html, "kbd");
	expect(kbd).toContain('aria-hidden="true"');
	expect(kbd).toContain('translate="no"');
	expect(kbd).toMatch(/\bhidden=""/);
});

test.each(wraps)(
	"a Tabs.Trigger with an icon over a Button asChild keeps role=tab on a %s host",
	async (wrap) => {
		const { errors, html } = await render("nested tab", wrap);
		expect(errors).toEqual([]);
		const anchor = startTag(html, "a");
		expect(anchor).toContain('role="tab"');
		expect(anchor).toMatch(/data-slot="tabs-trigger button"/);
	},
);

test.each(wraps)(
	"a removable Chip under Sidebar.ItemButton asChild keeps its parts on a %s host",
	async (wrap) => {
		const { errors, html } = await render("nested chip", wrap);
		expect(errors).toEqual([]);
		expect(startTag(html, "span")).toContain('data-host="chip"');
		expect(html).toContain('data-slot="chip-label"');
		expect(html).toContain('aria-label="Remove Write"');
	},
);

test.each(wraps)("Field.Control wires up a %s input", async (wrap) => {
	const { errors, html } = await render("field", wrap);
	expect(errors).toEqual([]);
	expect(startTag(html, "input")).toContain('name="email"');
});

test.each(wraps)("PaginationRange asChild puts its text in a %s host", async (wrap) => {
	const { errors, html } = await render("pagination", wrap);
	expect(errors).toEqual([]);
	expect(html).toMatch(/<p role="status"[^>]*>1–10 of 25 results<\/p>/);
});

// Why the label text: the trigger must show the host's children, not the host, which nests a
// button in a button, and not the value, which changes the text on hydration.
test.each(wraps)("Select.Value shows the label of a %s item host", async (wrap) => {
	const { errors, html } = await render("select value", wrap);
	expect(errors).toEqual([]);
	// Why the optional comment: React marks the end of text that waited for a row.
	expect(html).toMatch(
		/<span data-slot="select-item-label" class="contents">Alpha(<!-- -->)?<\/span>/,
	);
	expect(html.match(/<button\b/g)).toHaveLength(1);
});

// Why a name check: a disabled `asChild` tab renders a button in place of the link, with the
// link's children as its label.
test.each(wraps)("a disabled Tabs.Trigger asChild keeps the name of a %s host", async (wrap) => {
	const { errors, html } = await render("disabled tab", wrap);
	expect(errors).toEqual([]);
	expect(html).toMatch(/<button\b[^>]*role="tab"[^>]*>.*Billing.*<\/button>/);
});

test.each(wraps)(
	"Breadcrumb.Page asChild under Sidebar.ItemButton asChild marks a %s host",
	async (wrap) => {
		const { errors, html } = await render("breadcrumb page in sidebar", wrap);
		expect(errors).toEqual([]);
		expect(startTag(html, "a")).toContain('aria-current="page"');
		expect(html).toContain('data-glyph="sidebar"');
	},
);

// Why one button: a disabled tab renders its own button, and the end of the asChild chain, here
// a button, must not nest in it.
test.each(wraps)(
	"a disabled Tabs.Trigger asChild around a %s Button asChild nests no button",
	async (wrap) => {
		const { errors, html } = await render("disabled tab over button", wrap);
		expect(errors).toEqual([]);
		expect(html.match(/<button\b/g)).toHaveLength(1);
		expect(html).toContain("Ada Lovelace");
	},
);

test.each(wraps)(
	"an iconless disabled Tabs.Trigger asChild around a %s Button asChild nests no button",
	async (wrap) => {
		const { errors, html } = await render("iconless disabled tab over button", wrap);
		expect(errors).toEqual([]);
		expect(html.match(/<button\b/g)).toHaveLength(1);
		expect(html).toMatch(/<button\b[^>]*role="tab"[^>]*>.*Ada Lovelace.*<\/button>/);
	},
);

// Why: a disabled tab must wait for an inner row, not render an empty label.
test.each(wraps)(
	"a disabled HeadlessTabs.Trigger asChild labels itself from a %s link in Button asChild",
	async (wrap) => {
		const { errors, html } = await render("headless disabled tab over button", wrap);
		expect(errors).toEqual([]);
		expect(html).toMatch(/<button\b[^>]*role="tab"[^>]*>.*Ada Lovelace.*<\/button>/);
	},
);

test.each(wraps)(
	"a disabled icon-only Tabs.Trigger asChild keeps the name of a %s link",
	async (wrap) => {
		const { errors, html } = await render("disabled icon-only tab", wrap);
		expect(errors).toEqual([]);
		expect(startTag(html, "button")).toContain('aria-label="Plan settings"');
	},
);

test.each(wraps)(
	"a Select written on the server shows the label of a %s item host",
	async (wrap) => {
		const { errors, html } = await render("server select", wrap);
		expect(errors).toEqual([]);
		expect(html).toMatch(
			/<span data-slot="select-item-label" class="contents">Alpha(<!-- -->)?<\/span>/,
		);
	},
);

test.each(wraps)(
	"a Combobox with a preset value shows the text of a %s item host",
	async (wrap) => {
		const { errors, html } = await render("combobox", wrap);
		expect(errors).toEqual([]);
		expect(startTag(html, "input")).toContain('value="Ada Lovelace"');
	},
);
