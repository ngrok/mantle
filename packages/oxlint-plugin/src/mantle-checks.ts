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

/** Adds the names that a binding pattern declares. A default value or a type annotation declares nothing. */
function addBindings(pattern: unknown, out: Set<string>): void {
	if (Array.isArray(pattern)) {
		pattern.forEach((item) => addBindings(item, out));
		return;
	}
	if (!isRecord(pattern)) {
		return;
	}
	switch (pattern.type) {
		case "Identifier":
			if (typeof pattern.name === "string") {
				out.add(pattern.name);
			}
			return;
		case "ObjectPattern":
			return addBindings(pattern.properties, out);
		case "Property":
			return addBindings(pattern.value, out);
		case "ArrayPattern":
			return addBindings(pattern.elements, out);
		case "AssignmentPattern":
			return addBindings(pattern.left, out);
		case "RestElement":
			return addBindings(pattern.argument, out);
		case "TSParameterProperty":
			return addBindings(pattern.parameter, out);
	}
}

/**
 * Every name that a program declares outside its imports: variables, functions, classes,
 * parameters, and catch parameters. A local declaration can shadow an import, and its JSX is then
 * not the imported part, so the import readers drop these names for the whole file.
 */
function declaredNames(program: unknown): Set<string> {
	const names = new Set<string>();
	const visit = (node: unknown): void => {
		if (Array.isArray(node)) {
			node.forEach(visit);
			return;
		}
		if (!isRecord(node) || typeof node.type !== "string") {
			return;
		}
		if (
			node.type === "VariableDeclarator" ||
			node.type === "FunctionDeclaration" ||
			node.type === "FunctionExpression" ||
			node.type === "ClassDeclaration" ||
			node.type === "ClassExpression"
		) {
			addBindings(node.id, names);
		}
		addBindings(node.params, names);
		if (node.type === "CatchClause") {
			addBindings(node.param, names);
		}
		for (const [key, value] of Object.entries(node)) {
			// Why skip `parent`: oxlint links each node to its parent, and the walk must not loop.
			if (key !== "parent" && typeof value === "object") {
				visit(value);
			}
		}
	};
	visit(program);
	return names;
}

/**
 * Reads the mantle imports of a program.
 *
 * @example
 * mantleImports(program); // import { Button as B } from "@ngrok/mantle/button"
 * // => Map { "B" => { specifier: "@ngrok/mantle/button", name: "Button" } }
 */
