---
"@ngrok/oxlint-plugin": patch
---

Add `ngrok/tailwind-no-empty-class`. It reports a Tailwind class that generates no CSS, such as `bg-gray-150` or `w-21.4`, and a utility whose variant the theme does not define. Tailwind gives no build error for either, so the class does nothing in silence.

The rule loads your real theme from the `cssEntry` option, so a token or a variant that your CSS adds counts, and a class that a plain CSS rule defines passes. It reads class attributes and the arguments of `cx`, `cn`, `clsx`, `cva`, `tv`, `twMerge`, `twJoin`, and `classNames`. It skips test files. The `allow` option lists class names to skip.

```json
{
	"jsPlugins": ["@ngrok/oxlint-plugin"],
	"rules": {
		"ngrok/tailwind-no-empty-class": ["error", { "cssEntry": "app/global.css" }]
	}
}
```

The rule needs `@tailwindcss/node` 4.3 or a later 4.x release, an optional peer dependency. The `jsx-*` rules do not need it.
