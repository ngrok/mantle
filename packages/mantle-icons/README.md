# @ngrok/mantle-icons

[Phosphor icons](https://phosphoricons.com) for [`@ngrok/mantle`](https://mantle.ngrok.com): one plain
SVG component for each icon and weight. No context, no provider, and no `"use client"`, so an icon renders
in a React Server Component and ships no JavaScript to the browser unless a client component imports it.

This package is a fork of Phosphor Icons. See [NOTICE.md](./NOTICE.md) for the upstream versions and what
changed. The icons are © Phosphor Icons, MIT licensed.

## Installation

```sh
pnpm add -E @ngrok/mantle-icons
```

`@ngrok/mantle` depends on this package for its own icons. Install it in your app too, to import icons from it.

## Usage

Import each icon from its own module. The regular weight has no suffix, and each other weight is its own
component:

```tsx
import { CheckIcon } from "@ngrok/mantle-icons/Check";
import { CheckBoldIcon } from "@ngrok/mantle-icons/CheckBold";
import { WarningFillIcon } from "@ngrok/mantle-icons/WarningFill";

<CheckIcon className="size-4" />;
<CheckBoldIcon className="size-4" />;
<WarningFillIcon className="size-5 text-danger-600" alt="Error" />;
```

The weight suffixes are `Thin`, `Light`, `Bold`, `Fill`, and `Duotone`.

To change the weight at runtime, render one of two components:

```tsx
{
	listening ? <MicrophoneFillIcon /> : <MicrophoneIcon />;
}
```

Each icon takes every `<svg>` attribute, including `ref` and `className`, and the Phosphor props `alt`,
`color` (default `currentColor`), `size` (default `1em`), and `mirrored`. Type a prop that takes an icon
with `Icon`:

```tsx
import type { Icon } from "@ngrok/mantle-icons";

type NavItem = { label: string; icon: Icon };
```

## Migrate from `@phosphor-icons/react`

See the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide. Its codemod moves each import and each literal `weight`.

## Update the icons

```sh
pnpm -F @ngrok/mantle-icons run vendor 2.1.1
```

The script copies the paths of one `@phosphor-icons/core` release into `vendor/`. Review the diff, then
update the versions in NOTICE.md.
