/**
 * The checks behind the `mantle-*` rules, as pure functions over an ESTree node. They read the
 * node as plain data, so they accept oxlint's tree and oxc-parser's tree alike. The mantle docs
 * site's MCP `check` tool calls them too, so lint and `check` give one answer.
 */

/**
 * The IDs of the rules that lint and the MCP `check` tool share. Lint reports each one as
 * `ngrok/<id>`, and `check` reports it as the diagnostic `code`.
 */
export type MantleRuleId =
	| "mantle-no-hand-rolled-disclosure"
	| "mantle-no-button-anchor"
	| "mantle-no-important-override"
	| "mantle-no-nested-dialog"
	| "mantle-no-off-grid-spacing"
	| "mantle-no-pressed-single-select"
	| "mantle-no-transition-all"
	| "mantle-no-vague-destructive-label"
	| "mantle-prefer-control"
	| "mantle-prefer-icon-button"
	| "mantle-prefer-icon-prop"
	| "mantle-prefer-part"
	| "mantle-prefer-visible-options"
	| "mantle-require-control-label"
	| "mantle-require-focusable-tooltip-trigger";

/**
 * The docs URL of a rule: its anchor on the Lint Rules page of the mantle docs site.
 *
 * @example
 * ruleDocsUrl("mantle-prefer-control");
 * // => "https://mantle.ngrok.com/lint-rules#mantle-prefer-control"
 */
export function ruleDocsUrl(id: string): string {
	return `https://mantle.ngrok.com/lint-rules#${id}`;
}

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
 * The keys that the AST walks skip. Why: oxlint links each node to its `parent`, so the walk would
 * loop. The program's `tokens` and `comments` and each node's `range` and `loc` hold no node, and
 * a walk into `tokens` visits each token of the file.
 */
const SKIPPED_KEYS = new Set(["parent", "tokens", "comments", "range", "loc"]);

/** The names each program declares. Why: more than one rule reads them for each file. */
const declaredNamesCache = new WeakMap<object, Set<string>>();

/**
 * Every name that a program declares outside its imports: variables, functions, classes,
 * parameters, and catch parameters. A local declaration can shadow an import, and its JSX is then
 * not the imported part, so the import readers drop these names for the whole file.
 */
function declaredNames(program: unknown): Set<string> {
	const cached = isRecord(program) ? declaredNamesCache.get(program) : undefined;
	if (cached != null) {
		return cached;
	}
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
		// Why only functions: a function type's parameter, such as `(Input: string) => void`, declares nothing.
		if (
			node.type === "FunctionDeclaration" ||
			node.type === "FunctionExpression" ||
			node.type === "ArrowFunctionExpression"
		) {
			addBindings(node.params, names);
		}
		if (node.type === "CatchClause") {
			addBindings(node.param, names);
		}
		// Why keys first: oxlint reads `tokens` and `comments` through lazy getters, and a read builds them.
		for (const key of Object.keys(node)) {
			const value = SKIPPED_KEYS.has(key) ? undefined : node[key];
			if (typeof value === "object") {
				visit(value);
			}
		}
	};
	visit(program);
	if (isRecord(program)) {
		declaredNamesCache.set(program, names);
	}
	return names;
}

/**
 * Reads the mantle imports of a program. By default it drops each name that the file declares
 * anywhere, since a local can shadow the import. Pass an empty `declared` to keep them all and
 * resolve shadowing per scope.
 *
 * @example
 * mantleImports(program); // import { Button as B } from "@ngrok/mantle/button"
 * // => Map { "B" => { specifier: "@ngrok/mantle/button", name: "Button" } }
 */
