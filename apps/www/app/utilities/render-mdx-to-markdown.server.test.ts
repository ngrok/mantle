import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { renderMdxToMarkdown } from "./render-mdx-to-markdown.server";

describe("renderMdxToMarkdown", () => {
	test("keeps a page example's code fence and drops its frame", () => {
		const result = renderMdxToMarkdown(
			[
				'<Example name="layouts/app-layout/my-demo" title="MyDemo">',
				"",
				"```tsx",
				"const answer = 42;",
				"```",
				"",
				"</Example>",
			].join("\n"),
		);

		expect(result).toContain("```tsx");
		expect(result).toContain("const answer = 42;");
		expect(result).not.toContain("Example");
		expect(result).not.toContain("MyDemo");
		expect(result).not.toContain("omitted in markdown output");
	});

	test("puts a source pointer before a shell demo's code fence", () => {
		// The page's fence is a hand-written excerpt of the framed demo, so a reader
		// of the `.md` twin gets the preview's name and where its full source lives
		// (issue #1399) instead of a silently dropped element.
		const result = renderMdxToMarkdown(
			[
				'<Example name="centered-layout" title="Centered layout demo">',
				"",
				"```tsx",
				"const answer = 42;",
				"```",
				"",
				"</Example>",
			].join("\n"),
		);

		expect(result).toContain("const answer = 42;");
		expect(result).not.toContain("<Example");
		expect(result).toContain(
			'<!-- framed preview /preview/centered-layout: full source in /llms-full.txt under "# Framed preview sources" -->',
		);
		expect(result).not.toContain("omitted in markdown output");
	});

	test("names no preview when the example carries no name", () => {
		const result = renderMdxToMarkdown("<Example />\n\nAfter.");

		expect(result).toContain(
			'<!-- framed preview: full source in /llms-full.txt under "# Framed preview sources" -->',
		);
		expect(result).toContain("After.");
		expect(result).not.toContain("/preview/");
	});

	test("keeps the agent block's markdown and drops the human block", () => {
		// Why here too: the default handler drops any unknown element, agent text included,
		// unless the audience filter runs first.
		const result = renderMdxToMarkdown(
			[
				'<Audience for="humans">',
				"Click **Create account**.",
				"</Audience>",
				"",
				'<Audience for="agents">',
				// Why a comment: unwrapping the block exposes it to the stringifier, which threw on it.
				"{/* editorial note */}",
				"",
				"Send a `POST` request to `/v1/accounts`.",
				"</Audience>",
			].join("\n"),
		);

		expect(result.trim()).toBe("Send a `POST` request to `/v1/accounts`.");
	});

	test.each([
		["a JSX space", '<Audience for="agents">A{" "}B</Audience>', "A B"],
		["a number", '<Audience for="agents">Retry {3} times.</Audience>', "Retry 3 times."],
		[
			"a literal between comments",
			'<Audience for="agents">A{/* x */ "word" /* y */}B</Audience>',
			"AwordB",
		],
		[
			"a comment inside a shell example",
			'<Audience for="agents">\n<Example name="centered-layout">\n\n{/* note */}\n\nAPI_ONLY\n\n</Example>\n</Audience>',
			"API_ONLY",
		],
		[
			"native prose tags",
			'<Audience for="agents"><p>Send a <code>POST</code> request <strong>now</strong>.</p></Audience>',
			"Send a `POST` request **now**.",
		],
		[
			"a native tag inside a shell example",
			'<Audience for="agents">\n<Example name="centered-layout" title="Demo">\nUse <code>PlanPicker</code>.\n</Example>\n</Audience>',
			"Use `PlanPicker`.",
		],
		[
			"two native paragraphs",
			'<Audience for="agents"><p><code>npm install</code></p><p><code>npm start</code></p></Audience>',
			"`npm install`\n\n`npm start`",
		],
		[
			"a fragment",
			'<Audience for="agents"><>Send POST /accounts.</></Audience>',
			"Send POST /accounts.",
		],
		[
			"a native link",
			'Read <Audience for="agents"><a href="/api/accounts">API reference</a></Audience> next.',
			"Read [API reference](/api/accounts) next.",
		],
		[
			"a multiline native code",
			'<Audience for="agents">\n<code>\n# Install\nnpm install\n\nnpm start\n</code>\n</Audience>',
			"```\n# Install\nnpm install\n\nnpm start\n```",
		],
		[
			"an inline fragment",
			'# Setup\n\n<Audience for="agents"><>Send <code>POST</code> now.</></Audience>\n\n## Verify\n\nDone.',
			"# Setup\n\nSend `POST` now.\n\n## Verify\n\nDone.",
		],
		[
			"native paragraphs with a space between them in a fragment",
			'# Setup\n\n<Audience for="agents"><><p>Install.</p> <p>Start.</p></></Audience>\n\n## Verify\n\nDone.',
			"# Setup\n\nInstall.\n\nStart.\n\n## Verify\n\nDone.",
		],
		[
			"a multiline native code inside a sentence",
			'<Audience for="agents">Run <code>npm ci\nnpm start</code>.</Audience>\n\n## Verify\n\nDone.',
			"```\nnpm ci\nnpm start\n```\n\n.\n\n## Verify\n\nDone.",
		],
		[
			"an indented native code block",
			'<Audience for="agents">\n<code>\nif ready:\n    run()\n</code>\n</Audience>',
			"```\nif ready:\n    run()\n```",
		],
		[
			"an indented native code block in a list",
			'1. Run:\n\n   <Audience for="agents">\n   <code>\n   if ready:\n       run()\n   </code>\n   </Audience>',
			"   ```\n   if ready:\n       run()\n   ```",
		],
		[
			"a native code block with an entity and a line break",
			'<Audience for="agents">\n<code>\necho &lt;name&gt;<br />\nnpm start\n</code>\n</Audience>',
			"```\necho <name>\n",
		],
		[
			"a native code with a line break",
			'<Audience for="agents"><code>npm ci<br />npm start</code></Audience>',
			"```\nnpm ci\nnpm start\n```",
		],
		[
			"a native preformatted block",
			'<Audience for="agents"><pre><code>ngrok http 8080</code></pre></Audience>',
			"```\nngrok http 8080\n```",
		],
		[
			"a multiline native strong",
			'# Setup\n\n<Audience for="agents">\n<strong>\nDo this first.\n</strong>\n</Audience>\n\n## Verify\n\nDone.',
			"# Setup\n\n**Do this first.**\n\n## Verify\n\nDone.",
		],
	])("writes %s in a kept agent block as text", (_, source, expected) => {
		const result = renderMdxToMarkdown(source);
		expect(result).toContain(expected);
		expect(result).not.toContain("/*");
	});

	test("splits a paragraph around native paragraphs in a fragment", () => {
		expect(renderMdxToMarkdown("Intro <><p>Install.</p><p>Start.</p></> end.")).toBe(
			"Intro\n\nInstall.\n\nStart.\n\nend.\n",
		);
	});

	test("replaces unhandled components with an omission comment", () => {
		const result = renderMdxToMarkdown("<Mystery />");

		expect(result).toContain("<!-- <Mystery /> omitted in markdown output -->");
	});
});

