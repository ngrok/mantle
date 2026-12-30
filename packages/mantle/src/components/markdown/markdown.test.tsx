import type { ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockMatchMedia } from "../../test-utils/mock-match-media.js";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Markdown, type MarkdownBlockEvent, type MarkdownComponents } from "./markdown.js";
import { markdownMath } from "./markdown-math.js";

describe("Markdown", () => {
	// Why reduced motion: these tests check what renders for each update. "Markdown reveal" checks the pace.
	beforeEach(() => {
		mockMatchMedia({});
	});

	test("renders GitHub Markdown as mantle parts", () => {
		render(
			<Markdown>
				{[
					"## Agents",
					"",
					"| Name | Port |",
					"| --- | ---: |",
					"| web | 8080 |",
					"",
					"- [x] Install the agent",
					"- [ ] Add a domain",
					"",
					"See [the docs](https://ngrok.com/docs), [status](//status.ngrok.com), or [settings](/settings).",
					"",
					"![**Agent** &amp; `ngrok` status](/status.png)",
				].join("\n")}
			</Markdown>,
		);
		expect(screen.getByRole("heading", { level: 2, name: "Agents" })).toBeInTheDocument();
		expect(screen.getByRole("columnheader", { name: "Port" })).toBeInTheDocument();
		expect(screen.getByRole("cell", { name: "8080" })).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Install the agent" })).toBeChecked();
		expect(screen.getByRole("checkbox", { name: "Add a domain" })).not.toBeChecked();
		const docs = screen.getByRole("link", { name: "the docs" });
		expect(docs).toHaveAttribute("target", "_blank");
		expect(docs).toHaveAttribute("rel", "noopener noreferrer");
		expect(screen.getByRole("link", { name: "status" })).toHaveAttribute("target", "_blank");
		expect(screen.getByRole("link", { name: "settings" })).not.toHaveAttribute("target");
		expect(screen.getByRole("img")).toHaveAccessibleName("Agent & ngrok status");
		expect(screen.getByRole("img")).toHaveAttribute("referrerpolicy", "no-referrer");
	});

	test("renders a fence as a code block that keeps the code's text", () => {
		const { container } = render(
			<Markdown>{"```yaml\non_http_request:\n  - name: block\n```"}</Markdown>,
		);
		const code = container.querySelector("[data-slot='code-block-code']");
		expect(code).toHaveAttribute("data-lang", "yaml");
		// Why the whole text: copy, find in page, and crawlers read it, so it must be the code itself.
		expect(code?.textContent).toBe("on_http_request:\n  - name: block");
		expect(screen.getByRole("heading", { name: "yaml" })).toBeInTheDocument();
	});

	test("renders a link or an image with an unsafe URL as text", () => {
		const { container } = render(
			<Markdown>
				{"[click](javascript:alert(1)) and ![pixel](data:image/png;base64,AAAA)"}
			</Markdown>,
		);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
		expect(container).toHaveTextContent("click and pixel");
	});

	test("renders the allowed inline tags and shows other HTML as text", () => {
		const { container } = render(
			<Markdown>
				{"H<sub>2</sub>O, press <kbd>Ctrl</kbd>, run `ngrok` on <your-domain> <script>x</script>"}
			</Markdown>,
		);
		expect(container.querySelector("sub")).toHaveTextContent("2");
		expect(container.querySelector("kbd")).toHaveTextContent("Ctrl");
		expect(container.querySelector("kbd")).toHaveAttribute("translate", "no");
		expect(container.querySelector("sub")).not.toHaveAttribute("translate");
		expect(container.querySelector("script")).toBeNull();
		expect(container).toHaveTextContent("on <your-domain> <script>x</script>");
	});

	test("decodes character references in text and links, not in code", () => {
		const { container } = render(
			<Markdown>
				{"Fish &amp; chips &rarr; `&amp;` &ouml; &constructor; [q](/s?a=1&amp;b=2)"}
			</Markdown>,
		);
		expect(container).toHaveTextContent("Fish & chips → &amp; ö &constructor; q");
		expect(screen.getByRole("link", { name: "q" })).toHaveAttribute("href", "/s?a=1&b=2");
	});

	test("renders unfinished syntax closed while it streams", () => {
		const { container } = render(<Markdown streaming>{"Some **bol"}</Markdown>);
		expect(container.querySelector("strong")).toHaveTextContent("bol");
		expect(container).not.toHaveTextContent("**");
	});

	test("a truncated answer keeps its unfinished end closed after the stream ends", () => {
		const text = "See [the docs][docs] for **ngrok http";
		const { container, rerender } = render(<Markdown streaming>{text}</Markdown>);
		rerender(<Markdown truncated>{text}</Markdown>);
		expect(container.querySelector("strong")).toHaveTextContent("ngrok http");
		expect(container).not.toHaveTextContent("**");

		// Why a finished block, then a definition: the final parse then reads the whole answer again, which must close it too.
		const streamed = "First.\n\nSecond.\n\n";
		rerender(<Markdown streaming>{streamed}</Markdown>);
		const withDefinition = `${streamed}[docs]: https://ngrok.com/docs\n\n${text}`;
		rerender(<Markdown streaming>{withDefinition}</Markdown>);
		rerender(<Markdown truncated>{withDefinition}</Markdown>);
		expect(screen.getByRole("link", { name: "the docs" })).toHaveAttribute(
			"href",
			"https://ngrok.com/docs",
		);
		expect(container.querySelector("strong")).toHaveTextContent("ngrok http");

		rerender(<Markdown>{text}</Markdown>);
		expect(container).toHaveTextContent("**ngrok http");
	});

	test("never renders a finished block again while the answer streams", () => {
		const paragraph = vi.fn<NonNullable<MarkdownComponents["paragraph"]>>(({ children }) => (
			<p>{children}</p>
		));
		const components: MarkdownComponents = { paragraph };
		const { rerender } = render(
			<Markdown streaming components={components}>
				{"First paragraph.\n\nSecond"}
			</Markdown>,
		);
		const firstRenders = paragraph.mock.calls.filter(
			([props]) => props.token.raw === "First paragraph.",
		);
		expect(firstRenders).toHaveLength(1);

		rerender(
			<Markdown streaming components={components}>
				{"First paragraph.\n\nSecond paragraph, longer."}
			</Markdown>,
		);
		expect(
			paragraph.mock.calls.filter(([props]) => props.token.raw === "First paragraph."),
		).toHaveLength(1);
		expect(screen.getByText("Second paragraph, longer.")).toBeInTheDocument();
	});

	test("keeps the element of a block when it finishes, so it never remounts", () => {
		const { container, rerender } = render(<Markdown streaming>{"Hello wor"}</Markdown>);
		const streamed = container.querySelector("p");
		rerender(<Markdown streaming>{"Hello world.\n\nNext"}</Markdown>);
		rerender(<Markdown>{"Hello world.\n\nNext block."}</Markdown>);
		expect(container.querySelector("p")).toBe(streamed);
		expect(streamed).toHaveTextContent("Hello world.");
	});

	test("reports each finished block once, then the end of the stream", () => {
		const onBlockComplete = vi.fn<(event: MarkdownBlockEvent) => void>();
		const onStreamEnd = vi.fn<() => void>();
		const props = { onBlockComplete, onStreamEnd };
		const { rerender } = render(
			<Markdown streaming {...props}>
				{"# Title"}
			</Markdown>,
		);
		expect(onBlockComplete).toHaveBeenCalledTimes(0);
		rerender(
			<Markdown streaming {...props}>
				{"# Title\n\nBody"}
			</Markdown>,
		);
		expect(onBlockComplete).toHaveBeenCalledTimes(1);
		const heading: unknown = expect.objectContaining({ type: "heading" });
		expect(onBlockComplete).toHaveBeenLastCalledWith(
			expect.objectContaining({ index: 0, token: heading }),
		);
		rerender(<Markdown {...props}>{"# Title\n\nBody text."}</Markdown>);
		expect(onBlockComplete).toHaveBeenCalledTimes(2);
		expect(onBlockComplete).toHaveBeenLastCalledWith(expect.objectContaining({ index: 1 }));
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});

	test("reports a block that finishes after an answer mounts while streaming", () => {
		const onBlockComplete = vi.fn<(event: MarkdownBlockEvent) => void>();
		const { rerender } = render(
			<Markdown streaming onBlockComplete={onBlockComplete}>
				{"First.\n\n#"}
			</Markdown>,
		);
		rerender(
			<Markdown streaming onBlockComplete={onBlockComplete}>
				{"First.\n\n# Title"}
			</Markdown>,
		);
		rerender(<Markdown onBlockComplete={onBlockComplete}>{"First.\n\n# Title"}</Markdown>);
		expect(onBlockComplete.mock.calls.map(([event]) => event.index)).toEqual([0, 1]);
	});

	test("marks the answer busy while it streams, and never makes it a live region", () => {
		const { container, rerender } = render(
			<Markdown streaming>{"First block.\n\nSecond"}</Markdown>,
		);
		const root = container.firstElementChild;
		expect(root).toHaveAttribute("aria-busy", "true");
		expect(container.querySelector("[aria-live], [role=status], [role=log]")).toBeNull();
		rerender(<Markdown>{"First block.\n\nSecond block."}</Markdown>);
		expect(root).not.toHaveAttribute("aria-busy");
	});

	test("reads math with the math extension, and leaves prices as text", () => {
		const extensions = [markdownMath()];
		const components: MarkdownComponents = {
			math: ({ token }) => (
				<span data-testid={token.display ? "display" : "inline"}>{token.text}</span>
			),
		};
		render(
			<Markdown extensions={extensions} components={components}>
				{"Area is $\\pi r^2$ for $5 and $10.\n\n$$\nE = mc^2\n$$"}
			</Markdown>,
		);
		expect(screen.getByTestId("inline")).toHaveTextContent("\\pi r^2");
		expect(screen.getByTestId("display")).toHaveTextContent("E = mc^2");
		expect(screen.getByText(/for \$5 and \$10\./)).toBeInTheDocument();
	});

	test("decodes character references in a link destination before its check", () => {
		render(
			<Markdown>{"[q](/s?a=1&amp;b=2) [x](&#106;avascript:alert(1)) &constructor;"}</Markdown>,
		);
		expect(screen.getByText(/&constructor;/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "q" })).toHaveAttribute("href", "/s?a=1&b=2");
		expect(screen.queryByRole("link", { name: "x" })).toBeNull();
	});

	test("pairs inline tags in linear time", () => {
		/** The regular expression runs a render of `count` unclosed tags takes. */
		const regexRuns = (count: number) => {
			const exec = vi.spyOn(RegExp.prototype, "exec");
			try {
				render(<Markdown>{"x <b>".repeat(count)}</Markdown>).unmount();
				return exec.mock.calls.length;
			} finally {
				exec.mockRestore();
			}
		};
		// Why a count, not a time: a loaded runner slows a render, but not its count.
		// Four times the tags is about four times the runs in one pass, and sixteen
		// times with a scan for each unclosed tag.
		expect(regexRuns(2000) / regexRuns(500)).toBeLessThan(8);
	});

	test("renders deeply nested inline tags past the depth limit as text", () => {
		const { container } = render(
			<Markdown>{`x ${"<b>".repeat(5000)}y${"</b>".repeat(5000)}`}</Markdown>,
		);
		expect(container.querySelectorAll("b")).toHaveLength(32);
	});

	test("keeps one element for each token when an inline run changes", () => {
		const { container, rerender } = render(<Markdown>{"x <b>y *z*</b> a **b** c `d` e"}</Markdown>);
		rerender(<Markdown>{"x <b>y z</b> a **b** c `d` e"}</Markdown>);
		expect(container.querySelectorAll("strong")).toHaveLength(1);
		expect(container).toHaveTextContent(/^x y z a b c d e$/);
	});

	test("renders each item of a list as loose when a later blank line makes the list loose", () => {
		const { container, rerender } = render(<Markdown streaming>{"- a\n- b"}</Markdown>);
		rerender(<Markdown>{"- a\n- b\n\n- c"}</Markdown>);
		expect(container.querySelectorAll("li > p")).toHaveLength(3);
	});

	test("renders inline HTML with an `html` component when one is set", () => {
		const components: MarkdownComponents = {
			html: ({ token }) => <span data-testid="html">{token.raw}</span>,
		};
		render(<Markdown components={components}>{"Press <kbd>Ctrl</kbd>."}</Markdown>);
		expect(screen.getAllByTestId("html").map((node) => node.textContent)).toEqual([
			"<kbd>",
			"</kbd>",
		]);
	});

	test("renders display math inside a paragraph without a block element", () => {
		const { container } = render(
			<Markdown extensions={[markdownMath()]}>{"Before $$x$$ after."}</Markdown>,
		);
		expect(container.querySelector("p pre")).toBeNull();
		expect(container.querySelector("p")).toHaveTextContent("Before x after.");
	});

	test("resolves a reference link in a list item when the stream ends", () => {
		const answer = "- [docs][ref]\n\nAfter\n\n[ref]: https://ngrok.com";
		// Why the prefix: the list finishes before its definition arrives.
		const { rerender } = render(<Markdown streaming>{answer.slice(0, 22)}</Markdown>);
		expect(screen.queryByRole("link", { name: "docs" })).toBeNull();
		rerender(<Markdown>{answer}</Markdown>);
		expect(screen.getByRole("link", { name: "docs" })).toHaveAttribute("href", "https://ngrok.com");
	});

	test("renders footnotes as superscript links and a list with back links", () => {
		const { container } = render(
			<Markdown>
				{"One[^x], two[^y], one again[^x].\n\n[^y]: Note **why**\n[^x]: Note x\n[^z]: Unused"}
			</Markdown>,
		);
		const refs = screen.getAllByRole("link", { name: /^\d$/ });
		expect(refs.map((ref) => ref.textContent)).toEqual(["1", "2", "1"]);
		const list = screen.getByRole("region", { name: "Footnotes" });
		const items = list.querySelectorAll("li");
		expect([...items].map((item) => item.textContent)).toEqual(["Note x↩︎↩︎2", "Note why↩︎"]);
		const back = screen.getByRole("link", { name: "Back to reference 1-2" });
		const target = container.querySelector(back.getAttribute("href")?.replace("#", "#") ?? "");
		expect(document.getElementById(back.getAttribute("href")?.slice(1) ?? "")).toBe(refs[2]);
		expect(target).toBe(refs[2]);
		expect(document.getElementById(refs[1]?.getAttribute("href")?.slice(1) ?? "")).toBe(items[1]);
		expect(refs[0]).toHaveAccessibleDescription("Footnotes");
	});

	test("renders a reference with no note as text once a one-paragraph answer ends", () => {
		const { container, rerender } = render(<Markdown streaming>{"Claim[^1]."}</Markdown>);
		// Why no link: the note has not arrived, so there is nothing to go to yet.
		expect(container.querySelector("sup[data-footnote-ref]")).toHaveTextContent("1");
		expect(screen.queryByRole("link")).toBeNull();
		rerender(<Markdown>{"Claim[^1]."}</Markdown>);
		expect(container.querySelector("sup")).toBeNull();
		expect(screen.getByText("Claim[^1].")).toBeInTheDocument();
	});

	test("numbers only the notes that the answer cites, and keeps a reference in a label as text", () => {
		const { container } = render(
			<Markdown>
				{
					"[^unused]: Hidden[^b]\n\nBody[^a] and [the docs[^a]](/docs).\n\n> Quote[^q]\n>\n> [^q]: Quoted\n\n[^a]: Note a\n[^b]: Note b"
				}
			</Markdown>,
		);
		const list = screen.getByRole("region", { name: "Footnotes" });
		expect([...list.querySelectorAll("li")].map((item) => item.id.split("fn-")[1])).toEqual([
			"1",
			"2",
		]);
		expect(list).toHaveTextContent("Note a");
		expect(list).toHaveTextContent("Quoted");
		expect(list).not.toHaveTextContent("Note b");
		expect(screen.getByRole("link", { name: "the docs[^a]" })).toHaveAttribute("href", "/docs");
		expect(container.querySelector("a a")).toBeNull();
	});

	test("keeps each back link's target when a citation moves to another paragraph", () => {
		const { container, rerender } = render(
			<Markdown>{"One[^a].\n\nMiddle[^a].\n\nThree.\n\n[^a]: Note"}</Markdown>,
		);
		rerender(<Markdown>{"One.\n\nMiddle[^a].\n\nThree[^a].\n\n[^a]: Note"}</Markdown>);
		const targets = [...container.querySelectorAll("[data-footnote-backref]")].map(
			(link) => container.querySelectorAll(`[id="${link.getAttribute("href")?.slice(1)}"]`).length,
		);
		expect(targets).toEqual([1, 1]);
	});

	test.each(["^ caret", "^n"])("renders an image whose alt text is %j", (alt) => {
		render(<Markdown>{`![${alt}](/image.png)`}</Markdown>);
		expect(screen.getByRole("img")).toHaveAccessibleName(alt);
	});

	test("resolves a reference link in a note's list item when the stream ends", () => {
		const answer =
			"Text[^1]\n\n[^1]: Steps:\n    - [docs][ref]\n\nMore.\n\n[ref]: https://ngrok.com/docs";
		const { rerender } = render(
			<Markdown streaming>{answer.slice(0, answer.indexOf("[ref]:"))}</Markdown>,
		);
		rerender(<Markdown>{answer}</Markdown>);
		expect(screen.getByRole("link", { name: "docs" })).toHaveAttribute(
			"href",
			"https://ngrok.com/docs",
		);
	});

	test("gives the footnotes of two answers different ids", () => {
		render(
			<>
				<Markdown>{"A[^1]\n\n[^1]: a"}</Markdown>
				<Markdown>{"B[^1]\n\n[^1]: b"}</Markdown>
			</>,
		);
		const [first, second] = screen.getAllByRole("link", { name: "1" });
		expect(first?.getAttribute("href")).not.toBe(second?.getAttribute("href"));
	});

	test("joins the `data-slot` of an `asChild` parent", () => {
		const { container } = render(<Markdown data-slot="card-body">{"Text"}</Markdown>);
		expect(container.firstElementChild).toHaveAttribute("data-slot", "card-body markdown");
	});

	// Why a 20s budget: the test renders the answer once for each character, which takes
	// about 1.6s on an idle machine. A loaded runner passes the 5s default.
	test("survives a browser translation at each step of a stream", () => {
		const answer = [
			"Run **ngrok** *now*, then `ngrok http 80` on <your-domain>.",
			"",
			"- See [the docs](https://ngrok.com/docs) and ~~old~~ notes_with_underscores.",
			"- H<sub>2</sub>O at 20~25 °C, *mixed **bold** text*, and ***both***.",
			"",
			"> A quote with a [link][ref] and an image ![alt](https://ngrok.com/a.png).",
			"",
			"| a | b |",
			"| - | - |",
			"| **x** | [y](https://y.com) |",
			"",
			"[ref]: https://ngrok.com",
		].join("\n");
		// Why fake frames: the answer renders once per frame, and each step must commit before the next translation.
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		for (let end = 1; end <= answer.length; end += 1) {
			translateTextNodes(container);
			act(() => {
				rerender(<Markdown streaming>{answer.slice(0, end)}</Markdown>);
			});
			act(() => {
				vi.advanceTimersToNextFrame();
			});
		}
		vi.useRealTimers();
		translateTextNodes(container);
		act(() => {
			rerender(<Markdown>{answer}</Markdown>);
		});
		expect(screen.getByRole("link", { name: "link" })).toHaveAttribute("href", "https://ngrok.com");
	}, 20_000);
});

