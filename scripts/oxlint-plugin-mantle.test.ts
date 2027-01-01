import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const pluginPath = path.join(import.meta.dirname, "oxlint-plugin-mantle.js");
const oxlintPath = path.join(import.meta.dirname, "..", "node_modules", ".bin", "oxlint");

let rootDir = "";

beforeEach(() => {
	rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "mantle-oxlint-plugin-"));
	return () => fs.rmSync(rootDir, { recursive: true, force: true });
});

/** Lint one fixture with one plugin rule turned on, and return the rule IDs oxlint reports, one per line. */
function lint({
	rule,
	fileName,
	source,
}: {
	rule: string;
	fileName: string;
	source: string;
}): string[] {
	fs.writeFileSync(
		path.join(rootDir, ".oxlintrc.json"),
		JSON.stringify({
			jsPlugins: [pluginPath],
			categories: {},
			rules: { [`mantle/${rule}`]: "error" },
		}),
	);
	fs.mkdirSync(path.dirname(path.join(rootDir, fileName)), { recursive: true });
	fs.writeFileSync(path.join(rootDir, fileName), source);
	const result = spawnSync(oxlintPath, ["--format=unix", fileName], {
		cwd: rootDir,
		encoding: "utf8",
	});
	return [...result.stdout.matchAll(/\[Error\/mantle\(([a-z-]+)\)\]/g)].map(
		(match) => match[1] ?? "",
	);
}

/** Run `oxlint --fix` on one fixture with one plugin rule turned on, and return the fixed source. */
function fix({ rule, source }: { rule: string; source: string }): string {
	lint({ rule, fileName: "a.ts", source });
	spawnSync(oxlintPath, ["--fix", "a.ts"], { cwd: rootDir, encoding: "utf8" });
	return fs.readFileSync(path.join(rootDir, "a.ts"), "utf8");
}

describe("multiline-exports", () => {
	it("keeps a string export name and a type modifier when it expands the list", () => {
		const source = 'const a = 1;\nexport { a as "a-b", type T };\n';

		expect(fix({ rule: "multiline-exports", source })).toBe(
			'const a = 1;\nexport {\n\t//,\n\ta as "a-b",\n\ttype T,\n};\n',
		);
	});

	it("reports a list that holds a comment but does not fix it", () => {
		const source = "const a = 1;\nexport { a, /* keep */ a as b };\n";

		expect(lint({ rule: "multiline-exports", fileName: "a.ts", source })).toEqual([
			"multiline-exports",
		]);
		expect(fix({ rule: "multiline-exports", source })).toBe(source);
	});
});

describe("no-jsx-null-ternary", () => {
	it("reports a ternary with a null arm inside JSX", () => {
		const source =
			"export const A = ({ on }: { on: boolean }) => <div>{on ? <b /> : null}</div>;\n";

		expect(lint({ rule: "no-jsx-null-ternary", fileName: "a.tsx", source })).toEqual([
			"no-jsx-null-ternary",
		]);
	});

	it("reports a ternary with a null first arm inside JSX", () => {
		const source =
			"export const A = ({ off }: { off: boolean }) => <div>{off ? null : <b />}</div>;\n";

		expect(lint({ rule: "no-jsx-null-ternary", fileName: "a.tsx", source })).toEqual([
			"no-jsx-null-ternary",
		]);
	});

	it("leaves a ternary in a JSX attribute alone", () => {
		const source =
			"export const A = ({ on }: { on: boolean }) => <div title={on ? 'on' : null} />;\n";

		expect(lint({ rule: "no-jsx-null-ternary", fileName: "a.tsx", source })).toEqual([]);
	});

	it("leaves a ternary outside JSX alone", () => {
		const source = "export const pick = (on: boolean) => (on ? 1 : null);\n";

		expect(lint({ rule: "no-jsx-null-ternary", fileName: "a.tsx", source })).toEqual([]);
	});
});

