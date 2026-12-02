# Notice

`@ngrok/mantle-icons` is a fork of [Phosphor Icons](https://phosphoricons.com), by Helena Zhang
and Tobias Fried. Phosphor is MIT licensed, and so is this fork. [LICENSE](./LICENSE) keeps the Phosphor
copyright notices.

## What this fork takes from upstream

| Upstream                                                                                         | Version  | What we took                                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@phosphor-icons/core`](https://github.com/phosphor-icons/core)                                 | `2.1.1`  | The SVG path data of all 1,512 icons in 6 weights, and the tags, categories, and aliases of each icon, copied to `vendor/` by `scripts/vendor.ts`. |
| [`@phosphor-icons/react`](https://github.com/phosphor-icons/react) (`v2.1.10`, commit `57424d5`) | `2.1.10` | The component props (`alt`, `color`, `size`, `mirrored`) and the `<svg>` that `IconBase` renders.                                                  |

`vendor/upstream.json` records the npm tarball integrity of the `@phosphor-icons/core` release, because
upstream tags no commit for it. `vendor/LICENSE` is the license file from that tarball.

## What this fork changes

- Each icon weight is its own component and module, such as `CheckIcon` and `CheckBoldIcon`. There is no
  `weight` prop, so a bundle holds only the weights it renders.
- There is no `IconContext`, no context provider, and no separate `ssr` build. Each icon is a plain function
  component with no hooks, so it renders in a React Server Component without `"use client"`.

The path data is unchanged. A test renders each of the 9,072 icon weights and compares the markup with
`@phosphor-icons/react`.
