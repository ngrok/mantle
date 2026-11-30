/**
 * The checks behind the `mantle-*` rules, as pure functions over an ESTree node. They read the
 * node as plain data, so they accept oxlint's tree and oxc-parser's tree alike. The mantle docs
 * site's MCP `check` tool calls them too, so lint and `check` give one answer.
 */

type AstRecord = Record<string, unknown>;

function isRecord(value: unknown): value is AstRecord {
	return typeof value === "object" && value != null;
}

/** What a local name reads from a mantle import: an export, or the whole module for `import * as`. */
export type MantleImport = { specifier: string; name: string | undefined };

/** The local names that a file imports from `@ngrok/mantle` or one of its subpaths. */
export type MantleImports = ReadonlyMap<string, MantleImport>;

const MANTLE_SPECIFIER = /^@ngrok\/mantle(\/|$)/;

/**
 * Reads the mantle imports of a program.
 *
 * @example
 * mantleImports(program); // import { Button as B } from "@ngrok/mantle/button"
 * // => Map { "B" => { specifier: "@ngrok/mantle/button", name: "Button" } }
 */
export function mantleImports(program: unknown): Map<string, MantleImport> {
	const imports = new Map<string, MantleImport>();
	const body = isRecord(program) && Array.isArray(program.body) ? program.body : [];
	for (const statement of body) {
		if (
			!isRecord(statement) ||
			statement.type !== "ImportDeclaration" ||
			statement.importKind === "type" ||
			!isRecord(statement.source) ||
			typeof statement.source.value !== "string" ||
			!MANTLE_SPECIFIER.test(statement.source.value) ||
			!Array.isArray(statement.specifiers)
		) {
			continue;
		}
		const specifier = statement.source.value;
		for (const item of statement.specifiers) {
			if (!isRecord(item) || !isRecord(item.local) || typeof item.local.name !== "string") {
				continue;
			}
			const imported = isRecord(item.imported)
				? (item.imported.name ?? item.imported.value)
				: undefined;
			const name =
				item.type === "ImportDefaultSpecifier" ? "default" : importedName(item.type, imported);
			imports.set(item.local.name, { specifier, name });
		}
	}
	return imports;
}

/** The export a named specifier reads, or `undefined` for `import * as`. */
function importedName(type: unknown, imported: unknown): string | undefined {
	return type === "ImportSpecifier" && typeof imported === "string" ? imported : undefined;
}

/** The segments of a JSX element name: `["Dialog", "Content"]` for `Dialog.Content`. */
function nameSegments(name: unknown): string[] {
	if (!isRecord(name)) {
		return [];
	}
	if (name.type === "JSXIdentifier" && typeof name.name === "string") {
		return [name.name];
	}
	if (name.type === "JSXMemberExpression" && isRecord(name.property)) {
		const property = name.property.name;
		return typeof property === "string" ? [...nameSegments(name.object), property] : [];
	}
	return [];
}

/** The mantle part that a JSX opening element renders, as the code writes it, or `null`. */
function mantlePart(
	opening: AstRecord,
	imports: MantleImports,
): { label: string; use: MantleImport } | null {
	const segments = nameSegments(opening.name);
	const [first] = segments;
	const use = first == null || /^[a-z]/.test(first) ? undefined : imports.get(first);
	return use == null ? null : { label: segments.join("."), use };
}

function attributes(opening: AstRecord): AstRecord[] {
	return Array.isArray(opening.attributes) ? opening.attributes.filter(isRecord) : [];
}

function attribute(opening: AstRecord, name: string): AstRecord | undefined {
	return attributes(opening).find(
		(item) => item.type === "JSXAttribute" && isRecord(item.name) && item.name.name === name,
	);
}

/** The static value of an attribute: `true` when bare, the literal, or `undefined` for an expression. */
function staticValue(item: AstRecord): unknown {
	const value =
		isRecord(item.value) && item.value.type === "JSXExpressionContainer"
			? item.value.expression
			: item.value;
	if (value == null) {
		return true;
	}
	return isRecord(value) && value.type === "Literal" ? value.value : undefined;
}

/** The string values an attribute can take: a literal, or each branch of a ternary. `[]` when the code does not show them. */
function stringValues(node: unknown): string[] {
	if (!isRecord(node)) {
		return [];
	}
	switch (node.type) {
		case "Literal":
			return typeof node.value === "string" ? [node.value] : [];
		case "JSXExpressionContainer":
			return stringValues(node.expression);
		case "ConditionalExpression":
			return [...stringValues(node.consequent), ...stringValues(node.alternate)];
		default:
			return [];
	}
}

const INPUT_PARTS: Readonly<Record<string, string>> = {
	button: "`Button` from `@ngrok/mantle/button`",
	checkbox: "`Checkbox` from `@ngrok/mantle/checkbox`",
	radio: "`RadioGroup` from `@ngrok/mantle/radio-group`",
	range: "`Slider` from `@ngrok/mantle/slider`",
	reset: "`Button` from `@ngrok/mantle/button`",
	submit: '`Button` with `type="submit"` from `@ngrok/mantle/button`',
};

