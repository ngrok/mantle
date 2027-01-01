# @ngrok/mantle-icons

## 0.1.1

### Patch Changes

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

## 0.1.0

### Minor Changes

- [#2053](https://github.com/ngrok/mantle/pull/2053) [`2beb998`](https://github.com/ngrok/mantle/commit/2beb99897bf7f7b4f7b6b08093f63ea0aa644df0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `@ngrok/mantle-icons`, a fork of Phosphor Icons (`@phosphor-icons/core` 2.1.1) with one plain SVG component for each icon and weight. An icon has no context and no `"use client"`, so it renders in a React Server Component and ships no JavaScript to the browser unless a client component imports it.

  Each weight is its own module, so a bundle holds only the weights it renders:

  ```tsx
  import { CheckIcon } from "@ngrok/mantle-icons/Check";
  import { CheckBoldIcon } from "@ngrok/mantle-icons/CheckBold";
  ```

  Each icon takes every `<svg>` attribute and the `alt`, `color`, `size`, and `mirrored` props. To move from `@phosphor-icons/react`, see the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.
