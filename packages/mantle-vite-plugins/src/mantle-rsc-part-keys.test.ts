import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, isRunnableDevEnvironment, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Why a real Flight round trip: Flight sends a server part as the element it renders, not as its
// component type. React reuses a DOM node when the old and new elements share a type and a key, so
// two server parts that render the same tag in the same place would share one node, and a swap on
// a translated page throws `NotFoundError`. Each part's root `key` must tell the parts apart on the
// wire (COMPONENT_SPEC.md §3.1). The cases come from the `*-parts.js` entries of server-exports.json.
const packageRoot = path.resolve(import.meta.dirname, "..");
const serverExports: Record<string, string[]> = JSON.parse(
	readFileSync(path.join(packageRoot, "../mantle/server-exports.json"), "utf8"),
);
const groups = Object.entries(serverExports).flatMap(([file, parts]) => {
	const name = file.match(/^(.+)-parts\.js$/)?.[1];
	return name == null ? [] : [{ name, parts }];
});

/** What the client decodes for one part: its root element's type and key. */
type Decoded = { part: string; type: string; key: string | null; errors: string[] };

let root: string;
let server: ViteDevServer;
let decodeGroup: (name: string) => Promise<Decoded[]>;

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
		const props = { children: "text", ...required[name + "." + part] };
		const stream = renderToReadableStream(h(object[part], props), {
			onError: (error) => { errors.push(String(error?.message ?? error)); },
		});
		return { part, errors, stream };
	});
}
`;

const ssrEntry = `
import { createFromReadableStream } from "@vitejs/plugin-rsc/ssr";

export async function decode(flights) {
	return Promise.all(flights.map(async ({ part, errors, stream }) => {
		// Why unwrap: Flight sends a keyed server part as a one-item array.
		const decoded = await createFromReadableStream(stream);
		const element = Array.isArray(decoded) ? decoded[0] : decoded;
		const type = typeof element?.type === "string" ? element.type : String(element?.type?.$$typeof ?? typeof element?.type);
		return { part, type, key: element?.key ?? null, errors };
	}));
}
`;

beforeAll(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "mantle-rsc-part-keys-")));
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
		encode: (
			name: string,
			parts: string[],
		) => { part: string; errors: string[]; stream: ReadableStream }[];
	}>(path.join(root, "src/entry.rsc.js"));
	const { decode } = await ssrEnvironment.runner.import<{
		decode: (flights: ReturnType<typeof encode>) => Promise<Decoded[]>;
	}>(path.join(root, "src/entry.ssr.js"));
	decodeGroup = async (name) =>
		decode(encode(name, groups.find((group) => group.name === name)?.parts ?? []));
}, 60_000);

afterAll(async () => {
	await server?.close();
	await rm(root, { recursive: true, force: true });
});

test.each(groups.map(({ name }) => name))(
	"each server part of %s decodes with a key that no other part shares",
	async (name) => {
		const decoded = await decodeGroup(name);
		expect(
			decoded.flatMap(({ part, errors }) => errors.map((error) => `${part}: ${error}`)),
		).toEqual([]);
		const unkeyed = decoded.filter(({ key }) => key == null).map(({ part }) => part);
		expect(unkeyed).toEqual([]);
		const seen = new Map<string, string>();
		const shared = decoded.flatMap(({ part, type, key }) => {
			const other = seen.get(`${type} ${key}`);
			seen.set(`${type} ${key}`, part);
			return other == null ? [] : [`${other} and ${part}`];
		});
		expect(shared).toEqual([]);
	},
);
