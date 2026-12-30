import { compile } from "@mdx-js/mdx";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { describe, expect, test } from "vitest";
import { mantleAudienceRemarkPlugin } from "./mantle-audience-remark-plugin.js";

const page = `# Create an account

Both readers see this line.

<Audience for="humans">
Click **Create account** in the top-right corner.
</Audience>

<Audience for="agents">
Send a \`POST\` request to \`/v1/accounts\`.

<Audience for="humans">
Nested human text.
</Audience>
</Audience>

- First step <Audience for="agents">with the inline API note</Audience> done.
`;

async function toHtmlModule(source: string | Uint8Array) {
	return String(
		await compile(source, { remarkPlugins: [[mantleAudienceRemarkPlugin, { target: "html" }]] }),
	);
}

function toMarkdown(source: string) {
	return unified()
		.use(remarkParse)
		.use(remarkMdx)
		.use(mantleAudienceRemarkPlugin, { target: "markdown" })
		.use(remarkStringify, { bullet: "-" })
		.processSync(source)
		.toString();
}

describe("mantleAudienceRemarkPlugin", () => {
	test("html: keeps the human text and leaves no agent text or Audience reference in the module", async () => {
		const output = await toHtmlModule(page);
		expect(output).toContain("Both readers see this line.");
		expect(output).toContain("Create account");
		expect(output).not.toContain("/v1/accounts");
		expect(output).not.toContain("inline API note");
		// A nested human block inside an agent block goes with its parent.
		expect(output).not.toContain("Nested human text.");
		// The page needs no Audience component at run time.
		expect(output).not.toContain("Audience");
	});

	test("markdown: keeps the agent text, nested and inline, and drops the human text", () => {
		const output = toMarkdown(page);
		expect(output).toContain("Both readers see this line.");
		expect(output).toContain("Send a `POST` request to `/v1/accounts`.");
		expect(output).toContain("- First step with the inline API note done.");
		expect(output).not.toContain("Create account");
		expect(output).not.toContain("Nested human text.");
		expect(output).not.toContain("<Audience");
	});

	test.each([
		["a computed value", `<Audience for={audience}>x</Audience>`],
		["a misspelled value", `<Audience for="agent">x</Audience>`],
		["no value", `<Audience>x</Audience>`],
	])("stops the build on %s, with the line", (_, element) => {
		expect(() => toMarkdown(`Intro.\n\n${element}\n`)).toThrow(/<Audience> at line 3 needs/);
	});

	test.each([
		["a spread", `<Audience for="humans" {...props}>Agent text.</Audience>`],
		["a second for", `<Audience for="humans" for="agents">Agent text.</Audience>`],
		["a children prop", `<Audience for="agents" children="POST" />`],
	])("stops the build on %s, which could put text in the wrong output", async (_, element) => {
		await expect(toHtmlModule(`${element}\n`)).rejects.toThrow(/takes only one attribute/);
	});

	test("stops the build on an Audience in an image's alt text", async () => {
		// Why: markdown flattens alt text, so both audiences' text would reach both outputs.
		const image = `![<Audience for="humans">A map</Audience><Audience for="agents">Map ID</Audience>](/m.png)\n`;
		await expect(toHtmlModule(image)).rejects.toThrow(/alt text/);
		expect(() =>
			unified()
				.use(remarkParse)
				.use(remarkMdx)
				.use(mantleAudienceRemarkPlugin, { target: "markdown" })
				.runSync(unified().use(remarkParse).use(remarkMdx).parse(image), image),
		).toThrow(/alt text/);
	});

	test.each([
		["a renamed import", `import { Audience as Readers } from "@ngrok/mantle/audience";`],
		["a namespace import", `import * as A from "@ngrok/mantle/audience";`],
	])("stops the build on %s, which the element name check would miss", async (_, source) => {
		await expect(toHtmlModule(`${source}\n\n<Readers for="agents">x</Readers>\n`)).rejects.toThrow(
			/renames Audience/,
		);
	});

	test.each([
		["bytes", Buffer.from('![<Audience for="agents">API_ONLY</Audience>](/m.png)\n')],
		["a space after <", '![{< Audience for="agents">API_ONLY</Audience>}](/m.png)\n'],
	])("stops the build on an Audience in alt text given as %s", async (_, source) => {
		await expect(toHtmlModule(source)).rejects.toThrow(/alt text/);
	});

	test("stops the build on a spread right after the tag name in alt text", async () => {
		await expect(
			toHtmlModule('![<Audience{...props} for="agents">API_ONLY</Audience>](/x.png)\n'),
		).rejects.toThrow(/alt text/);
	});

	test.each([["<Audience.png>"], ["<Audience Guide.png>"]])(
		"allows an image whose file is %s",
		async (destination) => {
			expect(await toHtmlModule(`![logo](${destination})\n`)).toContain('alt: "logo"');
		},
	);

	test.each([
		["drops", undefined],
		["empties", { start: { offset: 2 }, end: { offset: 2 } }],
		["overruns", { start: { offset: 0 }, end: { offset: 9999 } }],
	])("stops the build when an earlier plugin %s an image's position", async (_, position) => {
		const setPosition =
			() => (tree: { children: Array<{ children: Array<{ position?: unknown }> }> }) => {
				const image = tree.children[0]?.children[0];
				if (image != null) {
					image.position = position;
				}
			};
		await expect(
			compile('![<Audience for="agents">API_ONLY</Audience>](logo.png)\n', {
				remarkPlugins: [setPosition, [mantleAudienceRemarkPlugin, { target: "html" }]],
			}),
		).rejects.toThrow(/source positions/);
	});

	test.each([
		[
			"a dynamic import",
			'export const UI = await import("@ngrok/mantle/audience");\n\n<UI.Audience for="agents">API_ONLY</UI.Audience>',
		],
		[
			"a renamed import through a local re-export",
			'import { Audience as For } from "./docs-ui";\n\n<For for="agents">API_ONLY</For>',
		],
		[
			"a string-named import through a local re-export",
			'import { "Audience" as For } from "./docs-ui";\n\n<For for="agents">API_ONLY</For>',
		],
		[
			"a query-string import",
			'import { Audience as Readers } from "@ngrok/mantle/audience?v=2";\n\n<Readers for="agents">API_ONLY</Readers>',
		],
	])("stops the build on %s", async (_, source) => {
		await expect(toHtmlModule(`${source}\n`)).rejects.toThrow(/Audience/);
	});

	test("allows a data key named Audience", async () => {
		expect(await toHtmlModule('<Table data={[{ Audience: "Developers" }]} />\n')).toContain(
			"Developers",
		);
	});

	test("drops a list step that held only the other audience's block", () => {
		const steps = `1. <Audience for="humans">Click</Audience>\n2. <Audience for="agents">POST</Audience>\n3. Verify.\n`;
		expect(toMarkdown(steps).trim()).toBe("1. POST\n2. Verify.");
	});

	test("stops the build on an Audience after a bracket in a code span in alt text", async () => {
		await expect(
			toHtmlModule(
				'![Press `Cmd+]` <Audience for="agents">Use nextTab().</Audience>](/keys.png)\n',
			),
		).rejects.toThrow(/alt text/);
	});

	test.each([
		[
			"a link it emptied",
			'1. [<Audience for="agents">Request a token</Audience>](/api)\n2. Verify.\n',
		],
		[
			"a comment beside the block",
			'1. <Audience for="agents">Sign in</Audience>\n   {/* Dashboard */}\n2. Verify.\n',
		],
	])("drops a step left with only %s", async (_, steps) => {
		const output = await toHtmlModule(steps);
		expect(output).not.toContain("href");
		expect(output.match(/_components\.li/g)).toHaveLength(1);
	});

	test("keeps a heading's slug when it deletes a suffix", async () => {
		const output = String(
			await compile('## Create an account <Audience for="agents">(POST /accounts)</Audience>\n', {
				remarkPlugins: [[mantleAudienceRemarkPlugin, { target: "html" }]],
			}),
		);
		expect(output).toContain('"Create an account"');
	});

	test.each([
		[
			"an inline tag in a paragraph",
			'<Audience for="humans">Press <kbd>Tab</kbd>.</Audience>\n',
			true,
		],
		[
			"a component out of a paragraph",
			'<Audience for="humans"><Well>Save.</Well></Audience>\n',
			false,
		],
	])("keeps a one-line block's %s", async (_, source, hasParagraph) => {
		// Why the HTML module: a block such as `Well` inside a `<p>` breaks hydration.
		expect((await toHtmlModule(source)).includes("_components.p")).toBe(hasParagraph);
	});

	test("stops the build on an Audience after an escaped backtick in alt text", async () => {
		await expect(
			toHtmlModule(
				'![Press Ctrl+\\`<Audience for="agents"> or run `terminal.toggle`</Audience>](/keys.png)\n',
			),
		).rejects.toThrow(/alt text/);
	});

	test("lifts a block tag out of the prose paragraph it was unwrapped into", async () => {
		const output = await toHtmlModule(
			'Next step:\n<Audience for="humans"><p>Click Save.</p></Audience>\n<Audience for="agents">POST /save</Audience>\n',
		);
		// Why siblings: a `<p>` nested in the prose paragraph breaks hydration.
		expect(output).toMatch(
			/_components\.p, \{\s*children: "Next step:\\n"\s*\}\), "\\n", _jsx\("p"/,
		);
	});

	test.each([
		[
			"a native strong",
			'1. <strong><Audience for="humans">Click.</Audience></strong>\n2. Verify.\n',
		],
		[
			"native strong on its own lines",
			'1. <strong>\n   <Audience for="humans">Click.</Audience>\n   </strong>\n2. Verify.\n',
		],
		["blockquote", '1. > <Audience for="humans">Click.</Audience>\n2. Verify.\n'],
	])("drops a step left with only an emptied %s", (_, steps) => {
		expect(toMarkdown(steps).trim()).toBe("1. Verify.");
	});

	test("stops the build on an Audience in a link title", async () => {
		await expect(
			toHtmlModule('[Setup](/setup "Use <Audience for=\\"agents\\">POST</Audience>")\n'),
		).rejects.toThrow(/title/);
	});

	test("stops the build on an Audience after a backslash at the end of a code span in alt text", async () => {
		await expect(
			toHtmlModule(
				'![Open `C:\\` <Audience for="agents">or run `pwd` instead</Audience>](/root.png)\n',
			),
		).rejects.toThrow(/alt text/);
	});

	test("allows a literal Audience in a code span in alt text", async () => {
		expect(await toHtmlModule("![The `<Audience>` example](/demo.png)\n")).toContain("example");
	});

	test.each([
		[
			"a block inside a link",
			'<Audience for="humans"><a href="/docs"><div>Docs</div></a></Audience>\n',
		],
		["an HTML paragraph around it", '<p>\n<Audience for="humans">Open.</Audience>\n</p>\n'],
		["a component alone", '<Audience for="humans"><Well>Save.</Well></Audience>\n'],
	])("adds no paragraph for %s", async (_, source) => {
		expect(await toHtmlModule(source)).not.toContain("_components.p");
	});

	test.each([
		[
			"an emptied sublist",
			'1. <Audience for="agents">Create.</Audience>\n   - <Audience for="agents">Send JSON.</Audience>\n2. Verify.\n',
		],
		[
			"an emptied native strong",
			'1. <strong><Audience for="agents">Visit the dashboard.</Audience></strong>\n2. Verify.\n',
		],
		[
			"an emptied native paragraph",
			'1. <p><Audience for="agents">POST</Audience></p>\n2. Verify.\n',
		],
		["an emptied fragment", '1. <><Audience for="agents">POST</Audience></>\n2. Verify.\n'],
		[
			"an emptied reference link",
			'1. [<Audience for="agents">Token</Audience>][api]\n2. Verify.\n\n[api]: /api\n',
		],
	])("drops a step left with %s", async (_, steps) => {
		expect((await toHtmlModule(steps)).match(/_components\.li/g)).toHaveLength(1);
	});

	test("drops a step left with only whitespace between deleted blocks", () => {
		const steps = `1. <Audience for="humans">Click</Audience>\n   <Audience for="humans">Click</Audience>\n2. Verify.\n`;
		expect(toMarkdown(steps).trim()).toBe("1. Verify.");
	});

	test("collapses the space a deleted word leaves in a heading, and drops an emptied heading", async () => {
		const kept = await toHtmlModule('## Create <Audience for="agents">API</Audience> key\n');
		expect(kept).toContain('"Create "');
		expect(kept).toContain('"key"');
		const emptied = await toHtmlModule('## <Audience for="agents">API</Audience>\n\nText.\n');
		expect(emptied).not.toContain("_components.h2");
	});

	test("keeps a one-line block's HTML element out of a paragraph", () => {
		expect(toMarkdown('<Audience for="agents"><p>Hi</p></Audience>\n').trim()).toBe(
			"<p>\n  Hi\n</p>",
		);
	});

	test("stops the build on an Audience in a link label", () => {
		const label = '[<Audience for="humans">PERSON</Audience>]';
		expect(() => toMarkdown(`${label}\n\n${label}: /\n`)).toThrow(/link label/);
	});

	test("stops the build on Audience used as a value, which the tag filter would miss", async () => {
		const source = `import { Audience } from "@ngrok/mantle/audience";\nexport const Readers = Audience;\n\n<Readers for="agents">API_ONLY</Readers>\n`;
		await expect(toHtmlModule(source)).rejects.toThrow(/inside a JavaScript expression/);
	});

	test("keeps a one-line block's inline content in one paragraph", () => {
		expect(toMarkdown('<Audience for="agents">Call **foo**().</Audience>\n').trim()).toBe(
			"Call **foo**().",
		);
	});

	test.each([
		["an image", '<img src="/gear.svg" alt="Settings" />'],
		["a component", "<Kbd>K</Kbd>"],
	])("keeps %s in the sentence it was unwrapped into", async (_, element) => {
		const output = await toHtmlModule(
			`Press <Audience for="humans">${element}</Audience> to continue.\n`,
		);
		expect(output.match(/_components\.p\b/g)).toHaveLength(1);
	});

	test.each([
		["a nonbreaking space", "Read <b>Step</b><span>&nbsp;</span><b>1</b> first.\n", "span"],
		["a space in code", "Express a space as <code> </code>.\n", "code"],
	])("keeps an author's whitespace-only element, such as %s", async (_, source, tag) => {
		expect(await toHtmlModule(source)).toContain(`"${tag}"`);
	});

	test("keeps a sentence with a component in one paragraph", async () => {
		const output = await toHtmlModule('<Audience for="humans">Press <Kbd>Tab</Kbd>.</Audience>\n');
		expect(output.match(/_components\.p\b/g)).toHaveLength(1);
	});

	test("keeps a phrasing HTML tag in its paragraph", () => {
		const source =
			'# Setup\n\n<Audience for="agents">Use **API<wbr />Key**.</Audience>\n\n## Verify\n';
		expect(toMarkdown(source).trim()).toBe("# Setup\n\nUse **API<wbr />Key**.\n\n## Verify");
	});

	test("trims the space a deleted word leaves at the start of a paragraph", () => {
		const source = '<Audience for="humans">Click **Run**.</Audience> Send `POST /run`.\n';
		expect(toMarkdown(source).trim()).toBe("Send `POST /run`.");
	});

	test("stops on an unknown target instead of deleting both audiences", () => {
		// @ts-expect-error: a typo that a JavaScript config does not catch.
		expect(() => mantleAudienceRemarkPlugin({ target: "agents" })).toThrow(/needs target/);
	});

	test("checks the for values inside a deleted block too", () => {
		const source = `<Audience for="humans"><Audience for="agents"><Audience for="typo">x</Audience></Audience></Audience>\n`;
		expect(() => toMarkdown(source)).toThrow(/needs for="humans" or for="agents"/);
	});

	test.each([
		["a flow expression", `{true && <Audience for="agents">API_ONLY</Audience>}`],
		["an attribute expression", `<Note title={<Audience for="agents">API_ONLY</Audience>} />`],
		["an export", `export const note = <Audience for="agents">API_ONLY</Audience>;`],
	])("stops the build on an Audience inside %s", async (_, source) => {
		// Why: the plugin cannot filter JavaScript, so this agent text would reach the page.
		await expect(toHtmlModule(`${source}\n`)).rejects.toThrow(/inside a JavaScript expression/);
	});
});
