---
"@ngrok/oxlint-plugin": patch
---

Add `ngrok/mantle-no-transition-all`. It reports a class that transitions every property, such as `transition-all`. That class also animates each property that another class changes later, such as a width or a padding, and those lay out the page on each frame. Name the properties that move, such as `transition-[opacity,translate]`. The rule is off until your config turns it on:

```json
{
	"rules": {
		"ngrok/mantle-no-transition-all": "warn"
	}
}
```

The mantle MCP `check` tool reports the same rule under the same ID. Docs: https://mantle.ngrok.com/lint-rules#mantle-no-transition-all
