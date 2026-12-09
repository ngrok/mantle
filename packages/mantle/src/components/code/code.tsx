import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Marks a short fragment of inline computer code: a function name, a
 * variable, a CLI flag, a key. Renders a native `<code>` element with
 * mantle's monospace styling.
 *
 * **When to use**
 * - Inline within prose to identify code, file paths, env vars, or keys.
 * - Wrap technical terms that should visually stand apart from running text.
 *
 * **When not to use**
 * - For multi-line or syntax-highlighted blocks. Use {@link https://mantle.ngrok.com/components/data-display/code-block CodeBlock} instead.
 * - For keyboard shortcuts. Use {@link https://mantle.ngrok.com/components/data-display/kbd Kbd}.
 * - For arbitrary monospace text that isn't code (use a plain monospace utility class).
 *
 * **Polymorphism.** Pass `asChild` to render `Code` styling on a different
 * element (e.g. a link wrapping a code-styled label).
 *
 * **Translation.** The `<code>` element carries `translate="no"` by default, so a
 * browser translation engine skips the subtree. A translated CLI flag, env var,
 * or YAML key is wrong, and the reader copies it anyway. `Code` also styles terms
 * that are not code, so pass `translate="yes"` when the content is prose.
 * `Kbd` and `CodeBlock.Code` take no such override: a key and a block of code
 * are never translatable.
 *
 * @useWhen Mark a short fragment of code inside a sentence, such as a function name, a file path,
 * or a key.
 *
 * @siblings
 * - `CodeBlock`: the code spans several lines or needs syntax highlighting.
 * - `Kbd`: the text is a keyboard key or a shortcut.
 * - `TruncatedText`: the value is long and opaque, such as a URL or an ID, and can overflow its row.
 *
 * @do Use `Code` for a short fragment inside a sentence, such as a flag, a file path, or an
 * environment variable.
 * @do Pass `translate="yes"` when the content is prose that only looks like a term. `Code` sets
 * `translate="no"` by default, so a browser translation engine skips it.
 * @do Wrap an `Anchor` with `asChild` for code that is also a link.
 * @dont Write a raw `<code>` element, or reach for `Typography.Text code` as in Ant Design. A raw
 * `<code>` gets no mantle style and no `translate="no"`.
 * @dont Put `Code` in a `<pre>`, or give it several lines. Use `CodeBlock` for a block of code.
 * @dont Mark a keyboard key with `Code`. Use `Kbd`.
 * @dont Put a long URL or ID in `Code` where it can overflow its row. Use `TruncatedText`.
 *
 * @see https://mantle.ngrok.com/components/data-display/code
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate
 *
 * @example
 * ```tsx
 * import { Code } from "@ngrok/mantle/code";
 *
 * <p>
 *   Use the <Code>console.log()</Code> function to debug your code.
 * </p>
 *
 * // As a link, preserving Code styling.
 * <Code asChild>
 *   <a href="/api">/api/components.json</a>
 * </Code>
 * ```
 */
const Code = ({
	"data-slot": dataSlot,
	asChild,
	className,
	ref,
	...props
}: ComponentProps<"code"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "code";
	return (
		<Comp
			key="code"
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "code")}
			className={cx(
				"border-gray-500/15 rounded-md border bg-gray-500/5 px-1 font-mono text-[0.8em]",
				className,
			)}
			translate="no"
			{...props}
		/>
	);
};

export {
	//,
	Code,
};
