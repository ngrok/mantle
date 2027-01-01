# @ngrok/mantle-server-syntax-highlighter

## 1.2.5

### Patch Changes

- [#2201](https://github.com/ngrok/mantle/pull/2201) [`1c4e678`](https://github.com/ngrok/mantle/commit/1c4e678df496e9bf5415c000ec40013ddf7ba7ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update Shiki from 4.6.1 to 4.8.3 and `@babel/parser` from 8.1.8 to 8.1.9.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `highlightWithMantleShiki` and `createMantleServerSyntaxHighlighter` now load a Shiki grammar the first time a language is highlighted, not all 19 at start. In Node 26, the first highlight of a `tsx` block went from about 320 ms to 235 ms, and the heap it keeps from 17.7 MB to 7.4 MB. `getMantleShikiHighlighter()` still returns the shared highlighter with every grammar loaded.

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

## 1.2.4

### Patch Changes

- [#2169](https://github.com/ngrok/mantle/pull/2169) [`7ecf20c`](https://github.com/ngrok/mantle/commit/7ecf20c2ad65b6a89e6795ff7bf4fb3fefcb6ef8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@babel/parser` to 8.1.8.

## 1.2.3

### Patch Changes

- [#2151](https://github.com/ngrok/mantle/pull/2151) [`17a30d0`](https://github.com/ngrok/mantle/commit/17a30d09cb603f2e27124512da94717018c203a1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@babel/parser` to 8.1.7.

## 1.2.2

### Patch Changes

- [#2120](https://github.com/ngrok/mantle/pull/2120) [`65558af`](https://github.com/ngrok/mantle/commit/65558af49e40583e56aaddaf3b5f0bba94f15bad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `shiki` to 4.6.1 and `@babel/parser` to 8.1.5.

- [#2127](https://github.com/ngrok/mantle/pull/2127) [`2a3c756`](https://github.com/ngrok/mantle/commit/2a3c756b0778232814e2c31760f071c24db27457) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@babel/parser` to 8.1.6.

- [#2048](https://github.com/ngrok/mantle/pull/2048) [`d541a15`](https://github.com/ngrok/mantle/commit/d541a1541979765c1dec6b6fd1843537a6f0318c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Parse JS, TS, JSX, and TSX for code folding with `@babel/parser` in place of `oxc-parser`, so a Node server build bundles the package with no bundler config.

  `oxc-parser` loads a native `.node` binding or a WebAssembly fallback at run time. Next.js with Turbopack failed the build on them, so an app had to list the package in `serverExternalPackages`. A build that bundles each dependency, such as `@ngrok/app-server` with React Router or a React Router RSC build with `noExternal`, built without an error, but its server could not load the binding and silently rendered JSX and TSX code blocks with no folds. `@babel/parser` is plain JavaScript, so each of these builds now works and folds, and you can remove the `serverExternalPackages` entry.

  The highlighted HTML and the folds do not change for code that parses, including decorators, `accessor` fields, and `import defer` and `import source` statements. A few rare TypeScript forms do not parse in Babel and render with no folds: a decorator on a rest parameter, a decorator with type arguments and no call (`@dec<T>`), a decorator on `declare class`, and a computed string enum member (`["Ready"] = 1`). Code with a syntax error can fold differently, because Babel and `oxc-parser` recover from errors in different ways. When code ends in the middle of a construct, such as an unclosed object or comment, Babel cannot recover, and the code block renders with no folds.

## 1.2.1

### Patch Changes

- [#2032](https://github.com/ngrok/mantle/pull/2032) [`d7117d1`](https://github.com/ngrok/mantle/commit/d7117d1c73b10689706c060cc40f63013a1f0483) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update oxc-parser from 0.160.0 to 0.161.0.

## 1.2.0

### Minor Changes

- [#1909](https://github.com/ngrok/mantle/pull/1909) [`9e07185`](https://github.com/ngrok/mantle/commit/9e071850f31142c3b7e56294b05886be2814d1b3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The highlighter writes a short color class on each token, such as `tk` for a keyword, in place of an inline color style, and no element around a token in the foreground color. The classes come from `@ngrok/mantle`'s `mantle.css`, so the peer dependency on `@ngrok/mantle` is now `>=0.96.0`. Upgrade both packages together.

  Breaking: the returned `html` holds no line-number elements, so `showLineNumbers` and `lineNumberStart` no longer change the numbers in it. `mantle.css` draws the numbers when the `<pre>` has `data-mantle-line-numbers="true"`. Pass the result's `showLineNumbers` and `lineNumberStart` to `createMantleCodeBlockValue`, and `CodeBlock.Code` sets both. Migration guide: https://mantle.ngrok.com/migrations/0033-compact-code-markup-migration

### Patch Changes

- [#1948](https://github.com/ngrok/mantle/pull/1948) [`8ea6423`](https://github.com/ngrok/mantle/commit/8ea642396919f2f6e0ac3d3bfb3b2b4129a69bf0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The highlight cache also holds at most 32 MB of code and highlighted HTML (`mantleHighlightCacheMaxBytes`), not only 1,000 entries. One result larger than 32 MB alone stays until the next highlight. 200 results of a 300-line block held 41 MB of server heap, and now hold 27–28 MB; at 1,000 such results, the old bound allowed about 200 MB.

- [#1802](https://github.com/ngrok/mantle/pull/1802) [`081bca2`](https://github.com/ngrok/mantle/commit/081bca231b893db48b2e150344e2b6bcac8e7866) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Read the mantle theme from `@ngrok/mantle` so that server and browser highlighting use the same token colors. The output does not change.

## 1.1.24

### Patch Changes

- [#1863](https://github.com/ngrok/mantle/pull/1863) [`745cdce`](https://github.com/ngrok/mantle/commit/745cdce10a7d7f75b1676eca582522f58a3df6c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies within the 6h minimum release age.

## 1.1.23

### Patch Changes

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` and `dist/llms.txt` now name the hosted MCP server, `https://mantle.ngrok.com/mcp`, in `endpoints.mcp`. `dist/llms.txt` now tells agents to read the type declarations that `package.json#exports` names, because some subpaths do not ship a `.d.ts` file with the same name.

  `agent.json` now reads a JSDoc that has a `//` comment between it and its declaration, so `useCallbackRef` has its summary and example.

  The npm pages of all three packages now link to the package directory in the repository, and list keywords for search.

- [#1706](https://github.com/ngrok/mantle/pull/1706) [`3034130`](https://github.com/ngrok/mantle/commit/3034130fd4058ce1d909bdcbe46bd4748edf183a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies within the 6h minimum release age.

- [#1701](https://github.com/ngrok/mantle/pull/1701) [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The JSDoc in the built types and the package READMEs no longer use em-dash asides: each one is now a parenthetical, a colon, or a separate sentence. Editor hover text and `llms.txt` now read the same as the docs pages.

  The screen-reader caption on a chart's data table now reads `Visitors by month: chart data.` instead of `Visitors by month — chart data.` An accessible-name query in a test that matches the old caption needs the new text.

## 1.1.22

### Patch Changes

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `oxc-parser` from 0.156.0 to 0.157.0, `parse5` from 8.0.1 to 8.1.0, and `shiki` from 4.5.0 to 4.6.0.

- [#1685](https://github.com/ngrok/mantle/pull/1685) [`95ac12a`](https://github.com/ngrok/mantle/commit/95ac12aef39a33076644f50e7b5e8471cdd5b7d9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `oxc-parser` from 0.157.0 to 0.158.0 and `parse5` from 8.1.0 to 8.1.1. Build with pnpm 12.19.0, Node 26.13.1, and `tsdown` 0.23.7.

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Build with pnpm 12.17.0 and typecheck with `tsrs` 0.21.0. The published code does not change.

## 1.1.21

### Patch Changes

- [#1652](https://github.com/ngrok/mantle/pull/1652) [`a6a8581`](https://github.com/ngrok/mantle/commit/a6a85814d6be91e323e7f071596805c5a71a3d63) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.0.0`. Node 26 is the active LTS release.

## 1.1.20

### Patch Changes

- [#1630](https://github.com/ngrok/mantle/pull/1630) [`061c62a`](https://github.com/ngrok/mantle/commit/061c62a75facb5782a9d0eaa2a6a355bd67b72dc) Thanks [@joelhans](https://github.com/joelhans)! - `dotenv` joins the supported code block languages. `mantleCode("dotenv")`, Markdown fences, and the server highlighter render `.env` files with Shiki's dotenv grammar, which ships in the existing `shiki` dependency. Before this change, a `dotenv` fence was not highlighted, and the rehype plugin left it as a plain `<pre>` without `CodeBlock` styles.

- [#1631](https://github.com/ngrok/mantle/pull/1631) [`b6cd8a6`](https://github.com/ngrok/mantle/commit/b6cd8a63db9854776456c644c1a072788c352ee3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `oxc-parser` from 0.155.0 to 0.156.0.

## 1.1.19

### Patch Changes

- [#1616](https://github.com/ngrok/mantle/pull/1616) [`a511d5e`](https://github.com/ngrok/mantle/commit/a511d5e1b7ac3cf20d5fd734e89dd94ae52e8942) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The source now passes the stricter lint rules that the ngrok frontend repo uses. Helpers with four or more parameters take one options object. Behavior does not change.

## 1.1.18

### Patch Changes

- [#1580](https://github.com/ngrok/mantle/pull/1580) [`49e26df`](https://github.com/ngrok/mantle/commit/49e26df00af0f5f0b730269b8ba7d4ab70a2a866) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` from 0.154.0 to 0.155.0.

- [#1576](https://github.com/ngrok/mantle/pull/1576) [`a3546a4`](https://github.com/ngrok/mantle/commit/a3546a4e2013625a23e79a087ed0b3edde441b03) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove unsafe type casts from the fold-range parsers and the LRU cache. Behavior is the same; a cached `undefined` value still reads as a hit.

## 1.1.17

### Patch Changes

- [#1546](https://github.com/ngrok/mantle/pull/1546) [`e42a878`](https://github.com/ngrok/mantle/commit/e42a878f34a353445237234209e49722c3d6fca3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` from 0.152.0 to 0.154.0. No API change.

## 1.1.16

### Patch Changes

- [#1540](https://github.com/ngrok/mantle/pull/1540) [`9016164`](https://github.com/ngrok/mantle/commit/9016164c88666a139ed9a806cfeccfba4804b7a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `shiki` from 4.4.3 to 4.5.0 and `oxc-parser` from 0.150.0 to 0.152.0. No API change.

## 1.1.15

### Patch Changes

- [#1508](https://github.com/ngrok/mantle/pull/1508) [`fc71cca`](https://github.com/ngrok/mantle/commit/fc71cca330e3aae43efb3773a568a59e3025ef62) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump runtime dependencies: `oxc-parser` to 0.150.0.

  `oxc-parser` computes the fold ranges for JS, TS, JSX, and TSX code blocks. Version 0.150.0 rejects more invalid syntax, such as `accessor` modifiers on methods, `readonly` on constructors, and return types on constructor overloads. A code block that already compiles with TypeScript folds the same way as before.

## 1.1.14

### Patch Changes

- [#1473](https://github.com/ngrok/mantle/pull/1473) [`fc58b80`](https://github.com/ngrok/mantle/commit/fc58b802e2960994c8836b9140d003a0bbf5e5f9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump build and runtime dependencies: `tsdown` and `@tsdown/css` to 0.23.0, and `oxc-parser` to 0.149.0.

  `tsdown` builds all three packages, so every published bundle and `.d.ts` file now comes from the new bundler. The public API does not change.

  `oxc-parser` is a runtime dependency of `@ngrok/mantle-vite-plugins` and `@ngrok/mantle-server-syntax-highlighter`, so an install of either package resolves the new version.

## 1.1.13

### Patch Changes

- [#1459](https://github.com/ngrok/mantle/pull/1459) [`edbca2c`](https://github.com/ngrok/mantle/commit/edbca2c9e91edf0f1232f59670a63494e8bdd89c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `oxc-parser` to 0.147.0.

## 1.1.12

### Patch Changes

- [#1427](https://github.com/ngrok/mantle/pull/1427) [`00c346c`](https://github.com/ngrok/mantle/commit/00c346c0425be34b5aa01795a64faf09cec0a354) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `shiki` to 4.4.3 and `oxc-parser` to 0.146.0.

  Shiki 4.4.3 updates its bundled grammars, so the tokens and colors in highlighted output can shift for some languages.

## 1.1.11

### Patch Changes

- [#1425](https://github.com/ngrok/mantle/pull/1425) [`25ed46c`](https://github.com/ngrok/mantle/commit/25ed46c5c85807967f26df8f3e0cfbed626991df) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `terraform` and `tf` join the supported code block languages. `mantleCode("terraform")`, Markdown fences, and the server highlighter render HCL with Shiki's Terraform grammar, which ships in the existing `shiki` dependency.

  Terraform blocks fold as bracket pairs — `resource "type" "name" { … }`, object values, and multi-line lists all get gutter toggles. Indentation normalizes to spaces, which matches `terraform fmt`.

## 1.1.10

### Patch Changes

- [#1395](https://github.com/ngrok/mantle/pull/1395) [`f5a47f4`](https://github.com/ngrok/mantle/commit/f5a47f4cb2059b8a3dd6e8e22c57a2f203b2b754) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `shiki` runtime dependency from 4.3.1 to 4.4.1.

  Shiki 4.4.0 updates its bundled grammars and themes, so the tokens and colors in highlighted output can
  shift for some languages. It also fixes language detection, so a document's frontmatter segments now read
  as YAML. Shiki 4.4.1 updates Shiki's own dependencies and changes no API.

## 1.1.9

### Patch Changes

- [#1371](https://github.com/ngrok/mantle/pull/1371) [`0d9bf76`](https://github.com/ngrok/mantle/commit/0d9bf76e077d6b0707db1dc1d1487d3c20a2cfec) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `oxc-parser` runtime dependency to `0.142.0`.

## 1.1.8

### Patch Changes

- [#1345](https://github.com/ngrok/mantle/pull/1345) [`685e5f5`](https://github.com/ngrok/mantle/commit/685e5f50770f68669bf4a39b0d883bc9e7e603fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `oxc-parser` runtime dependency to 0.141.0.

## 1.1.7

### Patch Changes

- [#1288](https://github.com/ngrok/mantle/pull/1288) [`9d988f2`](https://github.com/ngrok/mantle/commit/9d988f203ddd4a7a433871478adfa1fd4e21af34) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `shiki` to 4.3.1 and `oxc-parser` to 0.139.0.

## 1.1.6

### Patch Changes

- [#1306](https://github.com/ngrok/mantle/pull/1306) [`2e589b4`](https://github.com/ngrok/mantle/commit/2e589b4220910d01a2406e3a4a40d97247e3b0f3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: publish a lean package.json — prune custom export conditions and slim the manifest

  The `@ngrok/src-live-types` custom export condition only exists so workspace apps can resolve live source files during local development, but it was shipping in the published `package.json#exports` and pointing npm consumers at `./src/...` paths that are excluded from the tarball. A new `prepack`/`postpack` lifecycle pair now rewrites the manifest while the tarball is created and restores the pristine `package.json` afterwards:

  - strips all custom (`@`-namespaced) export conditions
  - collapses `{ types, import }` export entries to plain string targets (TypeScript resolves the sibling `.d.ts` automatically)
  - drops `import` conditions that duplicate `default` (the CSS entries)
  - removes `devDependencies` and `scripts`, which consumers never install or run

  Published packages now expose only standard conditions pointing at `dist`, and each release permanently adds roughly half as much metadata to the npm packument.

## 1.1.5

### Patch Changes

- [#1262](https://github.com/ngrok/mantle/pull/1262) [`9fb7022`](https://github.com/ngrok/mantle/commit/9fb7022ab10e8cad05bd656bd1a518c4d1e1f7b4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` to `0.137.0`.

## 1.1.4

### Patch Changes

- [#1241](https://github.com/ngrok/mantle/pull/1241) [`f7be346`](https://github.com/ngrok/mantle/commit/f7be3464e3d823d8d8e8c1c96ba15b615871ddb7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update the `oxc-parser` dependency to `0.136.0` (from `0.135.0`).

## 1.1.3

### Patch Changes

- [#1223](https://github.com/ngrok/mantle/pull/1223) [`6dc792c`](https://github.com/ngrok/mantle/commit/6dc792c0f2f91f4f2b34f5ef5ccc4f5a06b2c1b5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `shiki` to 4.2.0.

## 1.1.2

### Patch Changes

- [#1207](https://github.com/ngrok/mantle/pull/1207) [`b9fadca`](https://github.com/ngrok/mantle/commit/b9fadca2c3e8ba923ece71578af197aca4220162) Thanks [@dependabot](https://github.com/apps/dependabot)! - Lint cleanup round. No behavior changes.

  Replaced the forbidden inline `typeof import("oxc-parser")` annotations with a type-only namespace import (`import type * as OxcParserModule from "oxc-parser"; type OxcParser = typeof OxcParserModule;`). The lazy `createRequire` loading path is unaffected — `import type * as` is fully erased at compile time.

## 1.1.1

### Patch Changes

- [#1197](https://github.com/ngrok/mantle/pull/1197) [`c30e470`](https://github.com/ngrok/mantle/commit/c30e4707bb8d12ae80e59c8f89e87920a2d0d478) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `oxc-parser` to `0.130.0`.

## 1.1.0

### Minor Changes

- [#1174](https://github.com/ngrok/mantle/pull/1174) [`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Extend code-block folding toward VS Code parity by switching the JS/TS/JSX/TSX, HTML, XML, and CSS strategies to AST / parser-quality matchers, and adding keyword-pair folding for Bash / Shell / Ruby. The runtime click handler is unchanged — all heavier work runs server- or build-side inside `@ngrok/mantle-server-syntax-highlighter`.

  What now folds (per language):
  - **JS / TS / JSX / TSX** (`oxc-parser`) — block statements, object/array literals, class/interface/type-literal/enum bodies, switch statements, multi-line template literals (including tagged), JSX elements (`<Foo>…</Foo>`), JSX fragments (`<>…</>`), member-expression element names (`<obj.Foo>`), and multi-line self-closing opening tags / attribute lists. Single-line self-closing JSX tags still don't get a toggle.
  - **HTML / XML** (`parse5` with `sourceCodeLocationInfo`) — multi-line elements (`<div>…</div>`), nested element folds, multi-line opening tags (the attribute list collapses into the tag name), and full HTML documents with explicit `<html>`/`<head>`/`<body>`. XML routes through parse5's SVG fragment context for foreign-content (XML-like) tokenizer rules so `<empty/>` is correctly self-closing.
  - **CSS** — single-pass CSS-aware brace matcher (skips `/* … */` comments, `"…"` and `'…'` strings, and backslash escapes) replacing the previous token-based bracket walk.
  - **Bash / Shell** — keyword pairs from VS Code's `shellscript` grammar: `if … fi`, `case … esac`, `for|while|until|select … do … done`, brace-form function bodies. Folds the leading-`}` brace-group close while ignoring `${VAR}` parameter expansions (which never lead a line).
  - **Ruby** — combines the bracket pass with keyword pairs from VS Code's `ruby` grammar: `def`, `class`, `module`, `begin`, `if`, `unless`, `while`, `until`, `for`, `case`, and `do |args|` blocks, all closing on `end`. Mid-block keywords (`else`, `rescue`, `when`) deliberately don't pop, so `begin … rescue … end` is a single fold.

  New exports on `@ngrok/mantle-server-syntax-highlighter`:
  - `computeServerFoldRanges({ code, language, tokens })` — main dispatcher, called by `highlightWithMantleShiki`.
  - `serverFoldStrategyFor(language)` / `serverFoldNeedsTokens(strategy)` — let callers control whether to capture Shiki's `includeExplanation: 'scopeName'` tokens.
  - `computeJsxFoldRanges`, `computeHtmlFoldRanges`, `computeCssFoldRanges`, `computeKeywordFoldRanges` — per-strategy computers, individually testable.

  `@ngrok/mantle/highlight-utils` and `@ngrok/mantle/code-block` now also re-export `finalizeFoldRanges` so consumers building custom strategies can reuse the dedup pass.

  Skipping `includeExplanation` on the AST and raw-source paths (JS/TS/HTML/CSS/JSON) keeps the highlight pipeline cheaper than the previous token-only approach for those languages.

- [#1174](https://github.com/ngrok/mantle/pull/1174) [`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Extend fold gutters to every supported language, not just JSON. Each language uses the folding model that fits its grammar:
  - **AST-based** (`javascript`, `typescript`, `jsx`, `tsx`) — `oxc-parser` emits folds for blocks, object/array literals, JSX elements/fragments, multi-line template literals, and TypeScript-only bodies.
  - **Raw-source** (`json`, `css`) — single-pass matchers fold braces/brackets while skipping strings, comments, and escapes without requiring Shiki scope explanations.
  - **Bracket-paired** (`go`, `java`, `csharp`, `rust`) — multi-line `{ … }` and `[ … ]` ranges fold via TextMate-scope-aware token walking.
  - **Indentation-based** (`python`, `yaml`) — blocks are detected by leading whitespace; the opener (e.g. `def`, `class`, a YAML key) stays visible and child lines collapse.
  - **AST-based** (`html`, `xml`) — `parse5` source locations fold multi-line elements and opening tags while honoring self-closing XML tags and HTML void elements.
  - **Keyword-paired** (`bash`, `shell`, `sh`) — shell blocks fold from VS Code-style keyword pairs (`if … fi`, `case … esac`, `do … done`) plus brace-form function bodies.
  - **Bracket + keyword** (`ruby`) — Ruby combines brace/array folds with keyword blocks such as `def`, `class`, `module`, `begin`, `do`, `if`, and `case`, all closing on `end`.
  - **No folding** (plain text) — text-like languages have no block model to fold.

  New helper exports from `@ngrok/mantle/code-block` and `@ngrok/mantle/highlight-utils`:
  - `computeFoldRanges({ language, tokens })` — generic fold-range computer that dispatches to the right strategy. Consumes Shiki tokens with `includeExplanation: 'scopeName'`.
  - `foldStrategyFor(language)` — returns `'bracket' | 'indentation' | 'tag' | 'none'` for a supported language.
  - Types: `ComputeFoldRangesInput`, `FoldStrategy`, `FoldLine`, `FoldToken`, `FoldExplanation`, `FoldScope`.

  `computeFoldRanges` is a low-level token helper for custom integrations; the Vite plugin, MDX code fences, and server highlighter use the richer `@ngrok/mantle-server-syntax-highlighter` dispatcher for AST, raw-source, and keyword folding.

  The existing `computeJsonFoldRanges` continues to work for callers that already use it on raw JSON source.

  Also fixes a latent bug where toggling `CodeBlock.ExpanderButton` would replace the highlighted `<code>`'s child DOM (because `dangerouslySetInnerHTML` received a fresh `{ __html }` object on every parent re-render). The replacement was invisible for plain code blocks but silently broke fold toggles, since the runtime's per-`<code>` geometry cache then pointed at detached line elements. The prop is now memoized so child DOM identity survives unrelated re-renders, and the fold runtime additionally validates that cached lines are still connected before reusing them.

### Patch Changes

- [#1174](https://github.com/ngrok/mantle/pull/1174) [`51a0864`](https://github.com/ngrok/mantle/commit/51a086436804f6c4f576b9021e0e3ab7699e8907) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add VS Code-style fold gutters to JSON code blocks. Every multi-line `{ … }` or `[ … ]` now renders a semantic `<button>` toggle in the gutter; clicking (or focusing and pressing `Enter` / `Space`) hides the inner content while keeping the opener and closer lines visible, with a `⋯` placeholder marking the collapsed region.
  - Fold ranges are computed at build time, so there is zero highlighting cost in the browser.
  - All toggle interaction runs through a single delegated click handler per `<pre>` — no per-line listeners and no React re-renders. This keeps fold/unfold cheap even on JSON blobs with thousands of lines.
  - New helper exports from `@ngrok/mantle/code-block` and `@ngrok/mantle/highlight-utils`: `computeJsonFoldRanges(code)` and the `FoldableRange` type.
  - `decorateHighlightedHtml` accepts a new optional `foldableRanges` input. When omitted, the decorator behaves exactly as before — no fold gutter is rendered.
  - Server-highlighted code blocks can provide fold ranges for every supported language with a folding strategy; raw JSON callers can continue using `computeJsonFoldRanges(code)` directly.

## 1.0.4

### Patch Changes

- [#1119](https://github.com/ngrok/mantle/pull/1119) [`0c20cf7`](https://github.com/ngrok/mantle/commit/0c20cf736429dd6e0085d4f38affce86f7de8ee9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Default `showLineNumbers` to `true` in `mantleCode()` and `highlightWithMantleShiki()` so code blocks show line numbers by default. Single-line shell snippets (`bash`, `sh`, `shell`) default to `false` since line numbers add noise to one-liners like install commands.

- Updated dependencies [[`0c20cf7`](https://github.com/ngrok/mantle/commit/0c20cf736429dd6e0085d4f38affce86f7de8ee9)]:
  - @ngrok/mantle@0.68.3

## 1.0.3

### Patch Changes

- [#1115](https://github.com/ngrok/mantle/pull/1115) [`ea340f6`](https://github.com/ngrok/mantle/commit/ea340f6307f3f0f229395783c0c21f7a35363688) Thanks [@dependabot](https://github.com/apps/dependabot)! - bump shiki from 4.0.1 to 4.0.2

- [#1116](https://github.com/ngrok/mantle/pull/1116) [`5b0be5a`](https://github.com/ngrok/mantle/commit/5b0be5a7ffb8372984477da21cbb85b139d04e3f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - no-op patch to verify publish CI

- Updated dependencies [[`5b0be5a`](https://github.com/ngrok/mantle/commit/5b0be5a7ffb8372984477da21cbb85b139d04e3f)]:
  - @ngrok/mantle@0.68.2

## 1.0.2

### Patch Changes

- [#1112](https://github.com/ngrok/mantle/pull/1112) [`ad24f11`](https://github.com/ngrok/mantle/commit/ad24f11155af28d4b3141c1fb77416577bc75ed2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add README documentation for npm packages, switch to ES2025 preset

- Updated dependencies [[`d46e3b3`](https://github.com/ngrok/mantle/commit/d46e3b3fbdcdf561db1d90e89afc8cca8e374be3), [`ad24f11`](https://github.com/ngrok/mantle/commit/ad24f11155af28d4b3141c1fb77416577bc75ed2)]:
  - @ngrok/mantle@0.68.1

## 1.0.1

### Patch Changes

- [#1106](https://github.com/ngrok/mantle/pull/1106) [`41ce842`](https://github.com/ngrok/mantle/commit/41ce842787bcfb6386d94cba4e5e495a298c5a22) Thanks [@forzalupo](https://github.com/forzalupo)! - Themed code block with granular syntax highlighting: richer Shiki token color palette, semantic background tokens (`bg-card`/`bg-base`), redesigned copy button using `IconButton`, and subtler tab trigger styling. Server highlighter adds fine-grained token scope mappings for types, variables, operators, attributes, properties, and escape characters.

- Updated dependencies [[`4a81875`](https://github.com/ngrok/mantle/commit/4a81875621f00eb46887b2b83ab5e6021465d7d4), [`383d538`](https://github.com/ngrok/mantle/commit/383d53821a264e59c4532f45e07818f541bfb686), [`ab6da43`](https://github.com/ngrok/mantle/commit/ab6da43e32e3e2e2dadf29aa8d99fcb2738569f4), [`2be1db1`](https://github.com/ngrok/mantle/commit/2be1db1ffb23bb5719181f73090ef28d7e19a50f), [`41ce842`](https://github.com/ngrok/mantle/commit/41ce842787bcfb6386d94cba4e5e495a298c5a22)]:
  - @ngrok/mantle@0.68.0

## 1.0.0

### Minor Changes

- [#1018](https://github.com/ngrok/mantle/pull/1018) [`f27c01f`](https://github.com/ngrok/mantle/commit/f27c01fc3291344380f32018d65cd6d21381fcaa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: replace PrismJS with Shiki for build-time syntax highlighting, removing Shiki/Prism from the browser bundle

### Patch Changes

- Updated dependencies [[`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`f27c01f`](https://github.com/ngrok/mantle/commit/f27c01fc3291344380f32018d65cd6d21381fcaa), [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131), [`54743f1`](https://github.com/ngrok/mantle/commit/54743f1deee01709952fcf5222e0ea205c282e5d)]:
  - @ngrok/mantle@0.67.0