export function mantleImports(program: unknown): Map<string, MantleImport> {
	const imports = new Map<string, MantleImport>();
	const declared = declaredNames(program);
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
			if (
				!isRecord(item) ||
				!isRecord(item.local) ||
				typeof item.local.name !== "string" ||
				declared.has(item.local.name)
			) {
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

/**
 * The string values an attribute can take: a literal, or each branch of a ternary. A branch that
 * the code does not show is `undefined`, so a check can tell "every value is known" apart.
 */
function stringValues(node: unknown): (string | undefined)[] {
	if (isRecord(node) && node.type === "JSXExpressionContainer") {
		return stringValues(node.expression);
	}
	if (isRecord(node) && node.type === "ConditionalExpression") {
		return [...stringValues(node.consequent), ...stringValues(node.alternate)];
	}
	return [
		isRecord(node) && typeof node.value === "string" && node.type === "Literal"
			? node.value
			: undefined,
	];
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
	if (types.every((type) => type === "hidden")) {
		return null;
	}
	const type = types.find((value) => value != null && value !== "hidden");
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

/** Every local name a program imports, from any module, that no local declaration shadows. */
export function importedNames(program: unknown): Set<string> {
	const names = new Set<string>();
	const declared = declaredNames(program);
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
			if (
				isRecord(item) &&
				isRecord(item.local) &&
				typeof item.local.name === "string" &&
				!declared.has(item.local.name)
			) {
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
			const value = item == null ? null : staticValue(item);
			// Why: `aria-label=""`, `{null}`, or a bare attribute gives the button no name. An
			// expression (`undefined` here) can hold a name, so it passes.
			return (
				value === undefined ||
				typeof value === "number" ||
				(typeof value === "string" && value.trim() !== "")
			);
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

/** The name of the function a call invokes: `cx` for `cx()` and for `utils.cx()`. */
function calleeName(node: AstRecord): string | undefined {
	const callee = isRecord(node.callee) ? node.callee : undefined;
	const target = callee?.type === "MemberExpression" ? callee.property : callee;
	return isRecord(target) && target.type === "Identifier" && typeof target.name === "string"
		? target.name
		: undefined;
}

const CLASS_FUNCTIONS = new Set([
	"classNames",
	"clsx",
	"cn",
	"cva",
	"cx",
	"tv",
	"twJoin",
	"twMerge",
]);

/** How a class call reads an object: keys as classes (`cx`), or values as classes (`cva`, `tv`). */
type ObjectMode = "classes" | "recipe";

/** Calls whose objects are recipes: the keys are option names and the values are classes. */
const RECIPE_FUNCTIONS = new Set(["cva", "tv"]);

/** The name of a non-computed property key, or `undefined`. */
function keyText(property: AstRecord): string | undefined {
	const key = property.computed === true || !isRecord(property.key) ? undefined : property.key;
	// Why `name ?? value`: an Identifier key has a name, and a Literal key has a value.
	const text = key?.name ?? key?.value;
	return typeof text === "string" ? text : undefined;
}

/**
 * The classes in an object under a class call. In a class dictionary such as `cx({ "p-4": on })`
 * the keys are classes and the values are conditions. In a `cva` or `tv` recipe the keys are
 * option names and the values are classes, except `defaultVariants`, and a `compoundVariants`
 * entry holds classes only under `class` or `className`.
 */
function objectClassStrings(node: AstRecord, mode: ObjectMode): string[] {
	return (Array.isArray(node.properties) ? node.properties : []).flatMap((property) => {
		if (!isRecord(property) || property.type !== "Property") {
			return [];
		}
		const name = keyText(property);
		if (mode === "classes") {
			return name == null ? [] : [name];
		}
		if (name === "defaultVariants") {
			return [];
		}
		if (name === "compoundVariants" && isRecord(property.value)) {
			const entries = Array.isArray(property.value.elements) ? property.value.elements : [];
			return entries.flatMap((entry) =>
				isRecord(entry) && Array.isArray(entry.properties)
					? entry.properties.flatMap((item) =>
							isRecord(item) && ["class", "className"].includes(keyText(item) ?? "")
								? classStrings(item.value, mode)
								: [],
						)
					: [],
			);
		}
		return classStrings(property.value, mode);
	});
}

/** Every string in a class position under a `className` value. A call to another function or a comparison holds data. */
function classStrings(node: unknown, mode: ObjectMode = "classes"): string[] {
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
				...(Array.isArray(node.expressions) ? node.expressions : []).flatMap((item) =>
					classStrings(item, mode),
				),
			];
		case "JSXExpressionContainer":
		case "ParenthesizedExpression":
		case "TSAsExpression":
		case "TSSatisfiesExpression":
			return classStrings(node.expression, mode);
		case "ConditionalExpression":
			return [...classStrings(node.consequent, mode), ...classStrings(node.alternate, mode)];
		case "LogicalExpression":
			return [
				...(node.operator === "&&" ? [] : classStrings(node.left, mode)),
				...classStrings(node.right, mode),
			];
		case "ArrayExpression":
			return (Array.isArray(node.elements) ? node.elements : []).flatMap((item) =>
				classStrings(item, mode),
			);
		case "CallExpression": {
			const name = calleeName(node) ?? "";
			return CLASS_FUNCTIONS.has(name) && Array.isArray(node.arguments)
				? node.arguments.flatMap((item) =>
						classStrings(item, RECIPE_FUNCTIONS.has(name) ? "recipe" : "classes"),
					)
				: [];
		}
		case "ObjectExpression":
			return objectClassStrings(node, mode);
		default:
			return [];
	}
}

/** A Tailwind important class: `p-4!`, or the legacy `!p-4` and `hover:!p-4`. */
const IMPORTANT = /(^|:)!|!$/;

/**
 * Whether a class token has an important modifier. A `!` inside an arbitrary value, such as
 * `content-['Note:!']`, is part of the value, so the check removes bracketed and parenthesized
 * text first.
 */
function isImportant(token: string): boolean {
	let outside = "";
	let depth = 0;
	for (const char of token) {
		if (char === "[" || char === "(") {
			depth += 1;
		} else if ((char === "]" || char === ")") && depth > 0) {
			depth -= 1;
		} else if (depth === 0) {
			outside += char;
		}
	}
	return IMPORTANT.test(outside);
}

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
				.filter(isImportant),
		),
	];
	if (important.length === 0) {
		return null;
	}
	const list = important.map((token) => `\`${token}\``).join(", ");
	return `${list} ${important.length === 1 ? "overrides" : "override"} the styles of \`${part.label}\`. Use the part's variant or another part for this look. ${GAP}`;
}

