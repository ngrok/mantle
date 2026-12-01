---
"@ngrok/mantle": patch
---

Add `Details` and `Summary` to `@ngrok/mantle/accordion`: native `<details>` and `<summary>` elements with the `Accordion` look. The browser owns the open state, so they need no client JavaScript and work in a Server Component. Give each `Details` in a group the same `name` to keep at most one section open. `Summary` draws the caret and wraps its children in a `summary-label` slot. `Details` pads its content and draws the divider between sections.

```tsx
import { Details, Summary } from "@ngrok/mantle/accordion";

<Details name="faq" open>
	<Summary>How long does shipping take?</Summary>
	Two to five business days.
</Details>;
```

Use `Details` for static content, such as a marketing FAQ. Use `Accordion` when the page reads or sets which sections are open, or when a header holds a control beside the toggle. Do not mix the two in one group.
