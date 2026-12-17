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

async function toHtmlModule(source: string) {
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