describe("no-server-part-identity", () => {
	const fileName = "packages/mantle/src/components/x/root.tsx";
	const source = `"use client";
import { Children, isValidElement } from "react";
import { Item } from "./item.js";
export const Root = ({ children }) => Children.toArray(children).filter((child) => isValidElement(child) && child.type === Item);
`;

	function writeItem(directive: string) {
		const dir = path.join(rootDir, "packages/mantle/src/components/x");
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, "item.tsx"), `${directive}export const Item = () => <li />;\n`);
	}

	it("reports a client module that compares type to a server part", () => {
		writeItem("");

		expect(lint({ rule: "no-server-part-identity", fileName, source })).toEqual([
			"no-server-part-identity",
		]);
	});

	it("allows the same comparison to a client part", () => {
		writeItem('"use client";\n');

		expect(lint({ rule: "no-server-part-identity", fileName, source })).toEqual([]);
	});

	it("follows a parts barrel to the module of each export", () => {
		const dir = path.join(rootDir, "packages/mantle/src/components/x");
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, "item.tsx"), "export const Item = () => <li />;\n");
		fs.writeFileSync(
			path.join(dir, "list.tsx"),
			'"use client";\nexport const List = () => <ul />;\n',
		);
		fs.writeFileSync(
			path.join(dir, "parts.ts"),
			'export { Item } from "./item.js";\nexport {\n\t/** @deprecated */\n\tList,\n\tList as Root,\n} from "./list.js";\n',
		);
		const compare = (part: string) => `"use client";
import * as X from "./parts.js";
export const isPart = (child: { type: unknown }) => child.type === X.${part};
`;

		expect(lint({ rule: "no-server-part-identity", fileName, source: compare("Root") })).toEqual(
			[],
		);
		expect(lint({ rule: "no-server-part-identity", fileName, source: compare("List") })).toEqual(
			[],
		);
		expect(lint({ rule: "no-server-part-identity", fileName, source: compare("Item") })).toEqual([
			"no-server-part-identity",
		]);
		expect(
			lint({
				rule: "no-server-part-identity",
				fileName,
				source: compare("Item").replace("child.type", "child?.type"),
			}),
		).toEqual(["no-server-part-identity"]);
	});
});

describe("no-headless-component-import", () => {
	const rule = "no-headless-component-import";

	it.each([
		["packages/mantle/src/hooks/a.ts", 'import { x } from "../components/alert/x.js";\n'],
		["packages/mantle/src/behaviors/a.ts", 'import type { X } from "../components/dialog/x.js";\n'],
		["packages/mantle/src/utils/a.ts", 'export { x } from "../components/dialog/index.js";\n'],
		["packages/mantle/src/utils/float/a.ts", 'export * from "../../components/toast/toast.js";\n'],
		[
			"packages/mantle/src/utils/a.ts",
			'export const load = () => import("../components/toast");\n',
		],
		[
			"packages/mantle/src/hooks/a.ts",
			"export const load = () => import(`../components/slider/index.js`);\n",
		],
		[
			"packages/mantle/src/hooks/a.ts",
			'export type S = import("../components/slider/index.js").SliderProps;\n',
		],
		["packages/mantle/src/hooks/a.ts", 'import { Slider } from "@ngrok/mantle/slider";\n'],
	])("reports %s with %s", (fileName, source) => {
		expect(lint({ rule, fileName, source })).toEqual([rule]);
	});

	it.each([
		["packages/mantle/src/hooks/a.ts", 'import { x } from "../utils/tabbable.js";\n'],
		["packages/mantle/src/utils/a.ts", 'import { x } from "./components-list.js";\n'],
		["packages/mantle/src/hooks/a.test.tsx", 'import { x } from "../components/dialog/x.js";\n'],
		["packages/mantle/src/components/a/a.ts", 'import { x } from "../dialog/x.js";\n'],
	])("allows %s with %s", (fileName, source) => {
		expect(lint({ rule, fileName, source })).toEqual([]);
	});
});

