import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { threadId } from "node:worker_threads";
import { globSync } from "tinyglobby";
import { version as typescriptVersion } from "typescript";
import type { Node } from "typescript/ast";
import {
	isArrowFunction,
	isFunctionDeclaration,
	isFunctionExpression,
	isIdentifier,
	isIndexedAccessTypeNode,
	isLiteralTypeNode,
	isNumericLiteral,
	isObjectBindingPattern,
	isParenthesizedTypeNode,
	isPropertySignatureDeclaration,
	isStringLiteral,
	isTypeAliasDeclaration,
	isTypeQueryNode,
	isTypeReferenceNode,
	isUnionTypeNode,
	isVariableDeclaration,
} from "typescript/ast/is";
import { z } from "zod";
import {
	API,
	SignatureKind,
	SymbolFlags,
	TypeFlags,
	TypeFormatFlags,
	type Project,
	type Symbol as TsSymbol,
	type Type,
} from "typescript/sync";
import { escapeMdx } from "./mdx-dos-and-donts.ts";

const rowSchema = z.object({
	name: z.string(),
	required: z.boolean(),
	/** The type as TypeScript prints it, or each member of a union of literals in source order. */
	type: z.union([z.string(), z.array(z.string())]),
	/** The default as Markdown, such as `` `"md"` `` or a phrase from a `@default` tag. */
	default: z.string().optional(),
	/** The prop's JSDoc as one line, up to its first list, fence, or table. */
	description: z.string(),
});

const partSchema = z.object({
	/** The props that mantle declares, in declaration order. */
	rows: z.array(rowSchema),
	/** The other props that a page note names, such as a DOM attribute that the part handles. */
	extra: z.record(z.string(), rowSchema),
});

const dataSchema = z.record(z.string(), partSchema);

/** One row of a generated props table. */
type PropRow = z.infer<typeof rowSchema>;

/** The props of one part, such as `Dialog.Content`. */
type PartProps = z.infer<typeof partSchema>;

/** Each mantle part by its JSX name, such as `Dialog.Content` or `Button`. */
type PropsData = z.infer<typeof dataSchema>;

const repoRoot = path.resolve(import.meta.dirname, "../../..");
const mantleDir = path.join(repoRoot, "packages/mantle");
/** The mantle source root as TypeScript writes a declaration path: with `/` on every OS. */
const mantleSourcePrefix = `${mantleDir.replaceAll("\\", "/")}/src/`;
const docsDir = path.join(repoRoot, "apps/www/app/docs");
const cacheFile = path.join(repoRoot, "node_modules/.cache/mantle-props-tables.json");

/** A JavaScript literal, such as `"md"`, `0.5`, `false`, or `[]`. */
const literalPattern =
	/^(?:"[^"]*"|'[^']*'|-?\d[\d_.]*|true|false|null|undefined|\[\s*\]|\{\s*\})$/;

// Extraction

/** A JSDoc block split into its text and its tags, such as `default` and `deprecated`. */
type JsDoc = { text: string; tags: Map<string, string> };

/** Parses the source of one JSDoc block. `{@link Name}` becomes `` `Name` ``. */
function parseJsDoc(source: string): JsDoc {
	// Why from `/**`: the node starts at its leading trivia, such as a lint comment above it.
	const lines = source
		.slice(source.indexOf("/**"))
		.replace(/^\/\*\*\s*/, "")
		.replace(/\*\/\s*$/, "")
		.split("\n")
		.map((line) => line.replace(/^\s*\* ?/, ""));
	const tagStart = lines.findIndex((line) => line.startsWith("@"));
	const tags = new Map<string, string>();
	if (tagStart !== -1) {
		for (const block of lines
			.slice(tagStart)
			.join("\n")
			.split(/^(?=@)/m)) {
			const match = /^@(\w+)\s*([\s\S]*)$/.exec(block);
			if (match?.[1] != null && !tags.has(match[1])) {
				tags.set(match[1], (match[2] ?? "").trim());
			}
		}
	}
	const text = (tagStart === -1 ? lines : lines.slice(0, tagStart))
		.join("\n")
		.replace(/\{@link(?:code|plain)? ([^}|\s]+)[^}]*\}/g, "`$1`");
	return { text: text.trim(), tags };
}

