# @ngrok/oxlint-plugin

## 0.2.0

### Minor Changes

- [#2202](https://github.com/ngrok/mantle/pull/2202) [`42601f0`](https://github.com/ngrok/mantle/commit/42601f08aee68c5ad3888a5173668215b3303274) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add three rules for mantle parts that code composes wrong, and report a raw `<code>` in `mantle-prefer-part`. Each new rule is off until your config turns it on. Start them as warnings:

  - `ngrok/mantle-no-button-anchor` reports a `Button` or `IconButton` with `asChild` whose child is an `Anchor`. Put a plain `<a>` or a router `Link` under `asChild`.
  - `ngrok/mantle-prefer-icon-prop` reports a `Button` that shows text and takes its icon as a child. Pass the icon through `icon`, with `iconPlacement="end"` for a trailing icon.
  - `ngrok/mantle-require-focusable-tooltip-trigger` reports a `Tooltip.Trigger` with `asChild` whose child takes no keyboard focus, such as a `<span>`, an icon, or a `Badge`. Put a `Button` or `IconButton` under the trigger, or drop `asChild`.

  **Breaking for configs that turn on `mantle-prefer-part`:** it now also reports a raw `<code>`. Use `Code` from `@ngrok/mantle/code`. A `<code>` inside a `<pre>` passes, and so does the child of `TruncatedText` or `ClampedText.Text` with `asChild`. Add `code` to the rule's `allow` option for a directory that renders markdown.

  ```json
  {
  	"rules": {
  		"ngrok/mantle-no-button-anchor": "warn",
  		"ngrok/mantle-prefer-icon-prop": "warn",
  		"ngrok/mantle-require-focusable-tooltip-trigger": "warn"
  	}
  }
  ```

  The mantle MCP `check` tool reports the same rules under the same IDs. Docs: https://mantle.ngrok.com/lint-rules

### Patch Changes

- [#2204](https://github.com/ngrok/mantle/pull/2204) [`45e99ca`](https://github.com/ngrok/mantle/commit/45e99ca6e717836d1d7a601b6b9904301f6b89b2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantle-no-pressed-single-select`. It reports buttons that a `.map()` renders with `aria-pressed` set to a test of the picked item, such as `aria-pressed={option === view}`, and points to `SegmentedControl`, `RadioGroup`, or `aria-current`. The MCP `check` tool reports it too.

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

- [#2200](https://github.com/ngrok/mantle/pull/2200) [`48f72e2`](https://github.com/ngrok/mantle/commit/48f72e23987f5ba15b5dfc267a8fadff255fa67f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ngrok/mantle-no-transition-all`. It reports a class that transitions every property, such as `transition-all`. That class also animates each property that another class changes later, such as a width or a padding, and those lay out the page on each frame. Name the properties that move, such as `transition-[opacity,translate]`. The rule is off until your config turns it on:

  ```json
  {
  	"rules": {
  		"ngrok/mantle-no-transition-all": "warn"
  	}
  }
  ```

  The mantle MCP `check` tool reports the same rule under the same ID. Docs: https://mantle.ngrok.com/lint-rules#mantle-no-transition-all

- [#2199](https://github.com/ngrok/mantle/pull/2199) [`6245ec4`](https://github.com/ngrok/mantle/commit/6245ec4201d0335c508d676c9e8a51f070555cab) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add four rules that report product patterns mantle's designers avoid. Each one is off until your config turns it on. Start them as warnings:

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

- [#2198](https://github.com/ngrok/mantle/pull/2198) [`ca250f5`](https://github.com/ngrok/mantle/commit/ca250f5164018cbd56ac646225cd5d7aad121852) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - End each rule's message with a link to the rule's section on the new [Lint Rules](https://mantle.ngrok.com/lint-rules) page, such as `Docs: https://mantle.ngrok.com/lint-rules#mantle-prefer-control`. Each rule also sets `meta.docs.url` to the same link. The rule names do not change, so your `.oxlintrc.json` needs no edit.

  The mantle MCP `check` tool now reports the `mantle-*` rules under the same IDs, so a lint report and a `check` finding for the same code name the same rule.

- [#2197](https://github.com/ngrok/mantle/pull/2197) [`fd54f22`](https://github.com/ngrok/mantle/commit/fd54f22763855879256644762337f27a7d310c66) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Type a statement in the mantle checks' scope walk as `unknown` before it is narrowed. No behavior changes.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantle-no-important-override`, `mantle-prefer-icon-button`, and `mantle-require-control-label` no longer read or walk the tokens of a file, and the import rules read the names a file declares once. Measured with `oxlint --threads 1` over the 1,628 files of the mantle repo: the two import rules went from 10.0 s to 1.8 s, and `mantle-require-control-label` from 2.8 s to 1.4 s. `tailwind-no-empty-class` now reads a stylesheet with a long data URL in linear time: a 50 KB data URL took 2.4 s and now takes under 1 ms.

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