describe("no-sleep-in-tests", () => {
	it("reports a promise that resolves on a timer", () => {
		const source = "await new Promise((resolve) => setTimeout(resolve, 100));\n";

		expect(lint({ rule: "no-sleep-in-tests", fileName: "a.test.ts", source })).toEqual([
			"no-sleep-in-tests",
		]);
	});

	it("reports a timer callback that calls the resolver", () => {
		const source = [
			"await new Promise((resolve) => setTimeout(() => resolve(), 100));",
			"await new Promise((resolve) => { setTimeout(() => { resolve(undefined); }, 100); });",
			"",
		].join("\n");

		expect(lint({ rule: "no-sleep-in-tests", fileName: "a.test.ts", source })).toEqual([
			"no-sleep-in-tests",
			"no-sleep-in-tests",
		]);
	});

	it("leaves a timer that does not resolve the promise alone", () => {
		const source = [
			"await new Promise((resolve) => { setTimeout(() => {}, 100); resolve(1); });",
			"await new Promise((resolve) => { setTimeout((resolve) => resolve(), 100); resolve(1); });",
			"",
		].join("\n");

		expect(lint({ rule: "no-sleep-in-tests", fileName: "a.test.ts", source })).toEqual([]);
	});
});

describe("no-process-env-write", () => {
	it("reports each write to process.env or a key of it, with dot or bracket access", () => {
		const source = [
			'process.env = { ...process.env, NODE_ENV: "test" };',
			'process.env.NODE_ENV = "test";',
			"delete process.env.NODE_ENV;",
			'Reflect.deleteProperty(process.env, "NODE_ENV");',
			'process["env"].NODE_ENV = "test";',
			"process.env.COUNT++;",
			"",
		].join("\n");

		expect(lint({ rule: "no-process-env-write", fileName: "a.test.ts", source })).toEqual(
			Array.from({ length: 6 }, () => "no-process-env-write"),
		);
	});

	it("leaves a read, vi.stubEnv, and a computed key that is not env alone", () => {
		const source = [
			"const nodeEnv = process.env.NODE_ENV;",
			'vi.stubEnv("NODE_ENV", "test");',
			'const key = "title";',
			'process[key].NODE_ENV = "test";',
			"",
		].join("\n");

		expect(lint({ rule: "no-process-env-write", fileName: "a.test.ts", source })).toEqual([]);
	});
});

describe("no-presence-matcher-on-get-by", () => {
	it("reports a getBy query wrapped in a presence matcher, negated or not", () => {
		const source = [
			"expect(screen.getByRole('button')).toBeDefined();",
			"expect(getByText('Save')).not.toBeNull();",
			"",
		].join("\n");

		expect(lint({ rule: "no-presence-matcher-on-get-by", fileName: "a.test.ts", source })).toEqual([
			"no-presence-matcher-on-get-by",
			"no-presence-matcher-on-get-by",
		]);
	});

	it("leaves a queryBy query alone", () => {
		const source = "expect(screen.queryByRole('button')).not.toBeNull();\n";

		expect(lint({ rule: "no-presence-matcher-on-get-by", fileName: "a.test.ts", source })).toEqual(
			[],
		);
	});
});

describe("no-bare-to-have-been-called", () => {
	it("reports a bare call matcher and leaves the negated form alone", () => {
		const source = [
			"expect(spy).toHaveBeenCalled();",
			"expect(spy).not.toHaveBeenCalled();",
			"",
		].join("\n");

		expect(lint({ rule: "no-bare-to-have-been-called", fileName: "a.test.ts", source })).toEqual([
			"no-bare-to-have-been-called",
		]);
	});
});

describe("no-absent-class-assertion", () => {
	it("reports a negated class matcher and leaves the positive form alone", () => {
		const source = [
			"expect(el).not.toHaveClass('hidden');",
			"expect(el).toHaveClass('hidden');",
			"",
		].join("\n");

		expect(lint({ rule: "no-absent-class-assertion", fileName: "a.test.ts", source })).toEqual([
			"no-absent-class-assertion",
		]);
	});
});

