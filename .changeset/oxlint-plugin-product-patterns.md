---
"@ngrok/oxlint-plugin": patch
---

Add four rules that report product patterns mantle's designers avoid. Each one is off until your config turns it on. Start them as warnings:

- `ngrok/mantle-no-nested-dialog` reports a `Dialog`, `Sheet`, `Drawer`, or `AlertDialog` that opens inside another of the same kind. A `Sheet` over a `Dialog`, or an `AlertDialog` that confirms an action, passes.
- `ngrok/mantle-prefer-visible-options` reports a `Select` with two or three fixed options. Use `RadioGroup` in a form, or `SegmentedControl` to switch a view or a mode.
- `ngrok/mantle-no-vague-destructive-label` reports a destructive button labeled "Confirm", "OK", "Yes", or another word that doesn't say what happens. Name the action with a verb and a noun, such as "Delete endpoint".
- `ngrok/mantle-no-off-grid-spacing` reports a padding, margin, gap, or `space-*` length off the spacing scale, such as `p-[13px]` or `gap-1.25`. The scale moves in 4px steps, with 2px half steps.

```json
{
	"rules": {
		"ngrok/mantle-no-nested-dialog": "warn",
		"ngrok/mantle-prefer-visible-options": "warn",
		"ngrok/mantle-no-vague-destructive-label": "warn",
		"ngrok/mantle-no-off-grid-spacing": "warn"
	}
}
```

The mantle MCP `check` tool reports the same four rules under the same IDs. Docs: https://mantle.ngrok.com/lint-rules
