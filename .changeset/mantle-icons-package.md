---
"@ngrok/mantle-icons": minor
---

Add `@ngrok/mantle-icons`, a fork of Phosphor Icons (`@phosphor-icons/core` 2.1.1) with one plain SVG component for each icon and weight. An icon has no context and no `"use client"`, so it renders in a React Server Component and ships no JavaScript to the browser unless a client component imports it.

Each weight is its own module, so a bundle holds only the weights it renders:

```tsx
import { CheckIcon } from "@ngrok/mantle-icons/Check";
import { CheckBoldIcon } from "@ngrok/mantle-icons/CheckBold";
```

Each icon takes every `<svg>` attribute and the `alt`, `color`, `size`, and `mirrored` props. To move from `@phosphor-icons/react`, see the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.