describe("no-display-name", () => {
	it("reports a displayName assignment", () => {
		const source = "function Button() {}\nButton.displayName = 'Button';\n";

		expect(lint({ rule: "no-display-name", fileName: "a.ts", source })).toEqual([
			"no-display-name",
		]);
	});
});

describe("no-namespace-object", () => {
	it("reports a compound namespace object", () => {
		const source =
			"const Root = () => null;\nconst Item = () => null;\nconst Menu = { Root, Option: Item } as const;\nexport { Menu };\n";

		expect(lint({ rule: "no-namespace-object", fileName: "a.tsx", source })).toEqual([
			"no-namespace-object",
		]);
	});

	it("reports an exported compound namespace object", () => {
		const source = "const Root = () => null;\nexport const Menu = { Root };\n";

		expect(lint({ rule: "no-namespace-object", fileName: "a.tsx", source })).toEqual([
			"no-namespace-object",
		]);
	});

	it("leaves an UPPER_SNAKE_CASE lookup and an object with a literal value alone", () => {
		const source =
			"const Root = 1;\nexport const SEVERITY = { Root };\nexport const Sizes = { Small: 1, Root };\n";

		expect(lint({ rule: "no-namespace-object", fileName: "a.tsx", source })).toEqual([]);
	});
});

describe("no-default-export", () => {
	it("reports a default export", () => {
		expect(
			lint({ rule: "no-default-export", fileName: "a.ts", source: "export default 1;\n" }),
		).toEqual(["no-default-export"]);
	});

	it("leaves the default export of an ambient module declaration alone", () => {
		const source = 'declare module "*.css" {\n\tconst css: string;\n\texport default css;\n}\n';

		expect(lint({ rule: "no-default-export", fileName: "a.d.ts", source })).toEqual([]);
	});
});

describe("no-em-dash-comment", () => {
	it("reports an em dash in comment prose", () => {
		const source =
			"/**\n * The flush resets the cursor \u2014 and the queue.\n */\nexport const a = 1;\n// Keep it \u2014 always.\n";

		expect(lint({ rule: "no-em-dash-comment", fileName: "a.ts", source })).toEqual([
			"no-em-dash-comment",
			"no-em-dash-comment",
		]);
	});

	it("allows an em dash in example code, an inline code span, and a string", () => {
		const source = [
			"/**",
			" * Names the `\u2014` character.",
			" *",
			" * @example",
			' * show("a \u2014 b");',
			" *",
			" * ```ts",
			" * // fenced \u2014 code",
			" * ```",
			" */",
			'export const a = "\u2014";',
			"",
		].join("\n");

		expect(lint({ rule: "no-em-dash-comment", fileName: "a.ts", source })).toEqual([]);
	});
});

// One case each way for the rules ported from the frontend repo. The cases pin the mantle changes:
// the render-prop exemption in `no-classname-construction` and the reason clause.
describe.each([
	{
		rule: "require-suppression-reason",
		fileName: "a.ts",
		reported: "// oxlint-disable-next-line no-var\nvar a = 1;\nexport { a };\n",
		allowed:
			"// oxlint-disable-next-line no-var -- Why: the test needs a var.\nvar a = 1;\nexport { a };\n",
	},
	{
		rule: "no-classname-construction",
		fileName: "a.tsx",
		reported: 'export const A = ({ on }: { on: boolean }) => <div className={on ? "a" : "b"} />;\n',
		allowed:
			'export const A = ({ className }: { className: string | ((on: boolean) => string) }) => (\n\t<a className={typeof className === "function" ? className(true) : className} />\n);\n',
	},
	{
		rule: "no-boolean-positional-param",
		fileName: "a.ts",
		reported: "export function f(name: string, open: boolean) {\n\treturn open ? name : '';\n}\n",
		allowed:
			"export function f({ name, open }: { name: string; open: boolean }) {\n\treturn open ? name : '';\n}\n",
	},
	{
		rule: "prefer-can-use-dom",
		fileName: "a.ts",
		reported: 'export const browser = typeof window !== "undefined";\n',
		allowed: "export const browser = canUseDOM();\n",
	},
	{
		rule: "no-config-teardown",
		fileName: "a.test.ts",
		reported: "afterEach(() => {\n\tvi.restoreAllMocks();\n});\n",
		allowed: "afterEach(() => {\n\tvi.useRealTimers();\n});\n",
	},
])("$rule", ({ rule, fileName, reported, allowed }) => {
	it("reports the bad shape", () => {
		expect(lint({ rule, fileName, source: reported })).toEqual([rule]);
	});

	it("allows the good shape", () => {
		expect(lint({ rule, fileName, source: allowed })).toEqual([]);
	});
});

