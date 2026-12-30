import { expect, test } from "vitest";
import { markdownMath } from "./markdown-math.js";
import { createMarkdownParser } from "./markdown-parser.js";

/**
 * Real-browser benchmarks for the `markdownMath` delimiters. Each race parses
 * one text of 8,000 units against 16 texts of 1,000 units, which is twice the
 * text. A linear parse wins. A parse that scans to the end of the text at each
 * delimiter is quadratic, takes four times as long, and loses. Vitest owns the
 * sampling and the comparison, so the file carries no wall-clock threshold.
 */

const extensions = [markdownMath()];

test.for<[string, string, boolean]>([
	["`$$` blocks with text after the closer", "$$x$$y\n", false],
	["`\\[` blocks with text after the closer", "\\[x\\]y\n", false],
	["unclosed `\\[` blocks", "\\[\n", false],
	["a line of `$` after an escaped backslash", "$x\\\\", false],
	["a streamed line of unclosed `\\(`", "\\(x", true],
])("parses %s in linear time", async ([, unit, streaming], { bench }) => {
	// Why a line break at the end: an unclosed `\(` then waits for a closer on a later line.
	const long = `${unit.repeat(8000)}\n`;
	const short = `${unit.repeat(1000)}\n`;
	const result = await bench.compare(
		bench("one long text", () => {
			createMarkdownParser({ extensions }).parse(long, { streaming });
		}),
		bench("16 short texts", () => {
			for (let index = 0; index < 16; index++) {
				createMarkdownParser({ extensions }).parse(short, { streaming });
			}
		}),
		{ time: 200, warmupTime: 20 },
	);
	expect(result.get("one long text")).toBeFasterThan(result.get("16 short texts"));
});