const textOf = (project: Project, handle: TsSymbol["declarations"][number], node: Node) =>
	project.program.getSourceFile(handle.path)?.text.slice(node.pos, node.end).trim() ?? "";

/**
 * The JSDoc of the first declaration of a symbol that has one. Why not the
 * checker's text: it joins the JSDoc of each declaration, so a prop that two
 * union members declare reads as two descriptions.
 */
function jsDocOf(project: Project, symbol: TsSymbol): JsDoc {
	// Why `never` last: a union member that forbids the prop says why it cannot take it, not what it does.
	const declarations = symbol.declarations
		.map((handle) => ({ handle, node: handle.resolve(project) }))
		.toSorted(
			(first, second) => Number(isNever(project, first)) - Number(isNever(project, second)),
		);
	for (const { handle, node } of declarations) {
		const block = node?.jsDoc?.at(-1);
		if (block != null) {
			return parseJsDoc(textOf(project, handle, block));
		}
	}
	return { text: "", tags: new Map() };
}

type Declaration = { handle: TsSymbol["declarations"][number]; node: Node | undefined };

const isNever = (project: Project, { handle, node }: Declaration) =>
	node != null &&
	isPropertySignatureDeclaration(node) &&
	node.type != null &&
	textOf(project, handle, node.type) === "never";