describe("no-structural-combinator", () => {
	it.each([
		// The Table.Head and Table.Foot classes that #1794 removed.
		'cx("[&>tr:last-child>*]:border-b [&>tr:last-child>*]:border-card-muted");',
		'cx("[&>tr:first-child>*]:border-t");',
		'const a = "md:[&>li:nth-child(2n)_span]:p-2";',
		"const a = `group-first:hidden`;",
		'const a = "[&:is(tr:last-child_*)]:p-2";',
		'cx("first:*:p-2 not-last:[&>td]:p-2 in-[tr:last-child]:p-2 group-not-first:p-2");',
		'cx("first:group-[.x]:*:p-2 not-[:first-child]:*:p-2");',
		'cx("[&>tr:last-child]:[&>*]:border-b");',
		// The OtpInput overlay rule that #1825 removed, and the Table divider rule.
		'cx("[&+*]:ml-2");',
		'cx("md:[&~*]:hidden");',
		'cx("[&+:not(.x)]:ml-2");',
		'cx("[&>tr+tr>*]:border-t");',
		'cx("[&+tr]:[&>*]:p-2");',
		// The `:has()` rules that #1938, #1940, and #1941 removed: each restyled the lines or rows of a streamed answer.
		'cx("[&>tr:not(:has(+tr))>*]:border-b");',
		'cx("[&:has([data-slot=code-block-copy-button])_.line:nth-child(-n+2)]:pr-14");',
		'cx("[&:has(>[data-slot=a]_[data-slot=b])_&]:p-2");',
		'cx("group-has-[.x]:p-2");',
		'cx("group-has-checked/radio:p-2");',
		'cx("peer-has-[.x]:p-2");',
		'cx("in-has-[.x]:p-2");',
		'cx("group-not-has-[.x]/panel:block");',
		'cx("has-[.x]:*:p-2");',
		'cx("not-has-[.x]:[&_.y]:p-2");',
		'cx("has-[+tr]:p-2");',
		'cx("has-[.x]:between:block");',
		'cx("has-[>.b,+.c]:p-2");',
		'cx("not-[:has(+*)]:p-2");',
		'cx("group-[:has(.x)]:p-2");',
		'cx("group-[&:has(.x)]:p-2");',
		'cx("peer-[:has(.x)]:p-2");',
		'cx("in-[:has(.x)]:p-2");',
		'cx("[.a:has(.x)_.line]:block");',
		`cx("[&[data-label='(']:has(.toggle)_.line]:block");`,
		'cx("[&:has(>:is(.b_.c))_.d]:p-2");',
		'cx("[&:has(>.e:not(.m)_.t)_.line]:block");',
		'cx("has-[.row]:marker:text-x");',
		'cx("has-[.row]:selection:text-x");',
		'cx("peer-has-[>input]:[&>*]:block");',
		'cx("[&:has(>li:nth-child(odd_of_.group_.item))_.line]:block");',
		'cx("not-group-has-[.toggle]:block");',
		'cx("not-peer-has-[.toggle]:block");',
		// Tailwind 4.3.5 compiles `not-in-[x]:` to `&:not(:where(x) *)`.
		'cx("not-in-[.a:has(.b)]:p-2");',
		// A root state before the part: the theme swap's rules restyled each `data-slot` element twice.
		'cx("[:root:not([data-swap])_&]:p-2");',
		'cx("in-[html[data-swap]]:p-2");',
		// A class state, a later compound, and a nested wrapper hide the same root state.
		'cx("[html.locked_&]:p-2");',
		'cx("[html_body[data-locked]_&]:p-2");',
		'cx("in-[:root:not([data-swap])]:p-2");',
		'cx("not-in-[html[data-swap]]:p-2");',
		'cx("[:where(:root)[data-swap]_&]:p-2");',
		'cx("[[data-swap]:root_&]:block");',
		'cx("[&:not(html[data-swap]_*)_.label]:block");',
		'cx("[.locked:root_&]:block");',
		'cx("[:root:where([data-swap])_&]:block");',
		// The selector the Chart grid used: Tailwind wraps it in `:where()` with a universal subject.
		'cx("[:where(&>:not(:where(.absolute)))]:p-2");',
	])("flags %s", (source) => {
		expect(
			lint({ rule: "no-structural-combinator", fileName: "a.ts", source }).length,
		).toBeGreaterThan(0);
	});

	it.each([
		'cx("[&>tr+tr>td]:border-t [&+[data-slot=x]]:ml-2");',
		// A `:has()` on the subject, or one that tests only a chain of children.
		'cx("has-[.x]:p-2 has-focus-within:p-2 has-[>.x]:*:p-2 [&:has(>a>b)_.c]:p-2");',
		'cx("group-has-[>input:checked]/radio:bg-x peer-has-[>input:checked]:block");',
		'cx("[:is(.a:has(>input:checked)_.b)_&]:p-2 [&:has(>li:nth-child(2n+1))_.b]:p-2 [&:has(>li:nth-child(2n+1_of_:not(.m)))_.b]:p-2 group-[:has(>input)]:p-2");',
		'cx("[&>*]:p-2 [&_*]:p-2 [&[data-open]>*]:p-2 [&+:is(.a)]:p-2");',
		'cx("[&>*:last-child]:rounded-l-none [&>*:not(:first-child)]:-ml-px last:border-0");',
		'cx("has-[>button:last-child]:pe-1 [&:has(>a:first-child_b)]:p-2");',
		'document.querySelector("tr:last-child > td");',
		'cx("*:first:p-2 first:hover:p-2 first:group-[.x]:p-2 group-hover:p-2");',
		'cx("[&[data-label=\\":empty\\"]>*]:p-2");',
		// A theme change restyles the whole page anyway, and a root state on the subject restyles one element.
		'cx("dark:p-2 [:root[data-theme=dark]_&]:p-2 not-in-[.a:has(>.b)]:p-2 not-in-data-dragging:p-2");',
		'cx("[&:not(body)>svg]:size-4");',
	])("allows %s", (source) => {
		expect(lint({ rule: "no-structural-combinator", fileName: "a.ts", source })).toEqual([]);
	});
});

