---
"@ngrok/oxlint-plugin": patch
---

Add three rules for apps that use `@ngrok/mantle`. Each message names the mantle part to use, or points to the mantle MCP `report_gap` tool when no part fits.

- `ngrok/mantle-prefer-control` reports a raw `<input>`, `<select>`, `<textarea>`, `<table>`, or `<dialog>` where mantle ships the part. An input that the code shows is hidden passes. The `allow` option lists element names that a directory may still render.
- `ngrok/mantle-prefer-icon-button` reports a mantle `Button` whose only content is an icon and that has no accessible name. Use `IconButton`, which requires a `label`.
- `ngrok/mantle-no-important-override` reports an important class, such as `py-2!`, in the `className` of a mantle part.

```json
{
	"jsPlugins": ["@ngrok/oxlint-plugin"],
	"rules": {
		"ngrok/mantle-prefer-control": "error",
		"ngrok/mantle-prefer-icon-button": "warn",
		"ngrok/mantle-no-important-override": "warn"
	}
}
```

Turn `ngrok/mantle-prefer-control` off for test files, which drive raw controls on purpose.
