# @ngrok/oxlint-plugin

## 0.1.3

### Patch Changes

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

## 0.1.2

### Patch Changes

- [#2180](https://github.com/ngrok/mantle/pull/2180) [`ec1e890`](https://github.com/ngrok/mantle/commit/ec1e890e21350135ce3a3da33a3bade757dd94a8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add three rules that steer UI code to the mantle part. Each message names the part, its import path, and its docs page.

  - `ngrok/mantle-no-hand-rolled-disclosure` reports a hand-written `aria-expanded`. A toggle built that way usually has no `aria-controls`, unmounts closed content so find-in-page misses it, and snaps open. Use `Accordion` or `Details`. An element that opens a popup, through `aria-haspopup` or `role="combobox"`, passes.
  - `ngrok/mantle-prefer-part` reports a raw `<hr>`, `<details>`, `<summary>`, or `<kbd>`. Use `Separator` (with `semantic` for a real boundary), `Details`, `Summary`, or `Kbd`.
  - `ngrok/mantle-require-control-label` reports a mantle text field or `Select.Trigger` that nothing names. A placeholder is not a name. Wrap the control in `Field.Control` inside `Field.Item` with a `Field.Label`, or set `aria-label`. Text inside a `Select.Trigger` is its value, not its name.

  The rules are off until your config turns them on.

## 0.1.1

### Patch Changes

- [#2040](https://github.com/ngrok/mantle/pull/2040) [`c118da7`](https://github.com/ngrok/mantle/commit/c118da79f3b6534b370bc656d1a13e45e5070bcf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Publish from CI with npm provenance. `0.1.0` was published by hand, so it has no provenance. The rules do not change.

## 0.1.0

### Minor Changes

- [#1413](https://github.com/ngrok/mantle/pull/1413) [`dc3cc19`](https://github.com/ngrok/mantle/commit/dc3cc1990a7134aad711f53972b490de128bfb71) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `@ngrok/oxlint-plugin`, ngrok's house oxlint rules under the `ngrok` namespace. The first three rules read a JSX tree for the shapes that a browser translation engine turns into a blank page. A lint run now reports the shapes that `docs/browser-translation.md` forbids when the text is visible in the file. The rules stay quiet on what they cannot read, and on `code`, `svg`, and the mantle parts that set `translate="no"`, so a report names a shape that throws.

  `ngrok/jsx-no-conditional-before-text` reports a conditional element that renders immediately before a bare text child. Google Translate takes the text node out of its parent, so the element's `insertBefore` names a node that the parent no longer owns. The DOM raises `NotFoundError`, and the root tears down. This is the `Button` crash. The rule reports only text it can read in the file, so `{children}` after a conditional element stays a review item: a part wraps the `children` it receives whenever it renders anything beside them.

  `ngrok/jsx-no-conditional-text-with-siblings` reports a conditional text child that can unmount, or change into an element, while a sibling stays mounted. This is the `removeChild` half of the same failure. The rule does not report a conditional whose every branch renders nonempty text, because React writes the new value in place. React creates no node for `""`, so an empty-string branch still unmounts the text.

  `ngrok/jsx-require-translate-no` reports an element that holds untranslatable content but has no `translate="no"`. It checks `kbd` and `samp` by default. The `elements` option replaces that list, so name `kbd` and `samp` in it to keep them.

  ```json
  {
  	"jsPlugins": ["@ngrok/oxlint-plugin"],
  	"rules": {
  		"ngrok/jsx-no-conditional-before-text": "error",
  		"ngrok/jsx-no-conditional-text-with-siblings": "error",
  		"ngrok/jsx-require-translate-no": ["error", { "elements": ["kbd", "samp", "CodeBlock.Code"] }]
  	}
  }
  ```

  oxlint's JS plugin support is in alpha and is not subject to semver, so an oxlint update can break the plugin. The package needs Node 26 and oxlint 1.94 or a later 1.x release.

### Patch Changes

- [#2028](https://github.com/ngrok/mantle/pull/2028) [`948a65a`](https://github.com/ngrok/mantle/commit/948a65a09cb746d1a52726d2c4ba24a27397826d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add three rules for apps that use `@ngrok/mantle`. Each message names the mantle part to use, or points to the mantle MCP `report_gap` tool when no part fits.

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

- [#2026](https://github.com/ngrok/mantle/pull/2026) [`bc6de42`](https://github.com/ngrok/mantle/commit/bc6de42aa5a7378cbb26da746ee431b74ea7d410) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ngrok/tailwind-no-empty-class`. It reports a Tailwind class that generates no CSS, such as `bg-gray-150` or `w-21.4`, and a utility whose variant the theme does not define. Tailwind gives no build error for either, so the class does nothing in silence.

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