describe("no-unanchored-child-variant", () => {
	it.each([
		'cx("*:pointer-events-auto");',
		'cx("md:**:data-[slot=icon]:shrink-0");',
		'const a = "data-state-inactive:*:paused";',
		'cx("not-has-data-[slot=x]:[&_[data-a],&_[data-b]]:top-1/2");',
		`cx("[&_[data-label='(']]:*:p-2");`,
		'cx("space-y-px");',
		'cx("sm:space-x-2 divide-y divide-separator");',
	])("flags %s", (source) => {
		expect(
			lint({ rule: "no-unanchored-child-variant", fileName: "a.ts", source }).length,
		).toBeGreaterThan(0);
	});

	it.each([
		'cx("[&>*]:pointer-events-auto [&_[data-slot=icon]]:shrink-0");',
		'cx("data-state-inactive:[&>*]:paused [&>:first-child]:size-7");',
		'cx("[&:is([data-a],[data-b])]:p-2 has-[[data-a],[data-b]]:p-2");',
		'cx("[@supports(selector(:has(+img)))]:block");',
		'const a = "2 * 3: four";',
		'cx("between:mbe-px sm:between:me-2 between:border-b between:border-separator");',
		'const a = "space-between divide";',
		'cx("[&_.foo\\\\,bar]:p-2");',
	])("allows %s", (source) => {
		expect(lint({ rule: "no-unanchored-child-variant", fileName: "a.ts", source })).toEqual([]);
	});
});