const ELEMENT_PARTS: Readonly<Record<string, string>> = {
	dialog: "`Dialog` from `@ngrok/mantle/dialog`",
	select: "`Select` from `@ngrok/mantle/select`",
	table: "`Table` from `@ngrok/mantle/table`",
	textarea: "`TextArea` from `@ngrok/mantle/text-area`",
};

/**
 * Whether the code shows that no person uses the input: `hidden` or `aria-hidden` set to an
 * on-value, or a literal `hidden` class. A value from an expression can be off, so it does not count.
 * Why `aria-hidden`: a spam honeypot is an `sr-only` input with `aria-hidden`, and no mantle part fits it.
 */
function isStaticallyHidden(opening: AstRecord): boolean {
	for (const name of ["hidden", "aria-hidden"]) {
		const item = attribute(opening, name);
		const value = item == null ? undefined : staticValue(item);
		if (value === true || (typeof value === "string" && value !== "" && value !== "false")) {
			return true;
		}
	}
	const className = attribute(opening, "className");
	const classes = className == null ? undefined : staticValue(className);
	return typeof classes === "string" && classes.split(/\s+/).includes("hidden");
}

/** The mantle part to use for an `<input>`, or `null` when no person sees or uses it. */
function inputPart(opening: AstRecord): string | null {
	if (isStaticallyHidden(opening)) {
		return null;
	}
	const typeAttribute = attribute(opening, "type");
	const types = typeAttribute == null ? ["text"] : stringValues(typeAttribute.value);
	if (types.length > 0 && types.every((type) => type === "hidden")) {
		return null;
	}
	const type = types.find((value) => value !== "hidden");
	return (type == null ? undefined : INPUT_PARTS[type]) ?? "`Input` from `@ngrok/mantle/input`";
}

const GAP = "If no mantle part fits, report the gap with the mantle MCP `report_gap` tool.";

/**
 * The `mantle-prefer-control` message for a raw form control, dialog, or table where mantle
 * ships the part, or `null`. An input that the code shows is hidden passes.
 *
 * @example
 * preferControl(openingOf('<textarea />'), new Set());
 * // => "Use `TextArea` from `@ngrok/mantle/text-area` instead of a raw `<textarea>`. …"
 */
export function preferControl(opening: unknown, allow: ReadonlySet<string>): string | null {
	if (!isRecord(opening) || !isRecord(opening.name) || opening.name.type !== "JSXIdentifier") {
		return null;
	}
	const tag = opening.name.name;
	if (typeof tag !== "string" || allow.has(tag)) {
		return null;
	}
	const part = tag === "input" ? inputPart(opening) : ELEMENT_PARTS[tag];
	return part == null ? null : `Use ${part} instead of a raw \`<${tag}>\`. ${GAP}`;
}

/** Whether a JSX child renders nothing a person sees: whitespace text or a comment container. */
function isBlank(child: AstRecord): boolean {
	return (
		(child.type === "JSXText" && typeof child.value === "string" && child.value.trim() === "") ||
		(child.type === "JSXExpressionContainer" &&
			isRecord(child.expression) &&
			child.expression.type === "JSXEmptyExpression")
	);
}

/**
 * Whether a JSX element is an icon: an `svg`, or an imported component whose name ends in `Icon`,
 * such as mantle's `Icon` or a Phosphor icon.
 */
function isIcon(node: AstRecord, importedNames: ReadonlySet<string>): boolean {
	if (node.type === "JSXFragment") {
		const children = (Array.isArray(node.children) ? node.children.filter(isRecord) : []).filter(
			(child) => !isBlank(child),
		);
		const [only] = children;
		return children.length === 1 && only != null && isIcon(only, importedNames);
	}
	if (node.type !== "JSXElement" || !isRecord(node.openingElement)) {
		return false;
	}
	const segments = nameSegments(node.openingElement.name);
	const [first] = segments;
	const last = segments.at(-1);
	if (first == null || last == null) {
		return false;
	}
	return (
		(segments.length === 1 && first === "svg") ||
		(last.endsWith("Icon") && importedNames.has(first))
	);
}

/** Every local name a program imports, from any module. */
export function importedNames(program: unknown): Set<string> {
	const names = new Set<string>();
	const body = isRecord(program) && Array.isArray(program.body) ? program.body : [];
	for (const statement of body) {
		if (
			!isRecord(statement) ||
			statement.type !== "ImportDeclaration" ||
			!Array.isArray(statement.specifiers)
		) {
			continue;
		}
		for (const item of statement.specifiers) {
			if (isRecord(item) && isRecord(item.local) && typeof item.local.name === "string") {
				names.add(item.local.name);
			}
		}
	}
	return names;
}

/**
 * The `mantle-prefer-icon-button` message for a mantle `Button` whose only content is an icon
 * and that has no accessible name, or `null`. A spread, `asChild`, or a `children` prop can carry
 * content or a name the code does not show, so the check passes them.
 *
 * @example
 * preferIconButton(elementOf("<Button><TrashIcon /></Button>"), imports, names);
 * // => "This `Button` shows only an icon and has no accessible name. …"
 */
