---
"@ngrok/oxlint-plugin": minor
---

Add three rules for mantle parts that code composes wrong, and report a raw `<code>` in `mantle-prefer-part`. Each new rule is off until your config turns it on. Start them as warnings:

- `ngrok/mantle-no-button-anchor` reports a `Button` or `IconButton` with `asChild` whose child is an `Anchor`. Put a plain `<a>` or a router `Link` under `asChild`.
- `ngrok/mantle-prefer-icon-prop` reports a `Button` that shows text and takes its icon as a child. Pass the icon through `icon`, with `iconPlacement="end"` for a trailing icon.
- `ngrok/mantle-require-focusable-tooltip-trigger` reports a `Tooltip.Trigger` with `asChild` whose child takes no keyboard focus, such as a `<span>`, an icon, or a `Badge`. Put a `Button` or `IconButton` under the trigger, or drop `asChild`.

**Breaking for configs that turn on `mantle-prefer-part`:** it now also reports a raw `<code>`. Use `Code` from `@ngrok/mantle/code`. A `<code>` inside a `<pre>` passes, and so does the child of `TruncatedText` or `ClampedText.Text` with `asChild`. Add `code` to the rule's `allow` option for a directory that renders markdown.

```json
{
	"rules": {
		"ngrok/mantle-no-button-anchor": "warn",
		"ngrok/mantle-prefer-icon-prop": "warn",
		"ngrok/mantle-require-focusable-tooltip-trigger": "warn"
	}
}
```

The mantle MCP `check` tool reports the same rules under the same IDs. Docs: https://mantle.ngrok.com/lint-rules