/** The text of a JSDoc as one line: its paragraphs up to the first list, fence, or table. */
function descriptionOf(text: string): string {
	const paragraphs: string[] = [];
	for (const paragraph of text.split(/\n\s*\n/)) {
		const trimmed = paragraph.trim();
		if (/^(?:[-*+] |\d+\. |```|~~~|\|)/.test(trimmed)) {
			break;
		}
		paragraphs.push(trimmed.replace(/\s+/g, " "));
	}
	return paragraphs.join(" ").trim();
}

/** Removes parentheses that wrap the whole type, such as `((open: boolean) => void)`. */
function unwrap(text: string): string {
	if (!(text.startsWith("(") && text.endsWith(")"))) {
		return text;
	}
	let depth = 0;
	for (let index = 0; index < text.length - 1; index++) {
		if (text[index] === "(") {
			depth++;
		} else if (text[index] === ")") {
			depth--;
		}
		if (depth === 0) {
			return text;
		}
	}
	return text.slice(1, -1);
}

/** The symbol that an alias, such as an import, stands for. */
const unaliased = (project: Project, symbol: TsSymbol) =>
	(symbol.flags & SymbolFlags.Alias) !== 0 ? project.checker.getAliasedSymbol(symbol) : symbol;

/** The literal values of a union type node in source order, through parentheses and type aliases. */
function literalOrder(project: Project, node: Node | undefined, depth = 0): unknown[] {
	if (node == null || depth > 8) {
		return [];
	}
	if (isUnionTypeNode(node)) {
		return node.types.flatMap((member) => literalOrder(project, member, depth + 1));
	}
	if (isParenthesizedTypeNode(node)) {
		return literalOrder(project, node.type, depth + 1);
	}
	if (isLiteralTypeNode(node)) {
		if (isStringLiteral(node.literal)) {
			return [node.literal.text];
		}
		return isNumericLiteral(node.literal) ? [Number(node.literal.text)] : [];
	}
	if (isTypeReferenceNode(node)) {
		const symbol = project.checker.getSymbolAtLocation(node.typeName);
		const declaration = symbol && unaliased(project, symbol).declarations[0]?.resolve(project);
		return declaration != null && isTypeAliasDeclaration(declaration)
			? literalOrder(project, declaration.type, depth + 1)
			: [];
	}
	if (isIndexedAccessTypeNode(node)) {
		// Why: a type such as `(typeof sizes)[number]` lists the values of a const array.
		const query = isParenthesizedTypeNode(node.objectType) ? node.objectType.type : node.objectType;
		const target = isTypeQueryNode(query)
			? project.checker.getSymbolAtLocation(query.exprName)?.valueDeclaration
			: undefined;
		const declaration = target?.resolve(project);
		return target != null && declaration != null
			? [...textOf(project, target, declaration).matchAll(/"([^"\\]*)"/g)].map((match) => match[1])
			: [];
	}
	return [];
}

function typeOf(project: Project, symbol: TsSymbol): string | string[] {
	const { checker } = project;
	const type = checker.getTypeOfSymbol(symbol);
	if (type == null) {
		return "unknown";
	}
	const nonNullable = checker.getNonNullableType(type) ?? type;
	if (nonNullable.isUnionType()) {
		const members = nonNullable.getTypes();
		if (
			members.length <= 20 &&
			members.every((member) => member.isStringLiteralType() || member.isNumberLiteralType())
		) {
			// Why the source order: the checker sorts a union, so `"xs" | "sm" | "md"` prints as `"md" | "sm" | "xs"`.
			const order = symbol.declarations.flatMap((handle) => {
				const declaration = handle.resolve(project);
				return literalOrder(
					project,
					declaration != null && isPropertySignatureDeclaration(declaration)
						? declaration.type
						: undefined,
				);
			});
			const rank = (member: Type) => {
				const index = order.indexOf("value" in member ? member.value : undefined);
				return index === -1 ? order.length : index;
			};
			return members
				.toSorted((first, second) => rank(first) - rank(second))
				.map((member) => checker.typeToString(member));
		}
	}
	if (nonNullable.isUnionType() && nonNullable.getTypes().length > 20) {
		// Why the source text: a long union, such as `CountryCode`, reads better as its alias name.
		// Why mantle's: a DOM declaration, such as `color: string` on a span, is wider than the intersected prop.
		for (const handle of symbol.declarations.filter((item) =>
			item.path.startsWith(mantleSourcePrefix),
		)) {
			const declaration = handle.resolve(project);
			if (declaration != null && isPropertySignatureDeclaration(declaration) && declaration.type) {
				return textOf(project, handle, declaration.type);
			}
		}
	}
	if (nonNullable.isUnionType()) {
		// Why: two union members can each declare the prop, so its type repeats, such as `(() => void) | (() => void)`.
		const members = nonNullable.getTypes().map((member) => {
			const text = checker.typeToString(member, undefined, TypeFormatFlags.NoTruncation);
			return text.includes("=>") ? `(${text})` : text;
		});
		const unique = [...new Set(members)];
		if (unique.length < members.length) {
			return unwrap(unique.join(" | "));
		}
	}
	const text = checker.typeToString(type, undefined, TypeFormatFlags.NoTruncation);
	return (symbol.flags & SymbolFlags.Optional) === 0
		? text
		: unwrap(text.replace(/ \| undefined$/, ""));
}

/** A `@default` tag as Markdown: a literal or a single token in backticks, a phrase as written. */
function formatDefault(text: string | undefined): string | undefined {
	if (text == null || text === "") {
		return undefined;
	}
	const isCode =
		literalPattern.test(text) ||
		!/\s/.test(text) ||
		/^<[\s\S]*>$|^\{[\s\S]*\}$|^\[[\s\S]*\]$/.test(text);
	return text.startsWith("`") || !isCode ? text : `\`${text}\``;
}

/**
 * The literal defaults in a component's props destructuring, such as
 * `size = "xs"`. They beat a `@default` tag: a part can change the default of
 * a prop that it shares with another component.
 */
function bindingDefaults(project: Project, component: TsSymbol): Map<string, string> {
	const handle = unaliased(project, component).valueDeclaration;
	const declaration = handle?.resolve(project);
	const defaults = new Map<string, string>();
	if (handle == null || declaration == null) {
		return defaults;
	}
	const fn = isVariableDeclaration(declaration) ? declaration.initializer : declaration;
	const pattern =
		fn != null && (isArrowFunction(fn) || isFunctionExpression(fn) || isFunctionDeclaration(fn))
			? fn.parameters[0]?.name
			: undefined;
	if (pattern == null || !isObjectBindingPattern(pattern)) {
		return defaults;
	}
	for (const element of pattern.elements) {
		const key = element.propertyName ?? element.name;
		if (key == null) {
			continue;
		}
		const name = isIdentifier(key) || isStringLiteral(key) ? key.text : undefined;
		const initializer = element.initializer && textOf(project, handle, element.initializer);
		if (name != null && initializer != null && literalPattern.test(initializer)) {
			defaults.set(name, `\`${initializer}\``);
		}
	}
	return defaults;
}

function rowOf(project: Project, symbol: TsSymbol, defaults: Map<string, string>): PropRow {
	const { text, tags } = jsDocOf(project, symbol);
	return {
		name: symbol.name,
		required: (symbol.flags & SymbolFlags.Optional) === 0,
		type: typeOf(project, symbol),
		default: defaults.get(symbol.name) ?? formatDefault(tags.get("default")?.replace(/\s+/g, " ")),
		description: descriptionOf(text),
	};
}

const isDeprecated = (project: Project, symbol: TsSymbol) =>
	project.checker.getJsDocTagsOfSymbol(symbol).some((tag) => tag.name === "deprecated");

/** Whether a prop stays out of the default table: typed `never`, deprecated, or the internal `data-slot`. */
function isHidden(project: Project, symbol: TsSymbol): boolean {
	if (symbol.name === "data-slot" || isDeprecated(project, symbol)) {
		return true;
	}
	const type = project.checker.getTypeOfSymbol(symbol);
	const nonNullable = type && project.checker.getNonNullableType(type);
	return nonNullable != null && (nonNullable.flags & TypeFlags.Never) !== 0;
}

/** The props of a component, or `undefined` when the symbol is not a component. */
function partProps(
	project: Project,
	component: TsSymbol,
	requested: ReadonlySet<string> | undefined,
): PartProps | undefined {
	const { checker } = project;
	const type = checker.getTypeOfSymbol(component);
	const [signature] = type ? checker.getSignaturesOfType(type, SignatureKind.Call) : [];
	if (signature == null) {
		return undefined;
	}
	const propsType = checker.getParameterType(signature, 0);
	const rows: PropRow[] = [];
	const extra: Record<string, PropRow> = {};
	if (propsType == null) {
		return { rows, extra };
	}
	const defaults = bindingDefaults(project, component);
	const symbols = new Map(
		checker.getPropertiesOfType(propsType).map((symbol) => [symbol.name, symbol]),
	);
	// Why each member: the checker lists only the props that every member of a union shares.
	const partial = new Set<string>();
	for (const member of propsType.isUnionType() ? propsType.getTypes() : []) {
		for (const symbol of checker.getPropertiesOfType(member)) {
			if (!symbols.has(symbol.name)) {
				symbols.set(symbol.name, symbol);
				partial.add(symbol.name);
			}
		}
	}
	for (const symbol of symbols.values()) {
		const row = () => {
			const props = rowOf(project, symbol, defaults);
			return partial.has(symbol.name) ? { ...props, required: false } : props;
		};
		// Why not `never`: a member that forbids a DOM prop, such as `aria-pressed` on a selectable Chip, does not make it a mantle prop.
		const isMantle = symbol.declarations.some(
			(handle) =>
				handle.path.startsWith(mantleSourcePrefix) &&
				!isNever(project, { handle, node: handle.resolve(project) }),
		);
		const candidate = isMantle && !isHidden(project, symbol) ? row() : undefined;
		// Why: a `children` or `ref` with no JSDoc tells the reader nothing that the type does not.
		const isBare =
			candidate?.description === "" && (symbol.name === "children" || symbol.name === "ref");
		if (candidate != null && !isBare) {
			rows.push(candidate);
		} else if (requested?.has(symbol.name) && !isHidden(project, symbol)) {
			extra[symbol.name] = candidate ?? row();
		}
	}
	return { rows, extra };
}

/** The source entry of each public `@ngrok/mantle` subpath. */
function entryFiles(): string[] {
	const manifest = z
		.object({ exports: z.record(z.string(), z.unknown()) })
		.parse(JSON.parse(readFileSync(path.join(mantleDir, "package.json"), "utf8")));
	return Object.values(manifest.exports).flatMap((target) => {
		const source: unknown =
			typeof target === "object" && target != null
				? Object.getOwnPropertyDescriptor(target, "@ngrok/src-live-types")?.value
				: undefined;
		return typeof source === "string" && /\.tsx?$/.test(source)
			? [path.join(mantleDir, source)]
			: [];
	});
}

/**
 * Reads each component and namespace part that `@ngrok/mantle` exports with
 * the TypeScript checker. `requests` names the props outside mantle, such as
 * DOM attributes, that a page note adds to a part's table.
 */
function extractPropsData(requests: ReadonlyMap<string, ReadonlySet<string>>): PropsData {
	const api = new API({ cwd: repoRoot });
	try {
		const snapshot = api.createSnapshot({ openProjects: [path.join(mantleDir, "tsconfig.json")] });
		const [project] = snapshot.getProjects();
		if (project == null) {
			throw new Error("TypeScript opened no project for packages/mantle/tsconfig.json.");
		}
		const { checker, program } = project;
		const data: PropsData = {};
		for (const file of entryFiles()) {
			const sourceFile = program.getSourceFile(file);
			const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
			if (moduleSymbol == null) {
				throw new Error(`TypeScript cannot read the mantle entry ${file}.`);
			}
			for (const exported of checker.getExportsOfModule(moduleSymbol)) {
				const symbol =
					(exported.flags & SymbolFlags.Alias) !== 0
						? checker.getAliasedSymbol(exported)
						: exported;
				if (
					!/^[A-Z]/.test(exported.name) ||
					(symbol.flags & SymbolFlags.Value) === 0 ||
					exported.name in data ||
					isDeprecated(project, symbol)
				) {
					continue;
				}
				const props = partProps(project, symbol, requests.get(exported.name));
				if (props != null) {
					data[exported.name] = props;
					continue;
				}
				const namespaceType = checker.getTypeOfSymbol(symbol);
				for (const member of namespaceType ? checker.getPropertiesOfType(namespaceType) : []) {
					const name = `${exported.name}.${member.name}`;
					const memberProps =
						/^[A-Z]/.test(member.name) && !isDeprecated(project, member)
							? partProps(project, member, requests.get(name))
							: undefined;
					if (memberProps != null) {
						data[name] = memberProps;
					}
				}
			}
		}
		return data;
	} finally {
		api.close();
	}
}

// Loading

/**
 * A hash of the inputs of the extraction: the mantle source, its configs, the
 * lockfile, the shared configs, and this file. It also keys Vitest's module cache for the docs pages.
 */
function mantleSourceHash(): string {
	const hash = createHash("sha256");
	const files = globSync(["src/**/*.{ts,tsx}", "package.json", "tsconfig*.json"], {
		cwd: mantleDir,
		absolute: true,
		ignore: ["**/*.test.{ts,tsx}"],
	}).toSorted();
	// Why the lockfile and the shared configs: a dependency or a base tsconfig can change a resolved prop type.
	const shared = globSync(["pnpm-lock.yaml", "config/tsconfig/*.{json,ts}"], {
		cwd: repoRoot,
		absolute: true,
	}).toSorted();
	for (const file of [...files, ...shared, import.meta.filename]) {
		hash.update(file).update(readFileSync(file));
	}
	return hash.digest("hex");
}

type Loaded = { requests: ReadonlySet<string>; data: PropsData };

const cacheSchema = z.object({ key: z.string(), data: dataSchema });

let pending: Promise<Loaded> | undefined;

/** Each `Part.prop` that a page note names across the docs. */
function docsRequests(): Map<string, Set<string>> {
	const requests = new Map<string, Set<string>>();
	for (const file of globSync("**/*.mdx", { cwd: docsDir, absolute: true })) {
		for (const marker of findMarkers(readFileSync(file, "utf8"))) {
			const names = requests.get(marker.of) ?? new Set();
			for (const name of marker.notes.keys()) {
				names.add(name);
			}
			requests.set(marker.of, names);
		}
	}
	return requests;
}

/**
 * Returns the props of each mantle part. The first call in a process reads
 * the disk cache, or runs the TypeScript checker when the mantle source or a
 * page note changed. Later calls share the result until {@link resetPropsData}.
 */
function loadPropsData(): Promise<Loaded> {
	pending ??= Promise.resolve().then(() => {
		const requests = docsRequests();
		const flat = new Set(
			[...requests].flatMap(([part, names]) => [...names].map((name) => `${part}#${name}`)),
		);
		// Why the TypeScript version: a new checker can print a type differently from the same source.
		const key = createHash("sha256")
			.update(typescriptVersion)
			.update(mantleSourceHash())
			.update([...flat].toSorted().join("\n"))
			.digest("hex");
		try {
			const cached = cacheSchema.parse(JSON.parse(readFileSync(cacheFile, "utf8")));
			if (cached.key === key) {
				return { requests: flat, data: cached.data };
			}
		} catch {
			// Why: a missing or corrupt cache means a fresh extraction.
		}
		const data = extractPropsData(requests);
		mkdirSync(path.dirname(cacheFile), { recursive: true });
		// Why a rename: parallel test workers can write the cache at once, and a rename is atomic.
		const temporary = `${cacheFile}.${process.pid}.${threadId}.${randomUUID()}`;
		writeFileSync(temporary, JSON.stringify({ key, data }));
		renameSync(temporary, cacheFile);
		return { requests: flat, data };
	});
	// Why: a failed extraction must not stick, so the next request in a dev server tries again.
	const loading = pending;
	void loading.catch(() => resetPropsData());
	return loading;
}

/** Drops the loaded props, so the next {@link loadPropsData} reads the mantle source again. */
function resetPropsData(): void {
	pending = undefined;
}

// Markers

/** One `<PropsTable of="…">` marker in a page, with the notes it adds to rows. */
type Marker = { of: string; notes: Map<string, string>; start: number; end: number };

const markerPattern =
	/^<PropsTable of="([\w.]+)"(?: ?\/>|>\r?\n([\s\S]*?)^<\/PropsTable>)[ \t\r]*$/gm;

/** The ranges of the code fences in a source, so a page can show the marker in a code sample. */
function fenceRanges(source: string): Array<[number, number]> {
	const ranges: Array<[number, number]> = [];
	let open: { index: number; fence: string } | undefined;
	// Why the fence and the rest of the line: a fence closes only on the same character, at least as long, with nothing after it.
	for (const match of source.matchAll(/^[ \t]*(`{3,}|~{3,})(.*)$/gm)) {
		const fence = match[1] ?? "";
		if (open == null) {
			open = { index: match.index, fence };
		} else if (
			fence.startsWith(open.fence.charAt(0)) &&
			fence.length >= open.fence.length &&
			(match[2] ?? "").trim() === ""
		) {
			ranges.push([open.index, match.index]);
			open = undefined;
		}
	}
	return ranges;
}

/** Each marker outside a code fence. Throws on a note that is not one `` - `prop`: text `` line. */
function findMarkers(source: string): Marker[] {
	if (!source.includes("<PropsTable")) {
		return [];
	}
	const fences = fenceRanges(source);
	const markers: Marker[] = [];
	for (const match of source.matchAll(markerPattern)) {
		if (fences.some(([start, end]) => match.index > start && match.index < end)) {
			continue;
		}
		const of = match[1] ?? "";
		const notes = new Map<string, string>();
		for (const line of (match[2] ?? "").split(/\r?\n/)) {
			if (line.trim() === "") {
				continue;
			}
			const note = /^- `([\w-]+)`: (.+)$/.exec(line.trimEnd());
			if (note?.[1] == null || note[2] == null) {
				throw new Error(
					`A note in <PropsTable of="${of}"> must be one line such as "- \`prop\`: text". Line: ${line}`,
				);
			}
			notes.set(note[1], note[2]);
		}
		markers.push({ of, notes, start: match.index, end: match.index + match[0].length });
	}
	// Why: MDX renders a marker that the pattern misses as an unknown element, so the table would vanish without an error.
	for (const tag of source.matchAll(/^[ \t]*<PropsTable\b.*$/gm)) {
		const inFence = fences.some(([start, end]) => tag.index > start && tag.index < end);
		if (!inFence && !markers.some((marker) => marker.start === tag.index)) {
			throw new Error(
				`Cannot read this marker: ${tag[0].trim()}. Write <PropsTable of="Part" /> or a <PropsTable of="Part"> block of notes, at the start of a line.`,
			);
		}
	}
	return markers;
}

// Rendering

/** Escapes each pipe that a table cell does not escape yet. GFM reads one even inside a code span. */
const escapePipes = (text: string) => text.replace(/(?<!\\)\|/g, "\\|");

/** A code span that holds `text`, with a longer fence when the text has a backtick. */
const codeSpan = (text: string) => (text.includes("`") ? `\`\` ${text} \`\`` : `\`${text}\``);

function renderRow(row: PropRow, note: string | undefined): string {
	const type = Array.isArray(row.type) ? row.type.map(codeSpan).join(" | ") : codeSpan(row.type);
	const description = [escapeMdx(row.description), note].filter(Boolean).join(" ");
	return `| ${[
		codeSpan(row.required ? row.name : `${row.name}?`),
		type,
		row.default == null ? "" : escapeMdx(row.default),
		description,
	]
		.map(escapePipes)
		.join(" | ")} |`;
}

/** The table of one marker: the part's rows, then the rows that its notes add. */
function renderTable(marker: Marker, props: PartProps): string {
	const notes = new Map(marker.notes);
	const lines = props.rows.map((row) => {
		const note = notes.get(row.name);
		notes.delete(row.name);
		return renderRow(row, note);
	});
	for (const [name, note] of notes) {
		const row = props.extra[name];
		if (row == null) {
			throw new Error(
				`<PropsTable of="${marker.of}"> has a note on \`${name}\`, which its props type does not have.`,
			);
		}
		// Why the note alone: the JSDoc of a DOM attribute is generic, and the note says what this part does with it.
		lines.push(renderRow({ ...row, description: "" }, note));
	}
	if (lines.length === 0) {
		throw new Error(
			`<PropsTable of="${marker.of}"> has no props to show. Add a note for a prop it takes, or remove the marker.`,
		);
	}
	return ["| Prop | Type | Default | Description |", "| --- | --- | --- | --- |", ...lines].join(
		"\n",
	);
}

/**
 * Throws on a hand-written props table in the section of a part: under a
 * heading that names the part, or directly under `## API Reference` on the
 * page of a component. A section with a marker can keep a table with other
 * columns, such as the arguments of a render prop, but not a second
 * `Prop | Type | Default | Description` table.
 */
function assertNoHandTables(source: string, data: PropsData): void {
	const fences = fenceRanges(source);
	const title = /^title: (.+)$/m.exec(source)?.[1]?.replace(/\s/g, "");
	let part: string | undefined;
	let hasMarker = false;
	for (const match of source.matchAll(
		/^(#{2,3}) (.+)$|^\| *Prop *\|( *Type *\| *Default *\|)?|^<PropsTable /gm,
	)) {
		if (fences.some(([start, end]) => match.index > start && match.index < end)) {
			continue;
		}
		if (match[1] != null) {
			const heading = match[2]?.replace(/`/g, "");
			hasMarker = false;
			if (match[1] === "###") {
				part = heading;
			} else {
				part = heading === "API Reference" ? title : undefined;
			}
		} else if (match[0].startsWith("<")) {
			hasMarker = true;
		} else if (part != null && part in data && (!hasMarker || match[3] != null)) {
			throw new Error(
				`The props table of ${part} is hand-written. Replace it with <PropsTable of="${part}" />, which writes it from the types.`,
			);
		}
	}
}

/**
 * Replaces each `<PropsTable of="Part.Name" />` marker in a docs page with the
 * part's props table, written from its TypeScript props type and JSDoc. A note
 * line in the marker adds page text to a row, or adds a row for a prop that
 * mantle does not declare, such as `className`. The page, its `.md` twin, and
 * `llms-full.txt` all read the result.
 *
 * Throws on a marker that names no part, a note on a prop that the part does
 * not take, and a hand-written table for a part.
 *
 * @example
 * await fillPropsTables('### Dialog.Trigger\n\n<PropsTable of="Dialog.Trigger" />\n');
 * // "### Dialog.Trigger\n\n| Prop | Type | Default | Description |\n| --- | … |\n| `asChild?` | `boolean` | `false` | …"
 */
async function fillPropsTables(source: string): Promise<string> {
	const markers = findMarkers(source);
	let { requests, data } = await loadPropsData();
	// Why: a note that a dev server has not read yet names a prop the loaded data skipped.
	const stale = markers.some((marker) =>
		[...marker.notes.keys()].some(
			(name) =>
				!requests.has(`${marker.of}#${name}`) &&
				!data[marker.of]?.rows.some((row) => row.name === name),
		),
	);
	if (stale) {
		resetPropsData();
		({ requests, data } = await loadPropsData());
	}
	assertNoHandTables(source, data);
	let filled = source;
	for (const marker of markers.toReversed()) {
		const props = data[marker.of];
		if (props == null) {
			throw new Error(`<PropsTable of="${marker.of}"> names no part that @ngrok/mantle exports.`);
		}
		filled = `${filled.slice(0, marker.start)}${renderTable(marker, props)}${filled.slice(marker.end)}`;
	}
	return filled;
}

export {
	//,
	fillPropsTables,
	loadPropsData,
	mantleSourceHash,
	resetPropsData,
	type PartProps,
	type PropRow,
	type PropsData,
};