describe("data-attribute-contract", () => {
	it.each([
		'const a = <div data-state="open" />;',
		'const a = <div data-selected="false" />;',
		'const a = <div data-open={open ? "true" : "false"} />;',
		"const a = <div data-disabled={!enabled} />;",
		"const a = <div data-empty={items.length === 0} />;",
		"const a = <div data-empty={items.length === 0 || undefined} />;",
		'const a = <button aria-expanded={open} data-open={open ? "" : undefined} />;',
		'const a = <div data-x={open === 1 && ""} />;',
		"const a = <div data-x={open ? true : undefined} />;",
		"const a = <div data-x={!open as boolean} />;",
	])("flags %s", (source) => {
		expect(lint({ rule: "data-attribute-contract", fileName: "a.tsx", source })).toEqual([
			"data-attribute-contract",
		]);
	});

	it.each([
		'const a = <div data-open={open ? "" : undefined} />;',
		"const a = <div data-side={side} data-value={count > 0 ? count : undefined} />;",
		'const a = <div role="option" aria-selected={highlighted} data-selected={picked ? "" : undefined} />;',
		'const a = <pre data-mantle-line-numbers={shown ? "true" : "false"} />;',
		'const a = <div data-label={label && ""} />;',
	])("allows %s", (source) => {
		expect(lint({ rule: "data-attribute-contract", fileName: "a.tsx", source })).toEqual([]);
	});

	it("skips a test file, whose fixtures may carry any attribute", () => {
		const source = 'const a = <form data-state="dirty" />;';

		expect(lint({ rule: "data-attribute-contract", fileName: "a.test.tsx", source })).toEqual([]);
	});
});

describe("float-origin", () => {
	it.each([
		'const a = <div popover="manual" />;',
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="manual" className="origin-top" />;',
		'import { usePopup } from "./use-popup.js";\nconst a = <div popover="manual" className={cx("x", "motion-safe:origin-center")} />;',
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="manual" className="data-[side=top]:origin-bottom" />;',
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="manual" className="[transform-origin:bottom]!" />;',
		'import type { useFloat } from "./use-float.js";\nconst a = <div popover="manual" />;',
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="hint" style={{ transformOrigin: "center" }} />;',
	])("flags %s", (source) => {
		expect(lint({ rule: "float-origin", fileName: "a.tsx", source })).toEqual(["float-origin"]);
	});

	it.each([
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="manual" className="starting:scale-95" />;',
		'import { usePopup } from "./use-popup.js";\nconst a = <div popover={api ? "manual" : undefined} />;',
		'const a = <div className="origin-top" />;',
		'import { useFloat } from "./use-float.js";\nconst a = <div popover="manual" className="before:origin-top [&>[data-slot=icon]]:origin-center *:origin-left" />;',
	])("allows %s", (source) => {
		expect(lint({ rule: "float-origin", fileName: "a.tsx", source })).toEqual([]);
	});

	it("skips a test file, whose fixtures build bare floats", () => {
		const source = 'const a = <div popover="manual" />;';

		expect(lint({ rule: "float-origin", fileName: "a.browser.test.tsx", source })).toEqual([]);
	});
});

describe("motion-curve", () => {
	it.each([
		'const a = cx("transition-[opacity,translate] duration-200 ease-out");',
		'const a = "motion-safe:data-open:ease-in!";',
		'const a = el.animate(k, { duration: 200, easing: "ease-in" });',
		'const a = el.animate(k, { duration: 200, easing: "EASE-IN" });',
	])("flags %s", (source) => {
		expect(lint({ rule: "motion-curve", fileName: "a.tsx", source })).toEqual(["motion-curve"]);
	});

	it.each([
		'const a = cx("ease-out-strong ease-in-out ease-linear transition-colors");',
		'const a = "[transition-timing-function:ease-out] please-ease-out constructor toString";',
		'type Easing = "ease-in" | "ease-out";',
	])("allows %s", (source) => {
		expect(lint({ rule: "motion-curve", fileName: "a.tsx", source })).toEqual([]);
	});
});

