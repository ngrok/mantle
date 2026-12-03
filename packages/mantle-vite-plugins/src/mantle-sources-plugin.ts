import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import MagicString from "magic-string";
import type { Plugin } from "vite";
import { mantleThemePrunePlugin } from "./mantle-theme-prune-plugin.js";

/**
 * Options for {@link mantleSourcesPlugin}.
 */
type MantleSourcesPluginOptions = {
	/**
	 * What the build does when the client bundle holds a mantle or `include` file the CSS does
	 * not list. `"error"` fails the build and names the files. `"warn"` logs them and ships the
	 * CSS as is.
	 * @default "error"
	 */
	onMiss?: "error" | "warn";
	/**
	 * Extra package names whose reached modules the plugin lists next to mantle's.
	 * Pass a component package that sets Tailwind classes on mantle parts, because Tailwind
	 * skips `node_modules` on its own.
	 * @default []
	 */
	include?: string[];
	/**
	 * Print every listed file, one path per line, relative to the CSS file.
	 * @default false
	 */
	verbose?: boolean;
	/**
	 * How many milliseconds the CSS transform waits with no module event before it stops
	 * waiting and writes the files parsed so far. The bundle check still catches a file that
	 * loads later. When one module, such as a `?worker` sub-build, takes longer, raise it.
	 * `Infinity` waits for events only.
	 * @default 15000
	 */
	idleTimeoutMs?: number;
	/**
	 * Whether the build also runs {@link mantleThemePrunePlugin}, which removes the dark and
	 * `invert-theme` values of each palette stop the stylesheet does not read. Pass `false` when
	 * a file outside the stylesheet reads stops that the stylesheet does not, such as CSS another
	 * app serves.
	 * @default true
	 */
	themePrune?: boolean;
};

/**
 * The package the plugin computes `@source` directives for. Every other package in `include`
 * follows the same rules.
 */
const MANTLE_PACKAGE_NAME = "@ngrok/mantle";

/**
 * The stylesheet whose import the plugin replaces.
 */
const SOURCE_ALL_FILENAME = "source-all.css";

/**
 * How long the CSS transform waits with no module event before it stops waiting.
 * Without a limit, a module that fails to parse holds the build forever: the bundler waits
 * for the CSS transform, and the transform waits for that module.
 */
const DEFAULT_IDLE_TIMEOUT_MS = 15_000;

/**
 * The longest delay `setTimeout` accepts. A longer one fires after 1 ms.
 */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Matches one `@import` statement whose specifier names mantle's `source-all.css`: the bare
 * `@ngrok/mantle/source-all.css`, or a path into the package's `dist`. A consumer's own file
 * of the same name does not match. Run it on {@link blankComments} output, never on raw CSS,
 * so a commented-out import does not match.
 */
