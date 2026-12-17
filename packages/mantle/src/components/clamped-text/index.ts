/**
 * Re-exports for the ClampedText component.
 *
 * @see https://mantle.ngrok.com/components/data-display/clamped-text
 */

import * as ClampedTextParts from "./clamped-text-parts.js";

/**
 * Long text that shows its first few lines, with a trigger that shows the rest.
 * The whole text stays in the DOM, so copy and screen readers reach every line.
 * Find in page and focus that moves into a cut line open the text. CSS decides in the
 * server HTML whether the text is cut, so the trigger renders only when the
 * text is longer than `lines`, with no layout shift. The height eases open and
 * closed, and the last line fades while text is cut.
 *
 * @useWhen Show the first few lines of long text, such as an expression, a log line, or a
 * description, and let the reader open the rest in place.
 *
 * @siblings
 * - `TruncatedText`: the value is one line, such as an ID or a URL, and its end must stay visible.
 * - `Accordion`: the hidden content has a title and is not the rest of one text.
 * - `CodeBlock`: the text is a block of code that needs a copy button or highlighting.
 *
 * @do Put the text in `ClampedText.Text`, and use `asChild` for a `<code translate="no">` or a `<p>`.
 * @do Render `ClampedText.Trigger` always. It shows itself only while the text is cut or open.
 * @do Swap a custom label with `group-aria-expanded/trigger:` variants on the children of
 * `ClampedText.Trigger`.
 * @dont Measure the overflow with a `ResizeObserver` and render the toggle only when it
 * overflows, as hand-built "show more" code does. The trigger pops in after hydration, and
 * a page of rows runs one observer each.
 * @dont Clamp with `line-clamp-*`, as Tailwind teaches. It needs a script to know when to show
 * the toggle, and the box cannot ease open.
 * @dont Unmount the hidden lines or slice the string, as a "read more" plugin does. Find in page,
 * copy, and screen readers then miss the rest.
 *
 * @see https://mantle.ngrok.com/components/data-display/clamped-text
 *
 * @example
 * Composition:
 * ```
 * ClampedText.Root
 * ├── ClampedText.Text
 * └── ClampedText.Trigger
 * ```
 *
 * @example
 * ```tsx
 * <ClampedText.Root lines={3}>
 *   <ClampedText.Text asChild>
 *     <code translate="no">{expression}</code>
 *   </ClampedText.Text>
 *   <ClampedText.Trigger />
 * </ClampedText.Root>
 * ```
 */
const ClampedText = ClampedTextParts;

export {
	//,
	ClampedText,
};

export type {
	//,
	ClampedTextRootProps,
	ClampedTextTextProps,
	ClampedTextTriggerProps,
} from "./clamped-text.js";