const DOCS = "https://mantle.ngrok.com/components";

/**
 * The `mantle-no-hand-rolled-disclosure` report for a JSX opening element, or `null`. A
 * hand-written `aria-expanded` means the code wires its own disclosure. It often has no
 * `aria-controls`, unmounts the closed content so find-in-page misses it, and skips the motion
 * and keyboard contract that mantle's parts ship. An element that also sets `aria-haspopup`
 * opens a popup, such as a navigation sheet, so the check passes it.
 *
 * @example
 * noHandRolledDisclosure(openingOf("<Button aria-expanded={open} />"));
 * // => { attribute, message: "Do not set `aria-expanded` by hand. …" }
 */
export function noHandRolledDisclosure(
	opening: unknown,
): { attribute: AstRecord; message: string } | null {
	if (!isRecord(opening)) {
		return null;
	}
	const expanded = attribute(opening, "aria-expanded");
	if (expanded == null || attribute(opening, "aria-haspopup") != null) {
		return null;
	}
	return {
		attribute: expanded,
		message: `Do not set \`aria-expanded\` by hand. To show and hide content, use \`Accordion\` or \`Details\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion). They set \`aria-expanded\` and \`aria-controls\`, keep closed content findable, and animate. ${GAP}`,
	};
}

const ELEMENT_PART_LINKS: Readonly<Record<string, string>> = {
	details: `\`Details\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
	hr: `\`Separator\` from \`@ngrok/mantle/separator\` (${DOCS}/structure/separator)`,
	kbd: `\`Kbd\` from \`@ngrok/mantle/kbd\` (${DOCS}/data-display/kbd)`,
	summary: `\`Summary\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
};

/**
 * The `mantle-prefer-part` message for a raw `<hr>`, `<details>`, `<summary>`, or `<kbd>`, or
 * `null`. Each mantle part renders the same element with the theme's tokens, and
 * `Kbd` adds `translate="no"`.
 *
 * @example
 * preferPart(openingOf("<hr />"), new Set());
 * // => "Use `Separator` from `@ngrok/mantle/separator` (…) instead of a raw `<hr>`. …"
 */
export function preferPart(opening: unknown, allow: ReadonlySet<string>): string | null {
	if (!isRecord(opening) || !isRecord(opening.name) || opening.name.type !== "JSXIdentifier") {
		return null;
	}
	const tag = opening.name.name;
	if (typeof tag !== "string" || allow.has(tag)) {
		return null;
	}
	const part = ELEMENT_PART_LINKS[tag];
	return part == null ? null : `Use ${part} instead of a raw \`<${tag}>\`. ${GAP}`;
}

/** The mantle text controls and triggers that need an accessible name, by module and export path. */
const NAMED_CONTROLS: Readonly<Record<string, readonly string[]>> = {
	"@ngrok/mantle/input": ["Input", "InputCapture", "NumberInput", "PasswordInput", "SearchInput"],
	"@ngrok/mantle/select": ["Select.Trigger"],
	"@ngrok/mantle/text-area": ["TextArea"],
};

/** The attributes that name a control, or let a `<label htmlFor>` elsewhere name it. */
const NAMING_ATTRIBUTES = ["aria-label", "aria-labelledby", "id", "title"];

/** The export path a JSX name reads from a mantle import: `Select.Trigger` for `S.Trigger`. */
function partPath(
	opening: AstRecord,
	imports: MantleImports,
): { specifier: string; path: string } | null {
	const [first, ...rest] = nameSegments(opening.name);
	const use = first == null || /^[a-z]/.test(first) ? undefined : imports.get(first);
	if (use == null) {
		return null;
	}
	const head = use.name ?? rest.shift();
	return head == null ? null : { specifier: use.specifier, path: [head, ...rest].join(".") };
}

/** Whether an opening element sets a naming attribute or spreads props that can carry one. */
function hasName(opening: AstRecord): boolean {
	return attributes(opening).some(
		(item) =>
			item.type === "JSXSpreadAttribute" ||
			(isRecord(item.name) && NAMING_ATTRIBUTES.includes(String(item.name.name))),
	);
}

/**
 * Whether an element names the controls inside it: a `<label>`, mantle `Label`, `Field.Control`,
 * or an `Input` or `Select.Root` that sets a name or an `id`, which it passes to its
 * `InputCapture` or trigger.
 */