const SOURCE_ALL_IMPORT_PATTERN =
	/@import\s+(?:url\(\s*)?(["'])[^"'\n]*@ngrok\/mantle\/(?:dist\/)?source-all\.css\1\s*\)?[^;\n]*;/;

/**
 * One environment's module graph, as the plugin observes it through hooks.
 */
type ModuleGraph = {
	/** Every module id whose `load` hook started. */
	seen: Set<string>;
	/** Module ids between the start of `load` and `moduleParsed`. */
	loading: Set<string>;
	/** Dependency ids a parsed module names before their own `load` starts, keyed to the importer. */
	expected: Map<string, string>;
	/** Dependency ids the resolver reported as external. They never load. */
	external: Set<string>;
	/** Dependency ids already classified through the resolver, external or not. */
	classified: Set<string>;
	/** CSS module ids held inside this plugin's transform. They parse only after the wait ends. */
	waiting: Set<string>;
	/** Callbacks that run on every `load` and `moduleParsed` event. */
	listeners: Set<() => void>;
	/** The files written into each rewritten CSS module, keyed by the CSS module id. */
	listedBy: Map<string, Set<string>>;
	/** The modules that were still pending when the wait gave up, or null when it did not. */
	stalled: string[] | null;
};

/**
 * What the client build reached, kept for the server environment's cross-check.
 */
type ClientBundle = {
	/** The files from a listed package that the client bundle holds. */
	files: Set<string>;
	/** The files every rewritten CSS scans. A late chunk or a stall leaves a file in `files` and not here. */
	listed: Set<string>;
};

/**
 * The subset of the rolldown plugin context the wait needs.
 */
type ResolveContext = {
	resolve(
		source: string,
		importer?: string,
	): Promise<{ id: string; external: boolean | "absolute" | "relative" } | null>;
};

/**
 * The names of the entries directly inside a directory, split by kind.
 */
type DirectoryListing = {
	files: string[];
	directories: string[];
};

/**
 * One `@source` directory and the entry names under it the CSS excludes.
 */
type SourceGroup = {
	directory: string;
	excluded: string[];
};

/**
 * The name and directory of the `package.json` nearest to a file.
 */
type PackageInfo = {
	name: string;
	dir: string;
};

/**
 * Creates the empty graph state the client build fills through {@link recordLoad} and
 * {@link recordParsed}.
 *
 * @example
 * ```ts
 * const graph = createModuleGraph();
 * pendingIds(graph); // []
 * ```
 */
function createModuleGraph(): ModuleGraph {
	return {
		seen: new Set(),
		loading: new Set(),
		expected: new Map(),
		external: new Set(),
		classified: new Set(),
		waiting: new Set(),
		listeners: new Set(),
		listedBy: new Map(),
		stalled: null,
	};
}

function notify(graph: ModuleGraph): void {
	for (const listener of graph.listeners) {
		listener();
	}
}

/**
 * Records that the bundler started to load `id`.
 *
 * @example
 * ```ts
 * const graph = createModuleGraph();
 * recordLoad(graph, "/app/src/main.ts");
 * pendingIds(graph); // ["/app/src/main.ts"]
 * ```
 */
function recordLoad(graph: ModuleGraph, id: string): void {
	graph.seen.add(id);
	graph.loading.add(id);
	graph.expected.delete(id);
	notify(graph);
}

/**
 * Records that the bundler parsed a module and resolved its imports. A dependency whose
 * own `load` has yet to start becomes expected, so the wait holds for it.
 *
 * @example
 * ```ts
 * const graph = createModuleGraph();
 * recordLoad(graph, "/app/src/main.ts");
 * recordParsed(graph, {
 *   id: "/app/src/main.ts",
 *   importedIds: ["/app/src/app.css"],
 *   dynamicallyImportedIds: ["/app/src/route.ts"],
 * });
 * pendingIds(graph); // ["/app/src/app.css", "/app/src/route.ts"]
 * ```
 */
function recordParsed(
	graph: ModuleGraph,
	info: { id: string; importedIds: readonly string[]; dynamicallyImportedIds: readonly string[] },
): void {
	graph.seen.add(info.id);
	graph.loading.delete(info.id);
	graph.expected.delete(info.id);
	for (const id of [...info.importedIds, ...info.dynamicallyImportedIds]) {
		if (!graph.seen.has(id) && !graph.expected.has(id)) {
			graph.expected.set(id, info.id);
		}
	}
	notify(graph);
}

/**
 * Reads the `name` of the `package.json` in `directory`, or null when there is none.
 */
function readPackageInfo(directory: string): PackageInfo | null {
	const manifestPath = path.join(directory, "package.json");
	if (!existsSync(manifestPath)) {
		return null;
	}
	try {
		const manifest: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
		if (
			typeof manifest === "object" &&
			manifest != null &&
			"name" in manifest &&
			typeof manifest.name === "string"
		) {
			return { name: manifest.name, dir: directory };
		}
	} catch {
		// Why swallow: a malformed `package.json` is not this plugin's error to raise. The locator
		// treats the directory as no package and keeps walking to the parent.
	}
	return null;
}

/**
 * Looks up the package that owns a file by the nearest `package.json` above it.
 * The locator caches each directory's answer, so a build reads each `package.json` once.
 */
function createPackageLocator(): (file: string) => PackageInfo | null {
	const byDirectory = new Map<string, PackageInfo | null>();

	function locate(directory: string): PackageInfo | null {
		const cached = byDirectory.get(directory);
		if (cached !== undefined) {
			return cached;
		}
		const info = readPackageInfo(directory);
		if (info != null) {
			byDirectory.set(directory, info);
			return info;
		}
		const parent = path.dirname(directory);
		const result = parent === directory ? null : locate(parent);
		byDirectory.set(directory, result);
		return result;
	}

	return (file) => locate(path.dirname(file));
}

/**
 * Strips the query from a module id and returns the file path, or null for a virtual id.
 */
function fileOf(id: string): string | null {
	if (id.startsWith("\0")) {
		return null;
	}
	const [file = ""] = id.split("?");
	return path.isAbsolute(file) ? file : null;
}

/**
 * Stylesheet extensions. Tailwind's scanner skips them on its own, and mantle's own `.css`
 * files carry no class a component renders.
 */
const STYLESHEET_EXTENSIONS = new Set([".css", ".scss", ".sass", ".less", ".styl", ".pcss"]);

/**
 * Import queries whose module never renders the file's own text: `?raw` and `?inline` hand the
 * text to the app as a string, `?url` hands it a URL, and a worker has no DOM.
 */
const NON_RENDERING_QUERY_PATTERN = /(?:^|&)(?:raw|inline|url|worker|sharedworker)(?:=|&|$)/;

/**
 * Returns the file a module can render class names from, or null for a virtual id, a
 * stylesheet, a `.d.ts` file, and a non-rendering import such as `?raw`. Any other query
 * (`?commonjs-proxy`, `?v=…`) still names the file, so the file counts. JSON, YAML, and text
 * modules count too: a component package can keep class names in them.
 */
function renderedFileOf(id: string): string | null {
	const file = fileOf(id);
	if (file == null || file.endsWith(".d.ts") || STYLESHEET_EXTENSIONS.has(path.extname(file))) {
		return null;
	}
	const query = id.slice(file.length + 1);
	if (query !== "" && NON_RENDERING_QUERY_PATTERN.test(query)) {
		return null;
	}
	return file;
}

/**
 * How many module ids a warning or error lists before it collapses the rest into a count.
 */
const ID_LIST_LIMIT = 20;

/**
 * Shows at most {@link ID_LIST_LIMIT} module ids as list lines, then the count of the rest.
 */
function formatIdList(root: string, ids: readonly string[]): string {
	const shown = ids.slice(0, ID_LIST_LIMIT).map((id) => `  - ${displayPath(root, id)}`);
	const rest = ids.length - shown.length;
	return rest > 0 ? `${shown.join("\n")}\n  … and ${rest} more` : shown.join("\n");
}

/**
 * Module ids that are in flight: loading and not parsed, or named as a dependency and
 * neither started nor external. A CSS module held in this plugin's own transform does not
 * count, or two such modules wait for each other.
 *
 * @example
 * ```ts
 * const graph = createModuleGraph();
 * recordLoad(graph, "/app/src/app.css");
 * graph.waiting.add("/app/src/app.css");
 * pendingIds(graph); // []
 * ```
 */
function pendingIds(graph: ModuleGraph): string[] {
	const pending: string[] = [];
	for (const id of graph.loading) {
		if (!graph.waiting.has(id)) {
			pending.push(id);
		}
	}
	for (const id of graph.expected.keys()) {
		if (!graph.external.has(id)) {
			pending.push(id);
		}
	}
	return pending;
}

/**
 * Asks the resolver about each expected dependency whose `load` did not start.
 * An external one never loads, so the wait must not hold for it. A bare specifier that
 * resolves to another id, or to nothing, never loads under that id either.
 */
async function classifyExpected(graph: ModuleGraph, context: ResolveContext): Promise<void> {
	for (const [id, importer] of graph.expected) {
		if (graph.classified.has(id)) {
			continue;
		}
		graph.classified.add(id);
		const resolved = await context.resolve(id, importer);
		const bare = fileOf(id) == null && !id.startsWith("\0");
		if (resolved == null ? bare : resolved.external !== false || (bare && resolved.id !== id)) {
			graph.external.add(id);
		}
	}
}

/**
 * Resolves with `"event"` on the next `load` or `moduleParsed` event, or with `"idle"` when
 * none arrives within `idleTimeoutMs`.
 */
function nextGraphEvent(graph: ModuleGraph, idleTimeoutMs: number): Promise<"event" | "idle"> {
	return new Promise((resolve) => {
		const listener = () => {
			clearTimeout(timer);
			graph.listeners.delete(listener);
			resolve("event");
		};
		// Why the guard: `setTimeout` fires after 1 ms for `Infinity` or a delay past its limit.
		const timer =
			idleTimeoutMs > MAX_TIMEOUT_MS
				? undefined
				: setTimeout(() => {
						graph.listeners.delete(listener);
						resolve("idle");
					}, idleTimeoutMs);
		graph.listeners.add(listener);
	});
}

/**
 * Waits until every module the bundler started or named is parsed or external.
 * The bundler keeps loading the JavaScript graph while this CSS transform waits, so the wait
 * ends once the module phase is complete. When no event arrives for `idleTimeoutMs`, the
 * wait gives up, records the pending modules in `graph.stalled`, and resolves. A module that
 * fails to parse then holds the build only until that limit.
 *
 * @example
 * ```ts
 * const graph = createModuleGraph();
 * recordLoad(graph, "/app/src/main.ts");
 * const settled = waitForGraph({ graph, context, idleTimeoutMs: 15_000 });
 * recordParsed(graph, { id: "/app/src/main.ts", importedIds: [], dynamicallyImportedIds: [] });
 * await settled;
 * ```
 */
async function waitForGraph(input: {
	graph: ModuleGraph;
	context: ResolveContext;
	idleTimeoutMs: number;
}): Promise<void> {
	const { graph, context, idleTimeoutMs } = input;
	while (true) {
		await classifyExpected(graph, context);
		const pending = pendingIds(graph);
		if (pending.length === 0) {
			return;
		}
		const outcome = await nextGraphEvent(graph, idleTimeoutMs);
		if (outcome === "idle") {
			graph.stalled = pending;
			return;
		}
	}
}

/**
 * Converts a file path into the path an `@source` directive in `cssFile` needs.
 */
function toSourcePath(cssFile: string, file: string): string {
	const relative = path.relative(path.dirname(cssFile), file).split(path.sep).join("/");
	return relative.startsWith(".") ? relative : `./${relative}`;
}

/**
 * Turns a path into forward-slash form. Vite ids already use it; `node:path` on Windows does not.
 */
function toPosix(file: string): string {
	return file.split(path.sep).join("/");
}

/**
 * Escapes `*`, `?`, `[`, and `]` in one path segment, so the scanner matches a file name as
 * text. Returns null for a name the scanner cannot take as text: it brace-expands `{` and `}`,
 * drops a backslash, and a quote ends the CSS string.
 */
function escapeGlob(name: string): string | null {
	if (/[{}\\"]/.test(name)) {
		return null;
	}
	return name.replace(/[*?[\]]/g, "\\$&");
}

/**
 * Lists the entries directly inside `directory`. A symlink counts as what it points to.
 *
 * @example
 * ```ts
 * readDirectoryListing("/app/node_modules/@ngrok/mantle/dist");
 * // { files: ["badge.js", "badge.d.ts", …], directories: [] }
 * ```
 */
function readDirectoryListing(directory: string): DirectoryListing {
	const listing: DirectoryListing = { files: [], directories: [] };
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		let isFile = entry.isFile();
		let isDirectory = entry.isDirectory();
		if (entry.isSymbolicLink()) {
			try {
				const stats = statSync(path.join(directory, entry.name));
				isFile = stats.isFile();
				isDirectory = stats.isDirectory();
			} catch {
				// Why skip: a dangling link is nothing Tailwind can scan, so it needs no exclusion.
				continue;
			}
		}
		if (isFile) {
			listing.files.push(entry.name);
		} else if (isDirectory) {
			listing.directories.push(entry.name);
		}
	}
	listing.files.sort();
	listing.directories.sort();
	return listing;
}

/**
 * Groups the kept files by directory and names every neighbor the CSS must exclude: each
 * other file in that directory, and each subdirectory that holds no kept file. A directory
 * between a group and a kept file deeper down gets a group too, so the CSS excludes its own
 * neighbors as well.
 *
 * Why negations: Tailwind's scanner adds a file `@source` under the project root as its own
 * walk root with only a whitelist rule. It then scans the whole directory. A directory
 * `@source` plus one `@source not` per neighbor narrows the scan in every layout.
 *
 * @example
 * ```ts
 * planSourceGroups(["/m/dist/badge.js"], () => ({ files: ["badge.js", "table.js"], directories: [] }));
 * // [{ directory: "/m/dist", excluded: ["table.js"] }]
 * ```
 */
function planSourceGroups(
	keptFiles: readonly string[],
	readDirectory: (directory: string) => DirectoryListing,
): SourceGroup[] {
	// Why posix: Vite ids use forward slashes on every platform, and `path.join` on Windows
	// would join with a backslash and match none of them.
	const kept = new Set(keptFiles.map(toPosix));
	const keptDirectories = [...new Set([...kept].map((file) => path.posix.dirname(file)))];
	const roots = keptDirectories.filter(
		(directory) => !keptDirectories.some((other) => directory.startsWith(`${other}/`)),
	);
	const directories = new Set(keptDirectories);
	for (const directory of keptDirectories) {
		let parent = path.posix.dirname(directory);
		while (roots.some((root) => parent.startsWith(`${root}/`))) {
			directories.add(parent);
			parent = path.posix.dirname(parent);
		}
	}
	const hasKeptDescendant = (directory: string) => {
		const prefix = `${directory}/`;
		return [...kept].some((file) => file.startsWith(prefix));
	};
	return [...directories].toSorted().map((directory) => {
		const listing = readDirectory(directory);
		const excluded = [
			...listing.files.filter((name) => !kept.has(path.posix.join(directory, name))),
			...listing.directories.filter((name) => !hasKeptDescendant(path.posix.join(directory, name))),
		].toSorted();
		return { directory, excluded };
	});
}

/**
 * Returns the index after the CSS string that opens at `start`. A backslash escapes the next
 * character. An unescaped newline or the end of `code` also closes the string.
 */
function endOfString(code: string, start: number): number {
	const quote = code[start];
	let index = start + 1;
	while (index < code.length) {
		const char = code[index];
		if (char === "\\") {
			index += 2;
			continue;
		}
		if (char === quote || char === "\n") {
			return index + 1;
		}
		index += 1;
	}
	return code.length;
}

/**
 * Replaces every `/* … *\/` comment in `code` with spaces of the same length, so a match
 * index on the result is a match index on `code`. A `/*` inside a string does not open a
 * comment. An unterminated comment runs to the end.
 *
 * @example
 * ```ts
 * blankComments('a /* b *\/ "/*" c');
 * // 'a         "/*" c'
 * ```
 */
function blankComments(code: string): string {
	let result = "";
	let index = 0;
	while (index < code.length) {
		const char = code[index];
		if (char === '"' || char === "'") {
			const end = endOfString(code, index);
			result += code.slice(index, end);
			index = end;
			continue;
		}
		if (char === "/" && code[index + 1] === "*") {
			const close = code.indexOf("*/", index + 2);
			const end = close === -1 ? code.length : close + 2;
			result += " ".repeat(end - index);
			index = end;
			continue;
		}
		result += char;
		index += 1;
	}
	return result;
}

/**
 * Finds every `source-all.css` import in `code` that is not inside a comment. Each match's
 * `index` and length address `code` itself.
 *
 * @example
 * ```ts
 * findSourceAllImports('/* @import "@ngrok/mantle/source-all.css"; *\/').length;
 * // 0
 * ```
 */
function findSourceAllImports(code: string): RegExpExecArray[] {
	return [...blankComments(code).matchAll(new RegExp(SOURCE_ALL_IMPORT_PATTERN.source, "g"))];
}

/**
 * Replaces every `source-all.css` import in `code` with the `@source` directives for `groups`.
 * Returns null when `code` holds no such import outside a comment. When `groups` is empty, it
 * writes a comment that says the bundle holds no mantle module. A neighbor whose name the
 * scanner cannot take as text stays in the scan.
 *
 * @example
 * ```ts
 * const result = rewriteSourceAllImports({
 *   code: '@import "tailwindcss";\n@import "@ngrok/mantle/source-all.css";\n',
 *   cssFile: "/app/src/app.css",
 *   groups: [{ directory: "/app/node_modules/@ngrok/mantle/dist", excluded: ["table.js"] }],
 * });
 * // result.code ===
 * //   '@import "tailwindcss";\n' +
 * //   '@source "../node_modules/@ngrok/mantle/dist";\n' +
 * //   '@source not "../node_modules/@ngrok/mantle/dist/table.js";\n'
 * ```
 */
function rewriteSourceAllImports(input: {
	code: string;
	cssFile: string;
	groups: readonly SourceGroup[];
}): { code: string; map: ReturnType<MagicString["generateMap"]> } | null {
	const { code, cssFile, groups } = input;
	const matches = findSourceAllImports(code);
	if (matches.length === 0) {
		return null;
	}
	const directives =
		groups.length === 0
			? `/* mantle sources: the client bundle holds no ${MANTLE_PACKAGE_NAME} module */`
			: groups
					.flatMap((group) => {
						const directory = toSourcePath(cssFile, group.directory);
						return [
							`@source "${directory}";`,
							...group.excluded.flatMap((name) => {
								const escaped = escapeGlob(name);
								return escaped == null ? [] : [`@source not "${directory}/${escaped}";`];
							}),
						];
					})
					.join("\n");
	const source = new MagicString(code);
	for (const match of matches) {
		const start = match.index;
		source.overwrite(start, start + match[0].length, directives);
	}
	return { code: source.toString(), map: source.generateMap({ hires: true }) };
}

/**
 * Counts the files `source-all.css` makes Tailwind scan: its `@source "../dist/*.js"` glob
 * matches the JavaScript files at the top of `dist`. Returns null when the read fails.
 */
function countSourceAllFiles(mantleDir: string): number | null {
	try {
		return readdirSync(path.join(mantleDir, "dist"), { withFileTypes: true }).filter(
			(entry) => entry.isFile() && path.extname(entry.name) === ".js",
		).length;
	} catch {
		return null;
	}
}

/**
 * Formats the one-line build summary, for example
 * `mantle sources: 6 @ngrok/mantle files listed for src/app.css (source-all.css scans 248)`.
 *
 * @example
 * ```ts
 * formatSummary({
 *   cssPath: "src/app.css",
 *   counts: new Map([["@ngrok/mantle", 18], ["@pkg/ui", 2]]),
 *   sourceAllCount: 248,
 * });
 * // "mantle sources: 18 @ngrok/mantle files and 2 @pkg/ui files listed for src/app.css (source-all.css scans 248)"
 * ```
 */
function formatSummary(input: {
	cssPath: string;
	counts: ReadonlyMap<string, number>;
	sourceAllCount: number | null;
}): string {
	const parts = [...input.counts].map(
		([name, count]) => `${count} ${name} ${count === 1 ? "file" : "files"}`,
	);
	const listed = parts.length === 0 ? `0 ${MANTLE_PACKAGE_NAME} files` : parts.join(" and ");
	const scans =
		input.sourceAllCount == null ? "" : ` (${SOURCE_ALL_FILENAME} scans ${input.sourceAllCount})`;
	return `mantle sources: ${listed} listed for ${input.cssPath}${scans}`;
}

/**
 * Shows a module id relative to the project root when it sits inside the root, else as is.
 * A linked package resolves outside the root, and a `../../..` chain names nothing.
 */
function displayPath(root: string, id: string): string {
	const relative = path.relative(root, id);
	return relative.startsWith("..") || path.isAbsolute(relative) ? id : relative;
}

/**
 * Returns the files in `bundleFiles` that `listed` does not hold, sorted.
 *
 * @example
 * ```ts
 * findMissing({
 *   bundleFiles: new Set(["/m/badge.js", "/m/tooltip.js"]),
 *   listed: new Set(["/m/badge.js"]),
 * });
 * // ["/m/tooltip.js"]
 * ```
 */
function findMissing(input: {
	bundleFiles: ReadonlySet<string>;
	listed: ReadonlySet<string>;
}): string[] {
	return [...input.bundleFiles].filter((file) => !input.listed.has(file)).toSorted();
}

/**
 * Names the likely reason that a CSS module misses a file the bundle holds, and the fix.
 */
function missCause(input: { stalled: boolean; serverCss: boolean }): string {
	if (input.stalled) {
		return 'The wait for the module graph gave up before these modules parsed. Pass `idleTimeoutMs` to wait longer, or pass `onMiss: "warn"` to ship the CSS without those classes.';
	}
	if (input.serverCss) {
		return 'A server environment transformed this CSS before the client built, so it lists only what the server and its client components reach. Import the component from a "use client" module the server renders, not only from the browser entry, or pass `onMiss: "warn"` to ship the CSS without those classes.';
	}
	return 'A plugin added the module after the CSS transform ran. Move that plugin\'s emit earlier, or pass `onMiss: "warn"` to ship the CSS without those classes.';
}

/**
 * Reads whether the build runs `@vitejs/plugin-rsc` and whether its current pass is a scan, through
 * the manager that its experimental `getPluginApi` exposes. Returns null without plugin-rsc.
 *
 * @example
 * ```ts
 * rscBuildOf(this.environment.config.plugins); // { isScanBuild: true } in plugin-rsc's first passes
 * ```
 */
function rscBuildOf(plugins: readonly Plugin[]): { isScanBuild: boolean } | null {
	const api: unknown = plugins.find((plugin) => plugin.name === "rsc:minimal")?.api;
	if (typeof api !== "object" || api == null || !("manager" in api)) {
		return null;
	}
	const manager: unknown = api.manager;
	const isScanBuild =
		typeof manager === "object" &&
		manager != null &&
		"isScanBuild" in manager &&
		manager.isScanBuild === true;
	return { isScanBuild };
}

/**
 * Vite plugin that narrows mantle's Tailwind scan to the files the client bundle contains.
 *
 * In `vite dev` the plugin is inactive: `source-all.css` scans every mantle file, so Tailwind
 * styles every component the app can reach. In `vite build`, in the environment that transforms
 * the CSS, the plugin reads the bundler's module graph. It replaces the `@import "@ngrok/mantle/source-all.css"`
 * line with `@source` directives for the `@ngrok/mantle` files the graph holds: one per
 * directory, plus an `@source not` for every neighbor outside the graph. A component that
 * arrives through a workspace package or a dynamic `import()` is in the graph, so it is in the
 * list. So is a chunk another plugin emits before the CSS transform. After the bundle is final,
 * the plugin compares the list with every chunk's modules. If a mantle file is in the bundle
 * and not in the CSS, the build fails and names the file; `onMiss: "warn"` downgrades that to a
 * warning.
 *
 * Outside an RSC build, the server environment gets no rewrite. In an RSC build with
 * `@vitejs/plugin-rsc`, the `rsc` environment transforms the CSS after plugin-rsc scans the client
 * components, so that CSS lists the server components and the client components they render. The
 * bundle check compares the client bundle with every CSS of the build. When a server environment
 * builds after the client, the plugin warns about a mantle file that only the server graph
 * reaches. Such a component has no classes in the client CSS.
 *
 * The plugin must run in the same `vite build` as `@tailwindcss/vite`. Its position in the
 * `plugins` array does not matter.
 *
 * It also runs {@link mantleThemePrunePlugin}, so the stylesheet keeps the dark and
 * `invert-theme` value of a palette stop only when it reads that stop. `themePrune: false`
 * turns that off.
 *
 * @see https://mantle.ngrok.com/vite-plugins#mantlesourcesplugin
 * @example
 * ```ts
 * // vite.config.ts
 * import { mantleSourcesPlugin } from "@ngrok/mantle-vite-plugins";
 * import tailwindcss from "@tailwindcss/vite";
 * import { defineConfig } from "vite";
 *
 * export default defineConfig({
 *   plugins: [tailwindcss(), mantleSourcesPlugin()],
 * });
 * ```
 */
function mantleSourcesPlugin(
	options: MantleSourcesPluginOptions = {},
): [sources: Plugin, ...prune: Plugin[]] {
	const {
		onMiss = "error",
		include = [],
		verbose = false,
		idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
		themePrune = true,
	} = options;
	const listedPackages = new Set([MANTLE_PACKAGE_NAME, ...include]);
	const packageOf = createPackageLocator();

	/** The module graph of each environment's current build, keyed by environment name. */
	const graphs = new Map<string, ModuleGraph>();
	let clientBundle: ClientBundle | null = null;
	/** The listed files each environment's latest finished build reached, keyed by environment name. */
	const reached = new Map<string, Set<string>>();
	/** The server graphs whose CSS a client build already checked. A later client build skips them. */
	const checkedGraphs = new WeakSet<ModuleGraph>();
	/** The listed files of each server bundle that finished after the client CSS, keyed by environment name. */
	const serverBundles = new Map<string, Set<string>>();

	function graphOf(environmentName: string): ModuleGraph {
		const existing = graphs.get(environmentName);
		if (existing != null) {
			return existing;
		}
		const graph = createModuleGraph();
		graphs.set(environmentName, graph);
		return graph;
	}

	/** The file a module renders class names from, when a listed package owns it. */
	function listedFileOf(id: string): string | null {
		const file = renderedFileOf(id);
		if (file == null) {
			return null;
		}
		const info = packageOf(file);
		return info != null && listedPackages.has(info.name) ? file : null;
	}

	function listedFilesOf(ids: Iterable<string>): Set<string> {
		const files = new Set<string>();
		for (const id of ids) {
			const file = listedFileOf(id);
			if (file != null) {
				files.add(file);
			}
		}
		return files;
	}

	function mantleDirOf(files: Iterable<string>): string | null {
		for (const file of files) {
			const info = packageOf(file);
			if (info?.name === MANTLE_PACKAGE_NAME) {
				return info.dir;
			}
		}
		return null;
	}

	const sources: Plugin = {
		name: "vite-plugin-mantle-sources",
		apply: "build",
		// Why shared: `vite build --app` re-creates the plugin per environment by default. The
		// server environment's cross-check needs the instance that saw the client bundle.
		sharedDuringBuild: true,

		buildApp: {
			// Why pre: it runs before `@vitejs/plugin-rsc` starts its passes. A new app build must
			// not read the graphs or the files of an earlier one.
			order: "pre",
			async handler() {
				graphs.clear();
				reached.clear();
				serverBundles.clear();
				clientBundle = null;
			},
		},

		buildStart() {
			const environmentName = this.environment.name;
			graphs.set(environmentName, createModuleGraph());
			reached.delete(environmentName);
			if (environmentName === "client") {
				clientBundle = null;
			}
		},

		load: {
			// Why pre: a load hook that returns content stops the chain, so this one must run first
			// to see every module id.
			order: "pre",
			handler(id) {
				recordLoad(graphOf(this.environment.name), id);
				return null;
			},
		},

		moduleParsed(info) {
			recordParsed(graphOf(this.environment.name), info);
		},

		transform: {
			// Why pre: `@tailwindcss/vite` compiles the CSS in its own transform. The rewrite has to land
			// before that, whatever the plugin array order.
			order: "pre",
			filter: {
				id: /\.css(?:\?.*)?$/,
				code: /source-all\.css/,
			},
			async handler(code, id) {
				const rsc = rscBuildOf(this.environment.config.plugins);
				// Why: outside an RSC build, the page loads the client CSS, and a server build can
				// leave mantle external, so its graph does not hold the files it renders. In an RSC
				// build, only a server environment that emits its assets, as `rsc` does, ships its CSS.
				if (
					this.environment.name !== "client" &&
					(rsc == null || !this.environment.config.build.emitAssets)
				) {
					return null;
				}
				const cssFile = fileOf(id);
				// Why skip `?raw`: the module is the CSS text as a JavaScript string, not CSS.
				if (
					cssFile == null ||
					/[?&]raw(?:[=&]|$)/.test(id) ||
					findSourceAllImports(code).length === 0
				) {
					return null;
				}
				// Why empty: `@tailwindcss/vite` keeps the first compile of each CSS module, and a
				// scan pass knows no client component yet. Empty CSS makes it drop that compile, and
				// plugin-rsc discards the scan output.
				if (rsc?.isScanBuild === true) {
					return { code: "", map: null };
				}

				const graph = graphOf(this.environment.name);
				graph.waiting.add(id);
				try {
					await waitForGraph({ graph, context: this, idleTimeoutMs });
				} finally {
					graph.waiting.delete(id);
				}

				const listed = listedFilesOf(graph.seen);
				// Why: in an RSC build, a server component renders mantle markup that no client
				// module imports, and `@vitejs/plugin-rsc` scans the client components before the
				// server build that holds the CSS. The CSS lists what every earlier build reached.
				for (const files of reached.values()) {
					for (const file of files) {
						// Why: an earlier build of a reused plugin, as in watch mode, can name a file
						// deleted since, and the `@source` plan reads its directory.
						if (existsSync(file)) {
							listed.add(file);
						}
					}
				}
				graph.listedBy.set(id, listed);

				const moduleFiles = [...listed].toSorted();
				const groups = planSourceGroups(moduleFiles, readDirectoryListing);
				const result = rewriteSourceAllImports({ code, cssFile, groups });
				if (result == null) {
					return null;
				}

				if (verbose) {
					const lines = moduleFiles.map((file) => `  ${toSourcePath(cssFile, file)}`);
					this.environment.logger.info(
						`mantle sources: ${path.relative(this.environment.config.root, cssFile)} lists\n${lines.join("\n")}`,
					);
				}
				return result;
			},
		},

		generateBundle(_outputOptions, bundle) {
			const environmentName = this.environment.name;
			const root = this.environment.config.root;
			const graph = graphOf(environmentName);
			const inBundle = listedFilesOf(
				Object.values(bundle).flatMap((output) =>
					output.type === "chunk" ? output.moduleIds : [],
				),
			);
			// Why the graph in a scan: `@vitejs/plugin-rsc` strips each module of a scan build to its
			// imports, so its bundle holds no mantle module. Any other build reports its bundle, so a
			// file that tree shaking dropped stays out.
			reached.set(
				environmentName,
				rscBuildOf(this.environment.config.plugins)?.isScanBuild === true
					? listedFilesOf(graph.seen)
					: inBundle,
			);

			const warnServerOnly = (serverName: string, serverBundle: ReadonlySet<string>) => {
				if (clientBundle == null) {
					return;
				}
				const serverOnly = findMissing({
					bundleFiles: serverBundle,
					listed: new Set([...clientBundle.listed, ...clientBundle.files]),
				});
				if (serverOnly.length > 0) {
					this.warn(
						`mantle sources: the ${serverName} bundle holds ${serverOnly.length} listed file(s) the client bundle does not reach:\n${formatIdList(root, serverOnly)}\nA component rendered only from server code has no classes in the client CSS. Render it from a module the client also imports.`,
					);
				}
			};

			/** Reports a stall of `cssGraph`, then each file this bundle holds that a CSS of `cssGraph` does not list. */
			const checkCss = (cssGraph: ModuleGraph, input: { reportStall: boolean }) => {
				const stall =
					cssGraph.stalled == null
						? null
						: `The wait for the module graph ended after ${idleTimeoutMs / 1000}s with no progress while ${cssGraph.stalled.length} module(s) were still pending:\n${formatIdList(root, cssGraph.stalled)}`;
				if (stall != null && input.reportStall) {
					this.warn(
						`mantle sources: the CSS lists the files parsed before the wait gave up.\n${stall}\nA slow module can be the cause. Pass \`idleTimeoutMs\` to wait longer.`,
					);
				}
				for (const [cssId, listed] of cssGraph.listedBy) {
					const missing = findMissing({ bundleFiles: inBundle, listed });
					if (missing.length === 0) {
						continue;
					}
					const cssPath = path.relative(root, fileOf(cssId) ?? cssId);
					const cause = missCause({ stalled: stall != null, serverCss: cssGraph !== graph });
					const message = `mantle sources: the ${environmentName} bundle holds ${missing.length} listed file(s) that ${cssPath} does not list:\n${formatIdList(root, missing)}\n${cause}`;
					if (onMiss === "error") {
						this.error(message);
					} else {
						this.warn(message);
					}
				}
			};

			if (environmentName !== "client") {
				checkCss(graph, { reportStall: true });
				if (clientBundle == null) {
					serverBundles.set(environmentName, inBundle);
				} else {
					warnServerOnly(environmentName, inBundle);
				}
				return;
			}

			// Why every graph: in an RSC build, a server module imports the CSS, so
			// `@vitejs/plugin-rsc` transforms it in the server environment, and the page loads it.
			const cssGraphs = [...graphs.values()].filter(
				(other) => other.listedBy.size > 0 && !checkedGraphs.has(other),
			);
			clientBundle = {
				files: inBundle,
				listed: new Set(
					cssGraphs.flatMap((other) =>
						[...other.listedBy.values()].flatMap((listed) => [...listed]),
					),
				),
			};
			for (const [serverName, serverBundle] of serverBundles) {
				warnServerOnly(serverName, serverBundle);
			}
			serverBundles.clear();

			if (cssGraphs.length === 0) {
				if (inBundle.size > 0) {
					this.warn(
						`mantle sources: no CSS module that Vite processes holds the \`@import "${MANTLE_PACKAGE_NAME}/${SOURCE_ALL_FILENAME}";\` line, so the plugin changed nothing. Put that line in the CSS entry itself, next to mantle.css, not in a file a nested @import pulls in.`,
					);
				}
				return;
			}

			const mantleDir = mantleDirOf(inBundle.size > 0 ? inBundle : clientBundle.listed);
			const sourceAllCount = mantleDir == null ? null : countSourceAllFiles(mantleDir);

			for (const cssGraph of cssGraphs) {
				// Why only its own graph: a server environment reported its own stall.
				checkCss(cssGraph, { reportStall: cssGraph === graph });
				for (const [cssId, listed] of cssGraph.listedBy) {
					const cssPath = path.relative(root, fileOf(cssId) ?? cssId);
					// Why seeded: the summary names mantle first and then each `include` entry in the
					// order the consumer wrote, whatever order the bundler loaded the files in.
					const counts = new Map<string, number>([[MANTLE_PACKAGE_NAME, 0]]);
					for (const file of listed) {
						const info = packageOf(file);
						if (info != null) {
							counts.set(info.name, (counts.get(info.name) ?? 0) + 1);
						}
					}
					for (const name of include) {
						if (!counts.has(name)) {
							counts.set(name, 0);
						}
					}
					this.environment.logger.info(formatSummary({ cssPath, counts, sourceAllCount }));
				}
			}
		},

		closeBundle() {
			if (this.environment.name !== "client") {
				return;
			}
			// Why after the last output: Vite calls `generateBundle` once per output. A server graph
			// belongs to this build only, so a later build of the same plugin, as in watch mode, must
			// not read its CSS as its own.
			for (const [name, other] of graphs) {
				if (name !== "client") {
					checkedGraphs.add(other);
				}
			}
		},
	};
	return themePrune ? [sources, mantleThemePrunePlugin()] : [sources];
}

export {
	//,
	blankComments,
	createModuleGraph,
	findMissing,
	formatIdList,
	formatSummary,
	mantleSourcesPlugin,
	pendingIds,
	planSourceGroups,
	readDirectoryListing,
	recordLoad,
	recordParsed,
	rewriteSourceAllImports,
	waitForGraph,
};

export type {
	//,
	MantleSourcesPluginOptions,
};