describe("Markdown reveal", () => {
	// Why fake frames and timers: the reveal advances in a frame, or after a timer between two phrases of a burst.
	beforeEach(() => {
		mockMatchMedia({ "(prefers-reduced-motion: no-preference)": true });
		vi.useFakeTimers({
			toFake: [
				"requestAnimationFrame",
				"cancelAnimationFrame",
				"performance",
				"setTimeout",
				"clearTimeout",
			],
		});
		return () => {
			vi.useRealTimers();
		};
	});

	const answer = Array.from({ length: 200 }, (_, index) => `word${index}`).join(" ");

	/** Advances one frame and returns the text that shows. */
	function nextFrame(container: HTMLElement) {
		act(() => {
			vi.advanceTimersToNextFrame();
		});
		return container.textContent;
	}

	test("shows an answer that arrives at once a word at a time, and ends the stream after its last word", () => {
		const onStreamEnd = vi.fn<() => void>();
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{""}
			</Markdown>,
		);
		rerender(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{answer}
			</Markdown>,
		);
		// Why `streaming` turns `false` at once: a model can send its whole answer just before the end.
		rerender(<Markdown onStreamEnd={onStreamEnd}>{answer}</Markdown>);
		const root = container.firstElementChild;
		const shown: string[] = [];
		while (container.textContent !== answer && shown.length < 600) {
			expect(root).toHaveAttribute("aria-busy", "true");
			expect(onStreamEnd).not.toHaveBeenCalled();
			shown.push(nextFrame(container));
		}
		expect(container.textContent).toBe(answer);
		expect(root).not.toHaveAttribute("aria-busy");
		expect(root).not.toHaveAttribute("data-streaming");
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
		// Why these bounds: 1,589 characters at 60 frames a second take about 2.5 s.
		expect(shown.length).toBeGreaterThan(130);
		expect(shown.length).toBeLessThan(170);
		for (const text of shown) {
			expect(answer.startsWith(text)).toBe(true);
			expect([" ", undefined]).toContain(answer[text.length]);
		}
		// Why a steady pace: a pace that falls with the backlog shows most of the answer at once, as a wipe.
		const firstSecond = shown[59]?.length ?? 0;
		const secondSecond = (shown[119]?.length ?? 0) - firstSecond;
		expect(firstSecond / secondSecond).toBeLessThan(1.2);
	});

	test("puts the text of each reveal in its own span, which fades in once", () => {
		const { container, rerender } = render(<Markdown streaming>{"Hello"}</Markdown>);
		nextFrame(container);
		const hello = container.querySelector("[data-reveal-phrase]");
		rerender(<Markdown streaming>{"Hello brave new world"}</Markdown>);
		for (let frame = 0; frame < 10; frame += 1) {
			nextFrame(container);
		}
		const phrases = [...container.querySelectorAll("[data-reveal-phrase]")];
		// Why fewer spans than words: the words of one reveal fade in together, as one animation.
		expect(phrases.map((phrase) => phrase.textContent).join("")).toBe("Hello brave new world");
		expect(phrases.length).toBeGreaterThan(1);
		expect(phrases.length).toBeLessThan(4);
		// Why the same element: text that shows keeps its span, so its fade does not run again.
		expect(phrases[0]).toBe(hello);
		expect(hello).toHaveTextContent("Hello");
	});

	test("keeps no stale text when a reference splits a block of a tight list item", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		const item = "- A [r] c\n  # H\n  B";
		rerender(<Markdown streaming>{item}</Markdown>);
		for (let frame = 0; frame < 60 && !container.textContent.includes("B"); frame += 1) {
			nextFrame(container);
		}
		rerender(<Markdown streaming>{`${item}\n\n[r]: /x`}</Markdown>);
		rerender(<Markdown>{`${item}\n\n[r]: /x`}</Markdown>);
		for (let frame = 0; frame < 60; frame += 1) {
			nextFrame(container);
		}
		// Why: the two blocks of the item are siblings, and their inline keys both start at 0.
		expect(container.querySelector("li")?.textContent).toBe("A r cHB");
	});

	test("fades text that replaces a run from the run's start in a new span", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		rerender(<Markdown streaming>{"[a"}</Markdown>);
		for (let frame = 0; frame < 30; frame += 1) {
			nextFrame(container);
		}
		const before = container.querySelector("[data-reveal-phrase]");
		rerender(<Markdown streaming>{"[a] new"}</Markdown>);
		for (let frame = 0; frame < 30; frame += 1) {
			nextFrame(container);
		}
		expect(container).toHaveTextContent("[a] new");
		// Why a new span: React attaches the fade ref only when a span mounts.
		expect([...container.querySelectorAll("[data-reveal-phrase]")]).not.toContain(before);
	});

	test("starts a new answer that replaces one at the steady pace", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		// Why a long answer: its backlog raises the speed far above the steady pace.
		rerender(<Markdown streaming>{"a ".repeat(3000)}</Markdown>);
		nextFrame(container);
		const second = "b ".repeat(150).trimEnd();
		rerender(<Markdown streaming>{second}</Markdown>);
		for (let frame = 0; frame < 30 && container.textContent === ""; frame += 1) {
			nextFrame(container);
		}
		expect(container.textContent.length).toBeGreaterThan(0);
		expect(container.textContent.length).toBeLessThan(40);
	});

	test("keeps the phrase cadence for small bursts that it catches up with", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		let text = "";
		for (let packet = 0; packet < 15; packet += 1) {
			text += " a abcdefghijklmnopqrst";
			rerender(<Markdown streaming>{text}</Markdown>);
			// Why 35 ms: two words in each packet, about 650 characters a second, above the pace.
			act(() => {
				vi.advanceTimersByTime(35);
			});
		}
		// Why: 525 ms at 350 characters a second is about 185 characters, and each reveal ends on a whole word.
		expect(container.textContent.length).toBeLessThan(260);
	});

	test("keeps the renderers that a components object inherits when the answer streams", () => {
		class Components {
			paragraph({ children }: { children?: ReactNode }) {
				return <aside>{children}</aside>;
			}
		}
		const components = new Components();
		const { container, rerender } = render(
			<Markdown components={components}>{"Existing answer"}</Markdown>,
		);
		rerender(
			<Markdown streaming components={components}>
				{"Existing answer"}
			</Markdown>,
		);
		expect(container.querySelector("aside")).toHaveTextContent("Existing answer");
	});

	test("keeps a renderer getter that reads its own object when the answer streams", () => {
		class Components {
			#paragraph = ({ children }: { children?: ReactNode }) => <aside>{children}</aside>;
			get paragraph() {
				return this.#paragraph;
			}
		}
		const components = new Components();
		const { container, rerender } = render(<Markdown components={components}>{"ready"}</Markdown>);
		rerender(
			<Markdown streaming components={components}>
				{"ready"}
			</Markdown>,
		);
		expect(container.querySelector("aside")).toHaveTextContent("ready");
	});

	test("puts no text in a fade span for an answer that never streamed", () => {
		const { container } = render(<Markdown>{answer}</Markdown>);
		expect(container.querySelector("[data-reveal-phrase]")).toBeNull();
	});

	test("keeps the pace after a long token, such as a URL", () => {
		const url = `https://ngrok.com/${"a".repeat(1400)}`;
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		rerender(<Markdown streaming>{`${url} ${answer}`}</Markdown>);
		let frames = 0;
		while (!container.textContent.includes(url) && frames < 100) {
			nextFrame(container);
			frames += 1;
		}
		const afterUrl = container.textContent.length;
		// Why ten frames: a burst shows a phrase each 100 ms.
		for (let frame = 0; frame < 10; frame += 1) {
			nextFrame(container);
		}
		expect(container.textContent.length).toBeGreaterThan(afterUrl);
	});

	test("paces a resumed answer that keeps its stored truncated flag", () => {
		const { container, rerender } = render(
			<Markdown streaming truncated>
				{""}
			</Markdown>,
		);
		rerender(
			<Markdown streaming truncated>
				{answer}
			</Markdown>,
		);
		expect(nextFrame(container).length).toBeLessThan(answer.length);
	});

	test("reveals a burst that starts a stream on an answer that mounted with no stream", () => {
		const { container, rerender } = render(<Markdown>{""}</Markdown>);
		rerender(<Markdown streaming>{answer}</Markdown>);
		expect(container.textContent).toBe("");
		expect(nextFrame(container).length).toBeLessThan(answer.length);
	});

	test("reveals text with no spaces at the pace", () => {
		const japanese = "これは日本語の文章です。".repeat(140);
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		rerender(<Markdown streaming>{japanese}</Markdown>);
		expect(nextFrame(container).length).toBeLessThan(100);
	});

	test("shows an unrelated answer at once, and ends the last stream once", () => {
		const onEndA = vi.fn<() => void>();
		const onEndB = vi.fn<() => void>();
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onEndA}>
				{""}
			</Markdown>,
		);
		rerender(<Markdown onStreamEnd={onEndA}>{"First answer."}</Markdown>);
		rerender(<Markdown onStreamEnd={onEndB}>{"Unrelated history."}</Markdown>);
		expect(container).toHaveTextContent("Unrelated history.");
		expect(container.firstElementChild).not.toHaveAttribute("aria-busy");
		nextFrame(container);
		// Why one call: the stream ended once, when the new answer replaced it, and an app may wait for it.
		expect(onEndA.mock.calls.length + onEndB.mock.calls.length).toBe(1);
	});

	test("spends no time it waited on a burst after a slow stream", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		let text = "";
		for (let frame = 0; frame < 360; frame += 1) {
			text += "a ";
			rerender(<Markdown streaming>{text}</Markdown>);
			nextFrame(container);
		}
		const shownBefore = container.textContent.length;
		rerender(<Markdown>{`${text}${answer}`}</Markdown>);
		expect(nextFrame(container).length - shownBefore).toBeLessThan(100);
	});

	test("ends each stream once when a new answer replaces one that has not ended", () => {
		const onStreamEnd = vi.fn<() => void>();
		const first = "alpha ".repeat(300).trimEnd();
		const second = "bravo ".repeat(300).trimEnd();
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{first}
			</Markdown>,
		);
		nextFrame(container);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{first}</Markdown>);
		rerender(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{second}
			</Markdown>,
		);
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{second}</Markdown>);
		expect(nextFrame(container).length).toBeLessThan(second.length);
		for (let frame = 0; frame < 200 && container.textContent !== second; frame += 1) {
			nextFrame(container);
		}
		expect(container.textContent).toBe(second);
		expect(onStreamEnd).toHaveBeenCalledTimes(2);
	});

	test("never cuts a character in two", () => {
		const ids: string[] = [];
		const components: MarkdownComponents = {
			heading: ({ token }) => {
				ids.push(encodeURIComponent(token.text));
				return <h1>{token.text}</h1>;
			},
		};
		const heading = `# ${"😀".repeat(200)}`;
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		rerender(
			<Markdown streaming components={components}>
				{heading}
			</Markdown>,
		);
		for (let frame = 0; frame < 30; frame += 1) {
			nextFrame(container);
		}
		expect(ids.length).toBeGreaterThan(1);
	});

	test("shows all of the text at once in a hidden page, where the browser pauses frames", () => {
		const onStreamEnd = vi.fn<() => void>();
		vi.spyOn(document, "hidden", "get").mockReturnValue(true);
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{""}
			</Markdown>,
		);
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});
		rerender(<Markdown onStreamEnd={onStreamEnd}>{answer}</Markdown>);
		expect(container.textContent).toBe(answer);
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});

	test("ends each stream once when a second stream continues the first before it shows", () => {
		const onStreamEnd = vi.fn<() => void>();
		const first = "First answer. ".repeat(120).trimEnd();
		const second = `${first} More.`;
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{first}
			</Markdown>,
		);
		nextFrame(container);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{first}</Markdown>);
		rerender(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{second}
			</Markdown>,
		);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{second}</Markdown>);
		for (let frame = 0; frame < 200 && container.textContent !== second; frame += 1) {
			nextFrame(container);
		}
		expect(container.textContent).toBe(second);
		expect(onStreamEnd).toHaveBeenCalledTimes(2);
	});

	test("shows all of the text 3 s after the stream ends, with no frames", () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		// Why no frames: a hidden iframe gets none, and its answer must still end.
		vi.spyOn(window, "requestAnimationFrame").mockReturnValue(0);
		const onStreamEnd = vi.fn<() => void>();
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{""}
			</Markdown>,
		);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{answer}</Markdown>);
		act(() => {
			vi.advanceTimersByTime(2999);
		});
		expect(onStreamEnd).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(container.textContent).toBe(answer);
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});

	test("shows the text that arrived in a hidden page when the reader returns", () => {
		const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});
		rerender(<Markdown streaming>{"Start."}</Markdown>);
		rerender(<Markdown streaming>{`Start.${" received while hidden".repeat(100)}`}</Markdown>);
		hidden.mockReturnValue(false);
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});
		expect(container.textContent).toBe(`Start.${" received while hidden".repeat(100)}`);
	});

	test("requests no frames while it waits for more text", () => {
		const { container } = render(<Markdown streaming>{"Hello"}</Markdown>);
		// Why 60 frames: the timer that ends the last fade runs 650 ms after its word shows.
		for (let frame = 0; frame < 60; frame += 1) {
			nextFrame(container);
		}
		expect(container.textContent).toBe("Hello");
		expect(vi.getTimerCount()).toBe(0);
	});

	test("shows text that arrives word by word as it arrives", () => {
		const { container, rerender } = render(<Markdown streaming>{"word0"}</Markdown>);
		const words = answer.split(" ").slice(0, 20);
		for (let count = 2; count <= words.length; count += 1) {
			const text = words.slice(0, count).join(" ");
			rerender(<Markdown streaming>{text}</Markdown>);
			// Why five frames: a word that arrives each 80 ms is about 75 characters a second, below the pace.
			for (let frame = 0; frame < 4; frame += 1) {
				nextFrame(container);
			}
			expect(nextFrame(container)).toBe(text);
		}
	});

	test("shows all of the text at once with reduced motion", () => {
		mockMatchMedia({});
		const onStreamEnd = vi.fn<() => void>();
		const { container, rerender } = render(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{""}
			</Markdown>,
		);
		rerender(
			<Markdown streaming onStreamEnd={onStreamEnd}>
				{answer}
			</Markdown>,
		);
		expect(container).toHaveTextContent(answer);
		rerender(<Markdown onStreamEnd={onStreamEnd}>{answer}</Markdown>);
		expect(onStreamEnd).toHaveBeenCalledTimes(1);
	});

	test("shows all of the text of a truncated answer at once", () => {
		const { container, rerender } = render(<Markdown streaming>{""}</Markdown>);
		rerender(<Markdown streaming>{answer}</Markdown>);
		nextFrame(container);
		rerender(<Markdown truncated>{answer}</Markdown>);
		expect(container).toHaveTextContent(answer);
		expect(container.firstElementChild).not.toHaveAttribute("aria-busy");
	});

	test("reveals an answer that mounts while streaming from the start", () => {
		const { container } = render(<Markdown streaming>{answer}</Markdown>);
		expect(container.textContent).toBe("");
		const first = nextFrame(container);
		expect(first.length).toBeGreaterThan(0);
		expect(first.length).toBeLessThan(answer.length);
	});

	test("shows an answer that mounts when no stream runs at once", () => {
		const { container } = render(<Markdown>{answer}</Markdown>);
		expect(container).toHaveTextContent(answer);
	});
});