function namesDescendants(opening: AstRecord, imports: MantleImports): boolean {
	const segments = nameSegments(opening.name);
	if (segments.length === 1 && segments[0] === "label") {
		return true;
	}
	const part = partPath(opening, imports);
	if (part == null) {
		return false;
	}
	const key = `${part.specifier} ${part.path}`;
	return (
		(key === "@ngrok/mantle/input Input" && hasName(opening)) ||
		key === "@ngrok/mantle/label Label" ||
		key === "@ngrok/mantle/field Field.Control" ||
		key === "@ngrok/mantle/field Control" ||
		((key === "@ngrok/mantle/select Select.Root" || key === "@ngrok/mantle/select Root") &&
			hasName(opening))
	);
}

/**
 * Whether a control shows its own content that can name it: an `Input` that holds an
 * `InputCapture` (the rule checks the capture instead), or a `Select.Trigger` with a child other
 * than `Select.Value`.
 */
function hasOwnContent(element: AstRecord, path: string, imports: MantleImports): boolean {
	const children = (
		Array.isArray(element.children) ? element.children.filter(isRecord) : []
	).filter((child) => !isBlank(child));
	if (path === "Input") {
		return children.length > 0;
	}
	if (path !== "Select.Trigger") {
		return false;
	}
	return children.some((child) => {
		const opening =
			child.type === "JSXElement" && isRecord(child.openingElement) ? child.openingElement : null;
		const part = opening == null ? null : partPath(opening, imports);
		return part?.path !== "Select.Value";
	});
}

/** One report of `unlabeledControls`: the opening element and its message. */
export type UnlabeledControl = { node: AstRecord; message: string };

/**
 * Every mantle text control or `Select.Trigger` in a program that nothing names. A placeholder is
 * not a name: it disappears once the user types, and many screen readers do not read it. A
 * control passes when it sets `aria-label`, `aria-labelledby`, `id`, or `title`, spreads props,
 * shows its own content, sits inside a `<label>`, `Label`, `Field.Control`, or a named
 * `Select.Root`, or is the child of a component from another module, which can wrap it in a
 * label. The walk is top-down, so it needs no parent links.
 *
 * @example
 * unlabeledControls(program, imports); // <Input placeholder="Search" />
 * // => [{ node, message: "`Input` has no label. …" }]
 */
export function unlabeledControls(program: unknown, imports: MantleImports): UnlabeledControl[] {
	const found: UnlabeledControl[] = [];
	if (imports.size === 0) {
		return found;
	}
	// `named`: an enclosing element names the control. `enclosing`: the nearest enclosing element's
	// mantle path, `"component"` for a component from another module, which can wrap its children
	// in a label, or `null` for a host element or none.
	const visit = (node: unknown, scope: { named: boolean; enclosing: string | null }): void => {
		if (Array.isArray(node)) {
			node.forEach((item) => visit(item, scope));
			return;
		}
		const { named, enclosing } = scope;
		if (!isRecord(node) || typeof node.type !== "string") {
			return;
		}
		let inside = named;
		let nearest = enclosing;
		if (node.type === "JSXElement" && isRecord(node.openingElement)) {
			const opening = node.openingElement;
			const part = partPath(opening, imports);
			const [first] = nameSegments(opening.name);
			if (
				!named &&
				enclosing !== "component" &&
				part != null &&
				// Why: an `InputCapture` outside an `Input` in this file, such as in a fragment of
				// default children, gets its props from an `Input` that another site renders.
				(part.path !== "InputCapture" || enclosing === "Input") &&
				NAMED_CONTROLS[part.specifier]?.includes(part.path) === true &&
				!hasName(opening) &&
				!hasOwnContent(node, part.path, imports)
			) {
				found.push({
					node: opening,
					message: `\`${nameSegments(opening.name).join(".")}\` has no label. A placeholder is not a label: it disappears once the user types. Wrap the control in \`Field.Item\` with \`Field.Label\` and \`Field.Control\` from \`@ngrok/mantle/field\` (${DOCS}/forms/field). When the layout has no room for a visible label, give \`Field.Label\` the \`sr-only\` class, or set \`aria-label\`.`,
				});
			}
			inside = named || namesDescendants(opening, imports);
			nearest = part?.path ?? (first != null && /^[A-Z]/.test(first) ? "component" : null);
		}
		for (const [key, value] of Object.entries(node)) {
			// Why skip `parent`: oxlint links each node to its parent, and the walk must not loop.
			if (key !== "parent" && typeof value === "object") {
				visit(value, { named: inside, enclosing: nearest });
			}
		}
	};
	visit(program, { named: false, enclosing: null });
	return found;
}