/**
 * Count occurrences of a fence opener at column 0 (e.g. "```tsx"). Fence
 * openers only ever start a line, so a line-anchored match counts blocks.
 */
function countFences(source: string, opener: string): number {
	return source.split("\n").filter((line) => line.startsWith(opener)).length;
}

describe("renderMdxToMarkdown on real doc pages", () => {
	// Why real pages: a fence nested inside an `Example` must land in the
	// `.md` output as a code block, not vanish with the wrapper.
	// Why these two rows: both reach page `Example` -> unwrap; app-layout.mdx adds a
	// shell-demo `Example` -> pointer and unwrap.
	const pages = ["../docs/components/navigation/sidebar.mdx", "../docs/layouts/app-layout.mdx"];

	for (const page of pages) {
		test(`preserves every code fence in ${page.split("/").pop()}`, () => {
			const source = readFileSync(fileURLToPath(new URL(page, import.meta.url)), "utf8");
			const output = renderMdxToMarkdown(source);

			// The openers are the languages these two pages fence; an opener no page
			// uses asserts 0 === 0.
			for (const opener of ["```tsx", "```text", "```css"]) {
				expect(countFences(output, opener)).toBe(countFences(source, opener));
			}

			// JSX wrappers must not leak into the markdown output as raw tags.
			expect(output).not.toContain("<Example");
		});
	}

	test("the centered-layout Landmarks fence survives with its full composition", () => {
		const source = readFileSync(
			fileURLToPath(new URL("../docs/layouts/centered-layout.mdx", import.meta.url)),
			"utf8",
		);
		const output = renderMdxToMarkdown(source);

		expect(output).toContain("<SkipToMainLink />");
		expect(output).toContain("<PlanPicker />");
		expect(output).toContain("<SignInCard />");
	});
});