describe("no-layout-transition", () => {
	it.each([
		'const a = cx("transition-all duration-150");',
		'const a = "hover:transition-[width,opacity]";',
		"const a = `group-data-open:transition-[opacity,inset-inline-start] ${b}`;",
		'const a = "[transition:padding_200ms_ease-out]";',
		'const a = "transition-[border-left-width]";',
		'const a = "transition-all!";',
		'const a = "transition-[opacity,_width]";',
		'const a = "transition-[all]";',
	])("flags %s", (source) => {
		expect(lint({ rule: "no-layout-transition", fileName: "a.tsx", source })).toEqual([
			"no-layout-transition",
		]);
	});

	it.each([
		'const a = cx("transition-[opacity,translate] transition-colors transition");',
		'const a = "transition-[color,background-color,border-color,box-shadow]";',
		'const a = "transition-[opacity,scale,filter,visibility] [transition:opacity_150ms]";',
		'const a = "width height transition-none";',
	])("allows %s", (source) => {
		expect(lint({ rule: "no-layout-transition", fileName: "a.tsx", source })).toEqual([]);
	});
});

describe("prop-vocabulary", () => {
	it.each([
		"type PickerProps = { setOpen?: (open: boolean) => void };",
		"type PickerProps = { selectedValue?: string };",
		"type PickerProps = { multiple?: boolean };",
		"type ToggleProps = { onChange?: (checked: boolean) => void };",
		'type ToggleProps = { onChange?(value: "a" | "b"): void };',
		"type ListProps = Base & ({ onChange: (values: string[]) => void } | { value: string });",
		"type PickProps = { onChange?: (value: string | undefined) => void };",
		"type PickProps = { onChange?: (values: readonly string[]) => void };",
		"type PickProps = { onChange?: (values: Array<string>) => void };",
		"type PickProps<T> = { onChange?: (value: T) => void };",
		"type PickProps = PropsWithChildren<{ selectedValue?: string }>;",
	])("flags %s", (source) => {
		expect(lint({ rule: "prop-vocabulary", fileName: "a.ts", source })).toEqual([
			"prop-vocabulary",
		]);
	});

	it.each([
		"type PickerProps = { value?: string; onValueChange?: (value: string) => void };",
		"type FieldProps = { onChange?: (event: ChangeEvent<HTMLInputElement>) => void };",
		"type FieldProps = { onChange?: (input: ChangeEvent<HTMLInputElement> | string) => void };",
		"type PickerContextValue = { setOpen: (open: boolean) => void };",
	])("allows %s", (source) => {
		expect(lint({ rule: "prop-vocabulary", fileName: "a.ts", source })).toEqual([]);
	});
});

describe("require-force-reason", () => {
	it("flags a force press with no reason in its paragraph", () => {
		const source = [
			"// Why force: the radio covers its text.",
			"await user.click(a, { force: true });",
			"",
			"await user.click(b, { force: true });",
			"",
			"// Why wait: the menu animates.",
			"await user.click(c, { force: true }); // see http://x/Why force",
			"",
		].join("\n");

		expect(lint({ rule: "require-force-reason", fileName: "a.test.ts", source })).toEqual([
			"require-force-reason",
			"require-force-reason",
		]);
	});

	it("allows a reason above the call, beside it, or inside it, and a force outside a pointer action", () => {
		const source = [
			"// Why force: the radio covers its text.",
			"await user.click(a, { force: true });",
			"await user.click(b, { force: true });",
			"",
			"await user.click(c, {",
			"\tforce: true, // Why force: the row covers it.",
			"});",
			"",
			"const options = { force: true };",
			'fs.rmSync("dir", { recursive: true, force: true });',
			"",
		].join("\n");

		expect(lint({ rule: "require-force-reason", fileName: "a.test.ts", source })).toEqual([]);
	});
});