export function preferIconButton(
	element: unknown,
	imports: MantleImports,
	names: ReadonlySet<string>,
): string | null {
	if (!isRecord(element) || element.type !== "JSXElement" || !isRecord(element.openingElement)) {
		return null;
	}
	const opening = element.openingElement;
	const part = mantlePart(opening, imports);
	if (
		part == null ||
		part.use.specifier !== "@ngrok/mantle/button" ||
		part.use.name !== "Button" ||
		part.label.includes(".")
	) {
		return null;
	}
	const items = attributes(opening);
	if (
		items.some((item) => item.type === "JSXSpreadAttribute") ||
		["asChild", "children"].some((name) => attribute(opening, name) != null) ||
		["aria-label", "aria-labelledby", "title"].some((name) => {
			const item = attribute(opening, name);
			// Why the empty check: `aria-label=""` gives the button no name.
			return item != null && staticValue(item) !== "" && staticValue(item) !== true;
		})
	) {
		return null;
	}
	const children = (
		Array.isArray(element.children) ? element.children.filter(isRecord) : []
	).filter((child) => !isBlank(child));
	const [only] = children;
	const iconOnly =
		children.length === 0
			? attribute(opening, "icon") != null
			: children.length === 1 && only != null && isIcon(only, names);
	return iconOnly
		? "This `Button` shows only an icon and has no accessible name. Use `IconButton` from `@ngrok/mantle/button`, which requires a `label`."
		: null;
}

/** Whether a call is to a class function such as `cx` or `cn`. */
function isClassCall(node: AstRecord): boolean {
	const callee = isRecord(node.callee) ? node.callee : undefined;
	const target = callee?.type === "MemberExpression" ? callee.property : callee;
	const name = isRecord(target) && target.type === "Identifier" ? target.name : undefined;
	return (
		typeof name === "string" &&
		["classNames", "clsx", "cn", "cva", "cx", "tv", "twJoin", "twMerge"].includes(name)
	);
}

/** Every string in a class position under a `className` value. A call to another function or a comparison holds data. */
function classStrings(node: unknown): string[] {
	if (!isRecord(node)) {
		return [];
	}
	switch (node.type) {
		case "Literal":
			return typeof node.value === "string" ? [node.value] : [];
		case "TemplateLiteral":
			return [
				...(Array.isArray(node.quasis) ? node.quasis : []).flatMap((quasi) =>
					isRecord(quasi) && isRecord(quasi.value) && typeof quasi.value.cooked === "string"
						? [quasi.value.cooked]
						: [],
				),
				...(Array.isArray(node.expressions) ? node.expressions : []).flatMap(classStrings),
			];
		case "JSXExpressionContainer":
		case "ParenthesizedExpression":
		case "TSAsExpression":
		case "TSSatisfiesExpression":
			return classStrings(node.expression);
		case "ConditionalExpression":
			return [...classStrings(node.consequent), ...classStrings(node.alternate)];
		case "LogicalExpression":
			return [
				...(node.operator === "&&" ? [] : classStrings(node.left)),
				...classStrings(node.right),
			];
		case "ArrayExpression":
			return (Array.isArray(node.elements) ? node.elements : []).flatMap(classStrings);
		case "CallExpression":
			return isClassCall(node) && Array.isArray(node.arguments)
				? node.arguments.flatMap(classStrings)
				: [];
		case "ObjectExpression":
			return (Array.isArray(node.properties) ? node.properties : []).flatMap((property) => {
				if (!isRecord(property) || property.type !== "Property" || property.computed === true) {
					return [];
				}
				const key = isRecord(property.key) ? property.key : undefined;
				// Why `name ?? value`: an Identifier key has a name, and a Literal key has a value.
				const keyText = key?.name ?? key?.value;
				return [...(typeof keyText === "string" ? [keyText] : []), ...classStrings(property.value)];
			});
		default:
			return [];
	}
}

/** A Tailwind important class: `p-4!`, or the legacy `!p-4` and `hover:!p-4`. */
const IMPORTANT = /(^|:)!|!$/;

/**
 * The `mantle-no-important-override` message for a mantle part whose `className` holds an
 * important class, or `null`. The `!` beats the part's own styles by definition.
 *
 * @example
 * noImportantOverride(openingOf('<Combobox.Item className="py-2!" />'), imports);
 * // => "`py-2!` overrides the styles of `Combobox.Item`. …"
 */
export function noImportantOverride(opening: unknown, imports: MantleImports): string | null {
	if (!isRecord(opening)) {
		return null;
	}
	const part = mantlePart(opening, imports);
	const className = part == null ? undefined : attribute(opening, "className");
	if (part == null || className == null) {
		return null;
	}
	const important = [
		...new Set(
			classStrings(className.value)
				.flatMap((text) => text.split(/\s+/))
				.filter((token) => IMPORTANT.test(token)),
		),
	];
	if (important.length === 0) {
		return null;
	}
	const list = important.map((token) => `\`${token}\``).join(", ");
	return `${list} ${important.length === 1 ? "overrides" : "override"} the styles of \`${part.label}\`. Use the part's variant or another part for this look. ${GAP}`;
}