export function mantleImports(
	program: unknown,
	declared: ReadonlySet<string> = declaredNames(program),
): Map<string, MantleImport> {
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
				...(Array.isArray(node.quasis) ? node.quasis : []).flatMap((quasi, index, quasis) =>
					isRecord(quasi) && isRecord(quasi.value) && typeof quasi.value.cooked === "string"
						? [
								wholeTokens(quasi.value.cooked, {
									afterExpression: index > 0,
									beforeExpression: index < quasis.length - 1,
								}),
							]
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

/**
 * The text of a template quasi without a token that runs into an interpolation, such as `p-` in
 * `` `p-${size}` ``. That token is part of a class the code builds at runtime.
 */
function wholeTokens(
	text: string,
	{ afterExpression, beforeExpression }: { afterExpression: boolean; beforeExpression: boolean },
): string {
	let start = 0;
	let end = text.length;
	if (afterExpression && /^\S/.test(text)) {
		const space = text.search(/\s/);
		start = space === -1 ? text.length : space;
	}
	if (beforeExpression && /\S$/.test(text)) {
		end = Math.max(start, text.search(/\s\S*$/));
	}
	return text.slice(start, end);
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
 * and keyboard contract that mantle's parts ship. An element that opens a popup passes: one that
 * sets `aria-haspopup` to a value other than `false`, such as a navigation sheet's trigger, or a
 * `combobox`, whose listbox popup is implicit.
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
	const popup = attribute(opening, "aria-haspopup");
	const popupValue = popup == null ? false : staticValue(popup);
	const role = attribute(opening, "role");
	if (
		expanded == null ||
		(popupValue !== false && popupValue !== "false") ||
		(role != null && staticValue(role) === "combobox")
	) {
		return null;
	}
	return {
		attribute: expanded,
		message: `Do not set \`aria-expanded\` by hand. To show and hide content, use \`Accordion\` or \`Details\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion). \`Accordion\` sets \`aria-expanded\` and \`aria-controls\` and animates, \`Details\` uses the native disclosure, and both keep closed content findable. ${GAP}`,
	};
}

const ELEMENT_PART_LINKS: Readonly<Record<string, string>> = {
	code: `\`Code\` from \`@ngrok/mantle/code\` (${DOCS}/data-display/code)`,
	details: `\`Details\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
	hr: `\`Separator\` from \`@ngrok/mantle/separator\` (${DOCS}/structure/separator), with \`semantic\` when it marks a real boundary`,
	kbd: `\`Kbd\` from \`@ngrok/mantle/kbd\` (${DOCS}/data-display/kbd)`,
	summary: `\`Summary\` from \`@ngrok/mantle/accordion\` (${DOCS}/data-display/accordion#details-and-summary)`,
};

/**
 * The mantle parts that render their text in the element passed with `asChild`, as the
 * `TruncatedText` docs show with a `<code>`. A trigger or a button with `asChild` adds no text
 * style, so its raw child still gets a report.
 */
const SLOT_TEXT_PARTS = new Set([
	"@ngrok/mantle/clamped-text ClampedText.Text",
	"@ngrok/mantle/truncated-text TruncatedText",
]);

/**
 * Every raw `<hr>`, `<details>`, `<summary>`, `<kbd>`, or `<code>` in a program that is not in
 * `allow`. Each mantle part renders the element with the theme's tokens, and `Kbd` and `Code`
 * add `translate="no"`. `Separator` is
 * decoration unless it sets `semantic`. A `<code>` inside a `<pre>` passes: it is a code block,
 * and `CodeBlock` owns that case. The child of `TruncatedText` or `ClampedText.Text` with
 * `asChild` passes, because the part renders its text in it.
 *
 * @example
 * preferParts(program, new Set()); // <hr />
 * // => [{ node, message: "Use `Separator` from `@ngrok/mantle/separator` (…) instead of a raw `<hr>`. …" }]
 */
export function preferParts(program: unknown, allow: ReadonlySet<string>): ProgramFinding[] {
	// Why keep shadowed names: a parameter named `TruncatedText` in one function must not drop the
	// import for the whole file, and a local part with that name is rare.
	const imports = mantleImports(program, new Set());
	const found: ProgramFinding[] = [];
	walkElements<{ pre: boolean; slotted: boolean }>({
		program,
		initial: { pre: false, slotted: false },
		visit: (_element, opening, state) => {
			const [tag, ...rest] = nameSegments(opening.name);
			// Why only a lone lowercase name: `Form.code` reads a member of a component.
			if (tag == null || rest.length > 0 || !/^[a-z]/.test(tag)) {
				const part = partPath(opening, imports);
				return {
					pre: state.pre,
					slotted:
						part != null &&
						SLOT_TEXT_PARTS.has(`${part.specifier} ${part.path}`) &&
						isOn(opening, "asChild"),
				};
			}
			const part = Object.hasOwn(ELEMENT_PART_LINKS, tag) ? ELEMENT_PART_LINKS[tag] : undefined;
			if (part != null && !allow.has(tag) && !state.slotted && !(tag === "code" && state.pre)) {
				found.push({ node: opening, message: `Use ${part} instead of a raw \`<${tag}>\`. ${GAP}` });
			}
			return { pre: state.pre || tag === "pre", slotted: false };
		},
	});
	return found;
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
	// Why: only a lone lowercase name, such as `<input>`, is a DOM element. `fields.Input` reads a
	// namespace import.
	const intrinsic = rest.length === 0 && first != null && /^[a-z]/.test(first);
	const use = first == null || intrinsic ? undefined : imports.get(first);
	if (use == null) {
		return null;
	}
	const head = use.name ?? rest.shift();
	return head == null ? null : { specifier: use.specifier, path: [head, ...rest].join(".") };
}

/**
 * Whether an opening element spreads props or sets one of `names` to a value that can name it.
 * `""`, whitespace, `{null}`, or a bare attribute names nothing. An expression can, so it counts.
 */
function hasName(opening: AstRecord, names: readonly string[] = NAMING_ATTRIBUTES): boolean {
	return attributes(opening).some((item) => {
		if (item.type === "JSXSpreadAttribute") {
			return true;
		}
		if (!isRecord(item.name) || !names.includes(String(item.name.name))) {
			return false;
		}
		const value = staticValue(item);
		return (
			value === undefined ||
			typeof value === "number" ||
			(typeof value === "string" && value.trim() !== "")
		);
	});
}

/**
 * Whether an `Input` renders children instead of its default input, as `Boolean(children)` does
 * in `InputControl`. A literal `null`, `false`, or `""` child renders the default input.
 */
function hasInputChildren(element: AstRecord, opening: AstRecord): boolean {
	if (attribute(opening, "children") != null) {
		return true;
	}
	const children = Array.isArray(element.children) ? element.children.filter(isRecord) : [];
	return children.some((child) => {
		if (isBlank(child)) {
			return false;
		}
		const expression = child.type === "JSXExpressionContainer" ? child.expression : undefined;
		return !(
			isRecord(expression) &&
			expression.type === "Literal" &&
			(expression.value == null || expression.value === false || expression.value === "")
		);
	});
}

/** The names that a function's parameters, or a block's own declarations, bind. */
function scopeBindings(node: AstRecord): Set<string> {
	const names = new Set<string>();
	if (
		node.type === "FunctionDeclaration" ||
		node.type === "FunctionExpression" ||
		node.type === "ArrowFunctionExpression"
	) {
		addBindings(node.params, names);
		if (node.type === "FunctionExpression") {
			addBindings(node.id, names);
		}
	} else if (node.type === "CatchClause") {
		addBindings(node.param, names);
	} else if (
		(node.type === "Program" || node.type === "BlockStatement" || node.type === "StaticBlock") &&
		Array.isArray(node.body)
	) {
		for (const item of node.body) {
			const statement: unknown =
				isRecord(item) &&
				(item.type === "ExportNamedDeclaration" || item.type === "ExportDefaultDeclaration") &&
				isRecord(item.declaration)
					? item.declaration
					: item;
			if (!isRecord(statement)) {
				continue;
			}
			if (statement.type === "VariableDeclaration" && Array.isArray(statement.declarations)) {
				statement.declarations
					.filter(isRecord)
					.forEach((declarator) => addBindings(declarator.id, names));
			} else if (
				statement.type === "FunctionDeclaration" ||
				statement.type === "ClassDeclaration"
			) {
				addBindings(statement.id, names);
			}
		}
	}
	return names;
}

/** One report of a check that reads a whole program: the node to underline and its message. */
export type ProgramFinding = { node: AstRecord; message: string };

/** What a check reads about the whole file: its mantle imports and every name it imports. */
export type FileScope = { imports: MantleImports; names: ReadonlySet<string> };

/** What the walk knows about the elements around a node. */
type LabelScope = {
	/** The mantle imports that no enclosing scope shadows. */
	imports: MantleImports;
	/** Inside a `<label>` or `Label` with no `htmlFor`. */
	label: boolean;
	/** Inside `Field.Control`, whose context gives a `Select.Trigger` its `id`. */
	fieldControl: boolean;
	/** The node is a direct child element of `Field.Control`, which clones its `id` onto it. */
	direct: boolean;
	/** Inside a `Select.Root` with an `id`, which it passes to its trigger. */
	selectRoot: boolean;
	/** The nearest `Input` around an `InputCapture`: `"named"`, `"unnamed"`, or `null` for none. */
	input: "named" | "unnamed" | null;
	/** The nearest enclosing element is a component imported from another module. */
	external: boolean;
};

const LABEL_MESSAGE = `has no label. A placeholder is not a label: it disappears once the user types. Wrap the control in \`Field.Control\` inside \`Field.Item\` with \`Field.Label\` from \`@ngrok/mantle/field\` (${DOCS}/forms/field). When the layout has no room for a visible label, give \`Field.Label\` the \`sr-only\` class, or set \`aria-label\`.`;

/**
 * Every mantle text control or `Select.Trigger` in a program that nothing names. A placeholder is
 * not a name: it disappears once the user types, and many screen readers do not read it. A
 * `Select.Trigger`'s text is its value, not its name. A control passes when it sets a non-empty
 * `aria-label`, `aria-labelledby`, `id`, or `title`, spreads props, sits inside a `<label>` or
 * `Label` with no `htmlFor`, is the direct child of `Field.Control`, is a trigger inside
 * `Field.Control` or a `Select.Root` with an `id`, is a capture inside a named `Input`, or is the
 * child of a component imported from another module, which can wrap it in a label. Fragments are
 * transparent. The walk is top-down, so it needs no parent links, and it resolves each JSX name in
 * the scope that uses it.
 *
 * @example
 * unlabeledControls(program); // <Input placeholder="Search" />
 * // => [{ node, message: "`Input` has no label. …" }]
 */
export function unlabeledControls(program: unknown): ProgramFinding[] {
	const found: ProgramFinding[] = [];
	const all = mantleImports(program, new Set());
	if (all.size === 0) {
		return found;
	}
	const external = importedNames(program);
	const visit = (node: unknown, scope: LabelScope): void => {
		if (Array.isArray(node)) {
			node.forEach((item) => visit(item, scope));
			return;
		}
		if (!isRecord(node) || typeof node.type !== "string") {
			return;
		}
		let imports = scope.imports;
		const bound = scopeBindings(node);
		if ([...bound].some((name) => imports.has(name))) {
			const next = new Map(imports);
			bound.forEach((name) => next.delete(name));
			imports = next;
		}
		const inner: LabelScope = { ...scope, imports, direct: false };
		if (node.type !== "JSXElement" || !isRecord(node.openingElement)) {
			for (const key of Object.keys(node)) {
				const value = SKIPPED_KEYS.has(key) ? undefined : node[key];
				if (typeof value === "object") {
					visit(value, inner);
				}
			}
			return;
		}
		const opening = node.openingElement;
		const segments = nameSegments(opening.name);
		const label = segments.join(".");
		if (label === "Fragment" || label === "React.Fragment") {
			visit(node.children, inner);
			return;
		}
		const part = partPath(opening, imports);
		const key = part == null ? "" : `${part.specifier} ${part.path}`;
		const path = part?.path ?? "";
		const isControl = part != null && NAMED_CONTROLS[part.specifier]?.includes(path) === true;
		const ownName = hasName(opening);
		if (isControl && !scope.external) {
			const named =
				ownName ||
				scope.label ||
				scope.direct ||
				(path === "Select.Trigger" && (scope.fieldControl || scope.selectRoot)) ||
				(path === "InputCapture" && scope.input !== "unnamed") ||
				(path === "Input" && hasInputChildren(node, opening));
			if (!named) {
				found.push({ node: opening, message: `\`${label}\` ${LABEL_MESSAGE}` });
			}
		}
		const [first] = segments;
		const isHost = segments.length === 1 && first != null && /^[a-z]/.test(first);
		const isLabel = (isHost && first === "label") || key === "@ngrok/mantle/label Label";
		const isFieldControl =
			key === "@ngrok/mantle/field Field.Control" || key === "@ngrok/mantle/field Control";
		const isSelectRoot =
			key === "@ngrok/mantle/select Select.Root" || key === "@ngrok/mantle/select Root";
		let input = scope.input;
		if (key === "@ngrok/mantle/input Input") {
			input = ownName || scope.direct || scope.label ? "named" : "unnamed";
		}
		const child: LabelScope = {
			imports,
			label: scope.label || (isLabel && attribute(opening, "htmlFor") == null),
			fieldControl: scope.fieldControl || isFieldControl,
			direct: false,
			selectRoot: isSelectRoot ? hasName(opening, ["id"]) : scope.selectRoot,
			input,
			external: part == null && !isHost && first != null && external.has(first),
		};
		visit(opening, child);
		const children = Array.isArray(node.children) ? node.children : [];
		for (const item of children) {
			visit(item, {
				...child,
				direct: isFieldControl && isRecord(item) && item.type === "JSXElement",
			});
		}
	};
	visit(program, {
		imports: all,
		label: false,
		fieldControl: false,
		direct: false,
		selectRoot: false,
		input: null,
		external: false,
	});
	return found;
}

/** The mantle parts that open a modal dialog: the namespace that each module exports. */
const DIALOG_NAMESPACES: Readonly<Record<string, string>> = {
	"@ngrok/mantle/alert-dialog": "AlertDialog",
	"@ngrok/mantle/dialog": "Dialog",
	"@ngrok/mantle/drawer": "Drawer",
	"@ngrok/mantle/sheet": "Sheet",
};

/**
 * Walks the JSX of a program top-down. `visit` gets each element and the state its ancestors
 * passed down, and returns the state for what the element renders: its JSX children and its
 * `children` prop. Any other prop, such as an event handler, starts again from `initial`, because
 * the code does not show where the part renders it.
 */
function walkElements<State>({
	program,
	initial,
	visit,
}: {
	program: unknown;
	initial: State;
	visit: (element: AstRecord, opening: AstRecord, state: State) => State;
}): void {
	const walk = (node: unknown, state: State): void => {
		if (Array.isArray(node)) {
			node.forEach((item) => walk(item, state));
			return;
		}
		if (!isRecord(node) || typeof node.type !== "string") {
			return;
		}
		if (node.type === "JSXElement" && isRecord(node.openingElement)) {
			const inner = visit(node, node.openingElement, state);
			for (const item of attributes(node.openingElement)) {
				walk(item, isRecord(item.name) && item.name.name === "children" ? inner : initial);
			}
			walk(node.children, inner);
			return;
		}
		for (const key of Object.keys(node)) {
			const value = SKIPPED_KEYS.has(key) ? undefined : node[key];
			if (typeof value === "object") {
				walk(value, state);
			}
		}
	};
	walk(program, initial);
}

/**
 * Every mantle dialog `Root` that a program renders inside the `Content` of the same kind, such
 * as a `Dialog` in a `Dialog`. A second layer of the same kind hides the task the user came from,
 * and each Escape closes one layer. Kinds can stack: a `Sheet` over a `Dialog`, or an
 * `AlertDialog` that confirms an action in a `Sheet`, passes.
 *
 * @example
 * nestedDialogs(program); // <Dialog.Content><Dialog.Root>…</Dialog.Root></Dialog.Content>
 * // => [{ node, message: "`Dialog.Root` opens inside another `Dialog.Content`. …" }]
 */
export function nestedDialogs(program: unknown): ProgramFinding[] {
	const imports = mantleImports(program);
	const found: ProgramFinding[] = [];
	if (![...imports.values()].some((use) => use.specifier in DIALOG_NAMESPACES)) {
		return found;
	}
	// Why a set: a `Sheet` inside a `Dialog` inside a `Sheet` still nests a sheet in a sheet.
	walkElements<ReadonlySet<string>>({
		program,
		initial: new Set(),
		visit: (_element, opening, open) => {
			const part = partPath(opening, imports);
			const namespace = part == null ? undefined : DIALOG_NAMESPACES[part.specifier];
			if (part == null || namespace == null) {
				return open;
			}
			if (part.path === `${namespace}.Root` && open.has(namespace)) {
				found.push({
					node: opening,
					message: `\`${part.path}\` opens inside another \`${namespace}.Content\`. A second ${namespace} on top of the first hides the task the user came from, and each Escape closes one layer. Show the next step in the same ${namespace}, or close it first.${namespace === "AlertDialog" ? "" : " To confirm an action, use `AlertDialog` from `@ngrok/mantle/alert-dialog`."}`,
				});
			}
			return part.path === `${namespace}.Content` ? new Set([...open, namespace]) : open;
		},
	});
	return found;
}

/**
 * The `mantle-prefer-visible-options` message for a mantle `Select.Root` with two or three fixed
 * `Select.Item` options, or `null`. A few options read faster when they all show. Options from an
 * expression, such as a `.map()`, or from a local component can grow, so the check passes them.
 *
 * @example
 * preferVisibleOptions(elementOf("<Select.Root>…two Select.Item…</Select.Root>"), imports);
 * // => "This `Select` has 2 fixed options. …"
 */
export function preferVisibleOptions(element: unknown, imports: MantleImports): string | null {
	if (!isRecord(element) || element.type !== "JSXElement" || !isRecord(element.openingElement)) {
		return null;
	}
	const root = partPath(element.openingElement, imports);
	if (root?.specifier !== "@ngrok/mantle/select" || root.path !== "Select.Root") {
		return null;
	}
	let options = 0;
	let unknown = false;
	const count = (children: unknown): void => {
		for (const child of Array.isArray(children) ? children.filter(isRecord) : []) {
			if (isBlank(child) || child.type === "JSXText") {
				continue;
			}
			if (child.type === "JSXFragment") {
				count(child.children);
				continue;
			}
			if (child.type !== "JSXElement" || !isRecord(child.openingElement)) {
				unknown = true;
				return;
			}
			const opening = child.openingElement;
			const part = partPath(opening, imports);
			const segments = nameSegments(opening.name);
			const host = segments.length === 1 && /^[a-z]/.test(segments[0] ?? "");
			if (part?.path === "Select.Item") {
				options += 1;
				continue;
			}
			// Why skip the trigger: it holds the chosen value, not the options.
			if (part?.path === "Select.Trigger") {
				continue;
			}
			// Why: another component, a `children` prop, or a nested `Select` can hold options that the file does not show here.
			if (
				(part == null && !host) ||
				part?.path === "Select.Root" ||
				attribute(opening, "children") != null
			) {
				unknown = true;
				return;
			}
			count(child.children);
		}
	};
	count(element.children);
	if (unknown || options < 2 || options > 3) {
		return null;
	}
	return `This \`Select\` has ${options} fixed options. When a few options fit, show them all: use \`RadioGroup\` from \`@ngrok/mantle/radio-group\` in a form, or \`SegmentedControl\` from \`@ngrok/mantle/segmented-control\` to switch a view or a mode. Keep \`Select\` when the row has no room for them.`;
}

/** Labels that confirm without naming the action, compared in lowercase. */
const VAGUE_LABELS = new Set([
	"accept",
	"confirm",
	"continue",
	"ok",
	"okay",
	"proceed",
	"submit",
	"yes",
]);

/**
 * The text that an element's children render, or `null` when a child can hold text the check
 * cannot read: an expression, or a component other than an icon. Text inside an HTML element,
 * such as a `<span>`, counts. An icon, an `svg` or a name that ends in `Icon`, adds no text.
 */
function renderedText(element: AstRecord): string | null {
	let text = "";
	for (const child of Array.isArray(element.children) ? element.children.filter(isRecord) : []) {
		const expression = child.type === "JSXExpressionContainer" ? child.expression : undefined;
		const segments =
			child.type === "JSXElement" && isRecord(child.openingElement)
				? nameSegments(child.openingElement.name)
				: [];
		const [first = ""] = segments;
		if (child.type === "JSXText" && typeof child.value === "string") {
			text += child.value;
		} else if (isRecord(expression) && expression.type === "Literal") {
			text += typeof expression.value === "string" ? expression.value : "";
		} else if (isRecord(expression) && expression.type === "JSXEmptyExpression") {
			continue;
		} else if (first === "svg" || segments.at(-1)?.endsWith("Icon") === true) {
			continue;
		} else if (child.type === "JSXFragment" || (segments.length === 1 && /^[a-z]/.test(first))) {
			const inner = renderedText(child);
			if (inner == null) {
				return null;
			}
			text += inner;
		} else {
			return null;
		}
	}
	return text;
}

/** The static string value of an attribute, or `undefined` when it is absent or an expression. */
function stringAttribute(opening: AstRecord, name: string): string | undefined {
	const item = attribute(opening, name);
	const value = item == null ? undefined : staticValue(item);
	return typeof value === "string" ? value : undefined;
}

/**
 * Every destructive mantle button in a program whose label confirms without naming the action,
 * such as "Confirm" or "OK". A destructive button is a `Button` with `intent="danger"`, or an
 * `AlertDialog.Action` whose own `intent` or whose `AlertDialog.Root` is `"danger"`. A label from
 * an expression passes, because the check cannot read it.
 *
 * @example
 * vagueDestructiveLabels(program); // <Button appearance="filled" intent="danger">OK</Button>
 * // => [{ node, message: "\"OK\" does not say what this destructive action does. …" }]
 */
export function vagueDestructiveLabels(program: unknown): ProgramFinding[] {
	const imports = mantleImports(program);
	const found: ProgramFinding[] = [];
	walkElements({
		program,
		initial: false,
		visit: (element, opening, dangerDialog) => {
			const part = partPath(opening, imports);
			const key = part == null ? "" : `${part.specifier} ${part.path}`;
			const intent = stringAttribute(opening, "intent");
			// Why: a spread can set or override `intent`, so the tone is unknown.
			const spread = attributes(opening).some((item) => item.type === "JSXSpreadAttribute");
			if (key === "@ngrok/mantle/alert-dialog AlertDialog.Root") {
				return intent === "danger" && !spread;
			}
			const destructive =
				!spread &&
				((key === "@ngrok/mantle/button Button" && intent === "danger") ||
					(key === "@ngrok/mantle/alert-dialog AlertDialog.Action" &&
						(intent === "danger" || (attribute(opening, "intent") == null && dangerDialog))));
			const label = destructive ? renderedText(element)?.replace(/\s+/g, " ").trim() : undefined;
			if (label != null && VAGUE_LABELS.has(label.replace(/[.!]+$/, "").toLowerCase())) {
				found.push({
					node: opening,
					message: `"${label}" does not say what this destructive action does. Name it with a verb and a noun, such as "Delete endpoint", so the user reads the result before they click.`,
				});
			}
			// Why: another component can render its own `AlertDialog.Root` around its children.
			const [first = ""] = nameSegments(opening.name);
			const host = nameSegments(opening.name).length === 1 && /^[a-z]/.test(first);
			return part != null || host ? dangerDialog : false;
		},
	});
	return found;
}

/**
 * The spacing utilities that the spacing check reads: padding, margin, gap, and `space-*`, with a
 * scale step (`p-3`) or an arbitrary length in `px` or `rem` (`p-[13px]`).
 */
const SPACING_CLASS =
	/^(-?)([pm](?:[xytrblse]|bs|be)?|gap(?:-[xy])?|space-[xy])-(?:(\d+(?:\.\d+)?)|\[(-?\d*\.?\d+)(px|rem)\])$/;

/** The index where a class token's utility starts, after its variants: 3 for `md:p-[3px]!`. */
function utilityStart(token: string): number {
	let depth = 0;
	let start = 0;
	for (let index = 0; index < token.length; index += 1) {
		const char = token[index];
		if (char === "[" || char === "(") {
			depth += 1;
		} else if ((char === "]" || char === ")") && depth > 0) {
			depth -= 1;
		} else if (char === ":" && depth === 0) {
			start = index + 1;
		}
	}
	return start;
}

/**
 * The `mantle-no-off-grid-spacing` messages for the `className` of a JSX opening element: one for
 * each padding, margin, gap, or `space-*` class whose length is off the spacing scale. The scale
 * moves in 4px steps, with 2px half steps, such as `gap-1.5`, for tight space inside a control.
 * 1px passes, because a border offset needs it.
 *
 * @example
 * offGridSpacing(openingOf('<div className="p-[13px]" />'));
 * // => [{ attribute, message: "`p-[13px]` puts 13px of space off the spacing scale. …" }]
 */
export function offGridSpacing(opening: unknown): { attribute: AstRecord; message: string }[] {
	const className = isRecord(opening) ? attribute(opening, "className") : undefined;
	if (className == null) {
		return [];
	}
	const tokens = new Set(classStrings(className.value).flatMap((text) => text.split(/\s+/)));
	return [...tokens].flatMap((token) => {
		const start = utilityStart(token);
		// Why keep the marks: the suggestion keeps the token's variants and important modifier.
		const marked = token.slice(start);
		const base = marked.replace(/^!|!$/g, "");
		const match = SPACING_CLASS.exec(base);
		if (match == null) {
			return [];
		}
		const [, sign = "", utility = "", step, length, unit] = match;
		const signed = step != null ? Number(step) * 4 : Number(length) * (unit === "rem" ? 16 : 1);
		// Why: Tailwind generates no CSS for a negative padding or gap, or for a step that is not a
		// multiple of 0.25, and `tailwind-no-empty-class` reports those.
		const marginLike = utility.startsWith("m") || utility.startsWith("space");
		if (
			(!marginLike && (sign === "-" || signed < 0)) ||
			(step != null && (Number(step) * 4) % 1 !== 0)
		) {
			return [];
		}
		// Why hundredths: `0.3rem` is 4.8px, and a float remainder hides that.
		const pixels = Math.round(Math.abs(signed) * 100) / 100;
		if (pixels === 1 || pixels % 2 === 0) {
			return [];
		}
		const nearest = Math.round(pixels / 4);
		const negative = (sign === "-" || signed < 0) && nearest > 0 ? "-" : "";
		const suggestion = `${token.slice(0, start)}${marked.replace(base, `${negative}${utility}-${nearest}`)}`;
		return [
			{
				attribute: className,
				message: `\`${token}\` puts ${Number(pixels.toFixed(2))}px of space off the spacing scale. Use a step of the scale, such as \`${suggestion}\` (${nearest * 4}px). The scale moves in 4px steps, with 2px half steps, such as \`gap-1.5\`, for tight space inside a control.`,
			},
		];
	});
}

/**
 * Whether a transition utility, after its variants, names `all`: `transition-all`,
 * `transition-[all]`, `[transition-property:all]`, or `[transition:200ms_all]`.
 */
function transitionsAll(utility: string): boolean {
	if (utility === "transition-all") {
		return true;
	}
	const value = /^(?:transition-\[|\[transition(?:-property)?:)(.+)\]$/.exec(utility)?.[1];
	// Why `_`: Tailwind reads an underscore in an arbitrary value as a space.
	return value != null && value.split(/[,_]/).some((word) => word.trim().toLowerCase() === "all");
}

/**
 * The `mantle-no-transition-all` messages for the `className` of a JSX opening element: one for
 * each class that transitions every property. Such a class also animates each property that
 * another class changes later, such as a width or a padding, and those lay out the page on each
 * frame.
 *
 * @example
 * transitionAll(openingOf('<div className="transition-all duration-200" />'));
 * // => [{ attribute, message: "`transition-all` transitions every property that changes. …" }]
 */
export function transitionAll(opening: unknown): { attribute: AstRecord; message: string }[] {
	const className = isRecord(opening) ? attribute(opening, "className") : undefined;
	if (className == null) {
		return [];
	}
	const tokens = new Set(classStrings(className.value).flatMap((text) => text.split(/\s+/)));
	return [...tokens]
		.filter((token) => transitionsAll(token.slice(utilityStart(token)).replace(/^!|!$/g, "")))
		.map((token) => ({
			attribute: className,
			message: `\`${token}\` transitions every property that changes, also a width, a padding, or a border width, which lay out the page on each frame. Name the properties that move, such as \`transition-[opacity,translate]\` or \`transition-colors\`.`,
		}));
}

/** The children of a JSX element that render: not blank, and not a literal `null`, `false`, or `""`. */
function filledChildren(element: AstRecord): AstRecord[] {
	return (Array.isArray(element.children) ? element.children.filter(isRecord) : []).filter(
		(child) =>
			!isBlank(child) &&
			!(
				child.type === "JSXExpressionContainer" &&
				isRecord(child.expression) &&
				child.expression.type === "Literal" &&
				(child.expression.value == null ||
					child.expression.value === false ||
					(typeof child.expression.value === "string" && child.expression.value.trim() === ""))
			),
	);
}

/**
 * An expression without its parentheses. Why: oxc-parser, which `check` uses, keeps a
 * `ParenthesizedExpression` node, and oxlint's tree drops it.
 */
function unwrapped(node: unknown): unknown {
	return isRecord(node) && node.type === "ParenthesizedExpression"
		? unwrapped(node.expression)
		: node;
}

/** Whether an attribute is set to `true`: bare, `{true}`, or `{(true)}`. */
function isOn(opening: AstRecord, name: string): boolean {
	const item = attribute(opening, name);
	if (item == null) {
		return false;
	}
	const value =
		isRecord(item.value) && item.value.type === "JSXExpressionContainer"
			? unwrapped(item.value.expression)
			: item.value;
	return value == null || (isRecord(value) && value.type === "Literal" && value.value === true);
}

/**
 * The `mantle-no-button-anchor` report for a mantle `Button` or `IconButton` with `asChild`
 * whose child is a mantle `Anchor`, or `null`. Both parts style the same `<a>`: the button's
 * icon stacks above its text, and the link's underline and color fight the button's.
 *
 * @example
 * noButtonAnchor(elementOf('<Button asChild><Anchor href="/">Docs</Anchor></Button>'), imports);
 * // => { node, message: "`Button asChild` wraps `Anchor`. …" }
 */
export function noButtonAnchor(element: unknown, imports: MantleImports): ProgramFinding | null {
	if (!isRecord(element) || element.type !== "JSXElement" || !isRecord(element.openingElement)) {
		return null;
	}
	const opening = element.openingElement;
	const part = partPath(opening, imports);
	if (
		part?.specifier !== "@ngrok/mantle/button" ||
		(part.path !== "Button" && part.path !== "IconButton") ||
		!isOn(opening, "asChild")
	) {
		return null;
	}
	const [only, ...rest] = filledChildren(element);
	const child =
		only?.type === "JSXElement" && isRecord(only.openingElement) ? only.openingElement : undefined;
	const anchor = child == null ? null : partPath(child, imports);
	if (
		child == null ||
		rest.length > 0 ||
		anchor?.specifier !== "@ngrok/mantle/anchor" ||
		anchor.path !== "Anchor"
	) {
		return null;
	}
	const label = nameSegments(opening.name).join(".");
	return {
		node: child,
		message: `\`${label} asChild\` wraps \`Anchor\`, so two parts style one link: the icon stacks above the text, and the link's underline and color fight the button's. Put a plain \`<a>\` or a router \`Link\` under \`asChild\`. For a text link, use \`Anchor\` alone.`,
	};
}

/**
 * The `mantle-prefer-icon-prop` report for a mantle `Button` that shows text and takes its icon
 * as a child instead of through `icon`, or `null`. A child icon gets no size, and `isLoading`
 * hides it with the label, where an `icon` gives way to the spinner and the label stays. A button with an `icon` may keep a
 * second icon, such as a trailing caret, in its children. A spread, `asChild`, or a `children`
 * prop can carry content the code does not show, so the check passes them.
 *
 * @example
 * preferIconProp(elementOf("<Button><PlusIcon /> Add</Button>"), { imports, names });
 * // => { node, message: "Pass the icon through the `icon` prop of `Button`. …" }
 */
export function preferIconProp(
	element: unknown,
	{ imports, names }: FileScope,
): ProgramFinding | null {
	if (!isRecord(element) || element.type !== "JSXElement" || !isRecord(element.openingElement)) {
		return null;
	}
	const opening = element.openingElement;
	const part = partPath(opening, imports);
	if (
		part?.specifier !== "@ngrok/mantle/button" ||
		part.path !== "Button" ||
		attributes(opening).some((item) => item.type === "JSXSpreadAttribute") ||
		["asChild", "children", "icon"].some((name) => attribute(opening, name) != null)
	) {
		return null;
	}
	const children = filledChildren(element);
	const icon = children.find((child) => isIcon(child, names));
	// Why: a button with only an icon is `mantle-prefer-icon-button`'s report.
	if (icon == null || children.every((child) => isIcon(child, names))) {
		return null;
	}
	return {
		node: isRecord(icon.openingElement) ? icon.openingElement : icon,
		message:
			'Pass the icon through the `icon` prop of `Button`, with `iconPlacement="end"` for a trailing icon. A child icon gets no size, and `isLoading` hides it with the label. With `icon`, the spinner replaces the icon and the label stays. A second icon, such as a trailing caret, is the one icon that goes in the children.',
	};
}

/** The DOM elements that take keyboard focus with no `tabIndex`. `a` and `area` need an `href`. */
const FOCUSABLE_TAGS = new Set(["button", "input", "select", "textarea", "summary", "iframe"]);

/** The mantle parts that render an element with no keyboard focus. */
const UNFOCUSABLE_PARTS = new Set([
	"@ngrok/mantle/badge Badge",
	"@ngrok/mantle/code Code",
	"@ngrok/mantle/icon Icon",
	"@ngrok/mantle/kbd Kbd",
]);

/**
 * Where an element's `tabIndex` puts it: `"in"` the tab order, `"out"` of it for a negative value
 * such as `tabIndex={-1}` or `tabIndex="-1"`, or `null` when it sets none. An expression can hold
 * any value, so it counts as `"in"`.
 */
function tabIndexOrder(opening: AstRecord): "in" | "out" | null {
	const item = attribute(opening, "tabIndex");
	if (item == null) {
		return null;
	}
	const value = unwrapped(
		isRecord(item.value) && item.value.type === "JSXExpressionContainer"
			? item.value.expression
			: item.value,
	);
	if (isRecord(value) && value.type === "Identifier" && value.name === "undefined") {
		return null;
	}
	if (isRecord(value) && value.type === "UnaryExpression" && value.operator === "-") {
		return "out";
	}
	const literal = isRecord(value) && value.type === "Literal" ? Number(value.value) : Number.NaN;
	return !Number.isNaN(literal) && literal < 0 ? "out" : "in";
}

/**
 * Whether a DOM element takes focus with no `tabIndex`, as `packages/mantle/src/utils/tabbable.ts`
 * lists them: a control, a link with an `href`, media with `controls`, or editable content.
 */
function isNativelyFocusable(tag: string, opening: AstRecord): boolean {
	const editable = attribute(opening, "contentEditable");
	const type = attribute(opening, "type");
	return (
		(FOCUSABLE_TAGS.has(tag) &&
			!(tag === "input" && type != null && staticValue(type) === "hidden")) ||
		((tag === "a" || tag === "area") && attribute(opening, "href") != null) ||
		((tag === "audio" || tag === "video") && attribute(opening, "controls") != null) ||
		(editable != null && staticValue(editable) !== false && staticValue(editable) !== "false")
	);
}

/** A name that says its value holds a control. */
const CONTROL_NAME = /(^children|button|link|control|trigger|action)s?$/i;

/**
 * The name that a value reads: `label` for `label`, `children` for `props.children`, and
 * `renderAction` for `renderAction()`. A computed member has none.
 */
function valueName(node: AstRecord): string | undefined {
	if (node.type === "CallExpression") {
		return calleeName(node);
	}
	if (node.type === "MemberExpression") {
		return node.computed !== true &&
			isRecord(node.property) &&
			typeof node.property.name === "string"
			? node.property.name
			: undefined;
	}
	return typeof node.name === "string" ? node.name : undefined;
}

/**
 * Whether a JSX node can take keyboard focus or holds something that can: a control, a link with
 * an `href`, media with `controls`, editable content, an element with a `tabIndex` that is not
 * negative, a spread, or `asChild`, a component other than an icon or an unfocusable mantle part, or a value whose name says it holds a control, such as `{children}`, `{props.children}`,
 * or `{renderAction()}`. A focus inside the trigger bubbles to it and opens the tooltip, so a
 * `<span>` around a `Button` passes. Other expressions count as text.
 */
function mayFocus(node: AstRecord, scope: FileScope): boolean {
	if (node.type === "JSXExpressionContainer" || node.type === "ParenthesizedExpression") {
		return isRecord(node.expression) && mayFocus(node.expression, scope);
	}
	// Why the name: a value such as `issueButton`, `props.children`, or `renderAction()` holds a
	// control, and `label` holds text.
	if (
		node.type === "Identifier" ||
		node.type === "MemberExpression" ||
		node.type === "CallExpression"
	) {
		const name = valueName(node);
		return name != null && CONTROL_NAME.test(name);
	}
	if (node.type === "ConditionalExpression" || node.type === "LogicalExpression") {
		return [node.consequent, node.alternate, node.left, node.right].some(
			(item) => isRecord(item) && mayFocus(item, scope),
		);
	}
	if (node.type === "JSXFragment") {
		return filledChildren(node).some((child) => mayFocus(child, scope));
	}
	if (node.type !== "JSXElement" || !isRecord(node.openingElement)) {
		return false;
	}
	const opening = node.openingElement;
	const order = tabIndexOrder(opening);
	// Why: a spread can set `tabIndex`, and under `asChild` the element's own child renders.
	if (
		order === "in" ||
		isOn(opening, "asChild") ||
		attributes(opening).some((item) => item.type === "JSXSpreadAttribute")
	) {
		return true;
	}
	const inner = () => filledChildren(node).some((child) => mayFocus(child, scope));
	const segments = nameSegments(opening.name);
	const [tag = ""] = segments;
	if (segments.length === 1 && /^[a-z]/.test(tag)) {
		return (order == null && isNativelyFocusable(tag, opening)) || inner();
	}
	// Why the import first: an `IconButton` renamed `SaveIcon` is still a button. The name suffix
	// decides only for a component that is not a mantle part.
	const part = partPath(opening, scope.imports);
	const unfocusable =
		part == null
			? isIcon(node, scope.names)
			: UNFOCUSABLE_PARTS.has(`${part.specifier} ${part.path}`);
	return unfocusable ? inner() : true;
}

/**
 * The `mantle-require-focusable-tooltip-trigger` report for a mantle `Tooltip.Trigger` with
 * `asChild` whose child takes no keyboard focus, or `null`. The tooltip opens on hover and on
 * focus, so a keyboard user never sees it. The child fails when it is a DOM element that is not a
 * control, a link with no `href`, an icon, or a mantle `Badge`, `Code`, `Icon`, or `Kbd`, and it
 * sets no `tabIndex` and spreads no props. Another component can render a control, so it passes.
 *
 * @example
 * unfocusableTooltipTrigger(elementOf("<Tooltip.Trigger asChild><span>3</span></Tooltip.Trigger>"), { imports, names });
 * // => { node, message: "`<span>` takes no keyboard focus, …" }
 */
export function unfocusableTooltipTrigger(
	element: unknown,
	scope: FileScope,
): ProgramFinding | null {
	const { imports } = scope;
	if (!isRecord(element) || element.type !== "JSXElement" || !isRecord(element.openingElement)) {
		return null;
	}
	const trigger = partPath(element.openingElement, imports);
	if (
		trigger?.specifier !== "@ngrok/mantle/tooltip" ||
		trigger.path !== "Tooltip.Trigger" ||
		!isOn(element.openingElement, "asChild")
	) {
		return null;
	}
	const [only, ...rest] = filledChildren(element);
	if (
		only == null ||
		rest.length > 0 ||
		only.type !== "JSXElement" ||
		!isRecord(only.openingElement)
	) {
		return null;
	}
	const child = only.openingElement;
	// Why the trigger's own props: `Slot` passes a `tabIndex` or a spread on it to the child, and
	// a `tabIndex` on the child wins.
	const triggerProps = element.openingElement;
	if (
		(tabIndexOrder(child) == null && tabIndexOrder(triggerProps) === "in") ||
		attributes(triggerProps).some((item) => item.type === "JSXSpreadAttribute") ||
		mayFocus(only, scope)
	) {
		return null;
	}
	const segments = nameSegments(child.name);
	const label =
		segments.length === 1 && /^[a-z]/.test(segments[0] ?? "")
			? `<${segments[0]}>`
			: segments.join(".");
	return {
		node: child,
		message: `\`${label}\` takes no keyboard focus, so a keyboard user never opens this tooltip. Put a \`Button\` or \`IconButton\` from \`@ngrok/mantle/button\` under \`Tooltip.Trigger asChild\`, or drop \`asChild\` so the trigger renders its own button. When the text explains content rather than a control, show it in the page or in a \`Popover\` from \`@ngrok/mantle/popover\`.`,
	};
}

/**
 * The name an expression starts from: `option` for `option`, `option.id`, or `option?.id!`,
 * `this` for `this.state.view`, and `params` for `params.get("view")`.
 */
function rootName(node: unknown): string | undefined {
	const value = unwrapped(node);
	if (!isRecord(value)) {
		return undefined;
	}
	switch (value.type) {
		case "Identifier":
			return typeof value.name === "string" ? value.name : undefined;
		case "ThisExpression":
			return "this";
		case "MemberExpression":
			return rootName(value.object);
		case "CallExpression":
			return rootName(value.callee);
		case "ChainExpression":
		case "TSNonNullExpression":
		case "TSAsExpression":
			return rootName(value.expression);
		default:
			return undefined;
	}
}

/**
 * Whether an expression reads one of `names` anywhere, such as `flag` in `values[flag.key]`. A
 * property name after a dot, or an object key, is not a read.
 */
function readsAny(node: unknown, names: ReadonlySet<string>): boolean {
	if (Array.isArray(node)) {
		return node.some((item) => readsAny(item, names));
	}
	if (!isRecord(node) || typeof node.type !== "string") {
		return false;
	}
	if (node.type === "Identifier") {
		return typeof node.name === "string" && names.has(node.name);
	}
	return Object.keys(node).some((key) => {
		if (SKIPPED_KEYS.has(key)) {
			return false;
		}
		const plainName =
			(key === "property" && node.type === "MemberExpression" && node.computed !== true) ||
			(key === "key" && node.type === "Property" && node.computed !== true);
		return !plainName && typeof node[key] === "object" && readsAny(node[key], names);
	});
}

/** Global values that read as names: a test against one reads the item alone. */
const GLOBAL_VALUES = new Set(["undefined", "NaN", "Infinity"]);

/**
 * What a `.map()` callback binds. `params` holds its parameters and the `const` locals that read
 * the item, `picks` the `const` locals set to a pick test, and `locals` every other local, which is
 * neither the item nor outside state. `callback` is the function itself, so the walk can tell it
 * apart from a nested function.
 */
type MapScope = {
	params: ReadonlySet<string>;
	picks: ReadonlySet<string>;
	locals: ReadonlySet<string>;
	callback?: unknown;
};

/** Whether one side of a comparison reads the item, reads outside state, or neither. */
function operandSource(node: unknown, scope: MapScope): "item" | "outside" | undefined {
	if (readsAny(node, scope.params)) {
		return "item";
	}
	const root = rootName(node);
	return root == null || scope.locals.has(root) || GLOBAL_VALUES.has(root) ? undefined : "outside";
}

/**
 * Whether an expression tests if this item is the picked one: an `===` or `==` between the item
 * and a value from outside the callback, such as `option === view`, or a local set to such a test,
 * or a ternary with a branch that is one. Why outside: `item.a === item.b`,
 * `values[item.key] === item.on`, and `item.kind === "beta"` read the item alone, so nothing else
 * is picked.
 */
function isPickTest(node: unknown, scope: MapScope): boolean {
	const value = unwrapped(node);
	if (!isRecord(value)) {
		return false;
	}
	if (value.type === "Identifier") {
		return typeof value.name === "string" && scope.picks.has(value.name);
	}
	if (value.type === "ConditionalExpression") {
		return isPickTest(value.consequent, scope) || isPickTest(value.alternate, scope);
	}
	if (value.type !== "BinaryExpression" || (value.operator !== "===" && value.operator !== "==")) {
		return false;
	}
	const sides = [operandSource(value.left, scope), operandSource(value.right, scope)];
	return sides.includes("item") && sides.includes("outside");
}

/** The scope of a `.map()` or `.flatMap()` callback, or `undefined` for any other call. */
function mapScope(call: AstRecord): MapScope | undefined {
	const callee = unwrapped(call.callee);
	const callback = unwrapped(Array.isArray(call.arguments) ? call.arguments[0] : undefined);
	if (
		!isRecord(callee) ||
		callee.type !== "MemberExpression" ||
		!isRecord(callee.property) ||
		(callee.property.name !== "map" && callee.property.name !== "flatMap") ||
		!isRecord(callback) ||
		(callback.type !== "ArrowFunctionExpression" && callback.type !== "FunctionExpression")
	) {
		return undefined;
	}
	const params = scopeBindings(callback);
	const picks = new Set<string>();
	const locals = new Set<string>();
	const statements =
		isRecord(callback.body) && Array.isArray(callback.body.body) ? callback.body.body : [];
	for (const statement of statements) {
		if (!isRecord(statement) || statement.type !== "VariableDeclaration") {
			continue;
		}
		const declarators: unknown[] = Array.isArray(statement.declarations)
			? statement.declarations
			: [];
		for (const declarator of declarators) {
			if (!isRecord(declarator)) {
				continue;
			}
			// Why `const` only: a later assignment can change a `let`, and the check reads the
			// initializer alone.
			const fixed = statement.kind === "const";
			if (
				fixed &&
				isRecord(declarator.id) &&
				declarator.id.type === "Identifier" &&
				typeof declarator.id.name === "string" &&
				isPickTest(declarator.init, { params, picks, locals })
			) {
				picks.add(declarator.id.name);
			} else if (fixed && readsAny(declarator.init, params)) {
				// Why: `const id = item.id` and `const { id } = item` read the item, as `item.id` does.
				addBindings(declarator.id, params);
			} else {
				addBindings(declarator.id, locals);
			}
		}
	}
	return { params, picks, locals, callback };
}

/**
 * Every element a `.map()` renders whose `aria-pressed` tests if its item is the picked one, such
 * as `aria-pressed={option === view}`. The buttons then form one choice, but each announces as
 * an on/off toggle, and arrow keys do not move between them. A set of independent toggles, such as
 * `aria-pressed={visible.has(line.key)}`, passes. An inner `.map()` reads its own callback only.
 *
 * @example
 * pressedSingleSelects(program); // views.map((option) => <button aria-pressed={option === view} />)
 * // => [{ node, message: "`aria-pressed` marks the one picked option among the buttons this callback renders. …" }]
 */
export function pressedSingleSelects(program: unknown): ProgramFinding[] {
	const found: ProgramFinding[] = [];
	const walk = (node: unknown, scope: MapScope | undefined): void => {
		if (Array.isArray(node)) {
			node.forEach((item) => walk(item, scope));
			return;
		}
		if (!isRecord(node) || typeof node.type !== "string") {
			return;
		}
		if (node.type === "JSXOpeningElement" && scope != null) {
			const pressed = attribute(node, "aria-pressed");
			const value =
				isRecord(pressed?.value) && pressed.value.type === "JSXExpressionContainer"
					? pressed.value.expression
					: undefined;
			if (pressed != null && isPickTest(value, scope)) {
				found.push({
					node: pressed,
					message:
						"`aria-pressed` marks the one picked option among the buttons this callback renders, so each announces as an on/off toggle, and arrow keys do not move between them. For a view or mode switch, use `SegmentedControl` from `@ngrok/mantle/segmented-control`. For a choice in a form, use `RadioGroup` from `@ngrok/mantle/radio-group`. For the current item in a list, such as the open session, set `aria-current` instead.",
				});
			}
		}
		// Why: a nested function's own parameter, such as `(item) => …` in a render prop, hides the
		// map's `item`, so a test of it says nothing about the mapped item.
		const own =
			scope != null &&
			node !== scope.callback &&
			(node.type === "ArrowFunctionExpression" ||
				node.type === "FunctionExpression" ||
				node.type === "FunctionDeclaration")
				? scopeBindings(node)
				: undefined;
		const visible =
			scope != null && own != null && own.size > 0
				? {
						...scope,
						params: new Set([...scope.params].filter((name) => !own.has(name))),
						picks: new Set([...scope.picks].filter((name) => !own.has(name))),
					}
				: scope;
		const map = node.type === "CallExpression" ? mapScope(node) : undefined;
		for (const key of Object.keys(node)) {
			const value = SKIPPED_KEYS.has(key) ? undefined : node[key];
			if (map != null && key === "arguments" && Array.isArray(value)) {
				// Why: only the callback sees its own bindings. The receiver and a `thisArg` run outside it.
				value.forEach((argument, index) => walk(argument, index === 0 ? map : visible));
			} else if (typeof value === "object") {
				walk(value, visible);
			}
		}
	};
	walk(program, undefined);
	return found;
}
