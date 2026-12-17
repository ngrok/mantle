import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";

/**
 * A square, centered keyboard "key" chip for rendering shortcut hints:
 * "K", "⌘", "⌃", "Enter". Renders a native `<kbd>` element so screen
 * readers announce it as keyboard input. Sized so letters and modifier
 * symbols share a consistent visual height, width, and baseline.
 *
 * **When to use**
 * - Documenting keyboard shortcuts in copy or tooltips.
 * - Inside menu items and command palettes alongside the action label.
 * - Inline with prose: "Press `Kbd K` to open search."
 *
 * **When not to use**
 * - For arbitrary monospace text, use {@link https://mantle.ngrok.com/components/data-display/code Code}.
 * - For chord-style multi-key shortcuts as a single chip, render multiple
 *   `<Kbd>` elements separated by `+` text instead.
 *
 * **Accessibility.** Symbol-only glyphs (`⌘`, `⌃`, `↵`) are not announced
 * meaningfully by screen readers. Put a visually hidden label inside the
 * `<Kbd>` and mark the visible glyph `aria-hidden`. Do not set `aria-label`
 * on the `<Kbd>`: `<kbd>` has the `generic` role, which prohibits naming, so
 * a screen reader does not read the label reliably.
 *
 * **Translation.** The `<kbd>` element always carries `translate="no"`, so a
 * browser translation engine skips the subtree. A translated shortcut names a
 * key the reader's keyboard does not have. The `translate` prop is omitted from
 * the type, so no call site can turn the guard off.
 *
 * @useWhen Show a keyboard key or a shortcut hint, such as `⌘` and `K`, in prose, a tooltip, or a
 * menu item.
 *
 * @siblings
 * - `Code`: the text is a fragment of code, not a key.
 * - `Badge`: the label is a status, a category, or a count.
 *
 * @do Render one `Kbd` for each key of a shortcut, with `+` text between them, in an
 * `inline-flex items-center gap-1` wrapper.
 * @do Name a symbol key with a visually hidden label inside the `Kbd`, and mark the glyph
 * `aria-hidden`: `<span className="sr-only">Command</span>` and `<span aria-hidden>⌘</span>`.
 * @dont Put a whole shortcut, such as `⌘K` or `Ctrl+Shift+P`, in one `Kbd`. A `Kbd` holds one
 * key.
 * @dont Look for a `KbdGroup` part, as in shadcn/ui, or `Typography.Text keyboard`, as in
 * Ant Design. Compose the keys in a plain wrapper.
 * @dont Set `aria-label` on a `Kbd`. A `<kbd>` has the `generic` role, which prohibits a name, so a
 * screen reader does not read it reliably. Put a visually hidden label inside the `Kbd`.
 * @dont Render a raw `<kbd>`. It has no theme styles and no `translate="no"`. The
 * `ngrok/mantle-prefer-part` rule reports it.
 *
 * @see https://mantle.ngrok.com/components/data-display/kbd
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate
 *
 * @example
 * ```tsx
 * import { Kbd } from "@ngrok/mantle/kbd";
 *
 * // Letter key.
 * <Kbd>K</Kbd>
 *
 * // Symbol: a visually hidden label names the key, and the glyph is hidden.
 * <Kbd>
 *   <span className="sr-only">Enter</span>
 *   <span aria-hidden>↵</span>
 * </Kbd>
 *
 * // Chord: render each key separately.
 * <span className="inline-flex items-center gap-1">
 *   <Kbd>
 *     <span className="sr-only">Command</span>
 *     <span aria-hidden>⌘</span>
 *   </Kbd>
 *   <span>+</span>
 *   <Kbd>K</Kbd>
 * </span>
 * ```
 */
function Kbd({
	"data-slot": dataSlot,
	children,
	className,
	...props
}: Omit<ComponentProps<"kbd">, "translate"> & WithDataSlot) {
	return (
		<kbd
			data-slot={joinDataSlot(dataSlot, "kbd")}
			className={cx(
				"[font-kerning:normal] [font-variant-ligatures:common-ligatures_contextual]",
				"appearance-none tabular-nums inline-grid place-items-center size-5 bg-neutral-500/15 px-1 rounded text-mono leading-none font-mono",
				className,
			)}
			{...props}
			// Why after the spread: a wider props object can still carry `translate`
			// past the type, and a translated shortcut key names the wrong key.
			translate="no"
		>
			{children}
		</kbd>
	);
}

export {
	//,
	Kbd,
};
