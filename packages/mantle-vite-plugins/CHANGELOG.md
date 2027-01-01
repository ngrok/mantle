# @ngrok/mantle-vite-plugins

## 1.4.3

### Patch Changes

- [#2181](https://github.com/ngrok/mantle/pull/2181) [`850e9e7`](https://github.com/ngrok/mantle/commit/850e9e70c7fc5224bbf8359b7f0cec7b7ad8672e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantleAudienceRemarkPlugin({ target })` for the mantle `Audience` component. With `target: "html"`, it unwraps `<Audience for="humans">` and deletes `<Audience for="agents">` before MDX compiles the page, so the page HTML and JavaScript hold no agent text and no wrapper. With `target: "markdown"`, it does the reverse for the markdown version of the page. A `for` value that is not the string literal `"humans"` or `"agents"` stops the build with the line number.

  Import it from `@ngrok/mantle-vite-plugins`, or from the new `@ngrok/mantle-vite-plugins/audience` subpath in a server-side markdown renderer, which loads none of the build-time plugins.

  Docs: https://mantle.ngrok.com/components/primitives/audience

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleCodeVitePlugin`: give the transform a hook filter, so Vite sends only the modules that hold `mantleCode` to the plugin.

- [#2201](https://github.com/ngrok/mantle/pull/2201) [`1c4e678`](https://github.com/ngrok/mantle/commit/1c4e678df496e9bf5415c000ec40013ddf7ba7ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `magic-string` from 1.5.0 to 1.5.4 and `oxc-parser` from 0.163.0 to 0.165.1.

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

- [#2197](https://github.com/ngrok/mantle/pull/2197) [`fd54f22`](https://github.com/ngrok/mantle/commit/fd54f22763855879256644762337f27a7d310c66) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleAudienceRemarkPlugin`: type the ESM nodes it reads instead of reading them as `any`. No behavior changes.
- Updated dependencies [[`1c4e678`](https://github.com/ngrok/mantle/commit/1c4e678df496e9bf5415c000ec40013ddf7ba7ef), [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365), [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.5

## 1.4.2

### Patch Changes

- [#2161](https://github.com/ngrok/mantle/pull/2161) [`8fe3353`](https://github.com/ngrok/mantle/commit/8fe3353ed26e7b4d5a217c48308560200e8e6692) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update magic-string from 1.4.5 to 1.5.0, oxc-parser from 0.162.0 to 0.163.0, and postcss from 8.5.34 to 8.5.35.
- Updated dependencies [[`7ecf20c`](https://github.com/ngrok/mantle/commit/7ecf20c2ad65b6a89e6795ff7bf4fb3fefcb6ef8)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.4

## 1.4.1

### Patch Changes

- [#2141](https://github.com/ngrok/mantle/pull/2141) [`46d858b`](https://github.com/ngrok/mantle/commit/46d858b36cc799727eec4f48959191d447423ab8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantleInvariantPlugin`. It removes the messages of your own `tiny-invariant` calls from a Vite production client build. Add `mantleInvariantPlugin()` to the `plugins` of your Vite config and keep each call as `invariant(ok, message)`. Development, including development SSR, still throws the full message. mantle's own messages need no plugin: its dist already wraps them in the same `process.env.NODE_ENV` check, except seven that convert a value with `String()`.
- Updated dependencies [[`17a30d0`](https://github.com/ngrok/mantle/commit/17a30d09cb603f2e27124512da94717018c203a1)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.3

## 1.4.0

### Minor Changes

- [#2053](https://github.com/ngrok/mantle/pull/2053) [`2beb998`](https://github.com/ngrok/mantle/commit/2beb99897bf7f7b4f7b6b08093f63ea0aa644df0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove `mantlePhosphorPrunePlugin`. Mantle's icons now come from `@ngrok/mantle-icons`, which ships each icon weight as its own module, so a bundle holds only the weights it renders with no plugin. Delete `mantlePhosphorPrunePlugin()` from your Vite config, and move your own icons with the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.

### Patch Changes

- [#2120](https://github.com/ngrok/mantle/pull/2120) [`65558af`](https://github.com/ngrok/mantle/commit/65558af49e40583e56aaddaf3b5f0bba94f15bad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `oxc-parser` to 0.162.0.

- [#2088](https://github.com/ngrok/mantle/pull/2088) [`d46f3ff`](https://github.com/ngrok/mantle/commit/d46f3ffb994ceb2d95c6d1db719c2c31a0ca4ae4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleSourcesPlugin` now narrows the CSS in an RSC app built with `@vitejs/plugin-rsc`. A server layout imports the CSS there, so the `rsc` environment transforms it, and the plugin changed nothing: the build warned `no CSS module that Vite processes holds the @import` and shipped the full `source-all.css` scan. The plugin now rewrites that CSS with the mantle files of the server components and of the client components they render. The client bundle check compares the client bundle with every CSS of the build, so a component that only the browser entry imports fails the build and names its file. Outside an RSC build, the server CSS stays as before.

- [#2074](https://github.com/ngrok/mantle/pull/2074) [`c1c15f3`](https://github.com/ngrok/mantle/commit/c1c15f35e5c7d1eab8769de173d1071885ca85d7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleSourcesPlugin` now keeps the classes of mantle components that only server components render. When a server environment builds before the client, as in an RSC build with `@vitejs/plugin-rsc`, the client CSS also lists the mantle files that server bundle holds. Before, the plugin only warned about those files, and their classes were missing from the client CSS.
- Updated dependencies [[`65558af`](https://github.com/ngrok/mantle/commit/65558af49e40583e56aaddaf3b5f0bba94f15bad), [`2a3c756`](https://github.com/ngrok/mantle/commit/2a3c756b0778232814e2c31760f071c24db27457), [`d541a15`](https://github.com/ngrok/mantle/commit/d541a1541979765c1dec6b6fd1843537a6f0318c)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.2

## 1.3.2

### Patch Changes

- [#2032](https://github.com/ngrok/mantle/pull/2032) [`d7117d1`](https://github.com/ngrok/mantle/commit/d7117d1c73b10689706c060cc40f63013a1f0483) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update oxc-parser from 0.160.0 to 0.161.0.
- Updated dependencies [[`d7117d1`](https://github.com/ngrok/mantle/commit/d7117d1c73b10689706c060cc40f63013a1f0483)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.1

## 1.3.1

### Patch Changes

- [#2002](https://github.com/ngrok/mantle/pull/2002) [`441807f`](https://github.com/ngrok/mantle/commit/441807f5506325e92c5af4a672d99ece6283afdd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update postcss from 8.5.33 to 8.5.34.
- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.2.0

## 1.3.0

### Minor Changes

- [#1922](https://github.com/ngrok/mantle/pull/1922) [`d82d8ea`](https://github.com/ngrok/mantle/commit/d82d8ead7ac23eacb134cb3a825cdcf2580f7a0e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleSourcesPlugin()` now also runs `mantleThemePrunePlugin`, so each app that uses it ships less theme CSS with no change to `vite.config.ts`. The production stylesheet keeps the theme and `invert-theme` values of a palette stop only when the stylesheet reads that stop. Each stop that the stylesheet reads keeps all of its theme and island values. On ngrok.com, the stylesheet drops from 40.2 KB to 36.5 KB gzipped, and on the ngrok dashboard from 56.0 KB to 52.5 KB.

  - If another file of the build reads a stop that the stylesheet does not, the build warns and names the stop.
  - The build cannot see CSS outside the build, such as CSS another app or a CDN serves, a stylesheet that Vite inlines as a data URL, or a stop name that code builds at runtime, such as `` `var(--color-${hue}-300)` ``. It does not warn about them. Name each such stop in a file the stylesheet scans, such as with `@source inline("bg-pink-300")`, or pass `themePrune: false` to keep every stop.
  - If your config also adds `mantleThemePrunePlugin()`, you can remove it. The CSS stays the same.

  **Migration:** `mantleSourcesPlugin()` now returns `[sources: Plugin, ...prune: Plugin[]]`, not `Plugin`: the sources plugin, then the theme prune plugin unless `themePrune` is `false`. A `vite.config.ts` that puts the call in `plugins` needs no change, because Vite flattens nested arrays. Code that reads the return value changes:

  - `mantleSourcesPlugin().name` becomes `mantleSourcesPlugin()[0].name`.
  - A variable typed `Plugin` that holds the return value becomes `Plugin[]` or `ReturnType<typeof mantleSourcesPlugin>`, or spread it: `plugins: [...mantleSourcesPlugin()]`.

### Patch Changes

- [#1834](https://github.com/ngrok/mantle/pull/1834) [`f7ef594`](https://github.com/ngrok/mantle/commit/f7ef594e7aee3f85b1fa0004c19fcb0f4c68cf15) Thanks [@dependabot](https://github.com/apps/dependabot)! - Type the first fallback block in `mantleThemePrunePlugin` as an at-rule. The plugin output does not change.

- [#1909](https://github.com/ngrok/mantle/pull/1909) [`9e07185`](https://github.com/ngrok/mantle/commit/9e071850f31142c3b7e56294b05886be2814d1b3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The peer dependency on `@ngrok/mantle` is now `>=0.96.0`. The plugins write highlighted code with the token classes and line markup of that version. Upgrade both packages together.
- Updated dependencies [[`8ea6423`](https://github.com/ngrok/mantle/commit/8ea642396919f2f6e0ac3d3bfb3b2b4129a69bf0), [`081bca2`](https://github.com/ngrok/mantle/commit/081bca231b893db48b2e150344e2b6bcac8e7866), [`9e07185`](https://github.com/ngrok/mantle/commit/9e071850f31142c3b7e56294b05886be2814d1b3)]:
  - @ngrok/mantle-server-syntax-highlighter@1.2.0

## 1.2.11

### Patch Changes

- [#1863](https://github.com/ngrok/mantle/pull/1863) [`745cdce`](https://github.com/ngrok/mantle/commit/745cdce10a7d7f75b1676eca582522f58a3df6c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies within the 6h minimum release age.

- [#1759](https://github.com/ngrok/mantle/pull/1759) [`1e0f2d2`](https://github.com/ngrok/mantle/commit/1e0f2d265b3a626285599ecbecd5a92635998563) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantlePhosphorPrunePlugin`. It removes the `@phosphor-icons/react` icon weights that a build never renders. Each Phosphor icon holds the paths of all six weights, and a bundler ships all six without the plugin.

  - The plugin reads the `weight` that each module renders, in JSX and in the compiled `jsx()` and `createElement()` calls of a dependency. A `weight` that a `cloneElement()` call sets stays for every icon. An icon without a `weight` keeps `regular` and each weight that an `IconContext` value of the build sets.
  - A kept weight renders the same markup as before.
  - When the plugin cannot read a weight (a computed `weight`, a spread of props, or an icon passed as a value), it keeps every weight of that icon. A namespace import keeps every weight of every icon, and the build warns. An icon that a dynamic import or an unread import path reaches keeps every weight.
  - An icon imported by another name, such as `ActivityIcon` for `PulseIcon`, keeps every weight of every icon, and the build warns.
  - If an icon module of the installed Phosphor has a shape that the plugin does not know, the build warns and keeps all six weights of that icon.

  It runs on `vite build` and as a Rolldown or tsdown plugin. On an ngrok.com-like page with 53 icons, Phosphor's icon data drops from 42.1 KB to 9.6 KB gzipped.

  ```ts
  plugins: [mantlePhosphorPrunePlugin()],
  ```

- [#1751](https://github.com/ngrok/mantle/pull/1751) [`d94b7ee`](https://github.com/ngrok/mantle/commit/d94b7eecfc33a1fab38d699c792a5d46b3eb999d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantleThemePrunePlugin`. It removes the mantle theme CSS that a production build does not read. It runs once on the finished bundle of `vite build` and changes only mantle's own theme rules:

  - `mantle.css` restates every palette stop for the dark theme and for `invert-theme` islands. The plugin keeps a stop in those rules only when the same stylesheet reads it, including `@layer theme`, where Tailwind writes each stop that a scanned file names. The build warns when another file reads a stop that the stylesheet drops.
  - Tailwind's color-mix fallbacks split each theme rule into pieces that repeat the theme selector. The plugin joins them.

  On a marketing page, mantle's CSS drops from 128.6 KB to 104.1 KB minified (21.9 KB to 18.1 KB gzipped).

  ```ts
  plugins: [tailwindcss(), mantleSourcesPlugin(), mantleThemePrunePlugin()],
  ```

- Updated dependencies [[`745cdce`](https://github.com/ngrok/mantle/commit/745cdce10a7d7f75b1676eca582522f58a3df6c8)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.24

## 1.2.10

### Patch Changes

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` and `dist/llms.txt` now name the hosted MCP server, `https://mantle.ngrok.com/mcp`, in `endpoints.mcp`. `dist/llms.txt` now tells agents to read the type declarations that `package.json#exports` names, because some subpaths do not ship a `.d.ts` file with the same name.

  `agent.json` now reads a JSDoc that has a `//` comment between it and its declaration, so `useCallbackRef` has its summary and example.

  The npm pages of all three packages now link to the package directory in the repository, and list keywords for search.

- [#1706](https://github.com/ngrok/mantle/pull/1706) [`3034130`](https://github.com/ngrok/mantle/commit/3034130fd4058ce1d909bdcbe46bd4748edf183a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies within the 6h minimum release age.

- [#1701](https://github.com/ngrok/mantle/pull/1701) [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The JSDoc in the built types and the package READMEs no longer use em-dash asides: each one is now a parenthetical, a colon, or a separate sentence. Editor hover text and `llms.txt` now read the same as the docs pages.

  The screen-reader caption on a chart's data table now reads `Visitors by month: chart data.` instead of `Visitors by month — chart data.` An accessible-name query in a test that matches the old caption needs the new text.

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `mantleSourcesPlugin` build summary now counts only the files that `source-all.css` scans, the JavaScript files at the top of mantle's `dist`. Before, it also counted the type declarations, the JSON and text files, and the codemods.
- Updated dependencies [[`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e), [`3034130`](https://github.com/ngrok/mantle/commit/3034130fd4058ce1d909bdcbe46bd4748edf183a), [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.23

## 1.2.9

### Patch Changes

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `oxc-parser` from 0.156.0 to 0.157.0.

- [#1685](https://github.com/ngrok/mantle/pull/1685) [`95ac12a`](https://github.com/ngrok/mantle/commit/95ac12aef39a33076644f50e7b5e8471cdd5b7d9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `oxc-parser` from 0.157.0 to 0.158.0. Build with pnpm 12.19.0, Node 26.13.1, and `tsdown` 0.23.7.

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Build with pnpm 12.17.0 and typecheck with `tsrs` 0.21.0. The published code does not change.
- Updated dependencies [[`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719), [`95ac12a`](https://github.com/ngrok/mantle/commit/95ac12aef39a33076644f50e7b5e8471cdd5b7d9), [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.22

## 1.2.8

### Patch Changes

- [#1652](https://github.com/ngrok/mantle/pull/1652) [`a6a8581`](https://github.com/ngrok/mantle/commit/a6a85814d6be91e323e7f071596805c5a71a3d63) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.0.0`. Node 26 is the active LTS release.
- Updated dependencies [[`a6a8581`](https://github.com/ngrok/mantle/commit/a6a85814d6be91e323e7f071596805c5a71a3d63)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.21

## 1.2.7

### Patch Changes

- [#1631](https://github.com/ngrok/mantle/pull/1631) [`b6cd8a6`](https://github.com/ngrok/mantle/commit/b6cd8a63db9854776456c644c1a072788c352ee3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `magic-string` from 1.4.3 to 1.4.5 and `oxc-parser` from 0.155.0 to 0.156.0.
- Updated dependencies [[`061c62a`](https://github.com/ngrok/mantle/commit/061c62a75facb5782a9d0eaa2a6a355bd67b72dc), [`b6cd8a6`](https://github.com/ngrok/mantle/commit/b6cd8a63db9854776456c644c1a072788c352ee3)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.20

## 1.2.6

### Patch Changes

- [#1616](https://github.com/ngrok/mantle/pull/1616) [`a511d5e`](https://github.com/ngrok/mantle/commit/a511d5e1b7ac3cf20d5fd734e89dd94ae52e8942) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The source now passes the stricter lint rules that the ngrok frontend repo uses. Helpers with four or more parameters take one options object. Behavior does not change.
- Updated dependencies [[`a511d5e`](https://github.com/ngrok/mantle/commit/a511d5e1b7ac3cf20d5fd734e89dd94ae52e8942)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.19

## 1.2.5

### Patch Changes

- [#1580](https://github.com/ngrok/mantle/pull/1580) [`49e26df`](https://github.com/ngrok/mantle/commit/49e26df00af0f5f0b730269b8ba7d4ab70a2a866) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` from 0.154.0 to 0.155.0.

- [#1576](https://github.com/ngrok/mantle/pull/1576) [`a3546a4`](https://github.com/ngrok/mantle/commit/a3546a4e2013625a23e79a087ed0b3edde441b03) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - When Shiki fails to highlight a `mantleCode` block, the `mantleCodeVitePlugin` warning now prints the error's message instead of the default string form of the error.
- Updated dependencies [[`49e26df`](https://github.com/ngrok/mantle/commit/49e26df00af0f5f0b730269b8ba7d4ab70a2a866), [`a3546a4`](https://github.com/ngrok/mantle/commit/a3546a4e2013625a23e79a087ed0b3edde441b03)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.18

## 1.2.4

### Patch Changes

- [#1546](https://github.com/ngrok/mantle/pull/1546) [`e42a878`](https://github.com/ngrok/mantle/commit/e42a878f34a353445237234209e49722c3d6fca3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `magic-string` from 1.4.2 to 1.4.3 and `oxc-parser` from 0.152.0 to 0.154.0. No API change.
- Updated dependencies [[`e42a878`](https://github.com/ngrok/mantle/commit/e42a878f34a353445237234209e49722c3d6fca3)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.17

## 1.2.3

### Patch Changes

- [#1540](https://github.com/ngrok/mantle/pull/1540) [`9016164`](https://github.com/ngrok/mantle/commit/9016164c88666a139ed9a806cfeccfba4804b7a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `magic-string` from 1.4.1 to 1.4.2 and `oxc-parser` from 0.150.0 to 0.152.0. No API change.
- Updated dependencies [[`9016164`](https://github.com/ngrok/mantle/commit/9016164c88666a139ed9a806cfeccfba4804b7a0)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.16

## 1.2.2

### Patch Changes

- [#1510](https://github.com/ngrok/mantle/pull/1510) [`7bddeee`](https://github.com/ngrok/mantle/commit/7bddeee95a508292b60df41b57ddde5e860132cc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `mantleSourcesPlugin`, a Vite plugin that narrows mantle's Tailwind scan to the files the client bundle contains. The docs page is [mantle.ngrok.com/vite-plugins](https://mantle.ngrok.com/vite-plugins).

  Add it next to the Tailwind plugin. The CSS file does not change: keep `@import "@ngrok/mantle/source-all.css"` where it is.

  ```ts
  import { mantleSourcesPlugin } from "@ngrok/mantle-vite-plugins";
  import tailwindcss from "@tailwindcss/vite";
  import { defineConfig } from "vite";

  export default defineConfig({
  	plugins: [tailwindcss(), mantleSourcesPlugin()],
  });
  ```

  In `vite dev` the plugin is inactive, so `source-all.css` scans every mantle file. Tailwind styles every component the app can reach. In `vite build`, in the client environment, the plugin reads the bundler's module graph. It replaces the `source-all.css` import with `@source` directives that keep the `@ngrok/mantle` files the graph holds, chunks and dynamic imports included: one per directory, plus an `@source not` for every neighbor outside the graph. The build logs one line, for example `mantle sources: 6 @ngrok/mantle files listed for src/app.css (source-all.css scans 248)`.

  After the bundle is final, the plugin compares the list with every chunk. If the bundle holds a mantle file the CSS does not list, the build fails and names the file. Pass `onMiss: "warn"` to log the miss and ship the CSS instead. Pass `include: ["@acme/ui"]` to list the reached files of another package too, for a component package that sets Tailwind classes on mantle parts. The server build gets no rewrite. When the same `vite build --app` run builds it and bundles mantle (`ssr.noExternal`), it warns about a mantle file that only the server graph reaches. `idleTimeoutMs` (default 15000) bounds how long the CSS waits with no module event before it lists the files parsed so far.

  On a Vite 8.3.0 app that renders `Badge` from mantle 0.85.2 with Tailwind 4.3.3, the minified stylesheet went from 180.9 KB with `source-all.css` to 71.1 KB with the plugin, which kept 6 of the 137 dist scripts.

- [#1508](https://github.com/ngrok/mantle/pull/1508) [`fc71cca`](https://github.com/ngrok/mantle/commit/fc71cca330e3aae43efb3773a568a59e3025ef62) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump runtime dependencies: `magic-string` to 1.4.1 and `oxc-parser` to 0.150.0.

  The `vite` peer dependency floor rises to `^8.3.0`. Consumers still on vite 8.2.x see an unmet-peer warning until they upgrade.

  `magic-string` generates the source map for each module the code-block plugin rewrites. Version 1.4.1 encodes mappings incrementally and walks unedited chunks line by line, so the transform uses less peak memory on a large module.

  `oxc-parser` 0.150.0 rejects more invalid syntax, such as `accessor` modifiers on methods, `readonly` on constructors, and return types on constructor overloads. A source file that already compiles with TypeScript is unaffected.

- Updated dependencies [[`fc71cca`](https://github.com/ngrok/mantle/commit/fc71cca330e3aae43efb3773a568a59e3025ef62)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.15

## 1.2.1

### Patch Changes

- [#1473](https://github.com/ngrok/mantle/pull/1473) [`fc58b80`](https://github.com/ngrok/mantle/commit/fc58b802e2960994c8836b9140d003a0bbf5e5f9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump build and runtime dependencies: `tsdown` and `@tsdown/css` to 0.23.0, and `oxc-parser` to 0.149.0.

  `tsdown` builds all three packages, so every published bundle and `.d.ts` file now comes from the new bundler. The public API does not change.

  `oxc-parser` is a runtime dependency of `@ngrok/mantle-vite-plugins` and `@ngrok/mantle-server-syntax-highlighter`, so an install of either package resolves the new version.

- Updated dependencies [[`fc58b80`](https://github.com/ngrok/mantle/commit/fc58b802e2960994c8836b9140d003a0bbf5e5f9)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.14

## 1.2.0

### Minor Changes

- [#1464](https://github.com/ngrok/mantle/pull/1464) [`86758b4`](https://github.com/ngrok/mantle/commit/86758b433d0870c7f06f6c10441a655f1a146aee) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove `mantleTwSourcePlugin` and its `MantleTwSourcePluginOptions` type. The plugin scanned app source for `@ngrok/mantle/*` imports and injected per-component Tailwind `@source` directives, but its scan missed source files in some setups and produced incomplete CSS.

  Migration: remove the `mantleTwSourcePlugin` import and its call from `vite.config.ts`, along with any `MantleTwSourcePluginOptions` usage. Delete the generated block between the `/* @ngrok/mantle-vite-plugins:source:start */` and `/* @ngrok/mantle-vite-plugins:source:end */` markers in your global CSS. Then add `@import "@ngrok/mantle/source-all.css";` next to your `mantle.css` import so Tailwind scans every mantle component.

### Patch Changes

- [#1459](https://github.com/ngrok/mantle/pull/1459) [`edbca2c`](https://github.com/ngrok/mantle/commit/edbca2c9e91edf0f1232f59670a63494e8bdd89c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `magic-string` to 1.2.3 and `oxc-parser` to 0.147.0.

  The `vite` peer dependency floor rises to `^8.2.2`. Consumers still on vite 8.2.1 see an unmet-peer warning until they upgrade.

- Updated dependencies [[`edbca2c`](https://github.com/ngrok/mantle/commit/edbca2c9e91edf0f1232f59670a63494e8bdd89c)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.13

## 1.1.8

### Patch Changes

- [#1427](https://github.com/ngrok/mantle/pull/1427) [`00c346c`](https://github.com/ngrok/mantle/commit/00c346c0425be34b5aa01795a64faf09cec0a354) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `magic-string` to 1.2.1 and `oxc-parser` to 0.146.0.

  The `vite` peer dependency floor rises to `^8.2.1`. Consumers still on vite 8.2.0 see an unmet-peer warning until they upgrade.

- Updated dependencies [[`00c346c`](https://github.com/ngrok/mantle/commit/00c346c0425be34b5aa01795a64faf09cec0a354)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.12

## 1.1.7

### Patch Changes

- [#1432](https://github.com/ngrok/mantle/pull/1432) [`391093a`](https://github.com/ngrok/mantle/commit/391093afd7216dab1ccbd1ae554eccf1b4a6c8df) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Scan the `skeleton` chunk for `breadcrumb` consumers. `Breadcrumb.Skeleton` renders the `Skeleton` block, whose class strings are hoisted into `skeleton-<hash>.js`, so a breadcrumb-only consumer would get an invisible placeholder bar without the extra `@source` glob.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.11

## 1.1.6

### Patch Changes

- Updated dependencies [[`25ed46c`](https://github.com/ngrok/mantle/commit/25ed46c5c85807967f26df8f3e0cfbed626991df)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.11

## 1.1.5

### Patch Changes

- [#1395](https://github.com/ngrok/mantle/pull/1395) [`f5a47f4`](https://github.com/ngrok/mantle/commit/f5a47f4cb2059b8a3dd6e8e22c57a2f203b2b754) Thanks [@dependabot](https://github.com/apps/dependabot)! - Move the optional `vite` peer range floor from `^8.1.5` to `^8.2.0`, which tracks the workspace's Vite
  version. Nothing in the plugins needs 8.2.0. Consumers still on vite 8.1.x will see an unmet-peer warning
  until they upgrade.
- Updated dependencies [[`f5a47f4`](https://github.com/ngrok/mantle/commit/f5a47f4cb2059b8a3dd6e8e22c57a2f203b2b754)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.10

## 1.1.4

### Patch Changes

- [#1382](https://github.com/ngrok/mantle/pull/1382) [`2f1d03c`](https://github.com/ngrok/mantle/commit/2f1d03c4da2e7d059b1535c8e862de738ae00bd7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Scan the `button`, `dialog`, `kbd`, and `separator` chunks for consumers that import `@ngrok/mantle/command`.

  `Command` renders the Dialog shell around its palette — whose close control is an `IconButton`, hoisted one level further into the `button` chunk — a Separator between groups, and a Kbd chip for every key in the `MetaKey` it re-exports. Each of those components' class strings is hoisted into its own dist chunk, the chunk lookup is not transitive, and none of the per-component `@source` globs matched for a command-only consumer — so the palette's dialog chrome, its close button, separators, and shortcut chips rendered unstyled with lint, typecheck, test, and build all green.

- [#1371](https://github.com/ngrok/mantle/pull/1371) [`0d9bf76`](https://github.com/ngrok/mantle/commit/0d9bf76e077d6b0707db1dc1d1487d3c20a2cfec) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `oxc-parser` runtime dependency to `0.142.0`.

- [#1380](https://github.com/ngrok/mantle/pull/1380) [`c2f1cb0`](https://github.com/ngrok/mantle/commit/c2f1cb0c681d674b60cf0ec978cdf95bfb9db7dc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Teach `mantleTwSourcePlugin` about the new `avatar` subpath, so a consumer importing `@ngrok/mantle/avatar`
  gets its classes scanned by Tailwind instead of an unstyled avatar. Generated from `@ngrok/mantle`'s export
  map — no behavior change for any other component.

- [#1341](https://github.com/ngrok/mantle/pull/1341) [`6793a7c`](https://github.com/ngrok/mantle/commit/6793a7c5f5d52b8b0192ccdab1edcf2551f8ea10) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Teach `mantleTwSourcePlugin` about the new `sandbar` subpath, so a consumer importing
  `@ngrok/mantle/sandbar` gets its classes scanned by Tailwind instead of an unstyled bar.

  `Sandbar` also needs its action buttons scanned: it renders a `Button` for each of
  `Sandbar.SaveButton` and `Sandbar.DiscardButton`, and the build hoists Button's class strings into
  `button-<hash>.js`, leaving none in `sandbar.js`. The plugin now scans the `button` chunk for
  `sandbar` too — without it, a consumer importing only `@ngrok/mantle/sandbar` got a styled panel
  wrapped around unstyled action buttons. No behavior change for any other component.

- Updated dependencies [[`0d9bf76`](https://github.com/ngrok/mantle/commit/0d9bf76e077d6b0707db1dc1d1487d3c20a2cfec)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.9

## 1.1.3

### Patch Changes

- [#1375](https://github.com/ngrok/mantle/pull/1375) [`e57524a`](https://github.com/ngrok/mantle/commit/e57524a47ad7070fc4d522a33442a68bf375ed7b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Map `sidebar` and `alert-center` to the internal chunks their Tailwind classes actually live in, so
  `mantleTwSourcePlugin` scans them.

  `INTERNAL_CHUNKS_BY_COMPONENT` tells the plugin which extra `dist/` files to hand Tailwind beyond the
  per-component `@source "<name>-*.js"` globs. Two components were missing, and both failed the way §2.3 of the
  component spec warns about — **completely unstyled, with lint, typecheck, test and build all green**:

  - **`sidebar` → `button`, `separator`, `sheet`, `tooltip`.** `Sidebar` renders four other mantle components —
    an `IconButton` trigger, a `Separator`, the mobile `Sheet`, and the icon-rail `Tooltip` — and the build
    hoists each one's class strings into that component's own chunk. `dist/sidebar.js` keeps none of them, so a
    consumer importing only `@ngrok/mantle/sidebar` got an unstyled trigger, separator, mobile sheet and rail
    tooltip.
  - **`alert-center` → `alert`.** `AlertCenter` renders the `Alert` banner chrome, expand button and dismiss
    button; those classes live only in `alert-<hash>.js`, so an alert-center-only consumer got unstyled banners.

  Consumers who also import those subpaths directly are unaffected — the existing guard emits each chunk glob
  exactly once.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.8

## 1.1.2

### Patch Changes

- [#1338](https://github.com/ngrok/mantle/pull/1338) [`3bd61ef`](https://github.com/ngrok/mantle/commit/3bd61efece1e98723649ed44d763678a580bf75e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Regenerate `MANTLE_COMPONENT_NAMES` to include the new `alert-center`, `app-layout`, and `sidebar`
  component subpaths so consuming apps emit Tailwind `@source` directives for them.
- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.8

## 1.1.1

### Patch Changes

- [#1345](https://github.com/ngrok/mantle/pull/1345) [`685e5f5`](https://github.com/ngrok/mantle/commit/685e5f50770f68669bf4a39b0d883bc9e7e603fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `magic-string` to 1.1.0 and `oxc-parser` to 0.141.0.

- Updated dependencies [[`685e5f5`](https://github.com/ngrok/mantle/commit/685e5f50770f68669bf4a39b0d883bc9e7e603fe)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.8

## 1.1.0

### Minor Changes

- [#1340](https://github.com/ngrok/mantle/pull/1340) [`f5b991e`](https://github.com/ngrok/mantle/commit/f5b991e97aeba9489c72c4487d657a1aefec625c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleTwSourcePlugin` supports the canvas chart family. The four new component names (`area-chart`, `bar-chart`, `line-chart`, `scatter-plot`) are recognized as valid `@ngrok/mantle/*` subpaths (previously they were filtered out of the generated `@source` block), and the generated block now also scans internal shared-engine chunks: chart components emit an extra `@source "chart-*.js"` glob for the shared canvas engine chunk, and `selectable-list` emits `@source "list-*.js"` for the list family's shared primitive chunk. Without these globs, Tailwind never scanned the code-split chunks that actually contain those components' classes, so consumers using the documented plugin setup got unstyled charts and lists. Pairs with the `@ngrok/mantle` build change that names shared chunks after their owning component directory. No consumer setup changes required.

### Patch Changes

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.7

## 1.0.18

### Patch Changes

- [#1328](https://github.com/ngrok/mantle/pull/1328) [`f5c6bfd`](https://github.com/ngrok/mantle/commit/f5c6bfd07b9ab742d0251de86866dd62135da48a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `magic-string` runtime dependency from 0.30.21 to 1.0.0 and move the optional `vite` peer range floor from `^8.1.4` to `^8.1.5`.

  The magic-string 1.0.0 major is packaging-only: the package is now pure ESM (CJS/UMD/IIFE builds dropped, type declarations generated from TypeScript source) and the maintainers bumped the major solely to signal that change — the runtime API is unchanged. `@ngrok/mantle-vite-plugins` is itself ESM-only and imports magic-string as an external dependency, so plugin behavior and sourcemap output are identical. Vite 8.1.5 is a bug-fix-only patch; nothing in the plugins requires it — the floor tracks the workspace version, and consumers still on vite 8.1.4 will see an unmet-peer warning until they upgrade.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.7

## 1.0.17

### Patch Changes

- [#1288](https://github.com/ngrok/mantle/pull/1288) [`9d988f2`](https://github.com/ngrok/mantle/commit/9d988f203ddd4a7a433871478adfa1fd4e21af34) Thanks [@dependabot](https://github.com/apps/dependabot)! - Raise the optional `vite` peer range floor from ^8.0.16 to ^8.1.4 to match the workspace's Vite version.

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `breadcrumb`, `centered-layout`, and `theme-switcher` to `MANTLE_COMPONENT_NAMES` so `mantleTwSourcePlugin` recognizes imports of the new `@ngrok/mantle` subpaths and emits their `@source` directives — without this, apps importing the new components would silently get no Tailwind classes for them.

- Updated dependencies [[`9d988f2`](https://github.com/ngrok/mantle/commit/9d988f203ddd4a7a433871478adfa1fd4e21af34)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.7

## 1.0.16

### Patch Changes

- [#1306](https://github.com/ngrok/mantle/pull/1306) [`2e589b4`](https://github.com/ngrok/mantle/commit/2e589b4220910d01a2406e3a4a40d97247e3b0f3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: publish a lean package.json — prune custom export conditions and slim the manifest

  The `@ngrok/src-live-types` custom export condition only exists so workspace apps can resolve live source files during local development, but it was shipping in the published `package.json#exports` and pointing npm consumers at `./src/...` paths that are excluded from the tarball. A new `prepack`/`postpack` lifecycle pair now rewrites the manifest while the tarball is created and restores the pristine `package.json` afterwards:

  - strips all custom (`@`-namespaced) export conditions
  - collapses `{ types, import }` export entries to plain string targets (TypeScript resolves the sibling `.d.ts` automatically)
  - drops `import` conditions that duplicate `default` (the CSS entries)
  - removes `devDependencies` and `scripts`, which consumers never install or run

  Published packages now expose only standard conditions pointing at `dist`, and each release permanently adds roughly half as much metadata to the npm packument.

- Updated dependencies [[`2e589b4`](https://github.com/ngrok/mantle/commit/2e589b4220910d01a2406e3a4a40d97247e3b0f3)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.6

## 1.0.15

### Patch Changes

- [#1262](https://github.com/ngrok/mantle/pull/1262) [`9fb7022`](https://github.com/ngrok/mantle/commit/9fb7022ab10e8cad05bd656bd1a518c4d1e1f7b4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` to `0.137.0`.

- Updated dependencies [[`9fb7022`](https://github.com/ngrok/mantle/commit/9fb7022ab10e8cad05bd656bd1a518c4d1e1f7b4)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.5

## 1.0.14

### Patch Changes

- [#1241](https://github.com/ngrok/mantle/pull/1241) [`f7be346`](https://github.com/ngrok/mantle/commit/f7be3464e3d823d8d8e8c1c96ba15b615871ddb7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update the `oxc-parser` dependency to `0.136.0` (from `0.135.0`).

- Updated dependencies [[`f7be346`](https://github.com/ngrok/mantle/commit/f7be3464e3d823d8d8e8c1c96ba15b615871ddb7)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.4

## 1.0.13

### Patch Changes

- [#1223](https://github.com/ngrok/mantle/pull/1223) [`6dc792c`](https://github.com/ngrok/mantle/commit/6dc792c0f2f91f4f2b34f5ef5ccc4f5a06b2c1b5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump the `vite` peer dependency range to `^8.0.16`.

- Updated dependencies [[`6dc792c`](https://github.com/ngrok/mantle/commit/6dc792c0f2f91f4f2b34f5ef5ccc4f5a06b2c1b5)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.3

## 1.0.12

### Patch Changes

- [#1218](https://github.com/ngrok/mantle/pull/1218) [`61d638d`](https://github.com/ngrok/mantle/commit/61d638d19f71af96341bd7d128f684b2a4e2c7ba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleCodeVitePlugin` now inlines nested `mantleCode` fragment interpolations at build time. Interpolating `someFragment.code` into another `mantleCode` template — where `someFragment` is a top-level `mantleCode` `const` declared earlier in the same module, or a named import of a directly-exported top-level `mantleCode` `const` from another module — splices the fragment's source into the highlighted output. The embedded code is highlighted line-for-line in its host language (correct line numbers, folding, and copy text) and pays no runtime substitution cost. Nested fragments resolve recursively across modules; interpolations that can't be resolved statically fall back to the existing runtime placeholder behavior, and an unresolved imported `.code` reference emits a build warning.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.1.2

## 1.0.11

### Patch Changes

- [#1207](https://github.com/ngrok/mantle/pull/1207) [`b9fadca`](https://github.com/ngrok/mantle/commit/b9fadca2c3e8ba923ece71578af197aca4220162) Thanks [@dependabot](https://github.com/apps/dependabot)! - Lint cleanup round. No behavior changes.
  - Dropped a redundant `?? {}` fallback in an object spread inside `mantleCodeRehypePlugin` (`...preNode.properties` is safe to spread directly — falsy values in object spreads are no-ops).
  - Tightened `vi.fn` generics in tests.

- Updated dependencies [[`b9fadca`](https://github.com/ngrok/mantle/commit/b9fadca2c3e8ba923ece71578af197aca4220162)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.2

## 1.0.10

### Patch Changes

- [#1197](https://github.com/ngrok/mantle/pull/1197) [`c30e470`](https://github.com/ngrok/mantle/commit/c30e4707bb8d12ae80e59c8f89e87920a2d0d478) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` to `0.130.0`.

- [#1191](https://github.com/ngrok/mantle/pull/1191) [`e09de2d`](https://github.com/ngrok/mantle/commit/e09de2da092c6f0ab91251ea4a00170593a985a5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `field` to the generated Mantle component name metadata so plugin allowlists and import analysis recognize the new Field component subpath.

- Updated dependencies [[`c30e470`](https://github.com/ngrok/mantle/commit/c30e4707bb8d12ae80e59c8f89e87920a2d0d478)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.1

## 1.0.9

### Patch Changes

- Updated dependencies [[`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907), [`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907), [`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907)]:
  - @ngrok/mantle-server-syntax-highlighter@1.1.0

## 1.0.8

### Patch Changes

- [#1155](https://github.com/ngrok/mantle/pull/1155) [`0f0b607`](https://github.com/ngrok/mantle/commit/0f0b607813fbe15c969aa1e3e3c0ac9a4d27c8fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update `tailwindcss` and `@tailwindcss/vite` to `4.2.4`.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.0.4

## 1.0.7

### Patch Changes

- [#1107](https://github.com/ngrok/mantle/pull/1107) [`4d35209`](https://github.com/ngrok/mantle/commit/4d35209cd3ec2b15215e51107aec3de007768aa6) Thanks [@forzalupo](https://github.com/forzalupo)! - Internal: switch `=== undefined` / `!== undefined` checks to `== null` / `!= null` for consistency with the project's nullish-equality style. No behavior change.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.0.4

## 1.0.6

### Patch Changes

- [#1126](https://github.com/ngrok/mantle/pull/1126) [`545a09d`](https://github.com/ngrok/mantle/commit/545a09d77c0503f7dfdffe5eb1cde69d59aa65f4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump oxc-parser from 0.124.0 to 0.125.0

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.0.4

## 1.0.5

### Patch Changes

- [#1141](https://github.com/ngrok/mantle/pull/1141) [`f82feb8`](https://github.com/ngrok/mantle/commit/f82feb81f2da67d332962cd16e138bd0de9ae45b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix several code fence metastring parsing bugs in `mantleCodeRehypePlugin`:
  - `mantleShowLineNumbers`, `mantleCollapsible`, and `mantleDisableCopy` are now stringified on HAST `<pre>` properties. Previously, boolean `false` values were dropped during HAST→JSX compilation, causing `showLineNumbers=false` fence meta to be silently ignored (the rendered `<pre>` ended up with `data-mantle-line-numbers="true"` and no left padding).
  - `collapsible=true`, `collapsible=false`, and `collapsible="true"` in fence meta are no longer silently dropped. The `collapsible` key now accepts the same bare-flag, key-value, and quoted-value forms as `disableCopy`.
  - When a key appears multiple times in fence meta (e.g. `title="first" title="second"`), `getMetaValue` now returns the last value, matching `parseMetastring` semantics. Previously it returned the first.
  - `tokenizeMetastring` now splits on tabs, newlines, and carriage returns in addition to spaces. Previously only literal spaces were treated as token separators, so meta like `title="Foo"\tcollapsible` was lexed as a single token.

- Updated dependencies []:
  - @ngrok/mantle-server-syntax-highlighter@1.0.4

## 1.0.4

### Patch Changes

- Updated dependencies [[`0c20cf7`](https://github.com/ngrok/mantle/commit/0c20cf736429dd6e0085d4f38affce86f7de8ee9)]:
  - @ngrok/mantle@0.68.3
  - @ngrok/mantle-server-syntax-highlighter@1.0.4

## 1.0.3

### Patch Changes

- [#1116](https://github.com/ngrok/mantle/pull/1116) [`5b0be5a`](https://github.com/ngrok/mantle/commit/5b0be5a7ffb8372984477da21cbb85b139d04e3f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - no-op patch to verify publish CI

- Updated dependencies [[`ea340f6`](https://github.com/ngrok/mantle/commit/ea340f6307f3f0f229395783c0c21f7a35363688), [`5b0be5a`](https://github.com/ngrok/mantle/commit/5b0be5a7ffb8372984477da21cbb85b139d04e3f)]:
  - @ngrok/mantle-server-syntax-highlighter@1.0.3
  - @ngrok/mantle@0.68.2

## 1.0.2

### Patch Changes

- [#1112](https://github.com/ngrok/mantle/pull/1112) [`ad24f11`](https://github.com/ngrok/mantle/commit/ad24f11155af28d4b3141c1fb77416577bc75ed2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add README documentation for npm packages, switch to ES2025 preset

- Updated dependencies [[`d46e3b3`](https://github.com/ngrok/mantle/commit/d46e3b3fbdcdf561db1d90e89afc8cca8e374be3), [`ad24f11`](https://github.com/ngrok/mantle/commit/ad24f11155af28d4b3141c1fb77416577bc75ed2)]:
  - @ngrok/mantle@0.68.1
  - @ngrok/mantle-server-syntax-highlighter@1.0.2

## 1.0.1

### Patch Changes

- [#1099](https://github.com/ngrok/mantle/pull/1099) [`4a81875`](https://github.com/ngrok/mantle/commit/4a81875621f00eb46887b2b83ab5e6021465d7d4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump dependencies: oxc-parser to 0.123.0, update vite peer dependency to ^8

- [#1082](https://github.com/ngrok/mantle/pull/1082) [`383d538`](https://github.com/ngrok/mantle/commit/383d53821a264e59c4532f45e07818f541bfb686) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- Updated dependencies [[`4a81875`](https://github.com/ngrok/mantle/commit/4a81875621f00eb46887b2b83ab5e6021465d7d4), [`383d538`](https://github.com/ngrok/mantle/commit/383d53821a264e59c4532f45e07818f541bfb686), [`ab6da43`](https://github.com/ngrok/mantle/commit/ab6da43e32e3e2e2dadf29aa8d99fcb2738569f4), [`2be1db1`](https://github.com/ngrok/mantle/commit/2be1db1ffb23bb5719181f73090ef28d7e19a50f), [`41ce842`](https://github.com/ngrok/mantle/commit/41ce842787bcfb6386d94cba4e5e495a298c5a22)]:
  - @ngrok/mantle@0.68.0
  - @ngrok/mantle-server-syntax-highlighter@2.0.0

## 1.0.0

### Minor Changes

- [#1018](https://github.com/ngrok/mantle/pull/1018) [`f27c01f`](https://github.com/ngrok/mantle/commit/f27c01fc3291344380f32018d65cd6d21381fcaa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: replace PrismJS with Shiki for build-time syntax highlighting, removing Shiki/Prism from the browser bundle

### Patch Changes

- Updated dependencies [[`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`f27c01f`](https://github.com/ngrok/mantle/commit/f27c01fc3291344380f32018d65cd6d21381fcaa), [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`54743f1`](https://github.com/ngrok/mantle/commit/54743f1deee01709952fcf5222e0ea205c282e5d)]:
  - @ngrok/mantle@0.67.0
  - @ngrok/mantle-server-syntax-highlighter@1.0.0

## 0.1.5

### Patch Changes

- [#1061](https://github.com/ngrok/mantle/pull/1061) [`1b0e722`](https://github.com/ngrok/mantle/commit/1b0e7227c79396b48d4845b0ed5b534085aa91f7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `vite` peer dependency to `>=7.3.1`.

- Updated dependencies [[`1b0e722`](https://github.com/ngrok/mantle/commit/1b0e7227c79396b48d4845b0ed5b534085aa91f7)]:
  - @ngrok/mantle@0.66.13

## 0.1.4

### Patch Changes

- [#1044](https://github.com/ngrok/mantle/pull/1044) [`723bce4`](https://github.com/ngrok/mantle/commit/723bce46be2929ee326e6df0ed697a9632747852) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `mantleTwSourcePlugin` correctness for code-split mantle builds:
  - `@source` directives now emit two patterns per component — an exact entry stub (`button.js`) and a hashed-chunk glob (`button-*.js`) — so Tailwind scans both the named re-export file and the code-split chunk that actually contains class strings. A single `button*.js` glob was intentionally avoided because it would also match prefix-sharing names like `button` matching `button-group`.
  - Added `resolveId` hook for module-graph-aware component tracking: catches mantle imports from workspace packages outside `include` and transitive mantle-internal imports that the directory scan missed.
  - Added `closeBundle` hook that writes the precise set (directory scan ∪ `resolveId` intercepts ∪ allowlist) after a production build. SSR builds are skipped so only the client build's complete component set is written — the server build resolves fewer components and must not overwrite it.
  - Added `allowlist` option to explicitly include components regardless of scanner detection. Accepts PascalCase (`"CommandDialog"`) or kebab-case (`"command-dialog"`).

## 0.1.3

### Patch Changes

- [#1042](https://github.com/ngrok/mantle/pull/1042) [`8a46bc2`](https://github.com/ngrok/mantle/commit/8a46bc2908188e5e381fb639372278b2a9cafff4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle-vite-plugins): exclude `.css?url` imports from `@source` injection

  Vite query suffixes like `?url` on CSS imports (e.g. `@ngrok/mantle/mantle-dark.css?url`) were not being filtered out, causing spurious `@source` directives like `@source "../node_modules/@ngrok/mantle/dist/mantle-dark.css?url.js"` to appear in the generated CSS block. The fix strips the query suffix before checking the file extension.

## 0.1.2

### Patch Changes

- [#1040](https://github.com/ngrok/mantle/pull/1040) [`82f1cd9`](https://github.com/ngrok/mantle/commit/82f1cd9c67b14e33d06c97028b2e38555e10ced8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename `mantleSourcePlugin` → `mantleTwSourcePlugin` (and `MantleSourcePluginOptions` → `MantleTwSourcePluginOptions`) to clarify that this plugin is strictly for generating Tailwind `@source` directives for mantle component imports; default `include` to `["app"]` instead of `["src"]`; fix pnpm workspaces generating content-addressed `.pnpm/` paths in `@source` directives by resolving `@ngrok/mantle` via the `node_modules` symlink rather than `require.resolve`

## 0.1.1

### Patch Changes

- [#1036](https://github.com/ngrok/mantle/pull/1036) [`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `@ngrok/mantle-vite-plugins` package and `source-all.css`, optimize `mantle.css`

  **New: `@ngrok/mantle-vite-plugins`**

  A new package that exports `mantleSourcePlugin` — a Vite plugin that writes targeted Tailwind `@source` directives into your global CSS file for only the `@ngrok/mantle` components your app actually imports. Scans `.ts`, `.tsx`, `.js`, `.jsx`, `.mdx`, and `.md` files. Uses a disk-write approach (required because `@tailwindcss/vite` reads CSS from disk at startup before Vite's transform pipeline runs).

  **New: `@ngrok/mantle/source-all.css`**

  A zero-configuration alternative to `mantleSourcePlugin`. Import it alongside `mantle.css` to tell Tailwind to scan all mantle component dist files:

  ```css
  @import "@ngrok/mantle/mantle.css";
  @import "@ngrok/mantle/source-all.css";
  ```

  Use this for apps that import most or all mantle components. Use `mantleSourcePlugin` for apps that import a subset and want the smallest possible CSS output.

  **`mantle.css` optimizations**
  - Removed `@source "../dist"` — source scanning is now opt-in via `source-all.css` or `mantleSourcePlugin`
  - Deduplicated `--color-gray-*` in light/dark themes using `var(--color-neutral-*)` aliases
  - Removed 21 light-theme color overrides (`neutral-50`–`neutral-900`, all `red-*` shades) that were identical to Tailwind v4 defaults
  - Moved ~60 semantic tokens (`--background-color-base`, etc.) from `@theme {}` to `@theme inline {}` to stop generating unused utility classes like `bg-background-color-base`

- Updated dependencies [[`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1), [`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1), [`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1)]:
  - @ngrok/mantle@0.66.7
