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
});
