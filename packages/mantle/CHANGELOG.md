# @ngrok/mantle

## 0.105.0

### Minor Changes

- [#2181](https://github.com/ngrok/mantle/pull/2181) [`850e9e7`](https://github.com/ngrok/mantle/commit/850e9e70c7fc5224bbf8359b7f0cec7b7ad8672e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Audience` (`@ngrok/mantle/audience`). It writes one passage of an MDX page for one audience: `for="humans"` for people who read the HTML page, and `for="agents"` for agents that read the markdown version of the page, such as a `.md` URL, an `Accept: text/markdown` response, or `llms-full.txt`. Use a pair to give people a dashboard click path and agents the API call for the same step.

  Add `mantleAudienceRemarkPlugin` from `@ngrok/mantle-vite-plugins` to remove each block from the output it is not for at build time. Without the plugin, `Audience` renders `for="humans"` children and renders nothing for `for="agents"`, but the agent text ships in the page JavaScript.

  Docs: https://mantle.ngrok.com/components/primitives/audience

- [#2177](https://github.com/ngrok/mantle/pull/2177) [`44f7a2e`](https://github.com/ngrok/mantle/commit/44f7a2ead0793426c5f33985708474844ee6bc82) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ClampedText`, a new component at `@ngrok/mantle/clamped-text`. It shows the first few lines of long text, such as a rule expression or a description, with a trigger that opens the rest in place.

  - `ClampedText.Root` owns the open state. Pass `open` and `onOpenChange` to control it, or `defaultOpen` to start open. `onOpenChange` fires for the trigger, find in page, and focus. `lines` sets how many lines show while closed (`3` by default), through the `--clamped-text-lines` CSS variable.
  - `ClampedText.Text` holds the text. The whole text stays in the DOM, so copy and screen readers reach every line. Closed text carries `hidden="until-found"`, also in the server HTML, so a find-in-page match in a cut line opens the text, also before hydration. Keyboard focus that moves into a cut line opens it in every browser. A long token wraps at any character, so a narrow table cell never scrolls sideways.
  - `ClampedText.Trigger` opens and closes the text. It renders only while the text is cut or open, and CSS decides that in the server HTML, so the trigger never appears after hydration. With no children it reads "Show all" and "Show less", and keeps one width when the label swaps. Closing text that starts above the screen closes at once and scrolls the trigger back into view. Pass children and `asChild` for your own label or a mantle `Button`; the child keeps `aria-expanded` and `aria-controls`. Children can be a function of the state, `({ open }) => …`.

  The height eases open and closed where the browser supports `calc-size()`, and reduced motion opens it at once. The last line fades while text is cut below it. Each part takes `asChild` and carries a `data-slot`. The root sets `data-open` while open and `data-closing` while it closes, and `data-overflowing` in a browser without scroll-driven animations.

  In development only, React logs two warnings. A server with no DOM logs ``Invalid DOM property `HIDDEN` `` once for each process, because React 19.3 renders `hidden` only as a boolean, so the part writes `HIDDEN="until-found"`. A find before hydration makes React report one attribute mismatch. A production build logs neither.

  See https://mantle.ngrok.com/components/data-display/clamped-text.

- [#2178](https://github.com/ngrok/mantle/pull/2178) [`da5e053`](https://github.com/ngrok/mantle/commit/da5e0539c597458650c02d77786c58d149cdc3d2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `OverlayLink` (`@ngrok/mantle/overlay-link`), which makes a whole card or row open one real link and keeps the controls inside it working. Add `DataTable.RowAnchor` and `DataTable.RowButton`: pass one as the child of `DataTable.Row`, and it covers the row, so the row opens from the keyboard, shows its URL, and opens a new tab on a middle-click. A click on the padding of `DataTable.ActionCell` now clicks its one enabled control.

  **Breaking:** `DataTable.Row` no longer takes `onClick`, and no longer sets `data-clickable` or `cursor-pointer`. Run the codemod and follow the migration guide: https://mantle.ngrok.com/migrations/data-table-row-anchor-migration

- [#2193](https://github.com/ngrok/mantle/pull/2193) [`8adb8cf`](https://github.com/ngrok/mantle/commit/8adb8cf972c694160da7e09b9d0c104346811996) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox` and `MultiSelect` now filter their items as the user types. An item shows while each word of the typed text appears anywhere in its text or its new `keywords`, with no regard to case or accents. Items keep their order, and a group with no match hides. A list that reopens after a pick shows each item. Pass `filter` on the root for a custom match, or `shouldFilter={false}` to render only the items you want, such as the results of a server search. Add `Combobox.Empty`, and `MultiSelect.Empty` now shows by itself while no item shows. `Command`, `Combobox`, and `MultiSelect` share one filter.

  `Select`, `Combobox`, and `MultiSelect` now put their options in the server HTML, as a native `<select>` does. The closed list renders in place with `hidden`, so search engines and the first paint see each option, and a closed picker still holds no DOM listener or observer. The open list stays in the top layer.

  Add `SearchSelect`, a single select with a search input. The user types to filter the list, but only a listed item can become the value, so free text never submits. `SearchSelect.Clear` removes the pick, and `value=""` means no pick. A `Select.Item` with `value=""` now works as a "no selection" item that clears the pick.

  **Breaking:** a `Combobox.Root` or `MultiSelect.Root` that filters its own items needs `shouldFilter={false}`. Run the codemod and follow the migration guide: https://mantle.ngrok.com/migrations/picker-built-in-filter-migration

### Patch Changes

- [#2203](https://github.com/ngrok/mantle/pull/2203) [`8f41c41`](https://github.com/ngrok/mantle/commit/8f41c41332963814c3888f4e8c773d9c71b70868) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Button` docs: correct what `isLoading` does to an icon passed as a child. It hides the child icon with the label, and the spinner covers both. With the `icon` prop, the spinner replaces the icon and the label stays visible.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Button`: a button with no `icon` now shows its `isLoading` spinner over its hidden label, so the button keeps its width and the controls beside it stay still. The label stays the accessible name. Before, the spinner mounted beside the label and widened the button by the spinner and the gap.

- [#2194](https://github.com/ngrok/mantle/pull/2194) [`5f62a5c`](https://github.com/ngrok/mantle/commit/5f62a5c909a176ad6241ba1348e146cc66c07452) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix a `ChatOutline.Item` jump that `Chat.Viewport` undid. A press in the same frame as a follow scroll, such as a streamed chunk, now stays at the message. Before, the late scroll event of the follow started the follow again, and the next content change scrolled the view back to the end.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DropdownMenu.RadioItem`: each row now reserves the space of the check, as `DropdownMenu.CheckboxItem` does, so a new value does not change the width of the menu. In the docs example, the menu was 193 px wide with "Dark mode" checked and 205 px with "System preference" checked; it is now 205 px for each value.

- [#2177](https://github.com/ngrok/mantle/pull/2177) [`44f7a2e`](https://github.com/ngrok/mantle/commit/44f7a2ead0793426c5f33985708474844ee6bc82) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Accordion.Content`, `Sidebar.DisclosureList`, `DisclosureNav.Content`, and `Tabs.Content` with `hiddenUntilFound` now share one find-in-page reveal.

  - Closed content carries `hidden="until-found"` in the server HTML, so find in page and a fragment link reach it before hydration. `Accordion.Content` and `Sidebar.DisclosureList` no longer render `inert` on the server.
  - A match opens the content at its full size at once, before the browser scrolls to it, so the highlight paints in view. This now also holds in Tailwind's important mode.
  - A controlled root that keeps the content closed hides it again. A match before hydration opens the content when the page hydrates.
  - `Tabs.Content` no longer keeps a `MutationObserver` on each panel.

  In development only, React logs two warnings. A server with no DOM logs ``Invalid DOM property `HIDDEN` `` once for each process, because React 19.3 renders `hidden` only as a boolean, so these parts write `HIDDEN="until-found"`. A find before hydration makes React report one attribute mismatch. A production build logs neither, and a browser-side test logs neither.

- [#2201](https://github.com/ngrok/mantle/pull/2201) [`1c4e678`](https://github.com/ngrok/mantle/commit/1c4e678df496e9bf5415c000ec40013ddf7ba7ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@tanstack/react-table` from 9.3.1 to 9.3.8 and Shiki from 4.6.1 to 4.8.3. `@ngrok/mantle/data-table` re-exports TanStack Table, so its filter functions change: `greaterThanOrEqualTo`, `lessThan`, `between`, and `betweenInclusive` now treat `30` and `"30"` as equal, as `greaterThan` does. The range filters (`between`, `betweenInclusive`, `inNumberRange`, and `inDateRange`) now leave the range open for a filter value that is not an array. Before, a string split into characters and a number threw.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The hooks and behaviors no longer import component modules: the focus and tabbable helpers, the popup owner helpers, and `canUseDOM` moved to shared utilities. `@ngrok/mantle/browser-only` still exports `canUseDOM`. Bundle sizes are the same to within 20 bytes for each entry.

- [#2184](https://github.com/ngrok/mantle/pull/2184) [`c5d24f9`](https://github.com/ngrok/mantle/commit/c5d24f9006663e3867d8dbff4854e16527d7db46) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Trim the JSDoc in the published type declarations. A compound component shows its full composition tree once, on the namespace. Each part shows a short snippet of itself in its parent. Each public export keeps one short example, and the docs pages hold the variants. The `@do`, `@dont`, `@useWhen`, and `@siblings` guidance does not change, so the MCP `get` and `find` tools return the same guidance.

- [#2197](https://github.com/ngrok/mantle/pull/2197) [`fd54f22`](https://github.com/ngrok/mantle/commit/fd54f22763855879256644762337f27a7d310c66) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Type the values that were `any` inside the markdown parser, `cx`, the theme sync, and `Slot`. No exported type or behavior changes.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Markdown`: images now load with `referrerpolicy="no-referrer"`, so the host of an image in a model answer does not learn the page URL.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `markdownMath`: parse unclosed `\[`, `\(`, and `$` delimiters, and `$$` or `\[` blocks with text after the closer, in linear time, while the answer streams too. A 224 KB answer of `$$x$$y` lines took 9 s to parse with `createMarkdownParser` in Node 26 and now takes 31 ms. A backslash in math now escapes the character after it, as in the Markdown: `\\[4pt]` is a line break, not a `\[`, and `\\$` does not escape the `$`. While the answer streams, an open `\(` closes by the same rule.

- [#2200](https://github.com/ngrok/mantle/pull/2200) [`48f72e2`](https://github.com/ngrok/mantle/commit/48f72e23987f5ba15b5dfc267a8fadff255fa67f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Motion now follows the updated motion rules in a few more places:

  - `Tooltip`: a tooltip that opens with no delay, as the next one across a toolbar or one that opens on a keyboard focus, now shows at once. The first tooltip still fades and scales in. Motion on each tooltip in a row reads as lag.
  - `Button` and `IconButton`: the press feedback now eases on `ease-out-strong`, as the other parts do, and it does not animate under reduced motion.
  - `AlertCenter`: the banner and the list heights now ease on `ease-out-strong`, as `Accordion` does.
  - `OtpInput`: the slot highlight now changes color on the default curve.

- [#2186](https://github.com/ngrok/mantle/pull/2186) [`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.15.1`. Node 26.15.1 fixes CVE-2026-143945, a memory corruption bug in `JSON.parse()` that affects Node 26.0.0 to 26.15.0.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Slot`: transition only the colors and the shadow, not every property. A highlight move ran a transition of the slot's start border width, which laid out on each frame for 150 ms. The look is the same; the start border now shows at once.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select`, `Combobox`, `MultiSelect`, and `SearchSelect`: a pick now re-renders only the items whose selection changes, not each item of the list. An open or a close of a `Select` re-renders no item for its selection; only the item that takes the highlight renders. In a list of 500 items, measured as calls to each item's function child under happy-dom: a pick went from 500 item renders to 1 or 2, a `MultiSelect` toggle from 502 to 3, and a `Select` open from 501 to 1.

  A pick that a controlled root rejects now keeps the selected item's label in `Select.Value`. A named `Select` reports its change to a form after the options show the new value.

- [#2196](https://github.com/ngrok/mantle/pull/2196) [`466477f`](https://github.com/ngrok/mantle/commit/466477fb318c5a131d871c9ff494b093152d694e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the missing `@default` tags and prop descriptions to the JSDoc of component props, such as `@default false` on `asChild` and the defaults of the chart `Root`, axis, legend, and tooltip props. Your editor now shows them on hover. The docs site writes its props tables from these types, so the tables and the `.d.ts` files show the same descriptions and defaults. Types and runtime behavior do not change.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - 3D `ScatterPlot` (with `zKey`): a vertical finger drag now scrolls the page, and a pinch zooms it. A horizontal drag still turns the cube. Before, the plot took every touch gesture, so a plot as wide as the screen trapped the scroll.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slider`: a swipe across the slider now scrolls the page, as on a native range input. A horizontal slider lets a vertical swipe pan the page, and a vertical slider lets a horizontal one. A touch press on the track moves the value on a tap or on a move along the slider, not when the browser takes the touch for a scroll, and a scroll keeps the value. Pinch zoom works on the slider too.

  A swipe across the slider changes no value and moves no focus, and a canceled drag puts each value back as it was. In a `Drawer`, a drag on a vertical slider no longer closes the drawer: the drawer leaves a vertical drag to each element whose `touch-action` has no vertical pan.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs` and `SegmentedControl`: the indicator slides with a `translate` animation of its own, and animates its width and height only when they change. With the size in the same animation, the browser ran the slide on the main thread, where a heavy render of the new panel stalls it.

- [#2195](https://github.com/ngrok/mantle/pull/2195) [`f49b693`](https://github.com/ngrok/mantle/commit/f49b693e68e17c3d04bb3527770c8c4ee70c6365) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Buttons now set `touch-action: manipulation`, so a fast second tap, such as on a calendar's next month, presses again and does not zoom the page. The `Drawer` handle, header, and footer and a corner `Toast` now allow pinch zoom; a drag to dismiss works as before.
- Updated dependencies [[`7e062c2`](https://github.com/ngrok/mantle/commit/7e062c28dc3c8f74aad428e8705c06005130d52d)]:
  - @ngrok/mantle-icons@0.1.1

## 0.104.0

### Minor Changes

- [#2182](https://github.com/ngrok/mantle/pull/2182) [`b9bc607`](https://github.com/ngrok/mantle/commit/b9bc6072963f37322e7115cac3e8dffbb3bb683c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Root` `maxLength` now takes `1` to `8`, and `OtpInput.Slot` `index` takes `0` to `7`. Eight slots in two groups, with one separator, is the most that fits a card on a 320px screen, so a ninth slot is now a type error.

  - A literal in range, such as `maxLength={6}` or `index={3}`, compiles as before.
  - A `number` no longer compiles. Slots from `[0, 1, 2, 3].map(…)` need `as const` on the array: `([0, 1, 2, 3] as const).map(…)`. A `maxLength` from a constant needs a literal type: `const CODE_LENGTH = 8`, not `const CODE_LENGTH: number = 8`.

  Migration guide: https://mantle.ngrok.com/migrations/otp-input-slot-cap-migration

### Patch Changes

- [#2172](https://github.com/ngrok/mantle/pull/2172) [`020b273`](https://github.com/ngrok/mantle/commit/020b273d590e58c2f4491cf0666999db17cdde00) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Floating surfaces now grow out of their trigger:

  - `Combobox.Content` and `MultiSelect.Content` fade and scale in from their input, as `Select.Content`, `Popover.Content`, and `DropdownMenu.Content` do. Before, they appeared with no motion. Reduced motion keeps the fade and drops the scale.
  - Each float (`Tooltip`, `Popover`, `HoverCard`, `DropdownMenu` and its submenus, `Select`, `Combobox`, `MultiSelect`) scales from a point on the edge that faces its trigger. When the float flips to the other side, the point moves with it. When the float is shifted inside the window, or is narrower than its trigger, the point stays on the float's own edge, so the scale no longer reads as a slide.
  - The `Slider` value label scales from its thumb, also when it stops at an end of the track.

- [#2182](https://github.com/ngrok/mantle/pull/2182) [`b9bc607`](https://github.com/ngrok/mantle/commit/b9bc6072963f37322e7115cac3e8dffbb3bb683c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput` slots now shrink to fit their container. Each slot stays 40px square when the code fits, and in a narrow container it shrinks down to 24px wide and 32px tall. Eight slots in two groups, with one separator, now fit a `Card` on a 320px screen with no class on the parts. See [Width](https://mantle.ngrok.com/components/forms/otp-input#width).

  - Remove the classes that made the slots fit, such as `w-auto flex-1` on `OtpInput.Slot`, `flex-1` on `OtpInput.Group`, and `w-full` in `containerClassName`. They still work, but the slots then grow to fill the row, and each slot is as tall as it is wide. Add `h-10` to keep them 40px tall.
  - The box of `OtpInput.Root` has `max-width: 100%` and `min-width: 0`, and `OtpInput.Group` has `min-width: 0`, so a parent that sizes the code to its content, such as a centered flex column or a grid, no longer makes it overflow. In a grid, an element between the grid and `OtpInput.Root`, such as a `<form>`, needs `min-w-0` too.

- [#2176](https://github.com/ngrok/mantle/pull/2176) [`eef7236`](https://github.com/ngrok/mantle/commit/eef7236b6ab0d4a802c661e05a4351c1fedf5446) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput` now cleans each insertion the way it cleaned a transformed paste: typing, paste, drop, autofill, an IME commit, and a phone keyboard suggestion. It drops spaces, dashes, and characters that `pattern` rejects, then fills the slots from the active slot. Before, a keyboard suggestion of `BCDF-GHJK` filled eight slots with `BCDF-GHJ`. See [Pasted and suggested codes](https://mantle.ngrok.com/components/forms/otp-input#pasted-and-suggested-codes).

  - A paste with characters that `pattern` rejects keeps the allowed characters. Before, the input ignored the whole paste. A `pattern` for the whole code, such as `^[0-9]{6}$`, still accepts the code.
  - A typed space or dash changes nothing.
  - After hydration, the `<input>` has no `maxlength` attribute, because the browser cut an insertion to it before the separators dropped out. `OtpInput.Root` still limits the value to `maxLength`, and the server markup keeps the attribute for a page with no JavaScript.

- [#2175](https://github.com/ngrok/mantle/pull/2175) [`3276bd7`](https://github.com/ngrok/mantle/commit/3276bd7ec9284488a46d57e23cb826dd9fd65a5e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PromptInput.TextArea` now grows up to 12rem or 30% of the viewport height, the smaller one. Before, it grew to 12rem on any screen. On a short screen, such as a phone with its on-screen keyboard open under `interactive-widget=resizes-content`, a long draft pushed Send out of a short panel. The field now scrolls first, so Send stays in view.

- [#2174](https://github.com/ngrok/mantle/pull/2174) [`6c11a3d`](https://github.com/ngrok/mantle/commit/6c11a3d8f1d8b4e44d005583259ac38aaef2b7de) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `react-day-picker` from 10.0.2 to 10.0.3. In a `Calendar` with `broadcastCalendar`, End and Home now move focus to the ends of the focused week. Before, they could move focus to another week. One case stays open upstream: with `broadcastCalendar`, `fixedWeeks`, and hidden outside days, End on a day in the extra last row does not move focus, and the next arrow key can jump to the wrong day.

- [#2180](https://github.com/ngrok/mantle/pull/2180) [`ec1e890`](https://github.com/ngrok/mantle/commit/ec1e890e21350135ce3a3da33a3bade757dd94a8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The docs notes for `Input`, `TextArea`, `Select`, `Accordion`, `Separator`, and `Kbd` now say not to name a field with only a placeholder, not to build a show-and-hide toggle with `aria-expanded`, and not to render a raw `<hr>` or `<kbd>`. Each note names the `@ngrok/oxlint-plugin` rule that reports the mistake. `agent.json` and the mantle MCP `get` tool carry the notes.

## 0.103.0

### Minor Changes

- [#2167](https://github.com/ngrok/mantle/pull/2167) [`5c774e2`](https://github.com/ngrok/mantle/commit/5c774e2c7c6a3421309438f67ca39e4e092b729b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Input` and `InputCapture` now take only `type="text"`, `"email"`, `"url"`, and `"tel"`, and `InputType` is that union. Two new parts in `@ngrok/mantle/input` own the types that change how a field behaves:

  - `SearchInput`: a native `<input type="search">` with a leading magnifying glass icon. A clear button, `data-slot="search-input-clear"`, shows while the field has text, in each browser, with the muted look of the `PasswordInput` toggle. A click on it or Escape clears the value, keeps focus in the field, and `onChange` reports the empty value. The part hides the browser's own clear button. It sets `autoComplete="off"` and `passwordManagerIgnoreProps`. Children render after the `<input>`, such as a `FocusShortcut.Hint`. The chrome carries `data-slot="search-input input"`. See https://mantle.ngrok.com/components/forms/search-input.
  - `NumberInput`: a native `<input type="number">` whose `value` and `defaultValue` are a `number`, or `null` for an empty field. `onValueChange` gets the parsed value, or `null` when the field becomes empty or holds text that is not a number yet. The native `onChange` still fires. The chrome carries `data-slot="number-input input"`. See https://mantle.ngrok.com/components/forms/number-input.

  To migrate, replace `<Input type="search">` with `<SearchInput>`, `<Input type="number">` with `<NumberInput>`, and `<Input type="password">` with `<PasswordInput>`. Move each number field from a string to `number | null` with `onValueChange`. A codemod renames the search and number fields it can prove safe. Password fields and the number values need a review by hand. See https://mantle.ngrok.com/migrations/input-type-parts-migration.

### Patch Changes

- [#2164](https://github.com/ngrok/mantle/pull/2164) [`a120221`](https://github.com/ngrok/mantle/commit/a120221552bf5e9d55a69b538e9052145dc876ee) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Breadcrumb.List` no longer forces a layout on each re-render. Before, it read the trail's scroll width after every commit, so each re-render of a header with a breadcrumb laid out the whole page in the middle of the commit. Now observers pin the trail to its end, after the browser's own layout and before paint. In a test with a 1,000-row table under the header, 50 commits in one task took 734 ms before and 153 ms after in Chromium.

  The trail still starts at its end, keeps the reader's own scroll, and re-pins when a navigation changes the crumbs or the row resizes. It now also re-pins when a crumb's label or the list's `class` or `style` changes with no re-render of its own, when focus leaves a trail that changed while a crumb had focus, and when an `asChild` list gets a new element. An offset that a caller restores through `ref` before the first paint now wins over the first pin. See https://mantle.ngrok.com/components/navigation/breadcrumb.

- [#2165](https://github.com/ngrok/mantle/pull/2165) [`04c9c33`](https://github.com/ngrok/mantle/commit/04c9c330789db1dfc4f720be0f517cc0a938d1d7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A forwarded `type: undefined` no longer drops the default `type="button"` from a part's button. Before, a caller that spread props holding `type: undefined` into `Accordion.Trigger` removed the attribute, so the trigger became a submit button and a click on it inside a `<form>` submitted the form. The same fix applies to `CodeBlock.TabTrigger`, `Dialog.Trigger`, `Dialog.Close`, `DisclosureNav.Trigger`, `DisclosureNav.ListTrigger`, `DropdownMenu.Trigger`, `List.Item`, `Popover.Trigger`, `Popover.Close`, `Select.Trigger`, `Switch`, `Tabs.Trigger`, `HeadlessTabs.Trigger`, and `Tooltip.Trigger`, and to the parts built on them. An explicit `type`, such as `type="submit"`, still wins where the part accepts one.

  `Accordion.Trigger` and `List.Item` (without `asChild`) do not accept a `type`, and now keep `type="button"` in all cases. Before, an enclosing `asChild` slot, such as `<Tooltip.Trigger asChild type="submit">`, could turn them into submit buttons. To submit a form from one of them, call `form.requestSubmit()` in its `onClick`.

- [#2169](https://github.com/ngrok/mantle/pull/2169) [`7ecf20c`](https://github.com/ngrok/mantle/commit/7ecf20c2ad65b6a89e6795ff7bf4fb3fefcb6ef8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Chart axis and value labels now sit on the same baseline in the SVG backend as in the canvas backend, in each engine. Before, the SVG backend turned a canvas `textBaseline` such as `top` into an SVG `dominant-baseline` keyword, and the keywords do not name the same lines: SVG `text-before-edge` is the font's ascent, and canvas `top` is the em box. Firefox 162 draws an x-axis label 2px lower in SVG than on canvas. Now the SVG backend reads the offset from the canvas and draws each label on its alphabetic baseline. This applies to `LineChart`, `AreaChart`, and `BarChart`.

- [#2166](https://github.com/ngrok/mantle/pull/2166) [`29dce01`](https://github.com/ngrok/mantle/commit/29dce01441d563656971c599f10900e8ca716ef3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An interactive chart now renders its screen-reader data table in server HTML, so search engines, answer engines, and screen readers read the series and values before the scripts load. Before, server HTML held the chart box and a point count alone: the series parts registered in layout effects, which a server never runs, and the table mounted only on focus. Now the series parts, `BarChart.Level`, and `BarChart.EmptySlot` also register during the server render, and the table renders from the first paint. At hydration, the client keeps the server table, then mounts its own from the same data in the reader's locale and time zone. This applies to `LineChart`, `AreaChart`, `BarChart`, `ScatterPlot`, and `WorldMap`.

  A chart that mounts in the browser still mounts its table on focus. A chart inside a `List` keeps the focus gate on the server too, and static and decorative charts render no table, as before. See https://mantle.ngrok.com/components/charts/line-chart#accessibility.

- [#2168](https://github.com/ngrok/mantle/pull/2168) [`53ce86c`](https://github.com/ngrok/mantle/commit/53ce86c98cc04639804560091a348edecb5daa00) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Checkbox`, `Switch`, and `RadioGroup.Root` take an `intent` prop: `"accent"` (the default, and the look they had before) or `"neutral"`. The words match `Button`'s `intent`. Use `"neutral"` when the control sits in neutral chrome, such as a bulk-action bar or a selectable table row. It paints the checked state with the filled-neutral fill of a filled neutral `Button`, in the light and dark themes. The prop adds no JavaScript:

  - `Checkbox`: the checked and indeterminate box.
  - `Switch`: the track while the switch is on. The thumb turns dark on the light dark-theme track, so it stays visible.
  - `RadioGroup.Root`: the default `RadioGroup.Indicator` circle of each checked radio. The checked tint of `RadioGroup.ListItem` and `RadioGroup.Card` does not change.

  A `validation` color still wins over either tone. Each control stamps the value as `data-intent`: on the `<input>` for `Checkbox`, on the `<button role="switch">` for `Switch`, and on the `role="radiogroup"` element for `RadioGroup.Root`. To make a checked `Checkbox` neutral, replace a `checked:bg-*!` class override with `intent="neutral"`. See https://mantle.ngrok.com/components/forms/checkbox#intent, https://mantle.ngrok.com/components/forms/switch#intent, and https://mantle.ngrok.com/components/forms/radio-group#intent.

- [#2152](https://github.com/ngrok/mantle/pull/2152) [`ddf746a`](https://github.com/ngrok/mantle/commit/ddf746ac7a5abcb293ac934ccfdbec4ecf4bc5ec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - In the `DisclosureNav` mobile overlay, a newly opened panel now starts at the top of the list. Before, a switch kept the list's scroll offset, so a panel that closed above the new trigger lifted the trigger and the first links of its panel above the view. A trigger that stays in view does not move the list. See https://mantle.ngrok.com/components/navigation/disclosure-nav.

- [#2161](https://github.com/ngrok/mantle/pull/2161) [`8fe3353`](https://github.com/ngrok/mantle/commit/8fe3353ed26e7b4d5a217c48308560200e8e6692) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update @tanstack/react-virtual from 3.14.34 to 3.15.0.

- [#2158](https://github.com/ngrok/mantle/pull/2158) [`3953263`](https://github.com/ngrok/mantle/commit/395326307faa69d67fd41f444980a4ce77a2cd1b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ScatterPlot.TrendLine` and a `size` prop on `ScatterPlot.Point`.

  `ScatterPlot.TrendLine` draws the least-squares line through one series, so a reader sees the slope of the relationship and not only the cloud. Compose one for each series to fit, with the series' `dataKey`. `fit` takes `"linear"`, which is the default. The line is solid, 2px, and in the series' color. It runs from the series' lowest x to its highest x, and paints over every series. It is 2D only, and the legend, the tooltip, and the data table do not show it.

  ```tsx
  <ScatterPlot.Root data={rows} xKey="tokens" aria-label="Time to first token by prompt length">
  	<ScatterPlot.Point dataKey="uncached" label="Uncached" color="sky" size="sm" />
  	<ScatterPlot.Point dataKey="cached" label="Cached" color="pink" shape="diamond" size="sm" />
  	<ScatterPlot.TrendLine dataKey="uncached" fit="linear" />
  	<ScatterPlot.TrendLine dataKey="cached" fit="linear" />
  </ScatterPlot.Root>
  ```

  `size="sm"` on `ScatterPlot.Point` draws 2px dots with no surface ring, so a dense cloud sits quieter under its trend line. The default `"md"` keeps the 4px dot with its ring. The hover dot and the 24px hit radius do not change.

  A scatter plot that does not compose `ScatterPlot.TrendLine` ships none of its fit code.

- [#2167](https://github.com/ngrok/mantle/pull/2167) [`5c774e2`](https://github.com/ngrok/mantle/commit/5c774e2c7c6a3421309438f67ca39e4e092b729b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The clear button of a search field now shows a pointer cursor in Chromium and Safari. Before, the browser drew it with the arrow cursor, unlike every other button. `mantle.css` sets the cursor for each `input[type="search"]`, so a field that you build without mantle's parts gets it too. Remove your own `::-webkit-search-cancel-button` cursor rule.

- [#2170](https://github.com/ngrok/mantle/pull/2170) [`d089582`](https://github.com/ngrok/mantle/commit/d0895821d1deb9d96b7e00d7b119d30b0f1984c7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `Table.Header` with `width="wrap"` now grows to show each line of its text. Before, in a table with 2 to 24 columns, the header kept a fixed 44px height, so a third line was cut off under the next row. Column headers and row headers (`scope="row"`) both grow, and the other headers in the row stretch to the same height, so the labels and dividers line up. A header is still at least 44px tall, and a table with one column or more than 24 columns is unchanged.

  Remove a `h-auto` class that you added to show the lines. A `h-*` class still sets the height of a header without `width="wrap"`. A `width="wrap"` header in a table with 2 to 24 columns stays at least 44px tall; add `min-h-0` to make it shorter. See https://mantle.ngrok.com/components/data-display/table#sizing-a-column.

- [#2169](https://github.com/ngrok/mantle/pull/2169) [`7ecf20c`](https://github.com/ngrok/mantle/commit/7ecf20c2ad65b6a89e6795ff7bf4fb3fefcb6ef8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `tw-animate-css` to 1.5.0. It fixes the sign of negative zoom and spin values, makes start and end slides follow the nearest direction, and drops the default `blur(0)` from the enter and exit keyframes.

  tw-animate-css 1.5 types its rotate, scale, and translate variables, so WebKit can transition them. `Dialog.Content`, `AlertDialog.Content`, `Sheet.Content`, and the `Select` list now set `transition-none` beside their `duration-*`, so WebKit transitions no property while their keyframes play. Without it, a `Command` palette, which has no motion, closed 150ms late in WebKit. A `duration-*` class that you pass still sets the length of the enter, and a `data-closing:duration-*` class sets the length of the exit. The `Select` list animates only its enter.

  Your own elements get the same typed variables from `@ngrok/mantle/mantle.css`. If an element sets `duration-*` beside `animate-in` or `animate-out` and swaps its enter or exit classes with a state variant, add `transition-none` (or a `transition-[…]` list) to it. Otherwise WebKit transitions the variables, and code that waits on `getAnimations()` waits for those transitions too.

## 0.102.0

### Minor Changes

- [#2132](https://github.com/ngrok/mantle/pull/2132) [`ed55624`](https://github.com/ngrok/mantle/commit/ed55624708e3f6ff7e75eacf57ba5e5a33cbcb33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename `Conversation` to `Chat` and `ConversationOutline` to `ChatOutline`. The entry points move from `@ngrok/mantle/conversation` and `@ngrok/mantle/conversation-outline` to `@ngrok/mantle/chat` and `@ngrok/mantle/chat-outline`, and the old entry points are gone. The parts and their props do not change. Run the codemod in the [Chat Rename Migration](https://mantle.ngrok.com/migrations/chat-rename-migration) guide.

  - Each props type changes its prefix: `ConversationRootProps` is now `ChatRootProps`, and `ConversationOutlineItemProps` is now `ChatOutlineItemProps`.
  - Each `data-slot` value changes its prefix: `conversation-viewport` is now `chat-viewport`, and `conversation-outline-item` is now `chat-outline-item`.
  - The default label of `ChatOutline.Trigger` is now "Chat outline".
  - The docs pages move to `/components/ai/chat` and `/components/ai/chat-outline`. The old URLs redirect.

- [#2147](https://github.com/ngrok/mantle/pull/2147) [`65c7491`](https://github.com/ngrok/mantle/commit/65c749184dd17f946736e4557d4d15692399021e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `icon` to `SegmentedControl.Item`. The item sizes the icon (`size-4` at `xs` and `sm`, `size-5` from `md` up) and takes 2px off its start padding when a label follows, as a `Button` does. An item with an `icon` and no children is square, like an `IconButton`, in a root with `w-fit`. Its type then requires `aria-label` or `aria-labelledby`, so the radio always has a name. `icon` takes one element, such as an svg. An item with an `icon` uses a 6px gap, as a `Button` does; other items keep 8px.

  Breaking: the item no longer reads its children with CSS to decide that it is icon-only. An item whose children are an svg and `sr-only` text now keeps its text padding and is not square. Move the icon to `icon` and the text to `aria-label`. A codemod does the common shape. The item's props are now a union, so a wrapper type that applies `Omit` to them must apply it to each member. When the item renders without its label, the radio gets its name back, in `RadioGroup.Item` too. A `Choice.Title` in an item with an `icon` now names the radio alone. See https://mantle.ngrok.com/migrations/segmented-control-icon-prop-migration.

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - `ToolCall.Trigger` no longer shows a state icon, so a column of calls lines up on the tool names and reads as a quiet list. A `done` call shows no word, and a `running` call's label pulses in place of the wrench icon. Under reduced motion the label stays still, and a `running` call shows "Running" in muted text. A `failed` call shows "Failed" in the danger color, and an `interrupted` or `requested` call shows its word in muted text. A screen reader still reads the state with the tool's name in every state. `ToolCall.Name` now renders as an inline `Code` chip at the row's size, in `text-body` in place of `text-strong`. Its `data-slot` gains `code`, so it reads `tool-call-name code`. The `data-slot="tool-call-trigger-label"` wrapper is now a flex box, not `display: contents`, so it can carry the pulse. Migration guide: https://mantle.ngrok.com/migrations/work-and-tool-call-one-line-migration. See https://mantle.ngrok.com/components/ai/tool-call.

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - `Work` now folds the work of an answer under one line that the caller writes. Pass the step in progress to `Work.Trigger` as children while the answer streams, such as "Running list_endpoints…", and a summary once it ends, such as "Thought for 4 seconds, ran 1 tool". The line pulses while `Work.Root` has `streaming`, stays still under reduced motion, truncates to one line, and uses `text-sm`. A `Work.Trigger` with no children still reads "Show work" or "Hide work".

  The work no longer opens while the answer streams. It starts closed, and only the reader opens it, so the answer's text is what the reader sees first. In browsers that support `hidden="until-found"`, find-in-page still reaches the steps while the work is closed, and a match opens it. `Work.Root` takes `open`, `defaultOpen`, and `onOpenChange`, as the other disclosures do. To show the steps from the start, pass `defaultOpen`; the reader can still close them. To also fold them when the answer ends, keep `open` in state, update it in `onOpenChange`, and set it to `false` when the answer ends. Leave all three unset to let the reader open it. Migration guide: https://mantle.ngrok.com/migrations/work-and-tool-call-one-line-migration. See https://mantle.ngrok.com/components/ai/work.

### Patch Changes

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - `Reasoning.Trigger` and `ToolCall.Trigger` now use `text-sm`, the size of the answer around them. A step's label, such as "Thought for 4 seconds" or a tool's name and state, read too small beside the answer at `text-xs`. The icons and the caret stay centered on the first line. See https://mantle.ngrok.com/components/ai/reasoning and https://mantle.ngrok.com/components/ai/tool-call.

- [#2142](https://github.com/ngrok/mantle/pull/2142) [`5743765`](https://github.com/ngrok/mantle/commit/574376597a0d8fa1fdcf5107f579df892a7e66c4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix a `YAxis` `domain` with one `"auto"` end when all the data sits past the fixed end, such as `domain={["auto", 100]}` over values above 100. The two ends met, so the chart drew every value in the middle of the plot and put the last dot there. Now the free end moves past the fixed end by half the fixed end's size, or by one at zero, so a value past the fixed end draws at that edge or past it, never mid-plot. A domain with both ends fixed stays as you set it.

- [#2140](https://github.com/ngrok/mantle/pull/2140) [`d29e5d3`](https://github.com/ngrok/mantle/commit/d29e5d30aad2b3092ea4c5534ff81149ce4c1ad7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the `markers` of `LineChart.Line` at the plot edge on a chart with an axis or a grid. The plot cut the last dot in half. Now each dot stays whole, and a dot for a value past a fixed `domain` end does not paint.

- [#2138](https://github.com/ngrok/mantle/pull/2138) [`2bf4256`](https://github.com/ngrok/mantle/commit/2bf42563ce25629ed1efeb60d9cc1c2a4f13efa2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `hidden` to the `YAxis` of `LineChart`, `AreaChart`, `BarChart`, and `ScatterPlot`. A hidden axis keeps its `domain` and `scale` but draws no tick labels and no gutter, so a sparkline can fix its range with no room for labels: `<LineChart.YAxis domain={[0, 200]} hidden />` runs the range from zero to a limit. A hidden axis ignores `tickFormat`, `tickCount`, and an `AxisTitle`, so a grid or another axis does not read them. A hidden `YAxis` that overrides an earlier `YAxis` with an `AxisTitle` on the same side throws, because the server would render that title: set `hidden` on the titled axis. It counts as no axis for the plot padding.

- [#2138](https://github.com/ngrok/mantle/pull/2138) [`2bf4256`](https://github.com/ngrok/mantle/commit/2bf42563ce25629ed1efeb60d9cc1c2a4f13efa2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `markers="last"` to `LineChart.Line` and `AreaChart.Area`. It draws one dot with a surface ring on the last point that has a value, at any density, so a sparkline can show where its line ends. `markers` (`true`) on `LineChart.Line` still marks every point and hides the markers when points are denser than about 12px apart. See [Sparklines](https://mantle.ngrok.com/components/charts/line-chart#sparklines).

- [#2138](https://github.com/ngrok/mantle/pull/2138) [`2bf4256`](https://github.com/ngrok/mantle/commit/2bf42563ce25629ed1efeb60d9cc1c2a4f13efa2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fit chart sparklines to their limits:

  - On a linear y axis, the automatic range now grows to include each horizontal `ReferenceLine`, in every chart family. Before, a limit above or below the data did not paint. A fixed `YAxis` `domain` end still wins. A chart whose reference line sits outside its data now shows a wider range.
  - On a linear y axis with no rows yet, the range includes each horizontal `ReferenceLine`, so a limit shows while the chart waits for data.
  - A `LineChart`, `AreaChart`, or `ScatterPlot` with no axis and no grid now drops its 8px plot padding, as a `BarChart` already did. It keeps only the space a mark needs to stay whole at the edge: half the line's stroke, the reach of a marker's or a point's glyph and its ring, or half the 12px hover dot on an interactive chart. A static 24px sparkline now draws its line across about 22px instead of 8px.
  - On a stacked `AreaChart`, the hover dot of a band below zero now sits at the band's far end, the value the tooltip reads. Before, it sat at the end nearest zero.

  The [Sparklines in a List](https://mantle.ngrok.com/recipes/sparklines-in-a-list#usage-against-a-limit) recipe has a new usage and limits example.

- [#2134](https://github.com/ngrok/mantle/pull/2134) [`2fead51`](https://github.com/ngrok/mantle/commit/2fead5127dff95d93358ce68894b97b2d64ea65a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix an early "Answer ended." announcement in `Chat.Root`. When the last chunk of an answer arrived in a burst, `Markdown` and `Reasoning.Content` still revealed text for up to 3 s after `streaming` turned `false`, but the status region already announced the end. `Chat.Root` now announces "Answer ended." in the render that shows all of the text. Text paced with `useReveal` inside the chat counts too. An answer with no text, a `truncated` answer, reduced motion, and a hidden tab show all of the text at once, so their end announces at once. "Answer stopped." comes when `streaming` turns `false`, as before, so buffered reasoning text does not hold it, and it stays when `stopped` turns `false` before the next answer. A `stopped` that turns `true` after the end still announces "Answer stopped.". A new answer that starts while the last one still reveals announces "Answer ended. Answering…". `data-streaming` on `Chat.Root` still follows the `streaming` prop.

  Turn `streaming` off on each `Markdown` and `Reasoning.Root` when the answer ends, as on `Chat.Root`. A `Markdown` that keeps `streaming` on keeps revealing, so the chat does not announce the end.

  The Markdown docs page has a new [Testing](https://mantle.ngrok.com/components/data-display/markdown#testing) section: stub `(prefers-reduced-motion: no-preference)` to `false`, and a streamed answer shows its text at mount, at most one change per frame after that, and all of its text when `streaming` turns `false`.

- [#2150](https://github.com/ngrok/mantle/pull/2150) [`9ac8db6`](https://github.com/ngrok/mantle/commit/9ac8db667f7f52637ff10013b08bf9fb3a434e86) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Cut style recalculation and layout work. Nothing changes in how a part looks or behaves.

  - A theme swap reads its mark on the parts it pauses, not on `<html>`, so it no longer restyles each element with a `data-slot` twice. On the Data Table docs page, the swap restyled about 2,100 elements twice, for 39 ms.
  - `DataTable` expand and collapse read each row before they start any slide, so a table lays out once, not once for each row. With 300 rows, a toggle went from about 355 ms to about 180 ms.
  - A modal popup whose owner changes while it stays open, such as a modal `DropdownMenu`, changes `inert` only on the elements whose state changes, and no longer reads layout between two page-wide writes.
  - The `Chart` grid rule and the controls in a `RadioGroup` or `CheckboxGroup` item use selectors that Chromium can skip on most elements.

- [#2147](https://github.com/ngrok/mantle/pull/2147) [`65c7491`](https://github.com/ngrok/mantle/commit/65c749184dd17f946736e4557d4d15692399021e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Round each `DescriptionList.Item` to 7px, so the tinted first and last rows follow the 12px corner of `DescriptionList.Root`. Before, the rows kept a 4px corner after the list corner grew from 8px to 12px. If you pass `className="rounded-lg"` to `DescriptionList.Root` to keep the old corner, also pass `className="rounded-sm"` to each `DescriptionList.Item`. See https://mantle.ngrok.com/components/data-display/description-list.

- [#2136](https://github.com/ngrok/mantle/pull/2136) [`cf72ec3`](https://github.com/ngrok/mantle/commit/cf72ec3ee71c43d281658a1173ccf174204e3099) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DisclosureNav` opens with less work and steadier motion:

  - An open no longer starts a transition on each closed panel. Before, each closed panel slid to its new side for the 200ms of the open, and the browser restyled and laid out each one on each frame. On the ngrok.com header at 4× CPU slowdown, the style and layout of a desktop open went from 110ms to 99ms, and of a switch from 112ms to 77ms.
  - Under a `DisclosureNav.Viewport`, a panel only fades in and out. In Chrome and Safari the viewport's morph shows the move, and in Firefox the viewport moves to the next panel at once, as before. Before, the panel's slide moved the shared surface sideways and could push it past the window, and in Firefox the surface and the links moved apart.
  - The viewport no longer settles 4px of its own on the first open, and it starts at the panel's place inside the window. Before, a first open near the window's edge moved the surface in from past the edge.
  - The viewport follows each edge of the open panel, so a quick switch back and forth keeps it inside the window.
  - An open panel that no longer needs its move back into the window, such as after its `align` changes, goes back to its place.

- [#2136](https://github.com/ngrok/mantle/pull/2136) [`cf72ec3`](https://github.com/ngrok/mantle/commit/cf72ec3ee71c43d281658a1173ccf174204e3099) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A padding class on `DisclosureNav.Content`, such as `py-4`, now applies in the mobile overlay too. Before, the overlay forced the panel's padding to `py-0 ps-3 pe-0`, and a consumer's padding showed only at `lg` and up. The default padding does not change.

- [#2136](https://github.com/ngrok/mantle/pull/2136) [`cf72ec3`](https://github.com/ngrok/mantle/commit/cf72ec3ee71c43d281658a1173ccf174204e3099) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DisclosureNav.Content` now moves an open panel back into the window when it would run past an edge, as `Popover` does. The panel keeps 8px from the edge, and a panel wider than the window keeps its start edge inside, the right edge in a right-to-left page. It moves again when the window resizes or the open panel changes its width, such as when its content or its padding changes. The fit also holds under a scaled ancestor. Before, a wide panel aligned to its item ran off the screen near the `lg` breakpoint, and an app had to make the item `static` to keep it on the screen.

- [#2137](https://github.com/ngrok/mantle/pull/2137) [`6685131`](https://github.com/ngrok/mantle/commit/6685131cdc931a4a935c7eac31fa228220cdc090) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Export `SeriesColor` from `@ngrok/mantle/bar-chart`, `@ngrok/mantle/line-chart`, `@ngrok/mantle/area-chart`, `@ngrok/mantle/scatter-plot`, and `@ngrok/mantle/world-map`. It is the type of the `color` on a chart series, bar level, reference line, map point, and map connector: the `Color` from `@ngrok/mantle/color` or any CSS color string. A component that passes a color through to a chart can now type its prop without `NonNullable<BarChartBarProps["color"]>`. Each entry point exports the same type. See the [chart color tokens](https://mantle.ngrok.com/components/charts/bar-chart#chart-color-tokens).

- [#2145](https://github.com/ngrok/mantle/pull/2145) [`54d9c72`](https://github.com/ngrok/mantle/commit/54d9c72b10c8ed21ca26029301435b0041b103d8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A popup anchored inside a parent that animates, such as a dropdown menu inside an open `SplitButton` menu, now matches its trigger's final size and position when the animation ends. Before, it could keep the size from partway through the parent's scale-in, off by a fraction of a pixel.

- [#2151](https://github.com/ngrok/mantle/pull/2151) [`17a30d0`](https://github.com/ngrok/mantle/commit/17a30d09cb603f2e27124512da94717018c203a1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@tanstack/react-virtual` to 3.14.34.

- [#2141](https://github.com/ngrok/mantle/pull/2141) [`46d858b`](https://github.com/ngrok/mantle/commit/46d858b36cc799727eec4f48959191d447423ab8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Drop invariant messages from production builds. mantle's build puts its messages behind a `process.env.NODE_ENV` check, so a Vite production client build removes the strings with no plugin. Seven messages that convert a value with `String()` stay as written. A chart page's JavaScript, without React, loads up to 818 B gzip less, about 1.7%. Development, including development SSR, still throws the full message. With `NODE_ENV=production`, the client and the server throw `Invariant failed`, as before.

- [#2135](https://github.com/ngrok/mantle/pull/2135) [`bb0f426`](https://github.com/ngrok/mantle/commit/bb0f4262f19676e7c634f0dd8bdf32f9c9114908) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide now lists the cases the codemod leaves: an icon in a local variable or an object field, a component of your own with a `weight` prop, a binding that shadows an imported icon, `.js`, `.jsx`, and `.mdx` files, and JSDoc examples. It also says how to find and remove only the icon imports the codemod leaves unused, with `tsc --noEmit --noUnusedLocals`. The guide ships in `dist/agent.json`.

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - An assistant's `Message.Content` now uses `text-strong`, the same color as the person's message, so the answer no longer reads as secondary to the question. Muted parts inside the answer, such as `Work` and `Reasoning`, keep their muted color. `Message.Pending` drops its pulsing dot: its label pulses instead, as `Work.Trigger` does, and stays still under reduced motion. With no children, or children that render nothing, it reads "Thinking…", so it never renders empty. `mantle.css` adds an `animate-pending` utility for a label that waits on a stream: an opacity pulse that paints no frame. See https://mantle.ngrok.com/components/ai/message.

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - While `Reasoning.Root` has `streaming`, only the "Thinking…" label pulses, with the `animate-pending` opacity pulse that `Work`, `ToolCall`, and `Message.Pending` use, in `text-strong`. Before, the whole trigger, the caret too, faded to half opacity, and the muted label lost its contrast. The label stays still under reduced motion. A `Reasoning.Trigger` whose children render nothing, such as `{a && "x"}` with `a` false, now reads "Reasoning". See https://mantle.ngrok.com/components/ai/reasoning.

- [#2139](https://github.com/ngrok/mantle/pull/2139) [`52ca09f`](https://github.com/ngrok/mantle/commit/52ca09f4dd82f326bb9686106c4adf077a2cd951) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a modal `Dialog`, `AlertDialog`, `Sheet`, a mobile `Sidebar.Nav`, and the `DisclosureNav` mobile menu open faster when the page has no scrollbar, such as on a phone. The page scroll lock now writes `--mantle-scrollbar-width` only when the width changes. Before, the first lock on a page with no scrollbar wrote `0px` over the unset variable, and the browser restyled the whole page. The lock measures the scrollbar before it hides it, and the `DisclosureNav` mobile menu reads layout once, after its writes, so a tap lays out the page once. Before, the lock could measure a scrollbar that showed only while the menu opened, and pad the page by that width. On ngrok.com phone pages at 4× CPU slowdown, the menu tap went from 192 ms to 104 ms on the home page, from 184 ms to 64 ms on the blog, and from 136 ms to 64 ms on ngrok.ai. `--mantle-scrollbar-width` now reads `0px` before the first write, so the `style` attribute of `<html>` can have no value for it. Read the width in JavaScript with `getComputedStyle(document.documentElement)`.

- [#2103](https://github.com/ngrok/mantle/pull/2103) [`e76172f`](https://github.com/ngrok/mantle/commit/e76172f15310f46c9bb194e39dfed2d10aede6ff) Thanks [@forzalupo](https://github.com/forzalupo)! - `Skeleton` stops its pulse when the reader asks for reduced motion, as mantle's other animations do. The placeholder keeps its shape and color. See https://mantle.ngrok.com/components/feedback/skeleton.

- [#2143](https://github.com/ngrok/mantle/pull/2143) [`9d02967`](https://github.com/ngrok/mantle/commit/9d0296735cf394eb72e9ccc92b98cbbd5d82be34) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A server component can import `Toaster`, `makeToast`, or `dismissToast` again in `vite dev` with `@vitejs/plugin-rsc`. The toast store called `createContext` when it loaded, and React's server build has no `createContext`, so the page failed with `TypeError: e is not a function`. The context now lives in the `"use client"` toast module. The build now fails when a server module imports a React value that React's server build does not export.

## 0.101.0

### Minor Changes

- [#2128](https://github.com/ngrok/mantle/pull/2128) [`c25e32f`](https://github.com/ngrok/mantle/commit/c25e32fc86a36a4d56f646d4ebe349e01067c160) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Separator`, `HorizontalSeparatorGroup`, and most parts of `Table`, `Alert`, and `Breadcrumb` now render as server code. In a React Server Components app, a page that renders them sends no JavaScript for them. Only `Table.Root`, `Alert.DismissIconButton`, `Breadcrumb.List`, and `Breadcrumb.Link` stay client components. Public names and props do not change. See the [Server-Safe Static Parts Migration](https://mantle.ngrok.com/migrations/server-safe-static-parts-migration) guide.

  - In a React Server Components app, a Server Component can no longer pass a moved part, such as `Table.Cell`, to a Client Component as a prop: React cannot send a server function to the client. Import the part in the Client Component instead. A client parent that changes a server-rendered part's props with `Slot` or `cloneElement` changes only the rendered element.
  - In a React Server Components app, two server parts with the same root tag, such as `Breadcrumb.Skeleton` and `Breadcrumb.Item`, reuse one DOM node when one replaces the other. Key a slot whose part changes, so a translated page does not throw.
  - `HorizontalSeparatorGroup` no longer forces a `Separator` with `orientation="vertical"` to be horizontal. A horizontal separator still fills the row.
  - The default `Alert.Icon` is one `<svg>` that holds the icon of each intent, and `Alert.Root` shows the right one with classes, not with React context. A selector such as `[data-slot~="alert-icon"] > path` no longer reaches the glyph, and a default icon rendered outside its `Alert.Root` element, such as through a portal, shows no glyph. `svg` still replaces the icon, and a `fill` prop or class now colors the default icon too.
  - `Breadcrumb.Page` and `Breadcrumb.Separator` with `asChild` set their ARIA on the element under a nested `Slot`, so the child's own `aria-current`, `role`, or `aria-hidden` no longer wins.
  - `Alert.DismissIconButton` inside an `AlertCenter.Item` leaves focus to the bar, also during hydration, and one in an alert nested in an item moves focus as a standalone alert does.
  - `Table.Root` finds its tables itself, so `Table.Element` no longer registers through context.

- [#2067](https://github.com/ngrok/mantle/pull/2067) [`9b6837b`](https://github.com/ngrok/mantle/commit/9b6837b52c5388421aa6b571885c1c4a56f0793e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `DisclosureNav` at `@ngrok/mantle/disclosure-nav`: site and app navigation that follows the WAI-ARIA disclosure navigation pattern, for a header with links and panels of more links, such as a marketing mega menu. It is not a `role="menu"`. Each link stays in the Tab order, and each link of a closed panel is in the server HTML, so crawlers find it with no hidden second copy.

  ```tsx
  import { DisclosureNav } from "@ngrok/mantle/disclosure-nav";

  <DisclosureNav.Root aria-label="Main">
  	<DisclosureNav.List>
  		<DisclosureNav.Item>
  			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
  			<DisclosureNav.Content>
  				<DisclosureNav.List>
  					<DisclosureNav.Item>
  						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
  					</DisclosureNav.Item>
  				</DisclosureNav.List>
  			</DisclosureNav.Content>
  		</DisclosureNav.Item>
  		<DisclosureNav.Item>
  			<DisclosureNav.Link href="/pricing" current>
  				Pricing
  			</DisclosureNav.Link>
  		</DisclosureNav.Item>
  	</DisclosureNav.List>
  	<DisclosureNav.Viewport />
  </DisclosureNav.Root>;
  ```

  - `Root` renders the `<nav>` landmark. Name it with `aria-label` or `aria-labelledby`.
  - `List` and `Item` render the `<ul>` and `<li>` of the top row and of each panel.
  - `Link` renders an `<a>`. `current` sets `aria-current="page"`. Compose a router link with `asChild`.
  - `Trigger` renders the disclosure `<button>` with `aria-expanded`, `aria-controls`, and a caret. With no children, it shows only the caret beside a `Link`, and `aria-label` names it.
  - `Content` renders the panel right after its trigger. `align` lines it up with the start, the center, or the end of its item.
  - `ListTrigger` renders the menu button for a small screen. Below `lg`, it opens the list as a full-height overlay under the nav that stops the page scroll, and each panel opens inline. A second `Escape`, a press on a link, focus that leaves the nav, or a window that widens past `lg` closes the overlay. Without it, the list stays in one row at each width.
  - `Viewport` is the one surface that each panel shares. It moves and resizes from the open panel to the next through CSS anchor positioning, with no script.

  Only one panel is open at a time. A press, `Enter`, or `Space` toggles a panel, and a mouse that rests on a trigger opens it. `Escape`, a press outside, focus that leaves the nav, and a press on a link close it. The arrow keys, `Home`, and `End` move between the top-level items and between the links of the open panel, as in the APG example. A closed panel is `hidden="until-found"` where the browser supports it, so a find in the page opens the panel that holds the match.

  The open state lives on the DOM, so a press runs no React render: about 2 ms of script at 4× CPU slowdown in Chromium, against about 24 ms for the same nav built on `Popover`. All eight parts add 5.5 KB gzip to a page that already uses `Slot`.

  Data attributes: `data-open`, `data-closing`, and `data-viewport` on `Root`; `data-open`, `data-closing`, `data-direction`, and `hidden` on `Content`; `aria-expanded` on `Trigger`; `aria-current` on `Link`; and a `data-slot` on each part.

  See https://mantle.ngrok.com/components/navigation/disclosure-nav.

- [#2056](https://github.com/ngrok/mantle/pull/2056) [`3b07888`](https://github.com/ngrok/mantle/commit/3b078882b03d18b142db5afb3eb33ce89b26ad80) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Theme setup now works on the server. `getInitialHtmlThemeProps` replaces the `useInitialHtmlThemeProps` hook, which is gone. It takes the same options (`className`, `forceTheme`, `ssrCookie`) and returns the same `<html>` props, as a plain function. A React Router `Layout`, a client component, and a server layout such as a React Router RSC `ServerLayout` can all call it.

  `PreventWrongThemeFlashScript` moves out of the `"use client"` theme module. In a React Server Components app, it renders on the server and adds no client JavaScript. Its props do not change.

  To migrate, rename `useInitialHtmlThemeProps` to `getInitialHtmlThemeProps` in the import and at each call. A codemod does it: see the [Initial HTML Theme Props Migration](https://mantle.ngrok.com/migrations/initial-html-theme-props-migration).

- [#2053](https://github.com/ngrok/mantle/pull/2053) [`2beb998`](https://github.com/ngrok/mantle/commit/2beb99897bf7f7b4f7b6b08093f63ea0aa644df0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Render each icon with `@ngrok/mantle-icons` and drop the `@phosphor-icons/react` peer dependency. A component that needed client code only for its icons is now server code: `Button`, `IconButton`, `SortIcon`, and the `Sheet` presentation parts render in a React Server Component with no client JavaScript. A server page that renders only a `Button` ships 0 B of mantle JavaScript, down from 5.5 KB gzip.

  To move your own icons from `@phosphor-icons/react`, install `@ngrok/mantle-icons`, change each import to `@ngrok/mantle-icons/<Name>`, and change `<CheckIcon weight="bold" />` to `<CheckBoldIcon />` from `@ngrok/mantle-icons/CheckBold`. A codemod does most of it. See the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.

### Patch Changes

- [#2052](https://github.com/ngrok/mantle/pull/2052) [`820402f`](https://github.com/ngrok/mantle/commit/820402f61664ce26c47ca1edb295adf3e8e88b31) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Details` and `Summary` to `@ngrok/mantle/accordion`: native `<details>` and `<summary>` elements with the `Accordion` look. The browser owns the open state, so they need no client JavaScript and work in a Server Component. Give each `Details` in a group the same `name` to keep at most one section open. `Summary` draws the caret and wraps its children in a `summary-label` slot. `Details` pads its content and draws the divider between sections.

  ```tsx
  import { Details, Summary } from "@ngrok/mantle/accordion";

  <Details name="faq" open>
  	<Summary>How long does shipping take?</Summary>
  	Two to five business days.
  </Details>;
  ```

  Use `Details` for static content, such as a marketing FAQ. Use `Accordion` when the page reads or sets which sections are open, or when a header holds a control beside the toggle. Do not mix the two in one group.

- [#2052](https://github.com/ngrok/mantle/pull/2052) [`820402f`](https://github.com/ngrok/mantle/commit/820402f61664ce26c47ca1edb295adf3e8e88b31) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a toggle in an uncontrolled `Accordion` re-render only the sections that open or close. An uncontrolled `Accordion.Root` now keeps its open sections in a store, and each `Accordion.Item` reads only whether it is open, so a click no longer re-renders every item. In a benchmark of 200 uncontrolled items (production React, Chromium at 4× CPU throttling, median of 7 runs), a toggle took about 1.5 ms, down from about 3.5–4.5 ms. In a `type="multiple"` accordion of 50 items, a toggle re-renders 1 `Accordion.Item`, down from 50. A controlled `Accordion.Root` re-renders each item when `value` changes, as before. `Accordion.Content` now listens for `beforematch` from a ref callback, not from an effect. The props, parts, data attributes, server HTML, and find-in-page behavior do not change.

- [#2119](https://github.com/ngrok/mantle/pull/2119) [`dea01ed`](https://github.com/ngrok/mantle/commit/dea01ed0b2190e3714482824cf497657efe74afc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `BarChart.Level` to color each bar by its value, such as good, approaching a limit, and at the limit. Compose Levels inside a `BarChart.Bar` in place of its `color`: one base Level with no `from`, and one Level for each threshold above it. A value at or above a Level's `from` paints that Level's color, and negative values follow the same number line.

  ```tsx
  <BarChart.Bar dataKey="count" label="Pool size">
  	<BarChart.Level label="Good" color="success" />
  	<BarChart.Level from={160} label="Approaching limit" color="warning" />
  	<BarChart.Level from={200} label="At limit" color="danger" />
  </BarChart.Bar>
  ```

  The tooltip, the keyboard announcement, and the data table name each value's level, so color is not the only signal. The legend lists the levels in place of the series, with one key for each label and color. Tooltip `children` read the level from the new `level` field of each point.

- [#2091](https://github.com/ngrok/mantle/pull/2091) [`6aa4286`](https://github.com/ngrok/mantle/commit/6aa42865423bbc8493ca134ed2b738b175a28050) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` now registers no effect. A server-first framework that starts React only for a page with an effect or an event handler, such as ebi, can now skip that start on a page that renders it.

  `PreventWrongThemeFlashScript` and `preventWrongThemeFlashScriptContent` now keep the `<html>` theme class in sync after load: on an OS color-scheme change, a return to the tab, a back/forward cache restore, and a theme change in another tab. A page shows the right theme before React starts, or with no React at all. A page that renders `ThemeProvider` behaves as before.

- [#2089](https://github.com/ngrok/mantle/pull/2089) [`4cef96d`](https://github.com/ngrok/mantle/commit/4cef96d9905157c60bc4a757ba3dd19270bd3658) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Toaster` and `TooltipProvider` now register no effect. A server-first framework that starts React only for a page with an effect or an event handler, such as ebi, can now skip that start on a page that renders them. The toast stack chunk still loads when the browser is idle after hydration.

- [#2055](https://github.com/ngrok/mantle/pull/2055) [`86bd91e`](https://github.com/ngrok/mantle/commit/86bd91e202cf46ca2b03ab4e148863b18ae14abf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fit chart axes closer to the data. A right `YAxis` now steps by any one-digit value (1, 2, 3, 4, 5, 6, or 8 times a power of ten), not only 1, 2, or 5, so it leaves less empty space above the data. For example, a right axis whose data reaches 2.2 billion now ends at 2.4B, not 3B. Its ticks still land on the left axis's grid lines. An x-axis label at the plot's left or right end now moves inward to stay inside the chart, so a last label such as `1,000` no longer clips. `BarChart.YAxis` `domain` now takes a negative minimum, such as `[-8_000, "auto"]`, so bars below zero fill the plot. The domain must still include `0`.

- [#2050](https://github.com/ngrok/mantle/pull/2050) [`971f501`](https://github.com/ngrok/mantle/commit/971f5019d705bf75de66ee10ffb4db7715e61ae2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `placement` to the `Legend` of each chart family, and `lineStyle` to `LineChart.Line`.

  - `placement="top"` puts the legend in flow above the plot, also when the chart has an axis title. `placement="inset"` lays it over the plot's top-end corner as one column on the card surface, and the plot keeps its full height. The default, `"bottom"`, does not change. The legend carries `data-placement`.
  - `lineStyle="dashed"` or `lineStyle="dotted"` draws the line with dashes or round dots. The legend key draws the same stroke and carries `data-line-style`, so lines stay apart without color. The default, `"solid"`, does not change.

- [#2044](https://github.com/ngrok/mantle/pull/2044) [`eb4680c`](https://github.com/ngrok/mantle/commit/eb4680c4cc2a3cabac321434cfdeb868e2fddf9b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a code block in a streaming `Markdown` answer restyle less. The `ExpanderButton` collapse rule in `mantle.css` no longer applies while `Markdown` streams. With the rule, Chromium tested its `:has()` again for each line that the stream inserted, and restyled each element of the block with a `data-slot`. On a streamed 665-line block, style recalc went from 1,446 ms to 414 ms in Chromium. `Markdown` renders no `ExpanderButton`. An `ExpanderButton` that `CodeBlock.Root` finds in its children still collapses the code at once. In a streaming answer, an `ExpanderButton` that `Root` cannot find, such as one that a consumer component renders, now collapses the code when the stream ends. As before, the `mantle.css` rule finds such a button only in up to two wrapper elements. Outside a streaming answer, nothing changes.

- [#2083](https://github.com/ngrok/mantle/pull/2083) [`73ebac8`](https://github.com/ngrok/mantle/commit/73ebac83bfe8a180c8ffebc3060ba2254f92227f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.CopyButton` now sits on a backdrop in the code block's background color, so code that scrolls under the button no longer shows on both sides of it. The code fades out over 40px to the left of the button and is hidden from just before the button to the right edge. The backdrop does not mask the scroll container, so code that streams in costs no more to restyle or paint.

- [#2068](https://github.com/ngrok/mantle/pull/2068) [`1f84c28`](https://github.com/ngrok/mantle/commit/1f84c2853c6f1d4b38a498d0c97772fb4e571abe) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useCodeBlockStream` and `Markdown`: a code block in a bracket language, such as TypeScript, Go, or CSS, gets its fold toggles sooner after its code is complete. The fold pass now gets scopes only for the lines with a bracket. On a 665-line TypeScript fence, the toggles show about 70 ms (9%) sooner in Chromium and 110 ms (9%) sooner in Firefox. WebKit shows no measured change. The fold ranges do not change. HTML, XML, JSON, Python, and YAML fold as before.

- [#2065](https://github.com/ngrok/mantle/pull/2065) [`0a15a25`](https://github.com/ngrok/mantle/commit/0a15a25ad796b4db345b7cd5f223035bab92578d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useCodeBlockStream` and `Markdown`: the highlight worker now sends each finished line of a streamed code block as HTML, not as an object for each token. On a 665-line streamed fence, the page keeps about 0.2 MB (3%) less JavaScript heap after garbage collection. The output does not change.

- [#2079](https://github.com/ngrok/mantle/pull/2079) [`6d289da`](https://github.com/ngrok/mantle/commit/6d289dac0683270968c9b3e9cb91c5b7b0154348) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useCodeBlockStream` and `Markdown`: a long highlighted code block gets its first colors and its fold toggles sooner. The build now translates each grammar's patterns to JavaScript regexes ahead of time, so the highlight worker skips most of that work. Each grammar's table loads as its own chunk, only when a block uses that language, and no grammar waits for its table. On a 665-line TypeScript fence, the first colors show about 12% sooner in Chromium, 7% sooner in Firefox, and 16% sooner in WebKit. The colors do not change.

- [#2077](https://github.com/ngrok/mantle/pull/2077) [`28ebe62`](https://github.com/ngrok/mantle/commit/28ebe626a496ee247054f91a302a7e1098892478) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useCodeBlockStream` and `Markdown`: in Safari and other WebKit browsers, a highlighted code block in a language such as TypeScript gets its colors sooner. The highlighter now builds most of its regexes with the `u` flag, which WebKit compiles much faster than the `v` flag. On a 665-line TypeScript fence in WebKit, the first colors show about 1.1 s sooner. CSS, HTML, and YAML patterns that match differently with the `u` flag keep the `v` flag. The colors do not change in any browser.

- [#2054](https://github.com/ngrok/mantle/pull/2054) [`f9720dc`](https://github.com/ngrok/mantle/commit/f9720dc52725d478e6e240524f750faadbdd8622) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a streamed code block do less work for each update. When the lines before the last one stay the same, `useCodeBlockStream` now resolves only the lines after the first line whose tokens changed, not every line of the block. Any other edit resolves every line, as before. On a streamed 665-line block, this step took 26 ms in total, not 95 ms. The rendered lines and the server HTML do not change.

- [#2121](https://github.com/ngrok/mantle/pull/2121) [`968c4e2`](https://github.com/ngrok/mantle/commit/968c4e2748411e750a8ca02253e45d7f455d364a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "Do and don't" rules to `Button`, `IconButton`, and `SplitButton`, and ship them to agents. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations. Each `@dont` names a habit from another UI library and says what mantle wants instead. For example, mantle has no `primary` intent: the primary action is `appearance="filled" intent="neutral"`, and `intent="accent"` is for deliberate brand emphasis only.

  `dist/agent.json` gains a `dos` and a `donts` list on each component record that has the tags, and a top-level `donts` list of the rules that hold for every component. `dist/llms.txt` lists those house rules under "Where mantle differs from other UI libraries". No component API changes.

- [#2120](https://github.com/ngrok/mantle/pull/2120) [`65558af`](https://github.com/ngrok/mantle/commit/65558af49e40583e56aaddaf3b5f0bba94f15bad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `cx` merges the named `contain-*` utilities, `transform-fill` and the other `transform-box` utilities, `translate-3d`, and `truncate` as `tailwind-merge` 3.7.3 does. A later `contain-none` removes an earlier `contain-inline-size`, a later `transform-view` removes an earlier `transform-fill`, a later `translate-x-*` or `translate-y-*` removes an earlier `translate-none`, and `truncate` removes an earlier `overflow-*`, `whitespace-*`, or `text-ellipsis`. An arbitrary `contain-[size]` or `contain-(--x)` replaces an earlier `contain-*` class.

- [#2094](https://github.com/ngrok/mantle/pull/2094) [`220336f`](https://github.com/ngrok/mantle/commit/220336feb2b26a3fc5153225458f47e089846d8d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantle.css` now styles `[data-pending]` on a control, the attribute that a framework sets on a tapped control until React runs, such as ebi when it starts React on the first input. After 100 ms, the control looks pressed (`scale: 0.97`, `opacity: 0.8`) with a progress cursor, also while React blocks the main thread. With reduced motion, it fades and does not scale. A disabled control and an element that is not a control, such as a form, do not change. To turn the style off, add `data-pending:animate-none`. A control with its own animation utility keeps that animation and shows no pending style. Mantle never sets the attribute itself.

- [#2114](https://github.com/ngrok/mantle/pull/2114) [`74e9214`](https://github.com/ngrok/mantle/commit/74e921494d362cc1b5e7bbd81de761004dfdfc70) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the empty space that showed in a `DataTable` while a row collapsed. The rows below slid up over the closing sub-rows or detail panel, but the table kept its full height until the collapse ended, and then the content after the table jumped up. The table now resizes with its rows when a row expands or collapses, so the content after it moves with them. A user who prefers reduced motion still sees the end state at once.

  A wider sub-row no longer moves the columns when its parent expands. The columns keep the widths of the top-level rows, and the sub-row's text wraps in them. This applies to a table with a `DataTable.Head`.

- [#2124](https://github.com/ngrok/mantle/pull/2124) [`d864822`](https://github.com/ngrok/mantle/commit/d8648228adf2fe8c671c1ec7d8db74b761d10c6b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "Do and don't" rules to the data display and structure components. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations, and `dist/agent.json` and the docs page carry the same rules. No component API changes.

- [#2125](https://github.com/ngrok/mantle/pull/2125) [`9713c20`](https://github.com/ngrok/mantle/commit/9713c20bd48bd32f78f1c0f80e3d788fb8138fd5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "Do and don't" rules to the feedback, AI, chart, primitive, and layout components. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations, and `dist/agent.json` and the docs page carry the same rules. No component API changes.

- [#2122](https://github.com/ngrok/mantle/pull/2122) [`c0c5ded`](https://github.com/ngrok/mantle/commit/c0c5ded9b5456804c88db82661a065a1b0bd9bb7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "Do and don't" rules to the form components. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations, and `dist/agent.json` and the docs page carry the same rules. No component API changes.

- [#2123](https://github.com/ngrok/mantle/pull/2123) [`93b795d`](https://github.com/ngrok/mantle/commit/93b795d2c04b7f86bf9f7357524667d54d254d5f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "Do and don't" rules to the overlay and navigation components. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations, and `dist/agent.json` and the docs page carry the same rules. No component API changes.

- [#2102](https://github.com/ngrok/mantle/pull/2102) [`5a5eec3`](https://github.com/ngrok/mantle/commit/5a5eec363ad8690050195e8cdf14cdf98d85b4a2) Thanks [@forzalupo](https://github.com/forzalupo)! - Center the check of a `DropdownMenu.CheckboxItem` or `DropdownMenu.RadioItem` on the first line of its label, as the item's `icon` already is. Before, the check centered on the whole item, so it sat below the first line of a label with a description or a label that wraps. A one-line item does not change. See https://mantle.ngrok.com/components/overlays/dropdown-menu.

- [#2046](https://github.com/ngrok/mantle/pull/2046) [`94143a1`](https://github.com/ngrok/mantle/commit/94143a1c3d80679eff5daf6999b45e5f36cb8bf3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a closed `DropdownMenu.Content` or `DropdownMenu.SubContent` skip its float setup until it opens the first time. `SplitButton` gets the same change. In a benchmark of 200 closed menus (production React, happy-dom, median of 40 renders), the mount took about 7–9 ms, down from about 11–13 ms. Server output, the open and close behavior, and the exit transition do not change.

- [#2051](https://github.com/ngrok/mantle/pull/2051) [`05f07bd`](https://github.com/ngrok/mantle/commit/05f07bdd35d04d0cfe138affd365b9dab8637927) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Move the `DropdownMenu` behavior into one internal menu hook, and share one typeahead between `DropdownMenu` and `Select`.

  - A new `onOpenChange` function on `DropdownMenu.Root` no longer re-renders its `Trigger` and `Content` when the parent passes the same child elements. In a benchmark of 200 closed menus (production React, happy-dom), that parent re-render went from 601 to 201 fiber renders.
  - In a `Select`, a repeated letter typed with and without Shift, such as `a` then `A`, now steps through the options that start with it, as it does in a `DropdownMenu`.
  - In a `DropdownMenu`, typeahead now matches a Greek word that ends in a final sigma, as `Select` does.

- [#2059](https://github.com/ngrok/mantle/pull/2059) [`92885bd`](https://github.com/ngrok/mantle/commit/92885bd278f90d761f89bb683b12d03297197cd0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PreventWrongThemeFlashScript` keeps the theme the server rendered where the environment blocks cookies, such as a sandboxed iframe. Before, it fell back to `system` there, so a page that passed `ssrCookie` painted the OS theme until `ThemeProvider` restored the stored theme.

- [#2120](https://github.com/ngrok/mantle/pull/2120) [`65558af`](https://github.com/ngrok/mantle/commit/65558af49e40583e56aaddaf3b5f0bba94f15bad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `@shikijs/core`, `@shikijs/engine-javascript`, and `@shikijs/langs` to 4.6.1, and `@tanstack/react-virtual` to 3.14.32.

- [#2093](https://github.com/ngrok/mantle/pull/2093) [`74766b5`](https://github.com/ngrok/mantle/commit/74766b5ce798e3a2108c1c7cc695f63eeebf3324) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `Label` in a React Server Component. The server can render `Label` with no `onMouseDown` or with a handler from a `"use client"` module. A small client leaf owns the double-click guard. Adding or removing a handler keeps the wrapped control mounted, so it retains focus and its value.

- [#2060](https://github.com/ngrok/mantle/pull/2060) [`cf14eec`](https://github.com/ngrok/mantle/commit/cf14eec1cd2bee5295a2450591a52a4867cdcf2a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Markdown`: a highlight result in a streamed code fence now renders only the code, not the fence's header and copy button. On a 665-line streamed fence, script time in Chromium drops about 7%. The output does not change.

- [`909f96b`](https://github.com/ngrok/mantle/commit/909f96b16e01ebba5eca293e8002c3da45d2248a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Markdown` shows text that arrives in a burst a word at a time. Some models send a whole answer at the end of a turn, and it rendered as one block. Text that arrives faster than a steady pace now shows at a steady 350 characters a second, or faster so that a backlog shows within 2.5 s, and the text shows a phrase at a time, and the words of each phrase fade in together over 550 ms, as one animation for each phrase. The answer keeps `data-streaming` and `aria-busy` after `streaming` turns `false`, until all of its text shows, at most 3 s later, and `onStreamEnd` fires then. An answer that mounts while `streaming` reveals from the start, so a whole answer in the first chunk also shows a word at a time. Text that streams word by word, text that the server rendered, a `truncated` answer, text in a hidden tab, and text for a reader who prefers reduced motion show as before. No props change. The block caret at the end of a streaming answer is gone: the word fade shows where the text grows. The fade is a Web Animations API animation that the browser runs on its compositor, and a burst wakes the main thread for each phrase, not for each frame.

  `Reasoning.Content` paces and fades its plain text the same way. `useReveal` from `@ngrok/mantle/markdown` paces other streamed text.

- [#2085](https://github.com/ngrok/mantle/pull/2085) [`8fd2685`](https://github.com/ngrok/mantle/commit/8fd26855fffff99210a63890f2b1b73fd6d6ef70) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stop the `AppLayout` side panel home morph from flashing a shadow. The moving card wore the floating panel's large shadow from the first frame to the last, but the page and a docked panel have a small one. In a light theme, the large shadow appeared at once and went at once, so the card seemed to jump as it landed. The shadow now fades from the shadow of the home the card leaves up to the large one, and back down to the shadow of the home it lands in, on the morph's 200ms clock. A floating panel keeps its large shadow at its end. Reduced motion is still a cut.

- [#2118](https://github.com/ngrok/mantle/pull/2118) [`19ba5f0`](https://github.com/ngrok/mantle/commit/19ba5f00abb521d45c4dd652ee361f536ebf9f71) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep the label of a horizontal `ReferenceLine` inside the chart when there is no room above the line, such as a limit at the top of the y axis. The label then paints below the line, where before it was cut off.

- [#2116](https://github.com/ngrok/mantle/pull/2116) [`465dbc3`](https://github.com/ngrok/mantle/commit/465dbc3d4b437cfc475902e51ac2e4ccbc259b8f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Round only the data end of `BarChart` bars. A bar, or the outermost segment of a stack, rounds the end away from zero at 2px, and the end on the baseline stays square, so a column sits flat on the zero line. A negative bar rounds its bottom, and a horizontal bar rounds the end away from the axis. Bars thinner than 4px stay square. The outline of a `BarChart.EmptySlot` follows the same rule. Bar placement, sizes, gaps, and colors do not change.

- [#2097](https://github.com/ngrok/mantle/pull/2097) [`72e87e0`](https://github.com/ngrok/mantle/commit/72e87e051ea6b18f06e252534a19982ed405ae00) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A server component can now spread `sandboxedOnClickProps()` when it passes no `onClick`. The stop handler comes from a client module and passes by reference. The API, the DOM, and the click behavior do not change.

- [#2081](https://github.com/ngrok/mantle/pull/2081) [`826ddb7`](https://github.com/ngrok/mantle/commit/826ddb7f6fe64441490398300ea6893ce4e898cb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantle.css`: a page spends less time on style recalculation. The view transition rules for `AppLayout`, the sidebar, and the theme switch now start with `:where(:root)`, so the browser tests them only on the root element, not on each element of the page. On a page with a 665-line code block, the style recalculations of a page load took about 20% less time in total in Chromium. Document view transitions and their specificity do not change. An element-scoped transition (`element.startViewTransition()`) does not get these styles.

- [#2098](https://github.com/ngrok/mantle/pull/2098) [`f2f8139`](https://github.com/ngrok/mantle/commit/f2f8139dd48b4a595b327cdb7de09d033788ad73) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SkipToMainLink` now handles the click only once React hydrates the page. Before hydration, or on a page where React never starts, the browser follows the link itself: it focuses the target and adds one history entry. After hydration the link works as before, with no new history entry. A link with an `onClick` prop keeps the old behavior from the first render. A server-first framework that starts React only for a page with an event handler, such as ebi, can now skip that start on a page that renders the link.

- [#2075](https://github.com/ngrok/mantle/pull/2075) [`eb187ec`](https://github.com/ngrok/mantle/commit/eb187ec9bc22f14a950f3021be301074fc0c9963) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix a crash when a server component passes a child to a client `asChild` part, such as `<Popover.Trigger asChild><Button /></Popover.Trigger>` in a server page. React Flight can send that child as a lazy node (when it streams in its own row, as an async component does), in a one-item array, or in a keyed fragment (when it has a key). `Slot`, `Tabs.Trigger`, `Chip`, `FocusShortcut.Field`, `TruncatedText`, and `RadioGroup.InputSandbox` threw `React.Children.only expected to receive a single React element child`. They now unwrap the child, and parts that add their own content, such as `Select.Trigger`, add it inside the resolved element. `Breadcrumb.Page` and `Breadcrumb.Separator` with `asChild` now set their required ARIA (`aria-current="page"`, and `role="presentation"` with `aria-hidden="true"`) on such a child too.

- [#2104](https://github.com/ngrok/mantle/pull/2104) [`e9fc037`](https://github.com/ngrok/mantle/commit/e9fc037ffe010415704bdabb5b7b3dd5058a75a7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `asChild` parts when a server component sends the child as a lazy node, in a one-item array, or in a keyed fragment:

  - `Button`, `IconButton`, `Anchor`, `Badge`, `PaginationRange`, `StatusStrip.Root`, `Field.Control`, and `MultiSelect.Item` no longer throw during SSR, and they merge onto the child.
  - A disabled `Button` or `IconButton` with `asChild` now sets `aria-disabled="true"` on the child, also over the child's own `aria-disabled="false"`, and no longer runs its own `onClickCapture`.
  - A disabled `IconButton` now makes the child inert. Before, it set `tabIndex` and the click blocker on a wrapper, so the child stayed focusable and its capture handlers ran.
  - `FocusShortcut.Hint` sets its `hidden`, `aria-hidden`, and `translate` values on the child again.
  - A removable `Chip` keeps its icon, label, and remove button under another `asChild` part, such as `Sidebar.ItemButton`. A streamed custom `icon` also shows.
  - `Tabs.Trigger` with `asChild` puts `role="tab"` and its content on the element that renders, such as the link in `Button asChild`, also without an `icon`. Before, an iconless tab set the tab props on a wrapper span, and the link stayed a second Tab stop. `Sidebar.ItemButton` with an `icon` does the same.
  - A disabled `Tabs.Trigger` or `HeadlessTabs.Trigger` with `asChild` takes its label and its `aria-label` from the element that renders. Around another `asChild` part, such as `Button asChild` on a `<button>`, it no longer nests a button in its own button.
  - `Select.Value` shows the item's text, not the item's host. Before, an `asChild` item host such as a `<button>` rendered inside the trigger button and broke hydration. A `Select.Item` around `Button asChild` makes the inner element the option.
  - The child keeps its own `key` inside a keyed fragment, so a new key remounts it.
  - A child that changes from a plain element to a streamed one no longer remounts, so its state, such as a typed draft, stays.
  - A label that a server component streams in its own row, as text, a number, or a bigint, no longer crashes or empties these `asChild` parts on a refresh after a browser translation: `Select.Trigger`, `Select.Item`, `Tabs.Trigger`, `Combobox.Item` and `Command.Item` with an `icon`, the `DropdownMenu` items with an `icon` or an indicator, `SubTrigger`, and `MultiSelect.Item`, also when the host is a client `Button`, `Anchor`, or `Badge`. It does not yet cover a `Button`, `Anchor`, or `Badge` that a server component renders, a selectable `Chip` with `asChild`, or the iconless `Combobox`, `Command`, and `DropdownMenu` items. A fragment with a `ref` keeps its ref.

- [#2075](https://github.com/ngrok/mantle/pull/2075) [`eb187ec`](https://github.com/ngrok/mantle/commit/eb187ec9bc22f14a950f3021be301074fc0c9963) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SvgOnly`, and each part that renders an `icon` through it, such as `Button`, `IconButton`, and `Icon`, now takes an icon that React Flight sends as a lazy node. A server component sends one when the icon streams in its own row: an async icon component, or a late row in `vite dev`. Before, the render threw `SvgOnly must be passed a single SVG icon as a JSX tag.`

- [#2115](https://github.com/ngrok/mantle/pull/2115) [`e10c86c`](https://github.com/ngrok/mantle/commit/e10c86c31503b73fd08564e910d365a0433ae7b0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Cell` and `DataTable.Cell` now render text in the sans font at `text-sm`, the same font as `Table.Header`. Before, they rendered in the mono font at `text-mono`.

  To keep a column in the mono font, such as a column of IDs or code, add `font-mono text-mono` to its cells. A cell that sets only `font-mono` now renders at the `text-sm` size, so add `text-mono` to keep the smaller mono size.

  ```tsx
  <Table.Cell className="font-mono text-mono" translate="no">
  	{token.id}
  </Table.Cell>
  ```

- [#2126](https://github.com/ngrok/mantle/pull/2126) [`9995977`](https://github.com/ngrok/mantle/commit/9995977de2aa03b32e91d2b195fefecb4f483813) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix a stale scroll edge on `Table.Root`. When a table scrolled to its right edge gained a column, showed a hidden cell, or grew wider than a fixed layout, the right-edge fade and the sticky-column shadow could stay wrong until the next scroll, most often in Safari. The table now updates them in the next frame.

- [#2099](https://github.com/ngrok/mantle/pull/2099) [`c0653e1`](https://github.com/ngrok/mantle/commit/c0653e15865cb038f14dca676ee1106b811ef6ec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A theme change in one tab now always reaches the other open tabs. Before, a tab read the theme from the cookie when another tab broadcast a change, and Firefox and WebKit can deliver the broadcast before the tab sees the new cookie. That tab then kept the old theme. `ThemeProvider` and the inline flash script now apply the theme that the broadcast or the `localStorage` ping carries. A tab ignores a message older than its newest change, so a late message cannot undo a newer choice. A tab tells the others about a change only when its cookie write took. A message from an older mantle still makes the tab read the cookie.

- [`44c8b50`](https://github.com/ngrok/mantle/commit/44c8b50cb862537b54b273f696da70c97addffde) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Toast`: mantle now draws the toast stack itself, and no longer depends on `sonner`. `makeToast`, `Toaster`, and the `Toast` parts keep their API and behavior: the stack, auto-dismiss that pauses on hover, focus, a press, and a hidden page, swipe to dismiss, `Toast.Action`, the `alt+T` hotkey, the polite live region, reduced motion, and all six positions.

  - The lazy chunk that loads before the first toast drops from 9.1 KB to 3.6 KB gzip. The eager code grows by 0.3 KB.
  - In Chromium at 4× CPU throttle, each toast after the first takes about 21 ms to paint, down from about 41 ms, and 21 toasts use 32% less heap.
  - New: `dismissToast(id?)` closes one toast, or every toast when you omit the ID. A test setup that imported `sonner` to call `toast.dismiss()` after each test must call `dismissToast()` instead.
  - The toast list is now `[data-slot="toaster"]`. A test or stylesheet that matched `[data-sonner-toaster]` or `[data-sonner-toast]` must match the new slot.
  - `Toaster` accepts `dir="auto"`. With `"auto"` or no `dir`, the toasts follow the direction of the page.
  - An app that bundles more than one copy of mantle must update every copy together. A `makeToast` from an older copy goes to `sonner`, and this `Toaster` does not show it.
  - `useSwipeToDismiss`: a gesture that travels as far across the direction as along it no longer starts a drag. Before, only a gesture that traveled further across stopped it.

- Updated dependencies [[`2beb998`](https://github.com/ngrok/mantle/commit/2beb99897bf7f7b4f7b6b08093f63ea0aa644df0)]:
  - @ngrok/mantle-icons@0.1.0

## 0.100.4

### Patch Changes

- [#2042](https://github.com/ngrok/mantle/pull/2042) [`b283da5`](https://github.com/ngrok/mantle/commit/b283da5bb99322169bb6a69d53801ce87516ef7d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Color the first screen of a long code block sooner in `Markdown` and `useCodeBlockStream`. When a block of more than 128 lines first reaches the highlight worker, the worker sends the first 64 lines before the rest. The first pass of a grammar is slow, so those lines no longer wait for the whole block. For a static 665-line TypeScript fence, the first screen shows color in about half the time in Chromium and Firefox, and in 13–22% less time in WebKit. The main thread does no new highlighting work: a long block renders once more, when its first screen arrives. The final output does not change.

- [#2038](https://github.com/ngrok/mantle/pull/2038) [`b925fb0`](https://github.com/ngrok/mantle/commit/b925fb00f88a061ca4e23161f5e8dd3afce81c8e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a streamed code block use less memory. `useCodeBlockStream` lines now render each token with no component of its own, and each line with no wrapper `Fragment`, so a 665-line block holds about 29,000 fewer React fibers. On that block, the main-thread JS heap after a stream fell from 13.5 MB to 9.7 MB in Chromium. The rendered HTML, on the server and in the browser, does not change.

- [#2041](https://github.com/ngrok/mantle/pull/2041) [`74ab515`](https://github.com/ngrok/mantle/commit/74ab5154b86f982187c7192828aabf982ec54454) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a streamed code block use less memory. In `useCodeBlockStream` blocks, a finished highlighted line now renders as one escaped HTML string, not one React element for each token. The line that still streams keeps one element for each token, so React patches only the tokens that change. A finished line keeps its elements while a selection touches it. A line with an inline style, a font style, NUL, or CR keeps its elements too. Each token keeps its `<span>` and class, and the HTML from `renderToString` does not change. `escapeHtml` returns the same text in less time, as one flat string, and keeps less memory for a long token.

## 0.100.3

### Patch Changes

- [#2037](https://github.com/ngrok/mantle/pull/2037) [`487c9a5`](https://github.com/ngrok/mantle/commit/487c9a5b2afba86ce4fe3b9bb73985af4e4e906f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a long code fence cheaper to stream in `Markdown` and `useCodeBlockStream`. While a fence is open, the parser now adds each new line to the fence's token, and no longer lexes the whole fence again for each update. `useCodeBlockStream` sends only the new text to its worker. Rendered output does not change.

## 0.100.2

### Patch Changes

- [#2033](https://github.com/ngrok/mantle/pull/2033) [`f1095dd`](https://github.com/ngrok/mantle/commit/f1095dd7a5d5b83847d51576864ede0ea5590b22) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a long code block cheaper to stream. `useCodeBlockStream` lines now render in a `.mantle-code-group` element for each 64 lines, and `mantle.css` gives each group layout containment, so a new line lays out and paints only its own group, unless it widens the block. The line-number gutter of streamed lines also stops a CSS counter that it does not use. In Chromium at 4× CPU, a 665-line fence spent 27% less time in style recalculation and 36% less in layout while it streamed. Code blocks look and behave the same.

- [#2034](https://github.com/ngrok/mantle/pull/2034) [`687c8a7`](https://github.com/ngrok/mantle/commit/687c8a729d2c9e0f33bf7b7ccd9484ef99bd98fc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Time the root crossfade of the `AppLayout` side panel home morph to the moving card: 200ms on ease-out-strong. Before, the card moved in 200ms but the page behind it kept the browser's 250ms crossfade, so apps added their own `::view-transition-old(root)` and `::view-transition-new(root)` rule. Delete that rule when it only matched the morph's clock. The app's other view transitions keep their own root crossfade, and reduced motion still cuts the morph.

- [#2035](https://github.com/ngrok/mantle/pull/2035) [`593ead4`](https://github.com/ngrok/mantle/commit/593ead490a9c1601ff3f6edaa1d852a754f334f2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Give every item part the same `icon` slot. `MultiSelect.Item` now takes `icon`, as `Select.Item`, `Combobox.Item`, `Command.Item`, `DropdownMenu.Item`, `Tabs.Trigger`, and the `Sidebar` rows do. To move a child icon to the prop, run the `item-icon-prop` codemod: https://mantle.ngrok.com/migrations/item-icon-prop-migration

  In each of these parts, the icon now sits in a box one line tall at the top of the row (`data-slot="<part>-icon item-icon"`). It centers on the first line of a label that wraps, so a two-line item needs no `items-start` or margin on the icon. A one-line row looks the same as before.

  `icon` takes one svg or one image-like element, such as an `Avatar`. An icon taller than the line grows the box. A `Tabs.Trigger` with an `icon` and no children centers the icon, so give it an `aria-label`.

  As on `Button`, a row with an icon has 0.125rem less start padding, so the glyph lines up with the text of a row with no icon. A pill `Tabs.Trigger` with an icon and a label does the same. The `Sidebar` rows keep their padding, so the collapsed rail does not move.

  `Select` and `MultiSelect` typeahead skip the text in an item's `icon`, such as an `Avatar`'s initials. The `item-icon-prop` codemod leaves an icon with a `size`, `width`, or `height` in place, because the part's `size-5` would replace it.

## 0.100.1

### Patch Changes

- [#2031](https://github.com/ngrok/mantle/pull/2031) [`150e6a8`](https://github.com/ngrok/mantle/commit/150e6a88738d5ed046bc08072ebedb601310ccba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Cut about 0.26 KB gzip from each bar, line, area, and scatter chart that does not set a `YAxis` `scale`: the engine code of a log axis now ships with `logScale`. A chart that uses `logScale` loads about 0.34 KB more. The charts look and behave the same.

- [#2024](https://github.com/ngrok/mantle/pull/2024) [`e8dd2a6`](https://github.com/ngrok/mantle/commit/e8dd2a672491c734682599b9a2503552d8e44003) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stop the chart axis title CSS from making Chromium restyle the whole page on each DOM change. The title's grid rules tested `:has()` on every element, so any page that shipped them, such as an app that imports `source-all.css`, restyled each element on each insert. A streamed Markdown answer spent 9.2 s of 11.2 s of main-thread time in style recalc, and now spends 0.4 s. The chart Root now turns into a grid when it holds an `AxisTitle`. Charts look and behave the same.

- [#2032](https://github.com/ngrok/mantle/pull/2032) [`d7117d1`](https://github.com/ngrok/mantle/commit/d7117d1c73b10689706c060cc40f63013a1f0483) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update @tanstack/react-virtual from 3.14.28 to 3.14.31.

- [#2030](https://github.com/ngrok/mantle/pull/2030) [`439ce82`](https://github.com/ngrok/mantle/commit/439ce82f73f959411efb958bbe833e69ba829b20) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document where `LineChart.ValueLabels` puts each label. A label sits above its point, except at a dip: a point lower than the point the line joins it to on each side. The line climbs out of a dip on both sides and can cross a label above it, so a dip's label sits below its point. A dip too near the bottom of the plot for its label keeps the label above. The behavior does not change.

- [#2027](https://github.com/ngrok/mantle/pull/2027) [`0fdab8a`](https://github.com/ngrok/mantle/commit/0fdab8a518e736ac94c65a757375501261ac4939) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make the `scrollbar` utility thin in browsers that read `scrollbar-color`: Chrome, Firefox, and Safari 26.2 and later. Those browsers ignore the 8px `::-webkit-scrollbar` width, so with classic scrollbars they drew a full-width scrollbar. The utility now also sets `scrollbar-width: thin` there. A part with a stable gutter, such as `Sidebar.Body` or `AppLayout.Body`, gives the difference back to its content: 5px in Chrome on Linux. Overlay scrollbars reserve no gutter, so they do not change.

## 0.100.0

### Minor Changes

- [#2008](https://github.com/ngrok/mantle/pull/2008) [`c85fd78`](https://github.com/ngrok/mantle/commit/c85fd788469410b5e17b514e4edae2b92901bd65) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout` now runs the morph between a side panel and its home page. Pass `homeActive` to `AppLayout.SidePanelRoot`, `true` on the route where the panel's content is the page, such as an assistant's own route. While it is `true`, `AppLayout.SidePanel` renders nothing. A navigation that flips it, committed in a React transition as React Router does, morphs the page into the open panel or the panel into the page. The panel is an opaque layer with the floating panel's shadow that grows from or folds toward the end edge over a page that holds still, for 200ms on ease-out-strong. With the panel closed, the page fades. A navigation between two other pages, a streaming reply, and a first load run no morph, and reduced motion is a cut, including the browser's root crossfade. On a React without `<ViewTransition>`, the crossing swaps in one frame. The parts render no new elements, and apps copy no CSS.

  Add `AppLayout.SharedPart` around a part both homes render, such as the title, a header action, or the composer, so it glides from its place in one home to its place in the other at its own size. The panel's close button slides out on its own, and a sidebar that yields its lane to the panel glides on the same clock.

  `Sidebar.Root` now closes the mobile sheet on every navigation in the document, with no router coupling: a link, a command palette, a router's `navigate()`, Back and Forward, and a search-param change. It listens to the Navigation API's `navigate` event only while the sheet is open, so the sheet starts to close before the router commits and never covers a view transition. A hash jump and a download keep it open. Without the Navigation API, a `Sidebar.ItemButton` link press and Back and Forward close it, and the new `navigationKey` prop covers the rest. Set `closeMobileOnNavigate={false}` to opt out. Apps can delete their own close-on-navigate effects.

  The Chat and Assistant Across Routes recipes merge into one Assistant recipe at https://mantle.ngrok.com/recipes/assistant, and both old URLs redirect there. If your app copied the old Assistant Across Routes recipe, delete its `<ViewTransition>` wrapper and its view transition stylesheet, and pass `homeActive` to `AppLayout.SidePanelRoot` instead. Mantle now owns the morph and its CSS.

- [#1996](https://github.com/ngrok/mantle/pull/1996) [`d3811c4`](https://github.com/ngrok/mantle/commit/d3811c45fae4fb611c55a3795ac145bb5946ff36) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a right y axis to line, bar, area, and scatter charts. Compose a second `YAxis` with `side="right"` and set `yAxis="right"` on each series that reads it: `LineChart.Line`, `BarChart.Bar`, `AreaChart.Area`, `ScatterPlot.Point`, or a `LineChart.Line` drawn over bars. `ReferenceLine` takes `yAxis="right"` too. Each axis has its own scale. The right axis puts a round value on each left grid line when it can, so one set of grid lines reads on both sides. The legend lists the left axis's keys first and the right axis's keys at its far end. Labels show as you write them; put the side in a label when your readers need it.

  A right-axis series or reference line throws without a `YAxis side="right"`. A right-axis series also throws without a series on the left axis, in a 3D scatter plot, or when it would join a stacked chart's pile. Horizontal bars take no right axis. A `YAxis` `domain` under a bar or an area throws when it leaves out zero.

  Breaking: the chart Roots no longer take `yDomain`. Set `domain` on the `YAxis` part instead: `<LineChart.Root yDomain={[0, 100]}>` becomes `<LineChart.YAxis domain={[0, 100]} />`. Each axis sets its own range this way. `BarChart.YAxis` and `AreaChart.YAxis` keep the zero minimum (`[0, number | "auto"]`). A chart with no `YAxis` can no longer fix its range. To migrate, run the codemod: `npx --yes --package=@ast-grep/cli@0.51.3 ast-grep scan --rule node_modules/@ngrok/mantle/dist/migrations/chart-y-axis-domain.yml --update-all <path>`. Migration guide: https://mantle.ngrok.com/migrations/chart-y-axis-domain-migration

### Patch Changes

- [#2004](https://github.com/ngrok/mantle/pull/2004) [`cbb108c`](https://github.com/ngrok/mantle/commit/cbb108c288ea6dd9cdb91175be80040722edd911) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `app-layout-card` morph now reads as the panel sliding over the page. The moving card paints above the rest of the page and casts the floating panel's shadow while it moves. Add `app-layout-card-under` to a page card's `enter` and `exit` view transition classes to hold it still and opaque under the moving card, and `app-layout-card-alone` to a card that fades in or out with no card to morph into. Give `app-layout-card-alone` to any named card that can enter or leave with no pair, such as a page whose panel may be closed: CSS cannot tell a lone `app-layout-card` from a paired one, so without the class it keeps the frame and shadow until the transition ends. Reduced motion stays a cut.

  The Assistant Across Routes recipe uses both classes, says why the transition is required, and has a test that fails when the recipe drops part of it.

- [#2001](https://github.com/ngrok/mantle/pull/2001) [`e58c19b`](https://github.com/ngrok/mantle/commit/e58c19b082d3eafde1463d800f3c693c98afdf78) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `AxisTitle` to line, bar, area, and scatter charts. Compose it inside an axis to name that axis: `<LineChart.XAxis><LineChart.AxisTitle>Time of request</LineChart.AxisTitle></LineChart.XAxis>`. The title is HTML text, so screen readers and search engines read it. The x title sits under the plot, and it also heads the x column of the screen-reader data table in place of the `xKey`. A y title reads bottom to top on the left, and top to bottom beside a right axis. On horizontal bars, each title moves with its axis.

  The title stays on one line and truncates with an ellipsis; set `className="whitespace-normal"` to let it wrap. The chart places each title in its own grid cell, so the order of the parts does not move it, and CSS sets its position before the chart paints. A chart with no title keeps its layout. A 3D scatter plot labels its own frame and shows no title. `XAxis` and `YAxis` now take an `AxisTitle` element as `children`. A consumer `hidden` class on the Root still hides a titled chart.

- [#2005](https://github.com/ngrok/mantle/pull/2005) [`08f47be`](https://github.com/ngrok/mantle/commit/08f47bec55d936d776e1a8794c65112fdbdde72f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep a chart legend's right-axis keys at the right edge when a narrow legend wraps. The right-axis keys now sit in one group at the far edge, so a key that wraps stays over its axis instead of starting at the left edge.

- [#2003](https://github.com/ngrok/mantle/pull/2003) [`72771be`](https://github.com/ngrok/mantle/commit/72771be41ddb877e380089b9a0152cbefa31038c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a log scale to the chart y axis. Import `logScale` from `@ngrok/mantle/bar-chart`, `@ngrok/mantle/line-chart`, or `@ngrok/mantle/area-chart`, and pass it to the `YAxis` `scale`: `<BarChart.YAxis scale={logScale} />`. The default is `"linear"`, and a chart that does not import `logScale` ships none of its code. A log axis spaces each power of ten evenly and ticks at powers of ten with compact labels (`1K`, `1M`). Each side takes its own scale, and a log side keeps ticks of its own instead of the left grid lines. A switch between scales glides the marks, and reduced motion jumps.

  With `scale={logScale}`, `domain` takes `[number | "auto", number | "auto"]` on every family. A positive end is kept. An `"auto"` end, or one at or below zero, follows the data: the minimum is a power of ten at least one decade below the smallest positive value, so the smallest bar keeps a length. A value at or below zero has no mark; the tooltip, the data table, and the announcements still read it. The chart description tells a screen reader that the axis uses a log scale, and the Root gets `data-y-scale="log"`. A log axis throws on a scatter plot and on the left axis of a stacked chart, where the stack is; a right axis of a stacked chart takes it.

  Breaking: `BarChartYAxisProps`, `LineChartYAxisProps`, and `AreaChartYAxisProps` are now unions of a linear and a log variant, so an `interface` can no longer extend them (TS2312). Use a type alias with an intersection instead: `interface MyYAxisProps extends BarChartYAxisProps { … }` becomes `type MyYAxisProps = BarChartYAxisProps & { … }`. Code that only passes props to `YAxis` does not change.

- [#2021](https://github.com/ngrok/mantle/pull/2021) [`5c132ef`](https://github.com/ngrok/mantle/commit/5c132efca16c0298d7f3493c72c54cdd16eb2dd0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Cut the JavaScript of each chart. A bar chart ships no line or area paint code, and a line or area chart ships no bar paint code: each series part now brings the paint code of its own mark. A bar chart loads about 1.9 KB gzip less, a line or area chart about 1.3 KB less, and a scatter plot about 3.6 KB less. A bar chart that also draws a `LineChart.Line` loads about 0.6 KB more. The charts look and behave the same.

- [#1994](https://github.com/ngrok/mantle/pull/1994) [`49a6ead`](https://github.com/ngrok/mantle/commit/49a6eadf3c06f30e9d7324b84a6a03b84ce53941) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Draw a line or an area over bars. Compose `LineChart.Line` or `AreaChart.Area` inside a vertical `BarChart.Root`: the series runs through each category's center on the shared y axis, takes no bar slot, and joins no stack. The tooltip, the keyboard announcements, the data table, the copy button, and the legend list it. A stacked total counts the bars alone. `AreaChart.Area` also composes inside `LineChart.Root`, and `LineChart.Line` inside `AreaChart.Root`. A bar inside a line or area chart still throws, and the error now says why.

- [#2009](https://github.com/ngrok/mantle/pull/2009) [`64cd422`](https://github.com/ngrok/mantle/commit/64cd422922e493ce8506aa953a485ce131332aaa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `LineChart.XAxis` and `AreaChart.XAxis` take `domain` to fix either end of a linear or time x axis, as `YAxis` does: a number, a `Date` on a time scale, or `"auto"`. Marks past a fixed end clip at the plot edge. Hover and the arrow keys stop at the rows inside the domain. The data table ignores the domain and holds the same rows as before. A new domain glides, and it jumps under `prefers-reduced-motion`.

  `LineChart.ReferenceLine` and `AreaChart.ReferenceLine` take `x` instead of `y` for a dashed vertical marker, such as zero on a distribution or a deploy on a time axis.

  ```tsx
  <LineChart.XAxis domain={[-0.1, 0.1]} />
  <LineChart.ReferenceLine x={0} />
  ```

- [#2006](https://github.com/ngrok/mantle/pull/2006) [`0734126`](https://github.com/ngrok/mantle/commit/07341266342cde739874a528c0728df5c31b6ef2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the layout shift of a `CodeBlock` with an `ExpanderButton` when a streamed response flushes the code before the button. The code painted at full height until the button arrived. Now `CodeBlock.Root` finds the button in its children on the server, so the code paints collapsed in the first chunk.

- [#2010](https://github.com/ngrok/mantle/pull/2010) [`ca4e1a4`](https://github.com/ngrok/mantle/commit/ca4e1a4d042eb56c10c6703ce96984f678aca4ec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.DialogContent` opens and closes with no motion. A palette opens from a keyboard chord many times a day, and the 200ms zoom and the backdrop fade read as lag. The panel and the backdrop now show and hide at once.

- [#2020](https://github.com/ngrok/mantle/pull/2020) [`40ff2c7`](https://github.com/ngrok/mantle/commit/40ff2c748a26f55ab56b04cdba43dc7abeeb82f9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DataTable.EmptyRow` no longer moves the scroll position of a vertically scrolled ancestor when it measures its content again, such as after a resize or a change to the empty content. Before, each measurement could make the row shorter for a moment, and the ancestor then lowered its scroll position and kept it lowered.

- [#2000](https://github.com/ngrok/mantle/pull/2000) [`7dfef2b`](https://github.com/ngrok/mantle/commit/7dfef2b84a4eefd07338ff21ab0753bb6de6b681) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Center `DataTable.EmptyRow` content in the visible width of the table. Before, a table wider than its container, such as one on a phone, centered the empty state in the full scroll width, so it showed off screen. The content now stays in view while the table scrolls.

- [#2002](https://github.com/ngrok/mantle/pull/2002) [`441807f`](https://github.com/ngrok/mantle/commit/441807f5506325e92c5af4a672d99ece6283afdd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Build the design tokens with postcss 8.5.34. The published files do not change.

- [#1959](https://github.com/ngrok/mantle/pull/1959) [`700b980`](https://github.com/ngrok/mantle/commit/700b980230cc32fbcdeba75f22566fc9856bc9dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add an `icon` prop to the parts that show a leading icon beside their text: `Sidebar.ItemButton`, `Sidebar.DisclosureTrigger`, `DropdownMenu.Item`, `DropdownMenu.CheckboxItem`, `DropdownMenu.RadioItem`, `DropdownMenu.SubTrigger`, `Command.Item`, `Combobox.Item`, and `Tabs.Trigger`. It works as `icon` on `Button` and `Select.Item` does: pass the icon in `icon` and the text as children. The part sizes the icon, keeps it from shrinking, and puts it before the label, also under `asChild`. A size class on the icon element wins.

  An icon passed as a child still works. To move call sites to the prop, run the codemod in the guide: https://mantle.ngrok.com/migrations/item-icon-prop-migration

  A disabled `Tabs.Trigger` with `asChild` no longer gives a link's render-function children to its `<button>`, where React warned. Give a disabled link a static label.

  A `Combobox` pick and `DropdownMenu` typeahead skip the text inside a mantle `Icon`, such as an svg `<title>`.

  `Button` with `asChild` keeps a router link's render-function children callable, such as a `NavLink`'s. Before, it rendered no text.

- [#2007](https://github.com/ngrok/mantle/pull/2007) [`87de4c5`](https://github.com/ngrok/mantle/commit/87de4c501599d8d46fa4483ebcfd66b0619fc550) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `LineChart.ValueLabels`. It paints a formatted label above each point of one line. When the plot is too narrow for every label, the chart keeps the first label, every Nth label after it, and the last label, so no two labels overlap. When even the first and the last collide, the last label alone paints. A chart without the part loads no label code.

- [#1999](https://github.com/ngrok/mantle/pull/1999) [`61e332e`](https://github.com/ngrok/mantle/commit/61e332eccd961acd8076b81d09d00dec32276a6e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover.Trigger` `openOnHover`: when a controlled parent closes a hover open by itself, the hover open now ends. The parent's next open moves focus into the content, and a hover on another trigger no longer closes it.

- [#1959](https://github.com/ngrok/mantle/pull/1959) [`700b980`](https://github.com/ngrok/mantle/commit/700b980230cc32fbcdeba75f22566fc9856bc9dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar` adds collapsible groups: `Sidebar.Disclosure`, `Sidebar.DisclosureTrigger`, and `Sidebar.DisclosureList`. In the expanded sidebar and the mobile sheet, a group folds its rows in place. In the collapsed sidebar, the group's icon opens the same rows as a flyout beside it, on a click, a tap, Enter, or Space, and after a short hover with a mouse. The rows are links in the page's tab order, not a menu. A row that becomes `current` opens its group, and a closed group that holds the current page shows the current-row fill.

  A float from `useFloat` that loses its `popover` attribute while it is open no longer throws when it closes. An open `Popover` that a native modal `<dialog>` covered when it opened now shows when that modal closes.

  `Dialog` and `Sheet` no longer give Escape to an open disclosure inside them, such as an `Accordion` trigger or a sidebar group. Only a combobox or a control with `aria-haspopup` keeps Escape for its popup.

  The ⌘B / Ctrl+B sidebar chord does nothing while another modal dialog is open, because the page under the modal is inert. This holds also when focus has left the modal for the page.

- [#2021](https://github.com/ngrok/mantle/pull/2021) [`5c132ef`](https://github.com/ngrok/mantle/commit/5c132efca16c0298d7f3493c72c54cdd16eb2dd0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - When a hover moves from one `Sidebar.Disclosure` icon to another on the collapsed rail, the old flyout now closes in the same render that opens the new one. Before, both groups could show as open for one frame.

- [#1959](https://github.com/ngrok/mantle/pull/1959) [`700b980`](https://github.com/ngrok/mantle/commit/700b980230cc32fbcdeba75f22566fc9856bc9dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.ItemButton` ends a long name in an ellipsis. Before, a row with an icon cut its name off mid-word. The row now wraps each run of its text in a `<span data-slot="sidebar-item-button-label">`, also under `asChild`. The wrapper also keeps a translated page from crashing when an icon mounts before the row's name.

## 0.99.0

### Minor Changes

- [#1985](https://github.com/ngrok/mantle/pull/1985) [`0ae85d1`](https://github.com/ngrok/mantle/commit/0ae85d113a30dbadf26d07ec5617444c163ab8f3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Breaking: `useOffsetPagination` takes `listSize: number | null`, and a `listSize` of `0` now means an empty list. `null` means the size is not known yet, such as while the list loads: the hook keeps the stored page, does not reset it, and does not call `onPageClamp`. `0` clamps like any other size, so `onPageClamp` reports page 1, and a list that empties and refills starts on page 1. Before, the hook read `0` as a list that loads and did not report the clamp. To migrate, pass `null` where a call passed `0` while its data loads, for example `data?.length ?? null` in place of `data?.length ?? 0`. Without this change, a call with `onPageClamp` rewrites a reload on page 4 to page 1 while its data loads. Leave a `0` that means an empty list. Migration guide: https://mantle.ngrok.com/migrations/offset-pagination-loading-list-size-migration

### Patch Changes

- [#1983](https://github.com/ngrok/mantle/pull/1983) [`f856aa9`](https://github.com/ngrok/mantle/commit/f856aa9a6c27e978c1af80ac4ed1aca0ae94ce6f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `BarChart.EmptySlot`. Compose it with a `label` to paint an outlined empty bar at each row where no series has a value (`null` or a missing key), in stacked, grouped, and horizontal bars. The tooltip, the keyboard announcement, and the data table say the label there. A `0` stays a reading: it paints no outline and reads `0`. The outline does not change the value axis. Without the part, a row with no value is a gap, as before. The tooltip's `HoverSnapshot` gets an `emptySlotLabel` field for that row, so a custom `children` readout can render it.

- [#1988](https://github.com/ngrok/mantle/pull/1988) [`b940b29`](https://github.com/ngrok/mantle/commit/b940b291c1a055c7218b0010b65448ae41d5f067) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fit the chart tooltip readout inside its plot in `BarChart`, `LineChart`, `AreaChart`, `ScatterPlot`, and `WorldMap`. A card that clips its content, such as `Panel` or `Table`, no longer cuts off the last rows of a chart with many series. The readout now lists series by value, largest first, so its order can differ from before. It shows at most `maxRows` series rows (a new `Tooltip` prop, default `8`) and only the rows that fit the plot. The rest fold into a "+N more" row. The readout is no wider than its chart, so a long label wraps. The keyboard announcement still gives every value, and so does the data table for the rows it shows. `WorldMap` keeps its drawn order. A `children` readout does not change.

- [#1987](https://github.com/ngrok/mantle/pull/1987) [`7b00ce4`](https://github.com/ngrok/mantle/commit/7b00ce48e1f951b90d344f3f8653b073658a75d4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the layout shift of a `CodeBlock` with an `ExpanderButton` on page load. The server HTML painted the code at full height, and hydration then collapsed it. Now a `mantle.css` rule collapses the code when `CodeBlock.Root` holds a `CodeBlock.ExpanderButton`, so the server HTML paints the code collapsed. A `max-h-*` class on `CodeBlock.Code` still sets the collapsed height. With scripting off, the button cannot expand the code, so the button hides and the code drops the default collapsed height.

- [#1989](https://github.com/ngrok/mantle/pull/1989) [`96afb51`](https://github.com/ngrok/mantle/commit/96afb51cb891f104717da87533488f33e981f783) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a closed `Tooltip.Content`, `HoverCard.Content`, or `Popover.Content` skip its float setup until it opens the first time. In a benchmark of 500 closed tooltips (development React, Chromium), the mount took about 19% less time. Server output, the open and close behavior, and the exit transition do not change.

- [#1991](https://github.com/ngrok/mantle/pull/1991) [`610e549`](https://github.com/ngrok/mantle/commit/610e549233083acb6d6cdf6cbb1708ca9d16b9b1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep a `HoverCard` open while a pointer rests on the link or the card, or the link has focus, and close it `closeDelay` after neither holds it (WCAG 1.4.13). Before, a pointer that left a focused link closed the card, and a focus move closed it at once. The keyboard no longer enters the card: its links and buttons leave the Tab order.

- [#1991](https://github.com/ngrok/mantle/pull/1991) [`610e549`](https://github.com/ngrok/mantle/commit/610e549233083acb6d6cdf6cbb1708ca9d16b9b1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `HoverCard.Root` `openDelay` now defaults to `300` (was `100`), the same delay as `Popover.Trigger` `openOnHover`, so a pointer that passes over a link does not open its card. Pass `openDelay={100}` to keep the old timing.

- [#1991](https://github.com/ngrok/mantle/pull/1991) [`610e549`](https://github.com/ngrok/mantle/commit/610e549233083acb6d6cdf6cbb1708ca9d16b9b1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `HoverCard` opening on a tap. A tap focuses the link, and that focus opened the card on a touch screen. `HoverCard.Trigger` called `preventDefault()` on `touchstart` to stop it, but React adds that listener as passive, so the call did nothing. Now the focus that a touch press causes opens nothing, as in `Tooltip`. A keyboard focus still opens the card.

- [#1993](https://github.com/ngrok/mantle/pull/1993) [`39459fa`](https://github.com/ngrok/mantle/commit/39459fa2e29ec879c4ebc4457d29cbe9777982c7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover.Trigger` `openOnHover`: a hover open nested in another hover open keeps its parent open while the pointer crosses the gap between them. A hover open keeps focus off an `autofocus` field in the content. A `Popover.Close` that covers the trigger no longer lets the popover open again under a pointer that does not move.

- [#1990](https://github.com/ngrok/mantle/pull/1990) [`6d1c465`](https://github.com/ngrok/mantle/commit/6d1c46590e774a9dc0a9f03bcad9bca1c6ed8edb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `openOnHover` to `Popover.Trigger`. A mouse or pen that rests on the trigger for 300ms opens the popover, and a tap, `Enter`, or `Space` still open it, so an info icon works on touch screens too. A hover open does not move focus. It stays open while the pointer moves onto the content, and it closes when the pointer leaves both or on `Escape`. A press on the trigger, or a press or focus in the content, keeps it open as a normal open, and a press on the trigger moves focus into the content. With `presentation="auto"`, a hover never opens the drawer. Without the prop, nothing changes.

- [#1995](https://github.com/ngrok/mantle/pull/1995) [`808621e`](https://github.com/ngrok/mantle/commit/808621e8747b985dfd5f910e9563ffcc0d4f8e75) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make each `StatusStrip.Segment` smaller in the HTML. The segment paint moves to one `status-strip-segment` utility in `mantle.css`, so each segment carries one short class in place of about 400 bytes of classes. Only a segment with a share between 0 and 1 writes an inline style. A server-rendered list of 50 strips of 30 segments goes from 727 KB to 172 KB of HTML (6.0 KB to 1.8 KB gzipped). The paint does not change. A `bg-*` class on a segment still replaces the fill above 0. Set `--status-strip-fill` or `--status-strip-track` on one segment to give it its own color, such as a threshold color.

## 0.98.0

### Minor Changes

- [#1979](https://github.com/ngrok/mantle/pull/1979) [`971ec80`](https://github.com/ngrok/mantle/commit/971ec806071d2fc6ccaab74a0f0f81fdaaca1bb9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `StatusStrip` (`@ngrok/mantle/status-strip`): a row of equal segments over time, such as one segment for each hour or day, each shaded by its share of the time in one state. It renders on the server with no client JavaScript.

  - `StatusStrip.Root` renders a `<span>` grid of equal columns (`data-slot="status-strip"`). It is `role="img"`, and its type requires `aria-label` or `aria-labelledby`. When nearby text already says the same thing, pass `aria-hidden` in place of a name: the root then has no role. An empty name throws.
  - `StatusStrip.Segment` takes a required `value`: a share from 0 to 1, or `null` for no data. A share above 0 fills with `--status-strip-fill` (default `var(--color-accent-600)`), from 35% strength up to full at 1. A segment at 0 fills with `--status-strip-track` (default `var(--color-gray-300)`), and a segment with no data is empty between two lines in the track color, at its top and bottom, so it does not read as 0. A value outside 0 to 1, such as `NaN`, throws. Each segment takes its own `title`. It stamps `data-slot="status-strip-segment"` and `data-share` (`"no-data"`, `"none"`, `"some"`, or `"all"`).
  - Both parts take `asChild`.

  Docs: https://mantle.ngrok.com/components/data-display/status-strip

### Patch Changes

- [#1975](https://github.com/ngrok/mantle/pull/1975) [`cc0168b`](https://github.com/ngrok/mantle/commit/cc0168bba5d5ee61127b952c482ad2064d7b56d2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `Message.Root`'s `speaker` so it names the `<article>` when the message has no `Message.Content`, such as a message that holds only images. Before, the article had no name. You no longer need an `aria-label` for this case. When you omit `speaker`, nothing changes.

- [#1974](https://github.com/ngrok/mantle/pull/1974) [`36f1e08`](https://github.com/ngrok/mantle/commit/36f1e0885e4bf871a95cee54ba2e4b6ae7fe1995) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix two `useOffsetPagination` gaps with a controlled `page` or page size:

  - Fix: the render that applies a `setPageSize` change now returns `currentPage`, `pageSize`, `offset`, and `totalPages` for the new size, when the parent owns either the page or the size. Before, that render mixed the new page with the old size. A parent that copies `currentPage` back to its own state then stored the wrong page: for 15 items, page 2 at 10 a page with `setPageSize(5)` landed on page 2 (items 6 to 10) instead of page 3 (items 11 to 15).
  - Fix: a navigation call to another page, or a parent move to another page such as a back move, now cancels a `setPageSize` change that waits for the controlled `page`. Before, a later move to the page that the resize asked for applied its size.
  - Add `onPageClamp(page)`, an opt-in callback. When a shorter list clamps the controlled `page`, the hook calls it with `currentPage`, so the stored page follows the clamp and a list that grows back stays on the page the reader saw. Write the page in place of the current history entry, such as with `setSearchParams(params, { replace: true })`: a new entry traps the back button. The hook does not call it while `listSize` is 0. Pair it with `resetPageOnListSizeChange: false` so a list that loads keeps the page in the URL. The hook also waits until the parent commits a page that the hook requested, and a list reset does not repeat a clamp to page 1. Without `onPageClamp`, the hook reports no clamp, and a parent that already writes the clamped page back keeps working.

- [#1976](https://github.com/ngrok/mantle/pull/1976) [`37f2f01`](https://github.com/ngrok/mantle/commit/37f2f01751e1a234226b7d82d6497d377768e22f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PaginationRange` takes `total={null}` while the count is not known, such as while the rows load, and a new `loadingLabel` prop with the text to show then, such as "Loading domains…". The same live region shows the label, then the count when the total is known (or no text for an empty list), so a loading table needs no second `role="status"` element. A screen reader announces a change after mount, such as the first count or a refetch. A label present at mount is not announced. `offset` and `pageSize` are still checked while `total` is `null`. See https://mantle.ngrok.com/components/navigation/pagination#loading.

- [#1977](https://github.com/ngrok/mantle/pull/1977) [`8f25c51`](https://github.com/ngrok/mantle/commit/8f25c51dddbc707182665b4feed763934557ff11) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `closedby` to `Sheet.Content` and `Dialog.Content`, after the HTML `closedby` attribute of `<dialog>`. With `closedby="closerequest"`, a press outside the panel does not close the sheet or dialog, and `onPointerDownOutside` and `onInteractOutside` do not run. Escape and the close parts still close it. Use it on a sheet with `modal={false}` that holds a card form, so a stray click or a press on a password manager's menu does not lose the input. The [native dialog migration guide](https://mantle.ngrok.com/migrations/0027-native-dialog-migration) now covers it. The default, `"any"`, keeps the current behavior.

## 0.97.1

### Patch Changes

- [#1972](https://github.com/ngrok/mantle/pull/1972) [`2478296`](https://github.com/ngrok/mantle/commit/2478296314e62f5d228ac64b7646ae6366912752) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add GitHub footnotes to `Markdown`. A reference, `[^1]`, renders as a superscript link to its note, and the notes render in a footnote list at the end, in the order of their first reference, with links back to each reference. A half-typed reference shows nothing while the answer streams. No opt-in is needed.

- [#1971](https://github.com/ngrok/mantle/pull/1971) [`b48baaf`](https://github.com/ngrok/mantle/commit/b48baafb2ef545ea9d4e17c5f974d77450d10b26) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `speaker` to `Message.Root`. It sets the speaker label that `Message.Content` renders for a screen reader and that names the `<article>`, such as `speaker="Error"` or `speaker="Tool result"`. The label and the article's name always agree. `from` still sets the layout. When you omit `speaker`, the label stays "You said:" or "The assistant said:". See https://mantle.ngrok.com/components/ai/message#name-the-speaker.

- [#1970](https://github.com/ngrok/mantle/pull/1970) [`4e0c786`](https://github.com/ngrok/mantle/commit/4e0c786e79b48e55b5568ec0c8ec40fd17d4ea15) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix how `useOffsetPagination` handles a page size change:

  - A change to the `pageSize` prop no longer calls `onPageChange`. A parent that keeps `page` and `pageSize` in the URL now keeps the page that a back or forward move restores. Without `onPageSizeChange`, a `pageSize` change still moves the hook's own page to 1.
  - Add `onPageSizeChange(pageSize, page)`. Pass it with `pageSize` to own the page size, as `page` with `onPageChange` owns the page. `setPageSize` then reports the size and the page in this one callback and does not call `onPageChange`, so a parent writes both URL params in one navigation.
  - Behavior change: `setPageSize` no longer resets to page 1. It moves to the page that holds the first item of the current page, clamped to the last page. A size that is not a positive whole number does nothing. For example, page 6 at 20 a page (items 101 to 120) becomes page 3 at 50 a page (items 101 to 150).

- [#1969](https://github.com/ngrok/mantle/pull/1969) [`3bb7a3d`](https://github.com/ngrok/mantle/commit/3bb7a3d5310bd7f1e4fd4cdd64922cf21f1d966b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ToolCall.Root` takes a new `status`, `"requested"`, for a call that the view shows but whose result it will never get. For example, a captured request whose response ended with `finish_reason: "tool_calls"` holds the call but not the result. The row shows a neutral dashed-circle icon and the word "Requested", and `data-status="requested"` styles it. Use `running` while the view still waits for a live result. See [Tool Call states](https://mantle.ngrok.com/components/ai/tool-call#states).

  Existing `status` values do not change. If your code maps every `ToolCallStatus` value, such as with `satisfies Record<ToolCallStatus, …>` or an exhaustive `switch`, add a `requested` case.

## 0.97.0

### Minor Changes

- [#1956](https://github.com/ngrok/mantle/pull/1956) [`bcf162b`](https://github.com/ngrok/mantle/commit/bcf162b0c49f1ce6a48aa8139c7a2e1db63346ed) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Drawer`, a panel that slides up from the bottom edge of the screen. It follows a swipe down to close, springs back from a short drag, fades its light scrim with the drag, and rises above the on-screen keyboard. `useSwipeToDismiss` takes an `onMove` option, and `active` receives the pointer event.

- [#1968](https://github.com/ngrok/mantle/pull/1968) [`b765172`](https://github.com/ngrok/mantle/commit/b7651723e513f0270256a2a19c0ad2cb7421bd0e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `FocusShortcut`, and remove `keyboardShortcut` from `Query.Input`. This is a breaking change. Read the [Query Input Focus Shortcut migration guide](https://mantle.ngrok.com/migrations/query-input-focus-shortcut-migration), and run its codemod: `pnpm -w run migrate query-input-focus-shortcut <path>` from a mantle checkout, or `npx --yes --package=@ast-grep/cli@0.51.3 ast-grep scan --rule node_modules/@ngrok/mantle/dist/migrations/query-input-focus-shortcut.yml --update-all <path>` in your project.

  `FocusShortcut` (`@ngrok/mantle/focus-shortcut`) makes the slash key (`/`) move focus into one field from anywhere on the page. It wraps any focusable field: `Input`, `InputCapture`, `TextArea`, `Combobox.Input`, or `Query.Input`. The key still types a slash in any text control, and it does nothing with Meta, Ctrl, or Alt held, while an IME composes, on a key repeat, or while the field is disabled, not displayed, or behind a modal. When two fields have the shortcut, `/` goes to the field that mounted first and can take focus.

  - `FocusShortcut.Root` connects a field to its hint. It renders no element.
  - `FocusShortcut.Field` merges `aria-keyshortcuts="/"` onto its child, and keeps the child's own shortcuts in the list. It joins `focus-shortcut-field` onto the child's `data-slot`.
  - `FocusShortcut.Hint` renders the `/` key as a `Kbd` (`data-slot="focus-shortcut-hint kbd"`) where you place it. It shows only while the field is empty, enabled, and not focused, on a device that can hover. Otherwise it carries the native `hidden` attribute. It takes `asChild`.

  Docs: https://mantle.ngrok.com/components/forms/focus-shortcut

### Patch Changes

- [#1967](https://github.com/ngrok/mantle/pull/1967) [`da33aab`](https://github.com/ngrok/mantle/commit/da33aab685b62b4098b771e40f9ff6dbe62cbab7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `Drawer` and `Popover` drawer gestures, focus, and names:

  - A drag up stretches the `Drawer` panel, which stays on the bottom edge, and no longer lifts it off the edge.
  - A press on a menu trigger in a `Drawer` header opens the menu and lets the drag pick an item. It no longer moves or closes the drawer.
  - `useSwipeToDismiss` ends a drag when a control in the handle stops its `pointerup`, so a later mouse move no longer drags the target. A control that stops its own `pointermove` still keeps the drag.
  - A `Drawer` that a controlled owner reopens during its exit slides back from where it is. It no longer jumps to the bottom edge to start again.
  - A `Popover` drawer takes its name from the text of its trigger, also inside a `Dialog`. Chromium no longer gives it an empty name.
  - A `Popover` with `presentation="auto"` that opens, or mounts open, under another open modal overlay opens as a popover, which stays hidden until that overlay closes. It no longer opens a second modal that takes focus.
  - A `Sandbar` also slides away under a drawer that opens from a popover in the bar. Its controls leave the Tab order there, also a child with `visibility: visible`. A dialog that opens from that drawer still shows.

- [#1965](https://github.com/ngrok/mantle/pull/1965) [`c3511ca`](https://github.com/ngrok/mantle/commit/c3511ca79f3e1352d504fc1dfb8c343115bdef57) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix two bugs of `Popover` with `presentation="auto"` on a phone. A `Drawer.Close` in `Popover.Content` now closes the enclosing `Drawer`, as it does when the popover floats. A press on the drawer's backdrop no longer reaches a clickable parent of the trigger, such as a table row. The same fix applies to the backdrop of a `Dialog`, `AlertDialog`, `Sheet`, and `Drawer`. To see every backdrop click, a native click listener now needs the capture phase.

- [#1956](https://github.com/ngrok/mantle/pull/1956) [`bcf162b`](https://github.com/ngrok/mantle/commit/bcf162b0c49f1ce6a48aa8139c7a2e1db63346ed) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `presentation` to `Popover.Root`. With `"auto"`, a popover opens in a `Drawer` on a phone (a viewport below `sm` with a touch pointer) and as a popover elsewhere. It decides at each open. The drawer code loads after the popover mounts, and only on a phone. `Popover.Content` stamps `data-presentation`. A `Sandbar` slides away while a drawer is open.

## 0.96.1

### Patch Changes

- [#1960](https://github.com/ngrok/mantle/pull/1960) [`3f58e92`](https://github.com/ngrok/mantle/commit/3f58e92ede297a210f3bf7b3a42d2464eedc7e52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The 0002 codemod now drops the `column` prop when it rewrites an action column's header to `DataTable.ActionHeader`. Before, it kept `column={props.column}`, which `DataTable.ActionHeader` does not take, so the rewritten code failed typecheck.

- [#1962](https://github.com/ngrok/mantle/pull/1962) [`827fe20`](https://github.com/ngrok/mantle/commit/827fe20e212b6cbdeaa286a7cf03b1820759e95f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The 0002 codemod now drops the `props` parameter from an action column's `header` arrow when it only passed `props.column`. Before, the rewrite left `header: (props) =>` with `props` unused, so an app with `noUnusedParameters` failed typecheck.

- [#1961](https://github.com/ngrok/mantle/pull/1961) [`b8bdabb`](https://github.com/ngrok/mantle/commit/b8bdabb9ffae896645972ff2c2494c69a7b03439) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `scroll-fade-*` utilities set no mask on an element that cannot scroll. Before, each one painted an all-black mask that cost a mask layer on each paint. This applies to `Table`, `Tabs.List`, `Sidebar.Body`, `Breadcrumb.List`, `CodeBlock.TabList`, and `Conversation.Viewport`. In WebKit, a Markdown answer that streams tables into a chat had about 40% less frame overrun time. Chromium and Firefox showed no change. A container that scrolls fades as before.

  An empty `Conversation.Viewport` now shows its focus ring when it has keyboard focus. Before, the mask clipped it.

- [#1953](https://github.com/ngrok/mantle/pull/1953) [`6c34969`](https://github.com/ngrok/mantle/commit/6c34969adae13065b80d2901e31b9aa58ff7d544) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An open `AppLayout.SidePanel` now collapses an expanded `Sidebar.Root` when its `AppLayout.Workspace` row is narrower than the lane your app sets in `@theme` with `--container-side-panel-lane`. Before, the collapse read the window against a fixed 56.5rem while the panel floated at your lane, so a wider lane left the sidebar and the panel out of step. The collapse and the float now read the same container query, so they move together when the row resizes or a stylesheet loads late.

- [#1953](https://github.com/ngrok/mantle/pull/1953) [`6c34969`](https://github.com/ngrok/mantle/commit/6c34969adae13065b80d2901e31b9aa58ff7d544) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Markdown` takes `truncated` for an answer that ended before it finished, such as one the reader stopped or one whose stream failed. Its unfinished syntax at the end stays closed, as it rendered while streaming, so `**bol` stays bold after the stop and after a reload. Set it from the answer's stored status.

  `Conversation.Root` takes `stopped`. When the reader stops an answer, screen readers hear "Answer stopped." in place of "Answer ended.". The chat recipe sets both.

## 0.96.0

### Minor Changes

- [#1876](https://github.com/ngrok/mantle/pull/1876) [`8b07508`](https://github.com/ngrok/mantle/commit/8b07508c53088846f29b9f4cb1fefc3fe2398d9b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Attachment` at `@ngrok/mantle/attachment`: a file attached to a chat message, as a chip.

  - `Attachment.List` is the list of chips, which wrap.
  - `Attachment.Root` is one chip. Set `busy` while your app reads the file, and the chip sets `aria-busy`.
  - `Attachment.Preview` shows a 32-pixel thumbnail of an image, or a file icon without `src`.
  - `Attachment.Name` shows the file's name, truncates, and sets `translate="no"`.
  - `Attachment.Size` formats a size in bytes, such as "1.5 KB".
  - `Attachment.Remove` is an icon button with a required `label`.

  Docs: https://mantle.ngrok.com/components/ai/attachment

- [#1940](https://github.com/ngrok/mantle/pull/1940) [`7298a40`](https://github.com/ngrok/mantle/commit/7298a403171c50b5be1f6025add85c7210bf55c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock` scopes three styles without `:has()`, so a streamed block no longer restyles all of its lines for each line that a stream inserts:

  - The copy-button space on the first two lines comes from a sibling selector on a `CodeBlock.CopyButton` before the code, not `:has()`. A copy button after the code no longer reserves the space on highlighted lines; put it first, as the docs show (migration 0033, step 7).
  - `CodeBlock.Code` sets `data-foldable` on its `<pre>` when the highlighted HTML has fold toggles. The fold gutter and fold line height key off that attribute, not `pre:has(.mantle-code-fold-toggle)`. A `<pre>` that you render yourself with folding HTML must set `data-foldable` too.
  - The folded `⋯` marker shows after a collapsed fold toggle through a sibling selector, not `.mantle-code-line:has(> .mantle-code-fold-toggle[aria-expanded="false"])`.

  Docs: https://mantle.ngrok.com/components/data-display/code-block#api-reference

- [#1891](https://github.com/ngrok/mantle/pull/1891) [`1fb6a16`](https://github.com/ngrok/mantle/commit/1fb6a1622c19683e01bda5cd46663293c4a806e1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `Combobox.Item` pick now writes the text that the item's children show into the input, not its `value`. The input is a plain text input, so it shows only that text, never the item's icons, avatars, badges, or other elements. The text skips `hidden` and `aria-hidden` parts, such as an icon or an avatar. `value` stays the value that `Combobox.Root` holds and submits, so an item can pick an ID and show a name. A preset `value` or `defaultValue`, a controlled `value` that changes, and a form reset now show the item's text too, also on the server, where the input was empty before. An item with no text to read shows its `value`. Long text stays on one line and ends with an ellipsis.

  An item whose children show other text than its `value` changes: filter on the shown text, and submit the value with `name` on `Combobox.Root`, not on `Combobox.Input`. Read the [migration guide](https://mantle.ngrok.com/migrations/0034-combobox-item-text-migration).

- [#1909](https://github.com/ngrok/mantle/pull/1909) [`9e07185`](https://github.com/ngrok/mantle/commit/9e071850f31142c3b7e56294b05886be2814d1b3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Highlighted code renders with less markup. A token has a short color class, such as `tk` for a keyword, in place of an inline `style="color:var(--shiki-token-…)"`, and a token in the foreground color has no element. `mantle.css` draws the line number from a CSS counter, and the fold caret and the fold ellipsis as pseudo-elements. Lines are separated by a newline, so the code's `textContent` is the code, with no line numbers. An empty line holds one space, as before, so each browser copies it as a blank line. A 29-block Markdown answer drops from 123 KB to 52 KB of code markup, and from 1,641 to 1,046 elements in its code.

  Breaking: the elements `.mantle-code-line-number`, `.mantle-code-fold-caret`, and `.mantle-code-fold-ellipsis` are gone, and so are `data-slot="line-number"`, `"line-content"`, `"fold-toggle"`, and `"fold-ellipsis"`. Style the number through `pre[data-mantle-line-numbers="true"] .mantle-code-line::before`. `decorateHighlightedHtml`'s `showLineNumbers` has no effect: the `<pre>`'s `data-mantle-line-numbers` shows the numbers. A `<pre>` that is not `CodeBlock.Code` needs `data-slot="code-block-code"` and `data-syntax-highlighted` to color the tokens. Upgrade `@ngrok/mantle-server-syntax-highlighter` and `@ngrok/mantle-vite-plugins` with this version. A call site that renders `CodeBlock` with `mantleCode()`, the Vite plugin, or `useCodeBlockStream()` changes nothing. Migration guide: https://mantle.ngrok.com/migrations/0033-compact-code-markup-migration

- [#1870](https://github.com/ngrok/mantle/pull/1870) [`5f0580f`](https://github.com/ngrok/mantle/commit/5f0580f260d39b481aa111739d46577693cba367) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Conversation` and `Message`, the chat transcript parts.

  `Conversation` at `@ngrok/mantle/conversation` is a chat transcript that follows the newest message while an answer streams:

  - `Conversation.Viewport` follows the end while the reader is at the end. When the reader scrolls up by any means, the view stays where they put it. It follows again when they scroll back to the end, press `Conversation.ScrollButton`, or send a message. The bottom edge fades with `scroll-fade-b` while newer text is below the view; the top does not fade. It reserves the scrollbar's space on both sides, so centered content lines up with a centered composer. It takes no Tab stop of its own.
  - `Conversation.ScrollButton` is a round button at the bottom right of the viewport that goes back to the newest message. It shows only while the end is out of view, and grows in and out. Its fill stays solid when you hover it, so the transcript does not show through.
  - `Conversation.Content` is an ARIA feed of the messages, named with `aria-label`. One message at a time is in the tab order, as in Claude's chat: the newest, or the one the reader focused. Up and Down move focus between messages, and Control+End and Control+Home move focus past the conversation, such as to the composer. Page Up, Page Down, Space, Home, and End scroll. A visually hidden hint describes the keys; translate it with `keyboardHint` on `Conversation.Root`.
  - `Conversation.Root` owns the chat's one status announcement. Set `streaming`, and screen readers hear "Answering…" when an answer starts and "Answer ended." when it ends. It stamps `data-scrolled-up` while the end is out of view, and `data-streaming` while `streaming` is set.

  The viewport preserves a place restored by `useScrollAnchor`, including the top of a long transcript. Loading older history does not resume following. The scroll button respects reduced motion and moves focus to the newest message before it becomes inert. A `conversation-label` wrapper protects translated loading text when it changes to a transcript.

  `Message` at `@ngrok/mantle/message` is one message of a chat:

  - `Message.Root` renders an `<article>` with `from="user"` or `from="assistant"`, and stamps `data-from`. It takes keyboard focus, and the focus ring goes around it.
  - `Message.Content` renders a person's message in a bubble and the assistant's answer as full-width prose. It starts with a visually hidden speaker label.
  - `Message.Pending` marks an answer on its way with a pulsing dot.
  - `Message.Actions` holds actions such as copy.

  Docs: https://mantle.ngrok.com/components/ai/conversation and https://mantle.ngrok.com/components/ai/message

- [#1906](https://github.com/ngrok/mantle/pull/1906) [`47f23e4`](https://github.com/ngrok/mantle/commit/47f23e4bf76be17ceb9208cd47cbdb89cddf9585) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ConversationOutline`, a list of the person's messages in a long chat, as Amp's conversation outline does.

  `ConversationOutline` at `@ngrok/mantle/conversation-outline` composes with `Conversation` and `Message`:

  - `ConversationOutline.Trigger` is an icon button that opens the outline. Put it in the chat's header at every width, once the person has sent a few messages.
  - `ConversationOutline.Content` is a popover that lists the messages. It flips above the trigger when there is no room below, and closes on Escape or a press outside. When it opens, focus moves to the current message's item.
  - `ConversationOutline.Item` is one message, as one line of text. Pass the `id` of its `Message.Root` as `target`. A press closes the outline, scrolls the message to the top of the transcript, and moves focus to it. The item of each message in view carries `data-in-view` and shows in the strong color. The current one carries `aria-current="location"`.

  A jump up while an answer streams stays at the message. `Conversation.Viewport` follows the end again as usual: when the reader scrolls back to the end, presses `Conversation.ScrollButton`, or sends a message. The jump respects reduced motion.

  Docs: https://mantle.ngrok.com/components/ai/conversation-outline

- [#1921](https://github.com/ngrok/mantle/pull/1921) [`57ee149`](https://github.com/ngrok/mantle/commit/57ee1499b931dc38d170a39d028e3b79b8e36b75) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Panel` in `@ngrok/mantle/panel`: the look of `AppLayout.SidePanel` as a part of its own, so a surface outside the app shell can use the same presentation. `Panel.Root` renders an `<aside>` card (pass `asChild` for another element), `Panel.Header` is a toolbar row on the same band as `AppLayout.Header`, `Panel.Body` is the scroll region, and `Panel.Footer` is a bar pinned to the bottom. It has no open state. Each part stamps a `data-slot`: `panel`, `panel-header`, `panel-body`, and `panel-footer`. See the [Panel docs](https://mantle.ngrok.com/components/structure/panel).

  `AppLayout.SidePanel`, `AppLayout.SidePanelHeader`, `AppLayout.SidePanelBody`, and `AppLayout.SidePanelFooter` now render the `Panel` parts. Their look and behavior do not change. The card inside `AppLayout.SidePanel`'s `<aside>` carries `data-slot="panel"`. The header, the body, and the footer keep their `app-layout-side-panel-*` slot and join the matching `panel-*` slot after it, as in `data-slot="app-layout-side-panel-header panel-header"`. A selector with `~=`, such as `[data-slot~=app-layout-side-panel-header]`, keeps matching. A selector that matches the whole attribute, such as `[data-slot="app-layout-side-panel-header"]`, no longer does: change it to `~=`.

  The line under `AppLayout.Header`, `AppLayout.SidePanelHeader`, and `Panel.Header` now uses `border-separator` in place of `border-card-muted`, as the [Borders and dividers](https://mantle.ngrok.com/base/colors#borders-and-dividers) rule says for a divider. The card edges keep `border-card-muted`. Merge `border-card-muted` on the header to keep the old line.

- [#1865](https://github.com/ngrok/mantle/pull/1865) [`6853b70`](https://github.com/ngrok/mantle/commit/6853b70f7f7ae2fd8db4c84418d079aca3bd4b62) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `PromptInput` at `@ngrok/mantle/prompt-input`: the message box of a chat.

  - `PromptInput.Root` renders a native `<form>`, so you read the message in `onSubmit` or `action`. Its frame draws the focus ring when a control inside it has focus. Set `streaming` and `onStop` while an answer streams. It stamps `data-streaming` while `streaming` is set.
  - `PromptInput.TextArea` grows with its text up to `max-h-48`. Enter submits the form and Shift+Enter adds a line. On a touch screen, Return adds a line. The Enter that confirms an input method editor (IME) candidate does not submit, in Safari too. While an answer streams, the field stays editable and Enter does not submit.
  - `PromptInput.Footer` holds the message's controls.
  - Set `onFilesAdd` on `PromptInput.Root` to take files. `PromptInput.AttachButton` opens the file picker, and a drop on the frame or a paste into the field also passes files. A paste with both text and files keeps the native text insertion. The frame stamps `data-drag-over` while files drag over it.
  - `PromptInput.Dictate` is a toggle that turns speech into text in `PromptInput.TextArea` with the browser's speech recognition. Each final phrase replaces the selection and runs the field's `onChange`. The browser supplies spacing; `maxLength` limits the edit. Disabled and read-only fields stay unchanged. Dictated edits do not enter the browser's undo history. The toggle reports `aria-pressed` while it listens. After an error or the end of a session, press it to start again. Disabling the toggle ends the session. It renders nothing on the server and in browsers without speech recognition.
  - `PromptInput.Submit` sends the message, and stops the answer while one streams. It is one button in both states, so focus stays on it.

  Enter activates the form's default submit button, including its click handler and submission overrides. A disabled default button blocks Enter, including a button inside a disabled fieldset. Stopping an answer does not submit the next draft.

  Composed triggers cannot change the send/stop button type. Enter preserves default-button behavior when the composer is portaled into another window.

  Docs: https://mantle.ngrok.com/components/ai/prompt-input

- [#1729](https://github.com/ngrok/mantle/pull/1729) [`1fa7ea0`](https://github.com/ngrok/mantle/commit/1fa7ea0b922e64b669b6e399a04a9de0a8ab3c18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add comparison and match operators, typed keys, grouping, and an expression tree to `@ngrok/mantle/query-filter`.

  - A key with `type` (`"text"`, `"enum"`, `"number"`, `"date"`, `"duration"`, or `"boolean"`) and `getValue` takes operators, and the engine runs them: `name:=api`, `name:api*`, `name:*api`, `replicas:>3`, `replicas:<=3`, `replicas:2..5`, `created:<2026-01-01`, `created:>7d`, and `uptime:>90s`. Set `operators` to limit a key to what your backend runs. A value that does not parse for its type, or an operator the key does not accept, paints as invalid, matches no item, and is a problem in `checkFilterQuery` (`"invalid-value"` or `"unsupported-operator"`).
  - `NOT` and a leading `!` exclude, as `-` does. Parentheses group: `(is:shared OR is:new) -name:api*`. `OR` binds looser than `AND`, and both bind looser than `NOT`.
  - `parseFilterExpression` returns the query as a tree of `and`, `or`, `not`, `facet`, and `text` nodes, with the comma lists, the negations, and the constants normalized. Compile it to your backend's query language.
  - `defineRemoteFilterGrammar` accepts `syntax: "full"` and typed keys.
  - `formatFacet` takes an optional `grammar`, and writes the value the way that grammar reads it.
  - `getEffectiveNegations(tokens)` reads whether each token excludes in effect, through each `NOT` and each negated group around it.
  - The suggestions offer the comparisons of a number, date, or duration key, recent windows such as `>7d` for a date key, `true` and `false` for a boolean key, and the exact, prefix, and suffix forms of a word typed into a text key. `Query.Legend` names the comparisons and groups when the grammar has them.
  - `filterItemsByQuery` compiles the query into one test before it scans. In our benchmark of 50,000 items, `is:active` went from 1.43 ms to 0.88 ms, and no filter query got slower. Parsing a query costs about 0.1 µs more.

  This is a breaking change:

  - `FilterToken` has three new kinds: `"not"`, `"group-start"`, and `"group-end"`. Handle them where you switch on `token.kind`.
  - `FilterKeyDefinition` is a union of a key with `matches` and a typed key with `getValue`. Narrow a key with `definition.matches != null` before you call `matches`.
  - Under the `"full"` and `"conjunction"` syntax, a term that starts with `!`, the bare word `NOT`, and a term that starts with `(` now parse as structure, and a later `)` closes the group. Quote such a term to keep searching for it: `"!important"`. `quoteFilterValue` now also quotes a value with a parenthesis, a leading `=` or `*`, or a trailing `*`, so a typed key reads it as text. Groups nest 32 deep at most.

  See the [migration guide](https://mantle.ngrok.com/migrations/0032-query-filter-operators-migration).

- [#1718](https://github.com/ngrok/mantle/pull/1718) [`e3308ac`](https://github.com/ngrok/mantle/commit/e3308acbabb0bd4fea3bfa089db8b17eb6fecdc2) Thanks [@nricky8](https://github.com/nricky8)! - Add `Chip` for compact values, at `@ngrok/mantle/chip`. A chip can show a label, a leading
  icon, or a removable value with a named remove button. Set `selectable` to
  render a toggle button with `aria-pressed`. Set `size` to a step of the `Button`
  scale, from `"xs"` (the default) to `"xl"`. Set `appearance` to `"pill"` (the
  default) for a fully rounded chip, or to `"square"` for small corner radii. A long pill label ends in an ellipsis. `aria-disabled`
  styles a chip as disabled and disables its remove button. The
  `chip-label` slot keeps text safe when the browser translates a page. The
  component exposes `data-slot`, `data-appearance`, `data-size`, `data-state`, and
  `data-locked` for styling. See the
  [Chip docs](https://mantle.ngrok.com/components/forms/chip).

  `MultiSelect.Tag` now renders a `square` `Chip` at the `sm` size, so it also
  carries `data-appearance="square"` and `data-size="sm"`. Its layout does not
  change. Its remove icon is more opaque, so it meets the 3:1 contrast that WCAG asks
  for a control. A locked tag now stamps `data-locked=""` in place of `data-locked="true"`. Select it with
  `data-locked:` or `[data-locked]`, not `[data-locked="true"]`.

- [#1873](https://github.com/ngrok/mantle/pull/1873) [`269eb6b`](https://github.com/ngrok/mantle/commit/269eb6be6cb6df3501112d6693ebb3b2f3157615) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Reasoning` and `ToolCall`, the steps of a chat answer. Each one folds under a one-line row and starts closed, so the answer stays what the reader sees first.

  - `Reasoning` at `@ngrok/mantle/reasoning` holds a model's reasoning. Set `streaming` on `Reasoning.Root`, and `Reasoning.Trigger` reads "Thinking…" and pulses. After that it shows its children, such as "Thought for 4 seconds", or "Reasoning". `Reasoning.Content` holds the text. `Reasoning.Root` stamps `data-streaming` while `streaming` is set.
  - `ToolCall` at `@ngrok/mantle/tool-call` holds one tool call. `ToolCall.Root` takes `status`: `"running"`, `"done"`, `"failed"`, or `"interrupted"`, and stamps `data-status`. `ToolCall.Trigger` shows an icon and a word for the state beside its children. `ToolCall.Name` shows the tool's name in code type and sets `translate="no"`. `ToolCall.Content` holds the arguments and the result, such as two `CodeBlock`s.

  Docs: https://mantle.ngrok.com/components/ai/reasoning and https://mantle.ngrok.com/components/ai/tool-call

- [#1903](https://github.com/ngrok/mantle/pull/1903) [`466dcce`](https://github.com/ngrok/mantle/commit/466dcce90c620446de0c0e2219c21154ada2263f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table` and `DataTable` columns now get equal shares of the spare width, and cells stay on one line.

  - With no `width`, a `Table.Cell` keeps its value on one line. The column asks for the full value and shares the spare width with the other columns. When the row is too narrow, the value truncates with an ellipsis, and the column holds at least 6rem. `Table.Header` also stays on one line.
  - `Table.Cell` and `Table.Header` take a `width` prop: `"fit"` never truncates, for a short value such as a date or a status, and `"wrap"` lets prose wrap. `DataTable` columns read the same value from `meta.width`, which now also takes `"wrap"`.
  - A table with a header row of 2 to 24 cells is a CSS grid: each column gets an equal share of the spare width, so the column with the longest values no longer takes most of the row. A first column of `DataTable.ControlCell` and a last column of `DataTable.ActionHeader` stay as narrow as their controls. A table too narrow for its columns scrolls, as before. A table with no header row, with more than 24 columns, or with a spanning cell in its last header row keeps the table layout.
  - Each part sets its ARIA role (`table`, `rowgroup`, `row`, `columnheader` or `rowheader`, `cell`), so screen readers keep the table semantics in the grid. A cell with `colSpan` also sets `aria-colspan`.
  - A `"fit"` column no longer gives its spare width to the other columns. It gets its own share.
  - A `w-*` or `max-w-*` class on a cell or header does nothing: the grid sizes each column. `min-w-*` sets a column's least width. A `vertical-align` class such as `align-top` does nothing in the grid; use `content-start`.
  - A cell with no `width` wraps its children in a `<div data-slot="table-cell-content">`.

  Breaking: a cell whose text wrapped now truncates. Pass `width="wrap"` to keep it wrapping. The codemod adds it where the cell's `className` wraps text. See https://mantle.ngrok.com/migrations/0035-table-column-width-migration.

- [#1905](https://github.com/ngrok/mantle/pull/1905) [`72a3d90`](https://github.com/ngrok/mantle/commit/72a3d905c3686d95da95bddc1797bdd75c96a2ba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Work` at `@ngrok/mantle/work`. It folds the reasoning and the tool calls of one chat answer under one toggle that reads "Show work" or "Hide work". Set `streaming` on `Work.Root`, and the work shows while the answer streams and folds away when it ends. The reader's choice wins: a press on the toggle, or a press or a find-in-page match in a step while the answer streams, keeps the work the way the reader left it. `Work.Root` stamps `data-streaming` while `streaming` is set.

  `ToolCall.Trigger` and `Reasoning.Trigger` now show their caret only on hover, keyboard focus, or while open. On a touch screen the caret always shows, and the row is taller to tap.

  Docs: https://mantle.ngrok.com/components/ai/work

### Patch Changes

- [#1897](https://github.com/ngrok/mantle/pull/1897) [`b74644c`](https://github.com/ngrok/mantle/commit/b74644c6d0395ea1d970778d791bca9ecfab938e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An `Accordion` section that a find-in-page or fragment-link reveal opens now stays open when the root accepts the open at once and the browser draws two frames before React commits it. Before, WebKit and Firefox could hide the accepted section again and drop its full height. The check for a refused reveal now starts after the commit, and a new reveal cancels the check of an earlier one.

- [#1918](https://github.com/ngrok/mantle/pull/1918) [`7d63eaa`](https://github.com/ngrok/mantle/commit/7d63eaa96f2510c86d67318b7023f68cb89a68db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A border with no color class now draws in the separator color, not the text color. In Tailwind v4 a bare `border-b` was `currentColor`: black in light mode and white in dark mode. Any `border-*` color class, such as `border-current`, still wins. Write the color class anyway: `border-separator` for a divider, the surface token such as `border-card-muted` for an edge, and `border-form` for a control.

  Docs: https://mantle.ngrok.com/base/colors#borders-and-dividers

- [#1889](https://github.com/ngrok/mantle/pull/1889) [`4b498fc`](https://github.com/ngrok/mantle/commit/4b498fc2982e38399ac1c2a82eae7a072b66401a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.CopyButton` announces "Copied" in one shared `role="status"` region at the end of the page, or of the dialog around it, and no longer renders a region of its own. An answer with 29 code blocks held 29 regions; now it holds one. `ThemeSwitcher` and the `CopyButton` of `BarChart`, `LineChart`, `AreaChart`, and `ScatterPlot` use the same region. The chart copy buttons no longer render a `live-region` beside them. The region's `data-slot` is now `shared-status`, not `theme-switcher-status`. The region has `aria-atomic="true"`, like `LiveRegion`, and clears 7 seconds after each message, so a screen reader does not find an old "Copied" at the end of the page. The region lives in the closest `<dialog>` or `aria-modal="true"` element, also across a shadow root, else in `<body>`. A new region takes its first message after a paint, so a screen reader sees it empty first.

  A `CodeBlock.CopyButton` whose `onClick` cancels a click within 2 seconds of a copy now shows the copy icon again. Before, the check icon stayed.

  `CodeBlock.CopyButton` renders its copy and check icons as one `<svg>`, and CSS swaps them on a new `data-copied` attribute. It does not render `IconSwap`. Mount of a 29-fence Markdown answer at 4× CPU slowdown drops about 6%.

  Each `ThemeSwitcher` press now announces, also when another control reset the theme and the region still holds the same text. `CodeBlock.CopyButton` swaps its icons on its own `data-copied` only, not on an ancestor's.

- [#1909](https://github.com/ngrok/mantle/pull/1909) [`9e07185`](https://github.com/ngrok/mantle/commit/9e071850f31142c3b7e56294b05886be2814d1b3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A code block fold opens and closes with motion, the same as `Accordion`: the lines grow or shrink and fade in 200ms on a strong ease-out, and a second click turns the motion back from where it is. With reduced motion, the fold opens and closes at once.

- [#1951](https://github.com/ngrok/mantle/pull/1951) [`ac670a7`](https://github.com/ngrok/mantle/commit/ac670a7e18c77ff110aab77ec745606d32f03c3d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Streamed code folds once its stream ends, the same as pre-rendered code. `useCodeBlockStream` takes `complete`: while it is `false`, each line of a language that folds makes room for the fold gutter, so the toggles shift no code when they appear; once it is `true`, the worker computes the fold ranges in one pass. `Markdown` passes it, so a fence folds when the answer stops streaming. A caller that leaves `complete` unset sees no change. Streamed code folds at brackets and indentation; JSX element and Bash keyword folds stay server-only.

  A brace inside a regex, such as `/[{]/`, no longer moves a fold.

- [#1945](https://github.com/ngrok/mantle/pull/1945) [`ab514c6`](https://github.com/ngrok/mantle/commit/ab514c6b9631b90e0416484dc3f2babaeef12970) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - While a `CodeBlock.Code` streams its lines in, such as a fence in a `Markdown` answer, its line numbers draw in one sticky column for each group of 64 lines, in place of a sticky number on each line. The numbers look and pin the same, and a long block costs less layout on each update, most of all in Safari. Once the stream ends and the block has its fold ranges, each line draws its own number again. Code with pre-rendered HTML is unchanged.

  Until the stream ends, two hooks do not apply to the numbers:

  - A rule on `.mantle-code-line::before`. Style the streaming numbers through `.mantle-code-gutter::before`.
  - A `--mantle-line-number-start` that you set in CSS. The streaming numbers start at 1, because `useCodeBlockStream` has no start option.

  A streamed block keeps the gutter when its caller never passes `complete`, or when its language does not fold.

  `CodeBlock.Code` now sets `dir="ltr"` on its `<pre>`, so code reads left to right in a right-to-left page. Before, the lines aligned right, the numbers moved to the right edge, and the bidi algorithm moved punctuation, such as the `;` at the end of a line. The copy button stays at the top right, at the end of the first lines, as in a left-to-right page. Set `dir` on `CodeBlock.Code` to change it.

- [#1942](https://github.com/ngrok/mantle/pull/1942) [`4663665`](https://github.com/ngrok/mantle/commit/4663665d1f2195061d3b734a1df96f59123a18bb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `CodeBlock.Code` that renders streamed lines, such as a fence in a `Markdown` answer, now does less work for each update. It renders its lines in groups of 64, and only a group with a changed line renders again. It also no longer escapes the whole code as HTML on each update, because streamed lines never read that HTML. The output is the same.

- [#1802](https://github.com/ngrok/mantle/pull/1802) [`081bca2`](https://github.com/ngrok/mantle/commit/081bca231b893db48b2e150344e2b6bcac8e7866) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `useCodeBlockStream`, which highlights code in the browser as it streams, for a `CodeBlock` whose code is not known on the server. It tokenizes in a worker, and only the lines that changed since the last update. A grammar loads only when a block uses its language.

- [#1893](https://github.com/ngrok/mantle/pull/1893) [`f70cf16`](https://github.com/ngrok/mantle/commit/f70cf16dfd2e79ef7206d259a48a9e0d4253cd4a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Combobox.ContentFooter`, and move `MultiSelect.ContentFooter` out of the listbox.

  A footer holds controls such as a "Show expired" switch, an "Upload certificate" button, or "Load more". It renders at the bottom of the open popover, after the `role="listbox"` element and not in it, because a listbox holds only options and groups. The keyboard contract is the same for both components:

  - Tab from the input moves to the footer's first control, and the list stays open.
  - Shift+Tab from that control returns to the input.
  - Tab from the last control moves to the control after the field and closes the list.
  - Escape closes the list and returns focus to the input. A press outside still closes it.
  - Arrow keys in the input still move through the options.

  `Combobox.Content` and `MultiSelect.Content` stay the `role="listbox"` element, with their props, `ref`, `className`, and `asChild`. A popover box around the listbox now holds the footer, with `data-slot="combobox-popup"` or `"multi-select-popup"`, and carries `data-side` and the border and shadow. A footer control that turns disabled or unmounts while it has focus returns focus to the input. A press outside a `Combobox` now closes its list even when focus is in the footer.

  With no footer, Tab from an open `MultiSelect` input now leaves the field and closes the list, as it does in `Combobox`. It did nothing before.

  Docs: https://mantle.ngrok.com/components/forms/combobox#with-a-footer

- [#1910](https://github.com/ngrok/mantle/pull/1910) [`ecc0c1f`](https://github.com/ngrok/mantle/commit/ecc0c1f3a94f861d012b01791649f44b726489de) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox.ItemValue` now animates the line under the typed match. When a match appears, its line grows from the left. When the typed text stops matching, the line sinks out of view, and a Backspace during the exit brings it back from its current position. Reduced motion shows the end state at once. While the line leaves, the last match keeps its own span with `data-autocomplete-value`, so the line leaves from the same text. A match at a new place in the label grows in on its own.

- [#1899](https://github.com/ngrok/mantle/pull/1899) [`eaa77a4`](https://github.com/ngrok/mantle/commit/eaa77a40ba356bd19c4cf2c9bb6077b2c97d583c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox.ItemValue` now marks the typed match with an accent underline, not a heavier weight. Before, the heavier match was wider, so the option text moved as the user typed, and the match was hard to see. The underline has at least 3:1 contrast on each row background in light and dark themes, and it stays in forced-colors mode.

- [#1893](https://github.com/ngrok/mantle/pull/1893) [`f70cf16`](https://github.com/ngrok/mantle/commit/f70cf16dfd2e79ef7206d259a48a9e0d4253cd4a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A Tab into `Combobox.Input` or `MultiSelect.Input` now opens the list, as a click does, also after Escape closed it. Focus from script, such as a dialog's autofocus or the return from a pick or the footer, still opens nothing.

- [#1927](https://github.com/ngrok/mantle/pull/1927) [`530e2fb`](https://github.com/ngrok/mantle/commit/530e2fb87b4c82c111bb7570a30d39a68dc67c55) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Conversation.Viewport` draws no focus ring. Before, a click in the blank space of the transcript focused the viewport, and the next key press drew the browser's ring around the whole transcript. Only the focused `Message.Root` draws the ring. When no message is left, such as after the focused one leaves, focus falls back to the viewport, and the viewport draws the ring.

- [#1898](https://github.com/ngrok/mantle/pull/1898) [`5f60db7`](https://github.com/ngrok/mantle/commit/5f60db7e32bcdbcd36ef140b2f6b1fa2d70b6248) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix disabled `asChild` items in `Combobox`, `MultiSelect`, `Select`, `Command`, and `DropdownMenu`:

  - A child's own `onClickCapture` does not run on a click.
  - A middle click on a disabled `Combobox.Item` or `MultiSelect.Item` link does not open it in a new tab.

- [#1895](https://github.com/ngrok/mantle/pull/1895) [`6dd1f35`](https://github.com/ngrok/mantle/commit/6dd1f358c83398e3559c4e8bcbe2729b35e68631) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix disabled items in `Combobox`, `MultiSelect`, `Select`, `Command`, and `DropdownMenu` so a click runs no click handler, as on a disabled button. This covers a handler on an `asChild` child and on a function child's element, and an `asChild` link does not navigate. A `Combobox.Item` with no `value` is disabled, so it also ignores a click.

  - A scripted or assistive click on a disabled `Select.Item` no longer blanks the trigger label.
  - Disabled `Combobox.Item` and `MultiSelect.Item` rows show the default cursor.

- [#1943](https://github.com/ngrok/mantle/pull/1943) [`8d2ec67`](https://github.com/ngrok/mantle/commit/8d2ec67b8d91f34b3cfd11480929a0d8fd02a383) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document every data attribute that mantle components render.

  - Each part's JSDoc and its docs page now list each `data-*` attribute it renders, with its values and meaning. This includes internal markers such as `data-mantle-popup`, `data-value`, and `data-closing`.
  - Each component record in `dist/agent.json` has a new `dataAttributes` field, read from the docs page's API reference. `/api/components.json` and the MCP `get` tool serve the same data.
  - `Table.Root`'s data attributes are now a JSDoc table, not a list. The `Query` JSDoc tables use the `Data Attribute` column name.

  Docs: https://mantle.ngrok.com/components/navigation/tabs#api-reference

- [#1931](https://github.com/ngrok/mantle/pull/1931) [`821ce77`](https://github.com/ngrok/mantle/commit/821ce77577e92677b639c2daebd77115004e2e0c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `@ngrok/mantle` no longer depends on `class-variance-authority`. `Button`, `IconButton`, `ButtonGroup`, `Tabs`, `Alert`, and `Flag` pick their classes from plain variant maps. Their props and the classes they render do not change. A page with a `Button` or `Tabs` loads about 0.3 to 0.5 KB less JavaScript (gzip). `VariantProps` from `@ngrok/mantle/types` keeps its result, and it now also accepts a function whose props argument is required.

- [#1884](https://github.com/ngrok/mantle/pull/1884) [`1b600a0`](https://github.com/ngrok/mantle/commit/1b600a01e37824425fe629c55c7d27f4342feea6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the stale Radix, Ariakit, and cmdk mentions from the package README, the `radix-ui` keyword, and the `MultiSelect` and `Command` JSDoc. Mantle builds on native HTML and its own behavior hooks.

- [#1917](https://github.com/ngrok/mantle/pull/1917) [`d146614`](https://github.com/ngrok/mantle/commit/d146614a1a7359a9ac6d5b36cac518a3bb1669d2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Open `DropdownMenu` from a click with no press, as a screen reader or `element.click()` sends.

  `DropdownMenu.Trigger` opened only on a pointer press or a key. A screen reader that activates the button with a click got no menu. Now that click toggles the menu and moves focus to its first item. A pointer click and Enter or Space work as before.

  In tests, `fireEvent.click(trigger)` and `trigger.click()` now open the menu and focus its first item. A test that clicked the trigger only to check that its row does not react now also gets the menu, and a first item that is a link with `prefetch="intent"` can start its prefetch. Mock that request, or assert on what the row does.

  Docs: https://mantle.ngrok.com/components/overlays/dropdown-menu

- [#1887](https://github.com/ngrok/mantle/pull/1887) [`c4b0bf1`](https://github.com/ngrok/mantle/commit/c4b0bf142b93dabbb192ec773ca3a0d2edff39dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A float no longer gives Escape to a Radix popper that renders inside it without a portal. Mantle renders no Radix poppers. A Radix popper that portals to `<body>` (the Radix default) does not change.

- [#1917](https://github.com/ngrok/mantle/pull/1917) [`d146614`](https://github.com/ngrok/mantle/commit/d146614a1a7359a9ac6d5b36cac518a3bb1669d2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep a `DropdownMenu` submenu on screen when neither side of its menu has room.

  On a narrow screen, a `DropdownMenu.SubContent` can have no room to the right or the left of its menu. It went off the screen before. Now it covers part of its menu and stays 8px inside the viewport, as a native menu does. A submenu whose trigger scrolls off the screen still follows it. `Tooltip`, `Popover`, and `HoverCard` do not change.

  Docs: https://mantle.ngrok.com/components/overlays/dropdown-menu

- [#1936](https://github.com/ngrok/mantle/pull/1936) [`a538f92`](https://github.com/ngrok/mantle/commit/a538f928ddbf2e13413a98fd1c0ae42ee2e1c51c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Let a modified click on a link item leave the link to the browser without a pick, in `Combobox`, `Select`, and `MultiSelect`.

  A `Combobox.Item` with `asChild` around a link picked on each click. A ⌘-click, a Ctrl-click, a Shift-click, or an Alt-click leaves the link to the browser, which opens it in another tab or window or downloads it, but the pick also wrote the item's text into the input and closed the list in this tab. Now such a click picks nothing, so this tab keeps its text and its value, as a link in `Tabs` or `DataTable` does. When the browser moves focus to a new tab, the list closes as on any blur. A plain click picks as before.

  Docs: https://mantle.ngrok.com/components/forms/combobox

- [#1932](https://github.com/ngrok/mantle/pull/1932) [`fe9ef76`](https://github.com/ngrok/mantle/commit/fe9ef7649a7a6449976cb0a91f23c2fb395d6864) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep `Select`, `Combobox`, and `MultiSelect` options out of the Tab order, and close an open `Combobox` or `MultiSelect` list when focus leaves the input for anything but a footer control. Since `Combobox.ContentFooter` ([#1893](https://github.com/ngrok/mantle/issues/1893)), a `Combobox` that was the last control on the page sent Tab to an `asChild` link option and kept the list open. Now Tab leaves the field and the list closes, as in 0.95.0.

- [#1941](https://github.com/ngrok/mantle/pull/1941) [`6548e63`](https://github.com/ngrok/mantle/commit/6548e63644c762b43201d6ca7ac41c522f40234f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The streaming caret of `Markdown` finds the last paragraph, heading, or list item with `:last-child`, not `:not(:has(+ *))`. With the sibling `:has()` rule on the page, Chromium restyled much of a long answer for each update as it streamed. The caret shows in the same places, and the `:last-child` tests add no specificity, so a consumer override still wins the same way.

- [#1802](https://github.com/ngrok/mantle/pull/1802) [`081bca2`](https://github.com/ngrok/mantle/commit/081bca231b893db48b2e150344e2b6bcac8e7866) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Markdown` at `@ngrok/mantle/markdown`, a renderer for a Markdown answer that streams in, such as an AI assistant reply. While `streaming`, it closes unfinished syntax at the end of the text, such as `**bo` or an open fence, so the answer never flashes raw Markdown. It reads CommonMark and GitHub Markdown with its own lexer, which takes linear time on any input. It lexes only the text after the last finished block, and a finished block does not render again. Code fences render as `CodeBlock` and tables as `Table`. The answer is not a live region: the root is `aria-busy` while it streams, and the docs show how a chat announces the start and end of an answer. Links and images with an unsafe scheme render as text, and raw HTML outside a short list of inline tags renders as text. Pass `components` to replace the element for a token type, and `extensions` for more tokenizers, such as `markdownMath()` for `$` math.

  Add `useMarkdownStream` to read an answer from a stream of text chunks, with resume from the last offset and retry.

  `Markdown` loads the syntax highlighter, its worker, and each grammar only when a code fence renders. An import of only `useMarkdownStream` or `markdownMath` tree-shakes the renderer, and costs about 1 KB gzip.

  `@ngrok/mantle` no longer depends on `marked`. `Markdown` reads Markdown with its own lexer, and mantle owns the token types: `MarkdownToken`, `MarkdownExtensionToken`, and `MarkdownTokens` take the place of marked's `Token` and `Tokens`. Their shapes are marked's, minus the fields that the lexer never sets: `escaped` on a code token, `autolink` on a link, and `pre` on a paragraph. The `html` token is a union on `block`: a block has `pre`, and an inline tag has `inLink` and `inRawBlock`. A component or an extension that imported a type from `marked` imports it from `@ngrok/mantle/markdown` now, and stops reading those fields. An extension's tokenizer gets no `this.lexer`.

- [#1914](https://github.com/ngrok/mantle/pull/1914) [`0b4d976`](https://github.com/ngrok/mantle/commit/0b4d9760daf9d107e5a671eaae7a22cbe4bacfef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The mantle MCP `migrate` tool now offers the codemod for migration guides 0014, 0015, 0017, 0018, 0019, 0021, and 0024. Those guides shipped a codemod but did not say which release shipped it, so the tool told you to migrate by hand. The codemods for 0014 and 0015 ship in 0.94.0, and the others ship in 0.95.0.

- [#1892](https://github.com/ngrok/mantle/pull/1892) [`de14a54`](https://github.com/ngrok/mantle/commit/de14a54d288d4573003fb14504065a3abb4410b6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect` now clears its filter text when the list closes, by Escape, a press outside, or focus that leaves. The text only filters the open list and is not a value, so a closed field no longer shows stale text over the full list. `onInputValueChange` gets `""`, so a filter that reads it resets too. A pick still clears the text and keeps the list open.

- [#1937](https://github.com/ngrok/mantle/pull/1937) [`454e365`](https://github.com/ngrok/mantle/commit/454e3657bc167af6d7cece6972c8d7ff6bc9a724) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Slot` now shows its caret. Before, the empty active slot drew the caret with `bg-strong`, which emits no CSS, so the caret was invisible. The caret now looks like a native text caret: 1px wide, as tall as the slot's text, and in the slot's text color, also in dark mode and forced colors. It blinks on and off every 500ms with no fade, and it stays steady when the user prefers reduced motion. It shows only at the insertion slot while the input has focus, and it does not change the slot's height.

- [#1952](https://github.com/ngrok/mantle/pull/1952) [`dad9848`](https://github.com/ngrok/mantle/commit/dad98486c2be83b3de5463305eea58b4a9d61876) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `getFilterConjunction` to `@ngrok/mantle/query-filter`. It reads a query as one AND group, for a backend that runs only that, such as a list API that takes one value list for each key. It returns the clauses of the AND group, each term with its effective negation, and a problem for each `OR` and negated group that one AND group cannot hold. Pass `{ or: "same-key" }` when the backend runs `status:404 OR status:500` as one value list. Migration 0032 now uses it in place of a loop over `getEffectiveNegations`.

  Docs: https://mantle.ngrok.com/utils/query-filter#a-backend-that-runs-one-and-group

- [#1896](https://github.com/ngrok/mantle/pull/1896) [`3cdd70d`](https://github.com/ngrok/mantle/commit/3cdd70dac5e68e28d4b7a1bebb9584cc1693e75a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Query` JSDoc now names its `keyboardShortcut` prop, which makes the slash key (`/`) focus the field while no other text field has focus. The `Command` JSDoc names its Cmd+K and Ctrl+K chord, and names `Query` as its sibling for a filter on the page. `Command` also gets the `cmd k` and `ctrl k` aliases, and `Sidebar` gets `cmd b` and `ctrl b` for its toggle. `dist/agent.json` carries the new text, so the MCP `find` tool ranks `Query` first for a search field that `/` focuses, `Command` first for a `⌘K` search, and `Sidebar` first for `Ctrl+B`.

- [#1934](https://github.com/ngrok/mantle/pull/1934) [`bf01273`](https://github.com/ngrok/mantle/commit/bf01273a54f36505a698deba5ba204f08d894a7b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove class names that emit no CSS from `Button`, `Calendar`, `DropdownMenu`, `Popover`, and `TextArea`. Mantle's styles do not change, and the `class` attributes of `Button`, `Calendar`, `DropdownMenu`, and `Popover` are shorter.

  - `Button` with `appearance="link"` no longer sets the `group/button-link` group. If a child uses a `group-*/button-link:` variant, add `group/button-link` to the button's `className`.
  - `Calendar` no longer sets `day` on each day button, or `day-outside` and `day-range-middle` on day cells. `day-range-start` and `day-range-end` stay. To target outside days, use `[data-outside]`. To add a class to the middle of a range, pass `classNames.range_middle`; it replaces mantle's classes for those cells.
  - `DropdownMenu` and `Popover` no longer set `text-popover-foreground`, `focus:bg-accent`, `aria-expanded:bg-accent`, or `focus:text-accent-foreground`. If your theme defines `--color-popover-foreground`, `--color-accent`, or `--color-accent-foreground`, these parts no longer read them. Set the colors through `className`.
  - An `asChild` child of `DropdownMenu.Item`, `DropdownMenu.SubTrigger`, or `DropdownMenu.Content` that merges its own `focus:text-*`, `focus:bg-*`, `aria-expanded:bg-*`, or `text-*` default with `cx` now keeps that default. Before, the removed class replaced it.

- [#1888](https://github.com/ngrok/mantle/pull/1888) [`072a571`](https://github.com/ngrok/mantle/commit/072a571e65c543fffdd20155726ddced17021023) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the `--animate-exit-hold` theme token and its `animate-exit-hold` utility. Mantle did not document or use it.

- [#1886](https://github.com/ngrok/mantle/pull/1886) [`27a7af5`](https://github.com/ngrok/mantle/commit/27a7af5cd7cfb0bd534136de7789f3157f95c965) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the Ariakit links and the "builds on the ariakit Combobox" line from the `Combobox` and `MultiSelect` JSDoc, and the Radix error text from the `Sheet` JSDoc. Both components build on mantle's own listbox behavior.

- [#1911](https://github.com/ngrok/mantle/pull/1911) [`3ea8e8f`](https://github.com/ngrok/mantle/commit/3ea8e8f2e1a860973589be6912c6caba91e6ce8e) Thanks [@forzalupo](https://github.com/forzalupo)! - Make the corners of surface components rounder by default. These parts now use `rounded-xl` (0.75rem):

  - `Card.Root`, from `rounded-md`
  - `Alert.Root`, from `rounded-md`. The `banner` appearance keeps its square corners.
  - `CodeBlock.Root`, from `rounded-md`
  - `Table.Root`, from `rounded-lg`
  - `RadioGroup.Card`, from `rounded-md`
  - `CheckboxGroup.Card`, from `rounded-md`
  - `Attachment.Root`, from `rounded-lg`
  - `DescriptionList.Root`, from `rounded-lg`
  - `Well`, from `rounded-md`

  If your app sets `rounded-xl` on one of these parts, you can remove that class. To keep the old corners, pass the old class, such as `className="rounded-md"`. `RadioGroup.Card` now merges its classes with `cx`, so a radius class you pass replaces the default.

- [#1913](https://github.com/ngrok/mantle/pull/1913) [`5344a72`](https://github.com/ngrok/mantle/commit/5344a7280ac513ff2d81448b59dd0f724f64143e) Thanks [@forzalupo](https://github.com/forzalupo)! - `SegmentedControl` now looks like a `ButtonGroup` panel of ghost `IconButton`s. The track has a border, the form background, and the `rounded-md` corner of a button. The thumb is a flat neutral tint with no shadow, and it takes the fill of a pressed ghost button. The thumb is the only fill. A segment that is not checked has `text-muted`, and it turns `text-strong` on hover. The checked segment has `text-strong`. An icon takes the same color. Labels are `font-medium`, as on a `Button`.

  At every size, the thumb sits 4px inside the track and has a 2px corner. The control is still as high as a `Button` of the same `size`. At `xs` and `sm`, the segments are 4px shorter than before (16px and 20px), and the labels have a shorter line, so they keep 2px above and below.

  A segment whose children are an `svg` and `sr-only` text is now square at every size, like an `IconButton`. Wrap a visible label beside an icon in an element, such as a `<span>`. At `xs` and `sm`, a text segment is at least 24px wide, so one-character targets stay 24px apart.

  Docs: https://mantle.ngrok.com/components/forms/segmented-control

- [#1908](https://github.com/ngrok/mantle/pull/1908) [`0bab88a`](https://github.com/ngrok/mantle/commit/0bab88a2d8e69fc0704dd8298abafedbabdbecab) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `size` prop to `SegmentedControl.Root`, on the button family's scale: `"xs"`, `"sm"`, `"md"`, `"lg"`, and `"xl"`. The default is `"md"`, so a control with no `size` renders as before. Each size is as high as an `IconButton` of the same size, or a `Button` with any `appearance` except `"link"` (24px, 28px, 36px, 40px, and 48px), so a control lines up with buttons of the same size in a toolbar. The items get the horizontal padding of a text-only `Button` of the same size. At `"xs"`, the labels are `text-xs`, so they have room inside the 20px thumb. The root stamps the size as `data-size`. The items do not accept `size`, so the items of one control always share one height.

  See https://mantle.ngrok.com/components/forms/segmented-control#size.

- [#1920](https://github.com/ngrok/mantle/pull/1920) [`0e8f1cc`](https://github.com/ngrok/mantle/commit/0e8f1cc12c6a43ad2cbe7c6118e430740d24752b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An `AppLayout.SidePanel` that is open on mount (`defaultOpen` or a saved cookie) and covers the card at a phone width no longer moves focus into itself. Before, the page load put focus in the panel and trapped `Tab` there, and a demo in a narrow frame took focus from the parent page. The panel still covers the card and keeps the card and the sidebar `inert`. The focus trap starts when focus first enters the panel, when a resize covers the card while it holds focus, or when the reader opens it again.

- [#1912](https://github.com/ngrok/mantle/pull/1912) [`118256d`](https://github.com/ngrok/mantle/commit/118256d5674418e489444d5c9ec33d582ea50161) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - New migration guides are named by slug, with no number in the file name or the URL. A new guide lives at `https://mantle.ngrok.com/migrations/<slug>-migration`, and its codemod ships at `node_modules/@ngrok/mantle/dist/migrations/<slug>.yml`. Each release gives the guides it ships the next numbers, and the migrations index shows that number. Guides 0001 to 0035 keep their URLs and codemod paths.

- [#1722](https://github.com/ngrok/mantle/pull/1722) [`08a28b9`](https://github.com/ngrok/mantle/commit/08a28b98373dcbb2886fb0e98c06ef13eb2f1f37) Thanks [@sajethm](https://github.com/sajethm)! - `SplitButton.MenuContent` is now at least as wide as the whole split button: the primary action and the menu trigger together. When an item is wider, the menu grows to fit it. With `align="end"` (the default), a menu as wide as the split button lines up with both of its edges. The menu keeps its 8rem minimum and is never wider than the viewport less 8px on each side. The menu is anchored to the split button, so it follows the split button's width while it is open. Before, the menu took the width of its widest item and lined up with the menu trigger.

  `SplitButton.MenuContent` takes `width`: `"root"` (the default, as above), `"trigger"` (the width of the menu trigger), or `"content"` (the width of the widest item, as before). To keep the old menu, pass `width="content"`.

  `SplitButton.Root` is now as wide as its parts, also in a block container. Before, it stretched to the width of a block container, past its two buttons. A split button whose parts fill the row, such as a `PrimaryAction` with `flex-1`, now hugs its content. To stretch `Root` as before, pass a width class such as `className="w-full"`.

  See https://mantle.ngrok.com/components/actions/split-button#menu-width.

- [#1938](https://github.com/ngrok/mantle/pull/1938) [`24ad797`](https://github.com/ngrok/mantle/commit/24ad797a440e7b2e17bddc2fb62778e58551ca11) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Head` draws its dividers as a bottom border on the cells of each header row. Before, it used `tr:not(:has(+tr))` and `tr+tr`. With that rule on the page, Chromium restyled about 3,700 elements for each node that a streamed 665-line `Markdown` answer inserted, even with no table on the page. A one-row head looks the same. In a head with more rows, the divider between two rows moves up by 1px.

- [#1923](https://github.com/ngrok/mantle/pull/1923) [`02f3d94`](https://github.com/ngrok/mantle/commit/02f3d94332c6492722606e7259dcdd69252f2290) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The active indicator of `Tabs` now slides and resizes from the tab that was active to the new one, in the classic and the pill appearance, horizontal or vertical. A mouse or a finger can drag it, as on `SegmentedControl`: press the active tab and move along the list. On release, the nearest enabled tab activates once, and a tab the drag passes over does not. A touch swipe on the active tab of a horizontal list that scrolls, or that the page has not measured yet, still scrolls the list. A drag with a modifier key held activates nothing. With reduced motion, the indicator moves at once. In forced colors, the indicator shows in the `Highlight` color.

  `SegmentedControl` and `Tabs` share one hook for the slide and the drag. The checked `SegmentedControl` item now draws the thumb as its own `::before`, so the thumb no longer needs CSS anchor positioning. It slides and resizes in every browser. A slide between items of different widths still lays out the item for each frame of its 200ms.

- [#1900](https://github.com/ngrok/mantle/pull/1900) [`b18286f`](https://github.com/ngrok/mantle/commit/b18286f0670d5d16e51434900c6b0b1a6a518708) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `TextArea` grows with its text, and the native `rows` attribute sets its minimum height.

  - The field grows as the person types, up to `15rem` (`max-h-60`), then scrolls. Set a `max-h-*` class to change the cap. Browsers without `field-sizing` keep a fixed height and scroll, as before.
  - `rows` sets the minimum height in lines, so `rows={1}` and `rows={2}` now give a compact field. Before, a `6rem` minimum height overrode `rows={1}`, `rows={2}`, and `rows={3}`.
  - A `TextArea` without `rows` keeps the `6rem` minimum height.
  - A drag on the resize handle cannot make the field shorter than its minimum height.

  If you set a small `rows` value and want the old height, remove `rows` or add `className="min-h-24"`. If you want a fixed height that does not grow, add `className="field-sizing-fixed"`.

## 0.95.0

### Minor Changes

- [#1766](https://github.com/ngrok/mantle/pull/1766) [`d9ab8be`](https://github.com/ngrok/mantle/commit/d9ab8be98aef434996b21587c8b8fc1ce9189282) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertCenter` shows the top alert in the server HTML, so hydration no longer shifts the page. Each `AlertCenter.Item` now renders its children on the server in a copy of the bar, and at hydration the client bar replaces the copy at the same height, with no enter animation.

  This works only when the items exist during the server render. Prefetch the data your items read, such as your notifications query, in the root loader. Without the prefetch, the server has no items, and the bar still enters after hydration and pushes the page down. The items must also follow `AlertCenter.Bar` in the same parent.

  Breaking: item children now render on the server and in the hydration pass. Before, they rendered only in the browser. Render an item only after `useIsHydrated()` returns `true` when its children read browser-only state during render, or when only the browser can decide it, such as an alert hidden by a dismissal in `sessionStorage`. `AlertCenter.Bar` and `AlertCenter.Content` also render a hidden anchor while they show nothing, so a test that expects an empty notice slot must ignore hidden elements. Migration guide: https://mantle.ngrok.com/migrations/0022-alert-center-server-render-migration

- [#1851](https://github.com/ngrok/mantle/pull/1851) [`2b8acb5`](https://github.com/ngrok/mantle/commit/2b8acb57f9f0a8061726d34efd98e233be2c0aab) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A style pass over the whole page costs less, such as when a `Dialog`, `AlertDialog`, or `Sheet` opens. Mantle's parts no longer use Tailwind's `*:` and `**:` variants or an arbitrary variant with a selector list. Those compile to a rule such as `:is(.class > *)`, which Chromium tries on each element of the page. The same styles now compile to rules such as `.class > *`, which Chromium skips at once outside the part. Each rule keeps its specificity and matches the same elements, so mantle's parts look the same. Tailwind sorts these rules after its variant classes, so a class of equal specificity that you put on a styled child, such as `hover:flex-none` on `Dialog.Title`, no longer overrides them. To override one of these styles from a part's `className`, write the same arbitrary variant that the part uses, such as `[&>*]:duration-500` on `Toaster` in place of `*:duration-500`, so that `cx` replaces mantle's class. Read the [migration guide](https://mantle.ngrok.com/migrations/0031-anchored-child-variant-migration). On a page of 1,200 elements at 4× CPU slowdown, the largest style pass of a `Dialog` open drops from 32 ms to 28 ms in Chromium.

- [#1859](https://github.com/ngrok/mantle/pull/1859) [`e43b673`](https://github.com/ngrok/mantle/commit/e43b673aa2d8dbb7dee45bcd63c6c44e91f7e7f8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Mantle registers a `between:` Tailwind variant, and its parts use it in place of `space-*` and `divide-*`. `between:` applies a class to each child of an element except the last, at zero specificity, as `space-*` and `divide-*` do, so the parts look the same. Tailwind puts the class of `space-*` and `divide-*` inside `:where()`, so Chromium tries those rules on each element of the page on each style pass. Chromium skips a `between:` rule at once outside the element. On a page of 1,200 elements at 4× CPU slowdown, the largest style pass of a `Dialog` open drops from 28 ms to 25 ms in Chromium.

  Breaking: a `space-*` or `divide-*` class that you pass to `Accordion.Root`, `Strata.Root`, `AlertDialog.Body`, `AlertDialog.Header`, `AlertDialog.Footer`, `Empty.Description`, `Select.Group`, `Select.Content`, `DropdownMenu.Group`, `DropdownMenu.RadioGroup`, `DropdownMenu.Content`, `DropdownMenu.SubContent`, `MultiSelect.Content`, `Combobox.Content`, `Combobox.Group`, `Sidebar.Body`, `Sidebar.List`, or `SplitButton.MenuContent` no longer replaces the part's own spacing or dividers. Write it with `between:`, such as `between:border-b-0` on `Accordion.Root` in place of `divide-y-0`. Read the [migration guide](https://mantle.ngrok.com/migrations/0030-between-variant-migration); its codemod rewrites those classes.

- [#1739](https://github.com/ngrok/mantle/pull/1739) [`d859fd1`](https://github.com/ngrok/mantle/commit/d859fd1535018b3c54e7bbe05a05a55f6edd6a17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox` no longer uses `@ariakit/react`. The `useListbox` hook that drives `Select` now drives `Combobox` too, with the WAI-ARIA editable combobox contract: DOM focus stays on the input, and `aria-activedescendant` names the highlighted item. Bundle size (gzip, React external): `Combobox` 53.4 KB → 16.1 KB. A page with `Select` and `Combobox` drops from 86.0 KB to 25.2 KB.

  Breaking changes. Follow the [migration guide](https://mantle.ngrok.com/migrations/0018-combobox-owned-behavior-migration); `pnpm -w run migrate 0018` applies the prop renames and deletions, and reports each click opt-out that it cannot delete.

  - Each part takes the props of its element plus a fixed set of its own, not every Ariakit prop.
  - `Combobox.Root` uses mantle's selection names: `value` / `defaultValue` / `onValueChange` for the picked value, `inputValue` / `defaultInputValue` / `onInputValueChange` for the text, and `open` / `defaultOpen` / `onOpenChange`. Ariakit's `selectedValue` / `defaultSelectedValue` / `setSelectedValue`, `setValue`, and `setOpen` are gone, and `value` and `defaultValue` now set the picked value, not the text.
  - `Combobox.Content` portals into the nearest overlay's positioner, or into `document.body`. It drops `unmountOnHide` and the Ariakit popover props, and keeps `sameWidth` and `asChild`.
  - `Combobox.Item` drops `focusOnHover`, `hideOnClick`, `setValueOnClick`, and `selectValueOnClick`. A click writes the item's value into the input, picks it, and closes the list, unless `onClick` calls `event.preventDefault()`. The highlighted item carries `data-highlighted` in place of `data-active-item`.
  - `Combobox.Input` drops `autoComplete`: it always uses list autocomplete. Its text moves to `inputValue` and `onInputValueChange` on `Combobox.Root`.
  - `Combobox.ItemValue` drops `asChild` and `children`. Pass the text as `value`.

  Other changes:

  - The highlighted item has `aria-selected="true"`, as in the WAI-ARIA combobox pattern. No other item has the attribute.
  - `Combobox.Root` takes `name`, `form`, `required`, and `disabled`. The picked value submits under `name` through a hidden input, a form reset returns the pick to `defaultValue` and the text to `defaultInputValue`, `required` blocks the submit until an item is picked, and `disabled` keeps the pick out of the form. With a root `name`, the typed text does not submit.
  - The picked item carries `data-selected`, because `aria-selected` follows the highlight.

- [#1784](https://github.com/ngrok/mantle/pull/1784) [`d070ee9`](https://github.com/ngrok/mantle/commit/d070ee9d86eed9e4d1a4a3a9e8ba14d6f53fdc4e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command` no longer uses `cmdk`. The `useListbox` hook that drives `Select`, `Combobox`, and `MultiSelect` now drives the palette too, and a query filters in one pass over the DOM: it writes `hidden` on each item and group that does not match and moves the matches into score order, so no item re-renders on a keystroke. The parts, their props, the `command-score` ranking, the keyboard, `useCommandState`, and the accessibility tree stay the same.

  Measured on an inline palette of 2,000 items in Chromium 159 at 4× CPU slowdown, against `cmdk` (median of 5 rounds): hydration 478 → 155 ms, mount 637 → 328 ms, the slowest keystroke 272 → 136 ms, and the heap after a typing session 14.9 → 4.9 MB. An inline palette (`Command.Root` with no dialog) drops from 25.0 KB to 13.5 KB gzip, because `cmdk` imported Radix Dialog for its own `Command.Dialog`. A dialog palette is 0.5 KB larger (29.7 → 30.2 KB) until `Dialog` moves off Radix.

  Breaking changes. Follow the [migration guide](https://mantle.ngrok.com/migrations/0024-command-owned-behavior-migration); `pnpm -w run migrate 0024` rewrites `[cmdk-*]` selectors in class strings.

  - The parts no longer render the `cmdk-*` attributes. Select a part by its `data-slot`: `command`, `command-input`, `command-list`, `command-group`, `command-group-heading`, `command-group-items`, `command-item`, `command-separator`, and `command-empty`. `--cmdk-list-height` is gone.
  - An item that the query does not match stays mounted with the `hidden` attribute, so it keeps its state. A test that asserts a filtered item with `queryByText` now finds it; use `queryByRole("option", { name })`.
  - A group with a better match now moves above the other groups during a search, as `cmdk` documents. `cmdk` never moved its groups.
  - `Command.Root`, `Command.List`, and `Command.Group` no longer take `asChild`, which threw at runtime with `cmdk`.
  - `Command.Item` has `data-disabled="true"` only when it is disabled, and `data-selected="true"` only while it is active. It no longer renders the `"false"` values.

  Other changes:

  - An empty query puts the items back in the order they had before the search, and an item appended during the search stays at the end. With `cmdk`, the order after a search stayed shuffled.
  - Items with the same score keep their first order.
  - The empty state shows when the last item unmounts, and an item that mounts during a query is filtered against it.
  - `Command.List` scrolls with no visible scrollbar, fades its edges where more items are past them, and does not bounce or scroll the page at its end.
  - A press inside `Command.List` keeps focus in `Command.Input`.
  - `Command.Root`'s `label` sets the input's `aria-label`, in place of a hidden `<label>` element.

- [#1820](https://github.com/ngrok/mantle/pull/1820) [`df66cfc`](https://github.com/ngrok/mantle/commit/df66cfc6f95b446f7c233b335d995da4e53d6665) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Mantle's `data-*` attributes follow one mantle-owned contract. The names from Radix, Ariakit, and Headless UI are gone, and each part emits fewer attributes.

  Breaking changes:

  - `mantle.css` registers no `data-*` custom variants. `data-state-open:`, `data-state-closed:`, `data-state-checked:`, `data-state-active:`, `data-side-*:`, `data-orientation-*:`, `data-validation-*:`, `data-active-item:`, and the others no longer exist. Use Tailwind's built-in forms: `data-open:`, `not-data-open:`, `data-[side=top]:`, `data-[validation=error]:`, `aria-expanded:`, `aria-selected:`.
  - Triggers carry `aria-expanded` and no `data-state`. Tooltip and HoverCard triggers carry no state attribute.
  - Open content, panels, and items carry presence-only `data-open` in place of `data-state="open|closed"`. `Sidebar.Nav` carries `data-expanded` in place of `data-state="expanded|collapsed"`. A native `<dialog>` part (Dialog, AlertDialog, Sheet, and the Sidebar mobile sheet) also carries `data-closing` while its exit plays.
  - Tabs triggers and Select items use `aria-selected`, Switch and menu checkbox items use `aria-checked`, and an inactive `Tabs.Content` has the `hidden` attribute. None of them carries `data-state`.
  - Buttons, tabs, menu items, Select items, and Command items carry no `data-disabled`. Use `disabled:` or `aria-disabled:`. Label and the Input chrome keep presence-only `data-disabled`.
  - `data-align` is gone from every floating part. `data-current` is gone from Sidebar rows: style them with `aria-[current=page]:`. List rows and OTP slots carry `data-highlighted` in place of `data-active`, and a MultiSelect tag uses DOM focus.
  - Progress parts carry `data-indeterminate` in place of `data-state`, `data-value`, `data-min`, and `data-max`. Charts carry `data-engaged` in place of `data-state="dormant|engaged"`. `CodeBlock.Code` carries `data-syntax-highlighted` in place of `data-highlighted="true|false"`.
  - `data-drag-over`, `data-x-overflow`, `data-x-scroll-end`, and `data-sticky-active` are `""` when true and absent when false, never `"true"` or `"false"`.

  The codemod rewrites the old class variants and the `data-state` test assertions.

  Migration guide: https://mantle.ngrok.com/migrations/0029-data-attribute-contract-migration

- [#1739](https://github.com/ngrok/mantle/pull/1739) [`d859fd1`](https://github.com/ngrok/mantle/commit/d859fd1535018b3c54e7bbe05a05a55f6edd6a17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect` no longer uses `@ariakit/react`, and mantle drops the Ariakit dependency. The `useListbox` hook that drives `Select` and `Combobox` now drives `MultiSelect` too. The tags, `lockedValues`, the keyboard, and the hidden form inputs stay the same.

  - Bundle size (gzip, React external): `MultiSelect` 57.2 KB → 18.9 KB.
  - Memory and mount time, measured as the heap delta of 300 mounted instances in Node with happy-dom: `MultiSelect` 385 KB → 194 KB and 2.2 ms → 0.9 ms per instance; `Combobox` 261 KB → 77 KB and 1.4 ms → 0.3 ms. A closed `Combobox` or `MultiSelect` list now renders no items.

  Breaking changes. Follow the [migration guide](https://mantle.ngrok.com/migrations/0019-multi-select-owned-behavior-migration); `pnpm -w run migrate 0019` applies the prop renames and deletions.

  - Each part takes the props of its element plus a fixed set of its own, not every Ariakit prop.
  - `MultiSelect.Root` uses mantle's selection names: `value` / `defaultValue` / `onValueChange` for the picked values, `inputValue` / `defaultInputValue` / `onInputValueChange` for the text, and `open` / `defaultOpen` / `onOpenChange`. Ariakit's `selectedValue` / `defaultSelectedValue` / `setSelectedValue`, `setValue`, and `setOpen` are gone, and `value` and `defaultValue` now set the picked values, not the text.
  - `MultiSelect.Input` drops `onValueChange`. Use `onInputValueChange` on `MultiSelect.Root`.
  - The list is not modal, the same as a native select. `MultiSelect.Content` drops `modal`, `backdrop`, `preventBodyScroll`, `portalElement`, `unmountOnHide`, and the other Ariakit popover props, and portals into the nearest overlay's positioner, or into `document.body`.
  - `MultiSelect.Item` drops `focusOnHover`. The highlighted item carries `data-highlighted` in place of `data-active-item`.

  Other changes:

  - The list has `aria-multiselectable="true"`.
  - Tab from the open input reaches a control in the list, such as a button in `MultiSelect.ContentFooter`.
  - A visually hidden "Dismiss popup" button sits before the list, as with Ariakit, so a touch screen reader can close it.
  - The list no longer opens when focus arrives from outside the trigger, such as by Tab or a dialog's autofocus. A click, ArrowDown, or typing opens it.

- [#1787](https://github.com/ngrok/mantle/pull/1787) [`bd537d7`](https://github.com/ngrok/mantle/commit/bd537d79ebf92bd3c7dd2726b9cace768a2ca406) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog`, `AlertDialog`, `Sheet`, and the `Command` palette render the browser's modal `<dialog>` in place of Radix Dialog, and `@radix-ui/react-dialog` is no longer a dependency of mantle. The parts, their names, and the look stay the same. A few Radix props go, listed below. The browser makes the page inert, closes the dialog on Escape, paints it in the top layer, and returns focus to the trigger.

  - The content mounts in the frame of the tap that opens it. On a mobile navigation sheet of about 150 elements at a 4× CPU slowdown, the open's Interaction to Next Paint drops from about 150 ms with Radix to about 115 ms.
  - `forceMount` on `Content` keeps the content mounted and server-rendered while closed. An uncontrolled trigger then opens it with no React render, even before hydration.
  - The exit animation plays in every browser: the dialog writes `data-state="closed"`, waits for the animations of the panel and the backdrop, and then closes.
  - An open modal locks page scroll with a `data-mantle-scroll-lock` attribute on the root, not a `:root:has()` rule. Before this change, that rule made each change to the page slower, such as a tab switch, with no dialog open.
  - `useCallbackRef` updates its callback in an insertion effect, so a ref callback or a layout effect of the same commit calls the latest one.
  - Dialog, AlertDialog, and Sheet content scrolls with no overscroll bounce and no scroll chaining to the page.
  - An open `Select`, `Combobox`, `MultiSelect`, or other popup with `aria-expanded` in the panel takes the first Escape.

  Breaking changes:

  - A modal dialog makes a frame that a script puts on `<body>` inert, such as a 3-D Secure challenge or a captcha. Set `modal={false}` on the `Root` of an overlay that holds one. A dialog that is not modal has no backdrop, paints at `z-60`, leaves the page live, and closes on Escape and a press outside, not on a focus move.
  - The overlay elements are gone: no element carries `dialog-overlay`, `sheet-overlay`, or `alert-dialog-overlay`. Style `[data-slot~="dialog-positioner"]::backdrop` instead. `Dialog.Portal` and `Dialog.Overlay` are deprecated and do nothing.
  - `role="dialog"` is on the `<dialog>` (`data-slot="dialog-positioner"`). The props of `Content` go to the panel inside it, which keeps `data-slot="dialog-content"`, `data-state`, and `data-mantle-modal-content`.
  - `Content` takes no `asChild` and no `role`: it renders the `<dialog>`, which takes the role, and the panel inside it. `Content` has no `onFocusOutside`: focus cannot move to the page behind a modal dialog, and a non-modal dialog closes on Escape and a press outside, not on a focus move. `Title` takes no `id`: the dialog names itself from the id it gives the title.
  - The close completes after the exit animation, so a test waits for it.
  - `overlay-prompt` UI outside the dialog takes no input while a modal is open. Wrap it in the new `OverlayPrompt`, which moves it into the open dialog, as `Toaster` and `Sandbar` do.

  Migration guide: https://mantle.ngrok.com/migrations/0027-native-dialog-migration

- [#1776](https://github.com/ngrok/mantle/pull/1776) [`d60e1cf`](https://github.com/ngrok/mantle/commit/d60e1cf6f4defbf01f63ac27c2487add8fbfe109) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Build `DropdownMenu` on native popovers and CSS anchor positioning, and remove Radix from it. The parts and their nesting do not change.

  - `DropdownMenu.Content` and `DropdownMenu.SubContent` do not take the Radix positioning props: `alignOffset`, `avoidCollisions`, `collisionBoundary`, `collisionPadding`, `arrowPadding`, `sticky`, `hideWhenDetached`, `updatePositionStrategy`, and `forceMount`.
  - The content hides its scrollbar and stops overscroll bounce and scroll chaining. It still scrolls by wheel, touch, and keyboard. Its items scroll in an inner `dropdown-menu-viewport` element with the `scroll-fade-y` edge fade. Under `asChild`, your element scrolls the items itself, with no fade.
  - The content sets `--anchor-width` and `--available-height`. They replace `--radix-dropdown-menu-trigger-width` and `--radix-dropdown-menu-content-available-height`.
  - A menu is not modal by default, as with a native popover and the WAI-ARIA menu button pattern. The page behind it stays live. A press outside closes the menu, and its primary click (left button, no Ctrl) does not activate what is under it. Pass `modal` to make the rest of the page inert. A `Popover` or other float that an item opens portals into the menu, so it takes keyboard focus and input.
  - `DropdownMenu.RadioGroup` takes `defaultValue`, and `DropdownMenu.CheckboxItem` takes `defaultChecked`. `ArrowUp` on the trigger opens the menu on its last item. `onValueChange` does not run when the user selects the checked radio item.

  Run migration 0026 to remove the props and rename the variables: `pnpm -w run migrate 0026 <path>`. See https://mantle.ngrok.com/migrations/0026-native-dropdown-menu-migration.

- [#1762](https://github.com/ngrok/mantle/pull/1762) [`6d56b31`](https://github.com/ngrok/mantle/commit/6d56b310ed88e7e243ac554c41a41d1932173875) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover`, `Tooltip`, and `HoverCard` are native popovers in the top layer. CSS anchor positioning places each one next to its trigger, and a script places it where the browser has no anchor positioning. Radix is gone from the three components, and `@radix-ui/react-popover`, `@radix-ui/react-tooltip`, and `@radix-ui/react-hover-card` are no longer dependencies.

  Breaking changes (migration guide and codemod: https://mantle.ngrok.com/migrations/0020-native-floats-migration):

  - `Popover.Content`, `Tooltip.Content`, and `HoverCard.Content` no longer take `collisionPadding`, `collisionBoundary`, `sticky`, `avoidCollisions`, `alignOffset`, `hideWhenDetached`, `forceMount`, `updatePositionStrategy`, or `arrowPadding`. The content flips to the opposite side when only that side fits, and shifts to stay inside the viewport.
  - `Popover.Content` and `HoverCard.Content` no longer take `asChild`. Move the child's props onto the content.
  - `Tooltip.Content` no longer takes `id`. The trigger's `aria-describedby` points at the id that `Tooltip.Root` owns.
  - A float in the top layer paints above toasts.
  - `Popover.Root` no longer takes `modal`. Use `Dialog` for a task that blocks the page.
  - `HoverCard.Portal` is gone. `HoverCard.Content` portals by itself.
  - `Popover.Content` sets `--anchor-width` and `--available-height` in place of `--radix-popover-trigger-width` and `--radix-popover-content-available-height`.
  - A float inside a `Popover` portals into `Popover.Content`.
  - A float does not show while an overlay that does not hold it is open. A tooltip or hover card closes, and a popover shows again when the overlay closes.
  - `Tooltip.Trigger asChild` and `HoverCard.Trigger asChild` join `tooltip-trigger` or `hover-card-trigger` ahead of the child's `data-slot`, as `Popover.Trigger` does.
  - A closed float stays in the DOM for its 150ms exit transition.

  `TooltipProvider` is now optional. In a browser with no popover API (Safari before 17, Chrome before 114, Firefox before 125), a float is a fixed box at `z-50`, as before.

- [#1769](https://github.com/ngrok/mantle/pull/1769) [`9bf2515`](https://github.com/ngrok/mantle/commit/9bf251597d67188f48342b3461fbfd75e5f024fc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `RadioGroup` and `SegmentedControl` use native `<input type="radio">` elements and no longer depend on Headless UI. Each item (`RadioGroup.Item`, `RadioGroup.ListItem`, `RadioGroup.Card`, and `SegmentedControl.Item`) is a `<div>` with an invisible radio that covers it, and a click anywhere on the item checks the radio. The browser owns the one tab stop, Space, and form submission, and the value follows a choice that the browser restores. The root moves the arrow keys itself, so they wrap at either end and swap in right-to-left text in every browser. The accessibility tree, the item markup, and the look do not change, and the HTML stays valid with any content in an item. In Safari, Tab reaches a radio only with "Press Tab to highlight each item" or Option-Tab, as for every native control. The `RadioGroup` entry is about 8.6 KB smaller (gzip), and Headless UI's patch of `HTMLElement.prototype.focus` and its document listeners are gone.

  Breaking changes:

  - `RadioGroup.Root`, `RadioGroup.List`, and `SegmentedControl.Root` report the value with `onValueChange(value)`, the same name as `Select`. `onChange` on a root is now the DOM `change` event. The codemod renames it.
  - The radio inside an item carries the state, so a class on an item that reads `aria-checked:`, `aria-disabled:`, or `focus-visible:` no longer matches. Use `has-[>input:checked]:`, `has-[>input:disabled]:`, and `has-[>input:focus-visible]:`. From a child of the item, use `group-has-[>input:checked]/radio:`.
  - Items no longer emit `data-checked`, `data-focus`, `data-hover`, `data-disabled`, or `data-headlessui-state`.
  - `RadioGroup.Indicator` render props receive `checked` and `disabled` only. Style hover and keyboard focus with `group-hover/radio:` and `group-has-[>input:focus-visible]/radio:`.
  - Radio items no longer take `as`, and the roots no longer take `by`. The codemod removes them.
  - `RadioGroup.InputSandbox` no longer stops key presses: the nested input has focus, so typing never moves the selection. Its `onClick` runs before it checks the radio, and `event.preventDefault()` keeps the radio unchecked.
  - In tests, `getByRole("radio")` returns the `<input>`. Read the item with `radio.parentElement`.
  - `RadioGroup.Indicator` renders a `<span>`, so it is valid inside `Choice.Indicator`.

  New: `RadioGroup.Root` and `SegmentedControl.Root` take `required` and pass `form` to each radio. Both need a `name`. A `<label htmlFor>` with the item's `id`, or `Choice.Label`, can be the title line that names the radio.

  Migration guide: https://mantle.ngrok.com/migrations/0021-native-radio-group-migration

- [#1775](https://github.com/ngrok/mantle/pull/1775) [`0bdc0cf`](https://github.com/ngrok/mantle/commit/0bdc0cf070325d48aab2fca219cec5e0eb90cf92) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slider` no longer uses a third-party primitive. Each thumb is a native `<input type="range">`, and Mantle drops `@radix-ui/react-slider`. The props, the `data-slot` values, and `onValueChange` stay the same.

  Bundle size (gzip, React external): `Slider` 17.0 KB → 10.5 KB. 6.7 KB of that is the `cx` runtime that every mantle component shares.

  - The server HTML holds each thumb at its value, and screen readers find each thumb before hydration. The placeholder thumb is gone.
  - An uncontrolled slider keeps its values in the DOM. A drag or a key press changes the thumb's CSS and calls `onValueChange`, and React renders nothing.
  - `id` goes onto the first thumb, so a `<label htmlFor>` names and focuses it. `aria-describedby`, `aria-errormessage`, and `aria-invalid` go onto each thumb only.
  - A form reset returns an uncontrolled slider to `defaultValue`. A controlled slider keeps its `value`, as a controlled React input does.
  - A disabled slider now tells assistive technology that each thumb is disabled, and submits no value with its form, as a disabled native input does.
  - A press on a thumb grabs it where it is, so the thumb no longer jumps to the pointer on the first move.
  - `Home` and `End` move the focused thumb as far as `min`, `max`, or its neighbor allows. Before, they always moved the first or the last thumb.
  - With no `dir` prop, the slider follows the text direction it inherits from the page. Before, it was left to right.
  - Each thumb has `data-slot="slider-input"` on its range input. `data-orientation` and `data-disabled` are on the root only. The track, the range, and the thumbs no longer carry them.
  - A right-click no longer moves a thumb, and a slider inside a disabled `<fieldset>` ignores the pointer.
  - A second finger no longer moves or ends a drag that another finger started, and a cancelled drag calls `onValueCommit`.
  - Each thumb's range input takes the pointer, so a test can click, hover, fill, and drag `getByRole("slider")` in Playwright or Testing Library without `force`.
  - A focused thumb shows an outline in forced-colors mode.
  - Its type no longer offers `asChild`, which never worked: the slider slotted its track and thumbs into one child.

  Migration guide: https://mantle.ngrok.com/migrations/0028-native-slider-migration. See https://mantle.ngrok.com/components/forms/slider.

- [`325f0a8`](https://github.com/ngrok/mantle/commit/325f0a8684cafc713fc436303bec92254bfe8970) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `OverlayPrompt` (`@ngrok/mantle/overlay-prompt`). It keeps a banner, a bar, or another floating element usable above an open `Dialog`, `AlertDialog`, or `Sheet`, such as a cookie banner. An open modal dialog makes the rest of the page inert. While one is open, `OverlayPrompt` moves its content into the top modal dialog, at each depth of a stack, so the content takes clicks and focus, and a press in it does not close the dialog. When the last modal closes, the content moves back to where you render it, so a form owns its buttons and Tab reaches them in page order.

  - With no dialog open, it renders a wrapper with no box (`data-slot="overlay-prompt"`, `display: contents`) and adds no listener.
  - The server renders the content in place. After hydration the content renders through a portal, so it mounts again one time when the page hydrates, and never when a dialog opens or closes.
  - In Chrome and Firefox the move keeps a frame in the content loaded and keeps focus (`moveBefore`). Safari reloads the frame.

  `Toaster` and `Sandbar` now use `OverlayPrompt`. A `Sandbar` keeps the state of its children when a dialog opens or closes; before this change, they mounted again.

  Docs: https://mantle.ngrok.com/components/primitives/overlay-prompt

- [#1739](https://github.com/ngrok/mantle/pull/1739) [`d859fd1`](https://github.com/ngrok/mantle/commit/d859fd1535018b3c54e7bbe05a05a55f6edd6a17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select` no longer uses `@radix-ui/react-select`. Mantle's own behavior hooks drive it, with the WAI-ARIA select-only combobox contract: DOM focus stays on the trigger, and `aria-activedescendant` names the highlighted option. Bundle size (gzip, React external): `Select` 43.2 KB → 19.5 KB. Memory and mount time, measured as the heap delta of 300 mounted instances in Node with happy-dom: 1.33 MB → 150 KB and 9.0 ms → 1.2 ms per instance. A closed list now renders no items.

  Breaking changes. Follow the [migration guide](https://mantle.ngrok.com/migrations/0017-select-owned-behavior-migration); `pnpm -w run migrate 0017` deletes the positioning props.

  - `Select.Content` takes no positioning props (`position`, `side`, `sideOffset`, `align`, and the other Radix Popper props) and no Radix event handlers (`onEscapeKeyDown`, `onPointerDownOutside`, `onCloseAutoFocus`). The list opens below the trigger, or above it when the space below is too small. `data-side` is `"top"` or `"bottom"`.
  - The list is not modal, the same as a native select. Tab does not move focus out of an open list.
  - The `--radix-select-*` CSS variables are gone. Use `--anchor-width`, `--anchor-height`, and `--available-height`.

  Other changes:

  - A server-rendered or prerendered select shows the selected item's text in its first paint. `Select.Value` reads it from the `Select.Item` elements while the list is closed.
  - `Select.Value asChild` merges the value's props onto your element.
  - A value of `""` shows the placeholder.
  - A form reset returns a select to `defaultValue`, or to no value when it has none, with or without a `name`.
  - A `required` select blocks its form until it has a value, with or without a `name`.

- [#1720](https://github.com/ngrok/mantle/pull/1720) [`3fd5c5a`](https://github.com/ngrok/mantle/commit/3fd5c5a322c8006007cf19ba97e9c64b10b26fbd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename the theme token `--container-side-panel-lane-icon-rail` to `--container-side-panel-lane-collapsed`. The default (`46.75rem`) and the job are the same: the narrowest `AppLayout.Workspace` row that holds a collapsed sidebar, the page, and an `AppLayout.SidePanel`. The Tailwind container variants change name with it: `@min-side-panel-lane-icon-rail` and `@max-side-panel-lane-icon-rail` are now `@min-side-panel-lane-collapsed` and `@max-side-panel-lane-collapsed`.

  To migrate, replace `side-panel-lane-icon-rail` with `side-panel-lane-collapsed` in your CSS and your class strings. An app that never set the token changes nothing. See the [migration guide](https://mantle.ngrok.com/migrations/0016-side-panel-lane-collapsed-migration).

  The docs and the JSDoc no longer say "rail" or "icon rail". The sidebar is "collapsed" or "expanded", the words that `data-state` on `Sidebar.Nav` uses.

- [#1777](https://github.com/ngrok/mantle/pull/1777) [`9d75509`](https://github.com/ngrok/mantle/commit/9d75509302638b2094e4a7015efe18eba617f6cd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs` and the `CodeBlock` tab parts no longer use `@radix-ui/react-tabs`. Mantle owns the WAI-ARIA tabs behavior in one small hook. The parts, their props, and their `data-*` attributes do not change. The `tabs` entry ships 6 KB (gzip) less on its own.

  - **Breaking:** a Radix Tabs part inside a mantle `Tabs.Root` has no context and throws. Replace a Radix `Trigger` (or your own wrapper around one, such as a `TabsTrigger` in `~/components/tabs-trigger`) with `Tabs.Trigger`, and keep its classes. Guide: https://mantle.ngrok.com/migrations/0023-tabs-owned-behavior-migration
  - **New:** `<Tabs.Content hiddenUntilFound>` keeps an inactive panel's text in the HTML as `hidden="until-found"`. Find-in-page and a fragment link reveal it and activate its tab. React warns once in development about the `HIDDEN` attribute that sets it.
  - The active tab is a Tab stop in the server HTML, so the keyboard reaches it before hydration.
  - An inactive panel hides at once. Radix kept it mounted while a CSS exit animation on it ran.
  - The root sets `dir` only when you pass it. In a right-to-left page, **ArrowLeft** now moves to the next tab.

- [#1755](https://github.com/ngrok/mantle/pull/1755) [`f67ca7d`](https://github.com/ngrok/mantle/commit/f67ca7d5c633df3ae96cca7571dc9c414bcccb57) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the `stone` palette and theme duplication from `mantle.css`, so every page ships less render-blocking CSS. No app at ngrok used `stone`. See the [migration guide](https://mantle.ngrok.com/migrations/0025-stone-palette-migration).

  - `stone` classes, such as `bg-stone-500`, make no CSS. Use `gray`.
  - `gray` is an alias of `neutral` in both themes, and the 41 tokens with one value in both themes are declared once, on `:root` and on `invert-theme` islands. No resolved color changes for an app that does not override them.
  - Your overrides can now win where they lost before: a later `:root { … }` override of a moved token applies in every theme, also on a page with an explicit or forced theme; a later `.invert-theme { … }` override applies on every island; and an `@theme` override of `--color-gray-*` takes effect.
  - The theme rules no longer declare `--divide-color-card` and `--divide-color-card-muted`. Read `--border-color-card` and `--border-color-card-muted` instead; the `divide-card` classes keep working.

  A marketing page drops from 109.6 KB to 106.0 KB minified (19.8 KB to 19.5 KB gzipped). The [decision doc](https://github.com/ngrok/mantle/blob/main/decisions/2026-11-21-trim-unused-palettes.md) catalogs each removed value, so a palette can come back.

- [#1731](https://github.com/ngrok/mantle/pull/1731) [`586fb56`](https://github.com/ngrok/mantle/commit/586fb5614b4b211b8b8865c88e9c1e7e1ed3eb30) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Typography` (`@ngrok/mantle/typography`): headings and paragraphs in the site's type scale, for JSX and for MDX.

  - `Typography.H1` to `Typography.H6` render the heading element of their name. `Typography.P` renders a paragraph in the body text color.
  - Each part renders the element it is named for, so an MDX `components` map assigns one part to each element: `{ h1: Typography.H1, p: Typography.P }`.
  - Each part stamps a `data-slot`: `typography-h1` to `typography-h6`, and `typography-p`.
  - The parts hold no state and use no hooks or context. Memoization saves them no work, so the React Compiler skips them, and their chunk ships with no compiler cache.

  `mantle.css` adds type-role tokens in `@theme`, with steps that follow Tailwind's `text-*` scale: `--text-heading-xs` to `--text-heading-8xl`, `--text-paragraph-xs` to `--text-paragraph-xl`, and `--font-heading`. Each step has `--line-height`, `--letter-spacing`, and `--font-weight` sub-keys, and its default size matches the Tailwind class of its name. They make the `text-heading-*`, `text-paragraph-*`, and `font-heading` classes. `Typography.H1` to `Typography.H6` use the `5xl`, `3xl`, `2xl`, `xl`, `base`, and `xs` heading steps, and `Typography.P` uses `paragraph-base`. A site sets its own scale with a `@theme` block after the mantle import. It must set every sub-key of a step it changes, because a sub-key it leaves out keeps mantle's value.

  `cx` now treats the type-role classes as font sizes. `cx("text-heading-3xl text-strong")` keeps both classes, and `cx("text-heading-3xl text-heading-xl")` keeps the last one.

  See https://mantle.ngrok.com/components/data-display/typography and https://mantle.ngrok.com/base/typography.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `WorldMap` (preview) at `@ngrok/mantle/world-map`: a canvas-rendered world map that plots points by longitude and latitude on the Robinson projection, such as agents placed by their IP address.

  - `WorldMap.Root` takes `data`, `longitudeKey`, an optional `labelKey` that names each point, an optional `sizeKey` that makes a point's area follow a count, and an optional `bounds` that zooms the map to one region.
  - `WorldMap.Point` adds one series, reads its latitudes from `latitudeKey`, and takes a required `color`.
  - `WorldMap.Graticule` draws meridians and parallels every 30°.
  - `WorldMap.Connector` draws a great-circle line between two places, such as from a client to the ngrok edge.
  - `WorldMap.Callout` keeps a card over one place without a hover. It carries `data-slot="world-map-callout"` and `data-side`. `data-side` names the side the callout sits on after placement, so it changes when the callout flips to the side with room.
  - `WorldMap.Tooltip` customizes the readout. `WorldMap.Legend` names the series.

  The map has the same interaction contract as the other charts. It is one Tab stop, and the arrow keys step from west to east. With `bounds`, the keyboard skips a point outside the plot, and the data table still lists it. The tooltip and the announcements name each point, and give its size value when `sizeKey` is set. Focus mounts an sr-only data table that lists the first 150 points from west to east. When new rows arrive, a point at a new place pulses once, except under reduced motion. Set `--world-map-land-color` and `--world-map-ocean-color` on the Root to restyle the map. Only `WorldMap` loads the projection and the land outline. The other charts grow by less than 1 KB gzip for the shared readout support.

  Docs: https://mantle.ngrok.com/components/preview/world-map

### Patch Changes

- [#1878](https://github.com/ngrok/mantle/pull/1878) [`afe4db5`](https://github.com/ngrok/mantle/commit/afe4db520f2895ba6e3c7d4131a9d61ee9893f88) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A controlled `Accordion` that refuses a find-in-page or fragment-link reveal in `onValueChange` now hides the section again. Before, the content stayed visible while its trigger reported `aria-expanded="false"`.

- [#1760](https://github.com/ngrok/mantle/pull/1760) [`f9bf434`](https://github.com/ngrok/mantle/commit/f9bf43444205afe31f42e90778344fcdcf20e489) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An uncontrolled `Accordion` answers a tap faster. On a tap, only the sections that open or close re-render their trigger and content. A controlled `Accordion` whose parent renders its sections again on each change still re-renders every section.

- [#1753](https://github.com/ngrok/mantle/pull/1753) [`92bbec8`](https://github.com/ngrok/mantle/commit/92bbec8e612b05aa71d60632931b7ac70a9e4999) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` now has a `recipes` list. Each recipe has its `name`, `slug`, `docsUrl`, `markdownUrl`, `summary`, `useWhen`, `aliases`, and the `parts` it composes. These are the same recipe records that the mantle MCP server's `find` and `get` tools serve, so an agent with no MCP connection finds the same recipes. `dist/llms.txt` lists each recipe on one line with its parts.

- [#1733](https://github.com/ngrok/mantle/pull/1733) [`591a5c8`](https://github.com/ngrok/mantle/commit/591a5c806804e6721e9608728e61295c51e6362b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` now has a `sourceHash` of the package source and its dependency ranges. The mantle MCP server compares it with the hash of its docs build, and uses the docs as the contract of a version only when the two are equal. Before this change, the server used the docs on `main` as the contract of the latest release, so it showed props that the release did not have.

- [#1725](https://github.com/ngrok/mantle/pull/1725) [`4d7eff5`](https://github.com/ngrok/mantle/commit/4d7eff560982d2e304f8ac0b7d26125ed08b3d27) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertCenter.Bar` starts its exit in the render that removes the last alert. It no longer renders one more time from a layout effect. The bar looks and animates the same.

- [#1869](https://github.com/ngrok/mantle/pull/1869) [`1f7295e`](https://github.com/ngrok/mantle/commit/1f7295e9dab09661e6b9774876db2b13e2f439f9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `app-layout-card` morph between `AppLayout.Content` and `AppLayout.SidePanel` now reads as one card. The frame draws the card's edge and grows or shrinks from its start edge, and each snapshot keeps the frame's end edge, so the panel stays where it is while the page grows out of it. When the two pair, the new snapshot fills the frame with the card's surface and stays opaque, and the old one fades out on top of it in 150ms, so two layouts of the same text do not show through each other. A card that enters or leaves alone fades, with no surface behind it. While a view transition other than a theme swap runs, an open docked panel holds its end gutter as margin, so its snapshot is its card and the morph shows one end edge. Under reduced motion the old snapshot hides at once.

  The Assistant Across Routes recipe moves the title, the new conversation button, and the composer on their own across the switch, and slides the close button out past the end edge, so the header reads as one panel.

- [#1846](https://github.com/ngrok/mantle/pull/1846) [`f82cc40`](https://github.com/ngrok/mantle/commit/f82cc40495e2f2183d9b53ea378745a4c1aeb62b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.Content` and `AppLayout.SidePanel` now carry `view-transition-class: app-layout-card`, and `mantle.css` styles the view transition between them. When an app gives the card and the panel the same `view-transition-name`, a navigation that swaps one for the other morphs between them in 300ms. The morph clips to the card's corners, does not stretch text, and is a cut under reduced motion. An app no longer needs its own view transition stylesheet for this.

  Add `useScrollAnchor` to `@ngrok/mantle/hooks`. It keeps the reader's place in some content when the content remounts at the same width or another, such as a conversation that moves from a page to the side panel.

  The Assistant Across Routes recipe now uses React's `<ViewTransition>` in place of React Router's `viewTransition` prop, and keeps the reader's place across the switch.

- [#1714](https://github.com/ngrok/mantle/pull/1714) [`6cfbebe`](https://github.com/ngrok/mantle/commit/6cfbebe34a57dd76df713683bd80b9586371138f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep space for the scrollbar in `AppLayout.Body` and `AppLayout.SidePanelBody` with `scrollbar-gutter-stable`. A page no longer moves sideways when it starts to overflow. This matches `Dialog.Body` and `Sheet.Body`. Browsers with overlay scrollbars, such as macOS by default, show no change.

  `AppLayout.Body`, `AppLayout.SidePanelBody`, `Dialog.Body`, and `Sheet.Body` all set `scrollbar-gutter-stable`. If you pass `scrollbar-gutter-stable` in the `className` of one of these parts, remove it: it has no effect.

- [#1792](https://github.com/ngrok/mantle/pull/1792) [`8dc68b3`](https://github.com/ngrok/mantle/commit/8dc68b366e421a201eddde420edb3a0a7c705732) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.SidePanel` lets its close slide end before it turns its transitions off. Before, the panel turned them off about one frame early and the slide's last frame jumped. The panel now waits for its running transitions to finish, so a `duration-*` or `delay-*` that you set still sets the wait.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - When only the height of a dense `LineChart` or `AreaChart` changes, the chart no longer reads each row again. A dense chart has 4 or more rows for each device-pixel column. When the count of device-pixel columns changes, such as for a new width, the chart still samples the rows again.

- [#1713](https://github.com/ngrok/mantle/pull/1713) [`00d4611`](https://github.com/ngrok/mantle/commit/00d46115971e68ee9b45ee207fcb0753d59cc027) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make the chart enter animation easier to follow. When a `BarChart` first comes into view, its bars grow from the baseline one after another, in category order, instead of all at once. Each bar grows for 300ms, and the last bar starts at 300ms for any bar count, so the whole enter takes 600ms. A stacked column grows as one bar. A `LineChart` or an `AreaChart` series now sweeps in from the left over 600ms instead of 280ms, and a `ScatterPlot` series fades in over the same time. The enter uses the `ease-out-strong` curve. `prefers-reduced-motion` and `animate={false}` still show the chart at once.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - After an update animation ends, a chart no longer plays it again for equal data. A finished value tween could end one rounding step from its target. The next update with equal values, such as a poll that returns the same rows, then read as a change and ran a full tween that changed no pixel: 17 frames at 60 Hz. A finished tween now holds its exact target, and that update takes one frame. This applies to `AreaChart`, `BarChart`, `LineChart`, and `ScatterPlot`.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `LineChart` and `AreaChart` with string x values no longer animate an x domain that no paint reads. When a category came or went and the tick labels stayed, the chart painted the same picture 17 to 22 more times. It now paints one frame. A dense series, which draws one column for each device pixel, keeps its glide.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart that is not on screen no longer animates a data update while the page prints. Between `beforeprint` and `afterprint`, each chart on the page played the full update animation for each data update (32 to 37 frames), also a chart far from the viewport. Such a chart then kept the rest of the animation for the moment it came into view. A chart that is not on screen now paints the new data at once, and a chart on screen keeps its motion. The print itself now shows an update that had not reached a frame yet, settled.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `tickFormat` docs of the chart axes now say that the chart compares the function by identity, so a new function paints the chart again. With the React Compiler in your build, an inline function stays stable; without it, define the function outside the component. This applies to the `XAxis` and `YAxis` parts of `AreaChart`, `BarChart`, `LineChart`, and `ScatterPlot`.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep the chart tooltip inside the plot when neither side of the hovered point has room for it. Before, on a narrow chart such as one on a phone, the tooltip went past the plot's right edge and made the page scroll horizontally. This applies to `AreaChart`, `BarChart`, `LineChart`, and `ScatterPlot`.

- [#1872](https://github.com/ngrok/mantle/pull/1872) [`3fc6f79`](https://github.com/ngrok/mantle/commit/3fc6f7930a3138e9154c109821c5d74291004c73) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `@ngrok/mantle/checkbox` now exports `CheckboxGroup`, the card variant of `Checkbox` for a "select all that apply" question. It looks like `RadioGroup.Card`, but the user can check any number of cards.

  - `CheckboxGroup.Root` is a `role="group"` element that holds the checked values: `value`, `defaultValue`, and `onValueChange` take a `string[]`. With a `name`, a form submits one entry for each checked value, and a form reset returns to `defaultValue`. It also takes `disabled` and `form`.
  - `CheckboxGroup.Card` is a card with a native `<input type="checkbox">` that covers it. A click anywhere on the card toggles it, each card is its own Tab stop, and a screen reader outlines the whole card and stops once on it. Links, buttons, and form controls in the card keep their own clicks. A `Choice.Title` in the card names the checkbox, and a `Choice.Description` describes it. Style its state with `has-[>input:checked]:`, `has-[>input:disabled]:`, and `has-[>input:focus-visible]:`, or with `group-has-[>input:checked]/checkbox:` from a child.
  - `CheckboxGroup.Indicator` draws a check box by default. Pass your own mark, or a render-props function that receives `checked` and `disabled`.
  - `CheckboxGroup.ItemContent` holds the card's title and description, and it takes `asChild`.

  Each part has a `data-slot`: `checkbox-group`, `checkbox-group-card`, `checkbox-group-card-label` (the `display: contents` wrapper of the card's children), `checkbox-group-indicator`, and `checkbox-group-item-content`.

  See https://mantle.ngrok.com/components/forms/checkbox#cards.

- [#1811](https://github.com/ngrok/mantle/pull/1811) [`202df9d`](https://github.com/ngrok/mantle/commit/202df9dd8cadadf38cb5b7c5496eebdb1e811f1e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Checkbox` takes `onCheckedChange(checked)`, in line with `Switch` and `DropdownMenu.CheckboxItem`. It runs with the new checked state after the native `onChange`. A click on an indeterminate box passes `true`.

- [#1803](https://github.com/ngrok/mantle/pull/1803) [`685b99d`](https://github.com/ngrok/mantle/commit/685b99d49fd58180b311e254dc2c975108abd022) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.ExpanderButton` shows the mantle focus ring on keyboard focus, as the other controls do. The ring draws inside the button, so the rounded `CodeBlock.Root` does not clip it. Before, the button showed the browser's default outline, which the root clipped.

- [#1719](https://github.com/ngrok/mantle/pull/1719) [`fd5539a`](https://github.com/ngrok/mantle/commit/fd5539a7e9530b22cc9a8a186ea201b4ab9046af) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make the fold toggle of a `CodeBlock` easier to tap. Its hit area is now 34px wide instead of 18px: it extends 12px into the empty space before the toggle and 4px into the gap after it. The toggle looks the same, and the layout does not change.

- [#1721](https://github.com/ngrok/mantle/pull/1721) [`ac1ea8d`](https://github.com/ngrok/mantle/commit/ac1ea8db9f82b743c88e87b50609fa687ae53dec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Give the fold toggles of a `CodeBlock` the spacing that WCAG 2.5.8 needs. A code block that has fold toggles now uses a 24px line height instead of 20px, and each toggle is 24px high, so the toggles of adjacent lines are 24px apart. A code block with no fold toggles shows no change.

  The new `--mantle-code-fold-line-height` CSS variable holds the value. Set it to `1.25rem` on a code block to get the 20px lines again; the toggles of adjacent lines then fail the target-size check. A `leading-*` class on `CodeBlock.Code` also sets the line height, and each toggle fills its line.

- [#1789](https://github.com/ngrok/mantle/pull/1789) [`0912720`](https://github.com/ngrok/mantle/commit/0912720d5b763ea4df1dae4b6ea473914bef119b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command` answers faster when the query clears. It puts the items back in their first order with fewer DOM moves.

- [#1860](https://github.com/ngrok/mantle/pull/1860) [`0b9cb48`](https://github.com/ngrok/mantle/commit/0b9cb48a0e0ba72a0e356e818ad1d9b06e10cfd7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider`, `ThemeSwitcher`, `ThemeDropdownMenuItem`, `SegmentedControl`, `useMatchesMediaQuery`, `usePrefersReducedMotion`, `getPrefersReducedMotion`, and a press on `Slider` no longer throw in jsdom, which has no `matchMedia` and no pointer capture. With no `matchMedia`, a media query answers `false` and reduced motion is on, as on the server. A consumer's test can render them and act on them by role with no shims.

- [#1738](https://github.com/ngrok/mantle/pull/1738) [`ecd9a10`](https://github.com/ngrok/mantle/commit/ecd9a10f2ef674523ed97b8bf55903653c19d7de) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Mantle components merge their own static class names at build time. The published components call `cx` only when a consumer passes `className` or a class name is not known at build time. Of the 332 `cx` calls in mantle components, 19 become string literals and 267 merge only when `className` is set. The class names that the components render do not change.

- [#1737](https://github.com/ngrok/mantle/pull/1737) [`1048268`](https://github.com/ngrok/mantle/commit/1048268b239cdf231eb51d5d5756e66bed5d806c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `cx` resolves Tailwind CSS conflicts with mantle's own merge instead of a port of `tailwind-merge`. The `@ngrok/mantle/cx` bundle is about 26% smaller (6.7 KB gzip, from 9.1 KB). In V8 (Node 26), the first render of 400 `cx` calls takes about 30% less time, a call that misses the cache is about 2× faster, and `cx` keeps about half the memory.

  The output is the same as before for the class strings in mantle and its main consumers. The merge covers the classes that mantle and its apps write; `decisions/2026-11-21-cx-merge-scope.md` lists the custom classes and arbitrary values where it does not match `tailwind-merge`. The output now matches `tailwind-merge` 3.7 where a shorthand utility sets the same CSS property as an earlier utility, which the old port missed:

  - `place-items-*`, `place-content-*`, and `place-self-*` replace an earlier `items-*`, `content-*`, `self-*`, or `justify-*` class.
  - `px-*`, `py-*`, `mx-*`, `my-*`, `scroll-mx-*`, `scroll-px-*`, `inset-x-*`, `inset-y-*`, and the `border-x-*` and `border-y-*` widths and colors replace their logical sides, such as `ps-*` or `border-s-*`.
  - `mask-x-*` and `mask-y-*` gradient stops replace an earlier `mask-l-*`, `mask-r-*`, `mask-t-*`, or `mask-b-*` stop.
  - `sr-only` replaces an earlier position, size, padding, margin, overflow, or `whitespace-*` class, because it sets each of them.
  - The logical sizes (`inline-*`, `block-*`, `min-inline-*`, `max-block-*`, …) merge across all their values, such as `inline-1/2` and `inline-4xl`.
  - `bg-conic` is a background image, so it keeps a background color. `shadow-inner` is a shadow size, so it keeps a shadow color.

- [#1788](https://github.com/ngrok/mantle/pull/1788) [`4d94386`](https://github.com/ngrok/mantle/commit/4d943867e6215358d5e708bc245bd65ce72bae6d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Tailwind no longer builds CSS from the class names in `cx`'s merge tables. Tailwind scans mantle's built JavaScript, and the tables listed about 180 classes by name, such as `invert-theme`, `backdrop-blur`, `snap-x`, and `mask-add`. So each page that imported a mantle component got those classes, used or not, and got the whole `invert-theme` island. The tables now separate names with commas, which Tailwind's scanner does not split on.

  Measured with Tailwind 4.3.5 and the files that `mantleSourcesPlugin` lists, a marketing page drops from 107.7 KiB to 80.2 KiB minified (19.6 KiB to 15.6 KiB gzipped), and a product page from 158.9 KiB to 132.7 KiB (27.6 KiB to 22.0 KiB gzipped). With `mantleThemePrunePlugin`, the marketing page drops from 97.8 KiB to 73.3 KiB (17.7 KiB to 13.6 KiB gzipped).

  A class that your app writes only in a runtime string, such as a class name from an API, may now build no CSS, because mantle's tables no longer add it by accident. Add it with `@source inline("…")` in your app's CSS.

- [#1791](https://github.com/ngrok/mantle/pull/1791) [`0bada77`](https://github.com/ngrok/mantle/commit/0bada773a405981fd91df24780ebbe9d2385b398) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - In Firefox, a click on text that is selected in a clickable `DataTable` row now only clears the selection. Before, it also ran the row's `onClick`. Chromium and Safari already worked this way.

- [#1797](https://github.com/ngrok/mantle/pull/1797) [`08422a4`](https://github.com/ngrok/mantle/commit/08422a45541253e1a5b3d0e6ea930843f1c2bd6f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Correct the JSDoc of `Dialog`, `AlertDialog`, `Sheet`, and `Sidebar`: the browser makes the page behind a modal dialog inert, and Tab can move from the dialog to the browser UI. It does not trap focus in the dialog.

- [#1785](https://github.com/ngrok/mantle/pull/1785) [`7882394`](https://github.com/ngrok/mantle/commit/788239440681e43276aacaa6ef7978a5d266dd78) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog`, `Sheet`, `AlertDialog`, and `Command.DialogRoot` now return focus on close to the element that had focus when the dialog opened. Before this change, a dialog that opened with no `Dialog.Trigger`, such as from a keyboard shortcut or from controlled state, left focus on `<body>`, and a dialog with a trigger always returned focus to the trigger. If the element that had focus is gone or cannot take focus, focus goes to the trigger as before. A consumer `onCloseAutoFocus` that calls `preventDefault()` still owns the focus.

- [#1809](https://github.com/ngrok/mantle/pull/1809) [`4fff3d7`](https://github.com/ngrok/mantle/commit/4fff3d78570fbed4a887aebb68cc1c1d452af156) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix three `Dialog`, `AlertDialog`, and `Sheet` bugs in Safari, Firefox, and jsdom:

  - Safari: in a stack of modal dialogs, script focus could still reach a control in a dialog under the top one. The panel of each dialog under the top modal now takes `inert`.
  - Firefox: a dialog that a key opens shows a focus ring on its first control again, also when its trigger got focus back from a dialog that a press opened.
  - jsdom: a dialog opens and closes again in a test that clicks its trigger. jsdom has no `showModal()`, `show()`, or `close()`, so the dialog now sets and removes the `open` attribute when they are missing.

- [#1771](https://github.com/ngrok/mantle/pull/1771) [`e8a7508`](https://github.com/ngrok/mantle/commit/e8a7508637f4cf1cf5fe6d5088af8adeaaf5a737) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantle.css` no longer emits Tailwind's `color-mix()` fallbacks. Tailwind wrote a fallback declaration and an `@supports (color: color-mix(in lab, red, red))` block for each translucent color, such as `bg-neutral-500/20`, the shadow tokens, and the focus ring tokens. They cost up to 1.9 KB gz (with every mantle class) and applied only below Tailwind 4's browser floor (Safari 16.4, Chrome 111, Firefox 128). In a browser without `color-mix()`, such as Safari 16.1 and earlier, translucent fills, shadows, and focus rings no longer show. Text stays readable.

  An app that has its own `@import "tailwindcss"` before `mantle.css` keeps the fallbacks on its utilities and shadow tokens. Remove that import: `mantle.css` imports Tailwind. An app's own CSS, such as `@apply bg-neutral-500/20` in a stylesheet or a CSS module, keeps its fallbacks.

- [#1868](https://github.com/ngrok/mantle/pull/1868) [`9648ba2`](https://github.com/ngrok/mantle/commit/9648ba2e67e96e97fdef5fb32dd6967d777f555f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Clarify the `@useWhen` tags of `Accordion`, `Alert`, `Badge`, `Choice`, `DataTable`, `SegmentedControl`, `Select`, `Tabs`, and `Toast`, the first JSDoc sentence of `Toast`, and the aliases of `Alert` and `RadioGroup`. `dist/agent.json` carries the new text, so an agent that searches for "inline alert", "radio cards", "error toast", "expiry duration", or "custom tab markup" finds the correct part.

- [#1746](https://github.com/ngrok/mantle/pull/1746) [`fa9974d`](https://github.com/ngrok/mantle/commit/fa9974d3d8d29c087e4614c57c24952ade263c80) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Agents and people can now find Strata, Media Object, Choice, and App Layout by how designers describe them. `dist/agent.json` and the docs-site Model Context Protocol (MCP) `find` tool read these words:

  - Strata has the aliases `form section`, `two-column form`, `two-column layout`, `description left controls right`, `label and description on the left`, and `group of info on the left form fields on the right`. Its `useWhen` now names long forms and the title and description on the left.
  - Media Object has the aliases `icon on the left text on the right`, `image beside text`, and `avatar beside text`.
  - Choice has the alias `checkbox on the left label on the right`, so a single control row still ranks Choice above Strata.
  - The App Layout `useWhen` now says that the header holds the page heading and its actions.

- [#1814](https://github.com/ngrok/mantle/pull/1814) [`e9b0b72`](https://github.com/ngrok/mantle/commit/e9b0b7276c2cbf190a01d4f990351495d67e79ba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover`, `Tooltip`, `HoverCard`, and `DropdownMenu`: when the content fits on neither side of its trigger, it now opens on the side with more room, as it did with Radix in 0.94.1. Before, it stayed on its preferred side, and a menu near the bottom of a short window was capped to the small room below its trigger.

- [#1776](https://github.com/ngrok/mantle/pull/1776) [`d60e1cf`](https://github.com/ngrok/mantle/commit/d60e1cf6f4defbf01f63ac27c2487add8fbfe109) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover`, `Tooltip`, and `HoverCard`: an open float now follows a custom `asChild` trigger, or a `Popover.Anchor`, that replaces its own element. Before, the float stayed at the place of the old element.

- [#1833](https://github.com/ngrok/mantle/pull/1833) [`a7d9ad8`](https://github.com/ngrok/mantle/commit/a7d9ad88d80bc47d1d4ead1756a9a10c1b41faeb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Close `Popover`, `DropdownMenu`, and the other floats when an outside press ends, as a native `popover="auto"` does.

  - A touch scroll that starts outside a float no longer closes it. A press that ends in the float keeps it open.
  - A right click or Control click still closes the float when it starts.
  - `onPointerDownOutside` and `onInteractOutside` still run when the press starts. The focus move of that press no longer calls `onFocusOutside` or `onInteractOutside` a second time.
  - A controlled `DropdownMenu` that refuses to close keeps the click of the outside press, and the next outside press asks it to close again.

- [#1808](https://github.com/ngrok/mantle/pull/1808) [`e542ff8`](https://github.com/ngrok/mantle/commit/e542ff80d6419a15299ad56a7d63f3f07f921636) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select`, `Combobox`, `MultiSelect`, `DropdownMenu`, `Popover`, `Tooltip`, and `HoverCard` show their content in jsdom again, as in 0.94.1. A test can find the options, menu items, and dialog by their roles. In a browser with no popover API, the content no longer has a `popover` attribute: jsdom hides each `[popover]` that is not open, and it has no `showPopover`.

- [#1782](https://github.com/ngrok/mantle/pull/1782) [`541fe98`](https://github.com/ngrok/mantle/commit/541fe9890dbae79598ca17f071d52c70bdd3ab23) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stop overscroll bounce and scroll chaining in floats. `Popover`, `Tooltip`, and `HoverCard` content that scrolls, and the `Command` list, no longer bounce or scroll the page at their ends.

- [#1721](https://github.com/ngrok/mantle/pull/1721) [`ac1ea8d`](https://github.com/ngrok/mantle/commit/ac1ea8db9f82b743c88e87b50609fa687ae53dec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `focus-ring` utility: the shared focus ring of mantle. It draws a 4px ring in a focus color, in place of the browser outline. Put a state variant before it, such as `focus-visible:focus-ring`. `focus-ring` is the accent ring; `focus-ring-danger`, `focus-ring-warning`, `focus-ring-success`, and `focus-ring-neutral` are the other tones. A `ring-focus-*` class or a `ring-*` width class on the same element overrides the tone or the width. The [Focus Ring](https://mantle.ngrok.com/base/focus-ring) page lists the rules.

  The mantle controls now use the utility. Their focus rings do not change, with one exception: the focus ring of a fold toggle in a `CodeBlock` is now the mantle ring, not a 2px outline, and it shows above the adjacent lines.

- [#1863](https://github.com/ngrok/mantle/pull/1863) [`745cdce`](https://github.com/ngrok/mantle/commit/745cdce10a7d7f75b1676eca582522f58a3df6c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies within the 6h minimum release age.

- [#1805](https://github.com/ngrok/mantle/pull/1805) [`ee13438`](https://github.com/ngrok/mantle/commit/ee13438b1ad06e0eb7439b6ef5c60a59aa30fba4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `HeadlessTabs` to `@ngrok/mantle/tabs`: tabs with the behavior of `Tabs` and no look of their own, for pages that draw tabs in their own visual language, such as a marketing page. `HeadlessTabs.Root`, `HeadlessTabs.List`, `HeadlessTabs.Trigger`, and `HeadlessTabs.Content` take the props of the `Tabs` parts, except `appearance`.

  The parts keep the keyboard and ARIA contract, `hiddenUntilFound`, the scroll of a keyboard-focused tab into view, link tabs through `asChild`, and the mantle focus ring for keyboard focus. A pointer press focuses a trigger without the ring. They stamp the same `data-slot`, `data-state`, `data-orientation`, and `data-disabled` attributes as `Tabs`, so style the states with `data-state-active:` and `data-state-inactive:`. The two namespaces share one state, so a `HeadlessTabs.Trigger` works inside a `Tabs.List`.

  A page that imports `@radix-ui/react-tabs` for its own tab look can change the import to `HeadlessTabs` and keep its JSX. The behavior and look of `Tabs` do not change. Its parts now render the `HeadlessTabs` parts, so the class string of `Tabs.Trigger` starts with the focus-ring classes, and `Tabs.Content` outside a root throws the `HeadlessTabs.Content` message.

  See https://mantle.ngrok.com/components/navigation/tabs#headless-tabs.

- [#1719](https://github.com/ngrok/mantle/pull/1719) [`fd5539a`](https://github.com/ngrok/mantle/commit/fd5539a7e9530b22cc9a8a186ea201b4ab9046af) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `hit-area` utility, an escape hatch for a control that must stay small. It gives the control a tap target of at least 44px by 44px with no change to its look or the layout. The hit area is an invisible `::after` pseudo-element, centered on the control. Set `--hit-area-size` for another minimum.

  Do not use it by default: first make the control the correct size. The [Hit Area](https://mantle.ngrok.com/base/hit-area) page lists when to use it, when not to, and the risks.

  The thumb of a `Slider` now uses `hit-area`. Its tap target is 44px wide instead of 34px. With more than one thumb, the tap target grows only across the track, so it does not cover an adjacent thumb.

- [#1756](https://github.com/ngrok/mantle/pull/1756) [`06f8ee0`](https://github.com/ngrok/mantle/commit/06f8ee0334cf12f14b4c66d8c1d682837e73f7be) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `IconButton` now accepts `children` only with `asChild`. Before, `<IconButton …>Copy text</IconButton>` type-checked, and the button dropped the children at runtime and rendered the `icon` alone. Now that call site is a type error. With `asChild`, the one child is still the element that renders.

  `Alert.DismissIconButton`, `Dialog.CloseIconButton`, `Sheet.CloseIconButton`, `Field.HelpTrigger`, and `DataTable.RowExpandButton` take the same rule. `SplitButton.MenuTrigger` takes no `children`. The change is to types only: the runtime code and the bundle do not change.

  Two valid patterns can stop compiling:

  - A wrapper typed `Omit<IconButtonProps, "icon">` or `Omit<ComponentProps<typeof IconButton>, "icon">` that spreads its props into `IconButton`. `Omit` merges the two branches of the `asChild` union. Use an `Omit` that keeps each branch:

    ```ts
    type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

    type MyIconButtonProps = DistributiveOmit<IconButtonProps, "icon">;
    ```

  - A dynamic `asChild={isLink}`. Render one `IconButton` for each case instead:

    ```tsx
    isLink ? (
    	<IconButton asChild {...props}>
    		<a href={href} />
    	</IconButton>
    ) : (
    	<IconButton {...props} />
    );
    ```

- [#1768](https://github.com/ngrok/mantle/pull/1768) [`822bc2c`](https://github.com/ngrok/mantle/commit/822bc2c90ffd786f76cd4072146db4f6fa50680d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `IconButton` renders its loading spinner only while `isLoading` is `true`. An idle `IconButton` now renders its icon in one wrapper, with no hidden spinner and no `IconSwap` markup: four fewer elements for each button. While loading, the spinner sits over the icon in the same box, so the button does not change size. The spinner fades in. When loading ends, the spinner goes at once and the icon fades back in.

  `IconButton` no longer renders `data-slot="icon-swap"` or `data-slot="icon-swap-item"`. A test that finds its icon with `[data-slot="icon-swap-item"][data-state="active"] svg` must query `svg` instead. A `[&_svg]` selector on the button still reaches the icon. `Button` does not change.

- [#1752](https://github.com/ngrok/mantle/pull/1752) [`c835d92`](https://github.com/ngrok/mantle/commit/c835d924ea301662d7870e7bdd15ac9d255a337e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Ship the `invert-theme` island CSS only to pages that use it. `mantle.css` now declares the island's palette aliases and its light palette restore as `@utility invert-theme`, so Tailwind emits them only when a scanned file names the class. Before, every build shipped them.

  With `mantleSourcesPlugin`, a marketing page without an island drops from 127.9 KB to 113.9 KB minified (21.8 KB to 18.4 KB gzipped), and from 103.4 KB to 92.8 KB with `mantleThemePrunePlugin`. With `source-all.css` and no plugin, the build scans `Sandbar`, so it still ships the island CSS.

  What changes for an island:

  - Write the bare class in full in a scanned file, such as `className="invert-theme"`. A name that only script builds, such as `"invert-" + theme`, gets no island palette. To keep one, add `@source inline("invert-theme");` to your stylesheet.
  - Use the bare class only. Tailwind accepts `md:invert-theme`, `hover:invert-theme`, and `invert-theme!`, but they flip only the palette, not the semantic tokens.
  - The island rules now sit in `@layer utilities`. Your own unlayered rule on the island element, and a utility that sets the same custom property, can now override them.

  Every `invert-theme` use in ngrok's apps is a literal class in a scanned file.

- [#1858](https://github.com/ngrok/mantle/pull/1858) [`f08bd79`](https://github.com/ngrok/mantle/commit/f08bd796c11b6e0d2f4bc887cb0d6c69a26a8252) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Correct the JSDoc examples of `OverlayPrompt` and `useTheme`: each `Button` now sets its required `intent`, and the `useTheme` one also sets `appearance`. The `useMatchesMediaQuery` example now builds its `className` with `cx`.

- [#1739](https://github.com/ngrok/mantle/pull/1739) [`d859fd1`](https://github.com/ngrok/mantle/commit/d859fd1535018b3c54e7bbe05a05a55f6edd6a17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Switch` and `ProgressBar` no longer use a third-party primitive. Mantle drops `@radix-ui/react-switch` and `@radix-ui/react-progress`.

  Bundle sizes (gzip, React external): `Switch` 14.5 KB → 11.2 KB, `ProgressBar` 12.7 KB → 10.9 KB.

  - `Switch` renders its hidden checkbox only when it has a `name` or `required`. A form reset returns an uncontrolled switch to `defaultChecked`. Its type no longer offers `asChild`, which never worked: the switch slotted its props onto its own thumb.
  - `ProgressBar.Root` sets `aria-valuetext` to the percent, as before.

- [#1810](https://github.com/ngrok/mantle/pull/1810) [`1eacd3f`](https://github.com/ngrok/mantle/commit/1eacd3fdf1a533b1230706592117fb8b269adbfd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DropdownMenu` and `Command.List` now cue their scrolling edges with `scroll-cue-y`, the same cue as the `Select`, `Combobox`, and `MultiSelect` lists, in place of the `scroll-fade-y` mask.

  - The cue shows in every engine, and it does no style work while you scroll or type. With the mask, a `Command` query that made the list scrollable again restyled the whole list a second time.
  - The scrolling element gets `data-overflow-top` and `data-overflow-bottom` while it has items past that edge.
  - In every list with the cue, a group label that scrolls past the top or bottom edge now cues that edge too, not only an item.

- [#1783](https://github.com/ngrok/mantle/pull/1783) [`9ae7c0e`](https://github.com/ngrok/mantle/commit/9ae7c0ea7d83776dbf9d24c0d0d8d46e3d52323e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput` no longer depends on `input-otp`. `OtpInput.Root` renders its own native `<input>` over the slots, with `autocomplete="one-time-code"`, `inputmode="numeric"`, `maxlength`, and `pattern`, so typing, paste, IME, SMS fill, and password manager fill stay with the browser. The parts, the props (except `nonce`), the look, the server HTML, and the accessibility tree do not change.

  - The `otp-input` entry is about 1.7 KB smaller (gzip). It adds no `<style>` element at runtime, and the input's styles are static CSS in the `otp-input-overlay` utility of `mantle.css`.
  - An `OtpInput` has no timers and no listeners while it is not focused. Each instance no longer measures its ancestors once a second, and it listens for `selectionchange` only while it has focus.
  - On a page with 200 codes (Chromium, 4× CPU slowdown), the script time until hydration is about half, and hydration ends 17 to 34% sooner across three measured runs.
  - In right-to-left text, a click on the code puts the caret after the last character, so typing appends. The outer corners of each group are rounded on the correct side.
  - `OtpInput.Slot` outside `OtpInput.Root` throws a descriptive error.
  - `OtpInput.Root` adds no `<style>` at runtime, so `nonce` has no effect. It goes to the `<input>` as an attribute. A `noScriptCSSFallback` string renders a `<style>` with no `nonce` in a `<noscript>`.
  - With JavaScript off, the fallback input uses mantle's form colors. It needs `@media (scripting: none)` (Chrome 120, Safari 17, Firefox 113).

  https://mantle.ngrok.com/components/forms/otp-input

- [#1811](https://github.com/ngrok/mantle/pull/1811) [`202df9d`](https://github.com/ngrok/mantle/commit/202df9dd8cadadf38cb5b7c5496eebdb1e811f1e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Item`, `Combobox.Item`, and `MultiSelect.Item` accept a function child, `(props, { highlighted }) => element`. Use it when a highlighted row must render different content, such as a preview. Spread `props` on the element you return, and write the label inside it. The label span and the check move inside your element, as with `asChild`. Give a `Select.Item` with a function child a `textValue`: it is the label `Select.Value` shows, and without it `Select.Value` shows the `value`. Only a row with a function child re-renders when the highlight moves. To restyle the highlighted row only, keep using the `data-highlighted:` variant.

- [#1759](https://github.com/ngrok/mantle/pull/1759) [`1e0f2d2`](https://github.com/ngrok/mantle/commit/1e0f2d265b3a626285599ecbecd5a92635998563) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Ship mantle's Phosphor icons with only the weights mantle renders. The package bundles each icon module it uses and drops the weights no mantle component renders, so an app gets the smaller icons with no setup. On a page that imports every mantle component, mantle's icon data drops from 16.7 KB to 5.1 KB gzipped.

  - Each icon ships in its own chunk, so your bundler drops each mantle icon that a page never renders.
  - `@phosphor-icons/react` stays a peer dependency. mantle's icons import its `IconBase` and `IconContext` from your installed copy, so they share one runtime with your own icons.
  - A mantle icon that renders without a `weight` keeps `regular` only. If your app sets another weight through `IconContext`, that icon renders empty.
  - `ThemeIcon`, `AutoThemeIcon`, and `SortIcon` always render the `regular` weight, and no longer follow an `IconContext` weight.

- [#1774](https://github.com/ngrok/mantle/pull/1774) [`730b9a6`](https://github.com/ngrok/mantle/commit/730b9a6ad262bc2902c7d98d10193c7e50140a8b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A closed `Select`, `Combobox`, or `MultiSelect` costs less on the page. A page with many pickers loads, hydrates, and holds less memory.

  - A closed `Select.Content`, `Combobox.Content`, or `MultiSelect.Content` mounts nothing. The popup, its portal host, and the list store start when the list opens, so the pickers add no second commit to hydration.
  - `Select.Trigger`, `Combobox.Input`, and `MultiSelect.Input` no longer subscribe to the list. The open list sets their `aria-activedescendant` and removes it when the list closes. A move of the highlight re-renders only the two options that change. The parts own this attribute: `Select.Trigger` now ignores an `aria-activedescendant` prop, the same as the two inputs.
  - `Select.Value` subscribes to the list only when it cannot find the selected item's text among the `Select.Item` elements.
  - The select caret, the item check, and the tag remove and lock icons render as one `<svg>` each. They keep `data-slot="icon svg-only"`, `aria-hidden`, and their size and color classes. They no longer read a Phosphor `IconContext` that an app sets.
  - The class lists of the three `Content` parts fold at build time, so an open runs no class merge.

- [#1778](https://github.com/ngrok/mantle/pull/1778) [`4353ac9`](https://github.com/ngrok/mantle/commit/4353ac945d092918d38d56c0588764f280e0ded1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select`, `Combobox`, and `MultiSelect` open faster and behave like a native select. The parts and their nesting do not change.

  - `Select` and `MultiSelect` are no longer modal, the same as a native select and `Combobox`. While the list is open, the page scrolls and stays reachable to assistive technology: no `inert` on the rest of the page and no scroll lock on `<html>`. Focus stays on the trigger or input, Tab stays held, Escape closes the list, and a primary press outside closes the list without its click reaching the page. In `MultiSelect`, Shift+Tab from the first control in the list goes back to the input.
  - `Select.Content`, `Combobox.Content`, and `MultiSelect.Content` are `popover="manual"` elements in the top layer, so an open list paints above the page and every overlay. They portal into the overlay or float that holds them, else into `document.body`. A browser with no popover API shows a fixed box at `z-50`, as before. The wrapper `<div>` around each list is gone.
  - The lists use the native float placement that `Popover` uses, from script. A list that fits on neither side opens on the side with more room, as before. In a right-to-left document, a list now lines up with the trigger's right edge, as `Popover` does.
  - The open list writes each option's `data-highlighted` (and, in `Combobox`, `aria-selected`) itself, so opening the list and moving the highlight with the keyboard or the pointer re-render no option. An open needs no `flushSync`. The highlighted option scrolls into view inside the list only, never the page.
  - An open list that an overlay covers, such as a controlled picker left open under a dialog that does not hold it, waits until that overlay closes, as `Popover` does. The top layer would otherwise paint it over the dialog.

- [#1786](https://github.com/ngrok/mantle/pull/1786) [`1ff99ad`](https://github.com/ngrok/mantle/commit/1ff99ad58b08b5f6353fe7efbd01cedd4fc00e67) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Select`, `Combobox`, and `MultiSelect` lists now fade the top or bottom edge while more options sit past it, so a long list shows that it scrolls.

  - The list gets `data-overflow-top` and `data-overflow-bottom` while it has options past that edge. An `IntersectionObserver` sets them only when an edge flips, so a scroll runs no script. The new `scroll-cue-y` utility draws each fade as a sticky gradient over the list. It masks nothing, so the border, shadow, and open animation stay whole, and it works in every engine.
  - The keyboard highlight now stops 1.5rem from each edge (`scroll-py-6`), so it never sits under a fade. A list too short for that shares the room, so the option still shows in full.
  - With a `MultiSelect.ContentFooter`, only the top edge fades, because the sticky footer sits on the bottom edge.
  - The `Command` highlight now also stops clear of its `scroll-fade-y` edges, because `Command.List` already sets `scroll-py-6` and the shared list scroll now honors it.

- [#1780](https://github.com/ngrok/mantle/pull/1780) [`bda7515`](https://github.com/ngrok/mantle/commit/bda7515b93eea7f664a4fdf267632f659b32b165) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Content`, `Combobox.Content`, and `MultiSelect.Content` hide their scrollbar and stop overscroll. A list still scrolls by wheel, touch, and keyboard. In a list that scrolls, a scroll past either end does not bounce and does not scroll the page.

- [#1796](https://github.com/ngrok/mantle/pull/1796) [`9775b19`](https://github.com/ngrok/mantle/commit/9775b1969ccddcb70cceb34c7ebd7718add5256f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep `Tab` inside an open `Popover`, as in 0.94.1. `Tab` on the last tab stop of `Popover.Content` moves focus to the first one, and `Shift+Tab` on the first moves focus to the last. The native content portals to the end of the body, so without this wrap `Tab` moved focus out of the page and left the popover open. Between the first and last stops, the browser moves focus, as with Radix. A `Dialog` opened from the content and a React child portaled out of it keep their own `Tab` order. `Field.HelpContent` is a `Popover.Content` and wraps the same way.

- [#1829](https://github.com/ngrok/mantle/pull/1829) [`540eca1`](https://github.com/ngrok/mantle/commit/540eca11c730c5dc588f70a440f5aef412c4bb2b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A server-rendered `QrCode` now ships no encoder to the browser. The server render puts the finished SVG in the HTML, and hydration keeps it, so the client bundle no longer holds the `uqr` encoder (about 3.6 KB gzip). The API and the markup do not change, and the drawn code is the same.

  A `QrCode` that the browser renders loads the encoder one time, then draws. This applies to a client navigation, a popover, a prop change, and an app that renders only in the browser (an SPA or Storybook). Until the encoder arrives, the frame shows an empty tile of the same size, and a test that reads the `d` attribute must wait for it. If the encoder fails to load, `QrCode.Root` throws to the nearest error boundary.

  A bundler picks the encoder with the conditions of `package.json#imports`. A server bundle gets it at import, and this includes `workerd` and `edge-light`. A server bundle that resolves only `browser` waits for the encoder with `use`: streaming and `prerender` work, and `renderToString` throws until the first load ends.

  See https://mantle.ngrok.com/components/data-display/qr-code.

- [#1866](https://github.com/ngrok/mantle/pull/1866) [`00723f5`](https://github.com/ngrok/mantle/commit/00723f59a37c94313e24eb24209ea0438d33678f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Query.Content` grows no taller than the room between the field and the viewport edge, as `Combobox`, `Select`, and `DropdownMenu` do. When the room is short, the popover scrolls. Before, a field near the bottom of the viewport pushed `Query.Footer` off screen, out of reach. The list now hides its scrollbar and fades an edge while rows sit past it, as the pickers do.

  The `/` hint of `Query.Input keyboardShortcut` no longer shows on a device that can't hover, such as a phone, because it usually has no key to press. The shortcut and `aria-keyshortcuts` stay.

- [#1708](https://github.com/ngrok/mantle/pull/1708) [`2fdab59`](https://github.com/ngrok/mantle/commit/2fdab59e4213d4d8b6f9bc6752b936f0c3f69537) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add an opt-in `/` shortcut to `Query.Input`. Set `keyboardShortcut` to let `/` move focus into the field from anywhere on the page. The field then shows a `/` hint while it is empty and not focused, and the `<input>` carries `aria-keyshortcuts="/"`. The shortcut is off by default, because a page with many tables has many fields and `/` can focus only one. The key still types a slash in any text field.

- [#1831](https://github.com/ngrok/mantle/pull/1831) [`c944619`](https://github.com/ngrok/mantle/commit/c9446198f1ec8db943fb887ff4b9585271fd0d12) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A screen reader outlines the whole `RadioGroup` or `SegmentedControl` item again, as in 0.94.1, and stops once on each item. The native radio covers its item, over the item's content. The content's text is hidden from assistive technology, because it already names the radio; an item whose content holds a link, button, label, or form control keeps it visible. Those controls sit over the radio. A Playwright or Cypress click by the item's text now lands on the radio; click it by its role or label.

- [#1779](https://github.com/ngrok/mantle/pull/1779) [`4d5d77b`](https://github.com/ngrok/mantle/commit/4d5d77b34d3deccff301265999dae9a3de7b460c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `RadioGroup`, `SegmentedControl`, and radio `Choice` items hydrate about 10% faster: 246 ms in place of 276 ms for 1,200 items in Chromium with a 4× CPU throttle (median of 15 paired runs). Each item finds a title `<label>` without a selector query, and gives its parts one context in place of two. Every `RadioGroup.Indicator` with no children shares one default circle element.

- [#1779](https://github.com/ngrok/mantle/pull/1779) [`4d5d77b`](https://github.com/ngrok/mantle/commit/4d5d77b34d3deccff301265999dae9a3de7b460c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A test can click a `RadioGroup` or `SegmentedControl` radio by its role, as in 0.94.1. Playwright `getByRole("radio").click()` and `check()`, and Testing Library `user.click()`, work without `force`. The radio is a small invisible box at the middle of the item's start edge, so a click at its center lands on the radio itself.

- [#1773](https://github.com/ngrok/mantle/pull/1773) [`d20c95a`](https://github.com/ngrok/mantle/commit/d20c95a13a424813aeb67b1a5b42e234e479009e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Mantle no longer ships React Compiler output by default. A component or hook ships compiled only when it starts with `"use memo"` and a browser benchmark shows a better Interaction to Next Paint (INP). Today none does. Every component still passes the compiler's strict validations.

  Against a build that compiles every component with a hook, all of mantle's JavaScript is 69.6 KB (gzip, 22%) smaller, a page loads 6 to 13 KB gzip less, and its heap is up to 5% smaller. At 4× CPU, MultiSelect and Combobox typing, charts, and `DataTable` respond as fast as the compiled build, and Select responds faster. A file with no `"use client"`, such as `Card`, builds to a chunk with no `"use client"`, so a server component can render it.

  These parts now keep a stable ref callback without the compiler, so a callback ref that you pass runs once, not on each re-render:

  - `Select.Trigger` and `Select.Root`
  - `MultiSelect.Trigger` and `MultiSelect.Tag`
  - `MultiSelect.Content`, `Combobox.Content`, and `Select.Content`, which no longer place the popup again on each keystroke
  - every part that renders through `Slot` (`asChild`)

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Two `ScatterPlot` fixes:

  - An `aria-labelledby` that names an ancestor of the chart no longer throws "Maximum update depth exceeded" when the chart takes focus. Before, the caption of the screen-reader data table read the text of that ancestor, which held the caption itself, so each render made the caption longer. The caption now skips the text of the data table.
  - In forced-colors mode (Windows High Contrast), a color that the chart resolves through a hidden element inside `Root` keeps its own value: a `var()` with a fallback, a `var()` or a `currentColor` inside another function such as `color-mix()`, or `light-dark()`. Before, each such color painted as the system text color.

- [#1664](https://github.com/ngrok/mantle/pull/1664) [`2365dec`](https://github.com/ngrok/mantle/commit/2365dec926583ea2159b29816a60912a74c77f93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ScatterPlot` draws a round point with about half the canvas work. Each circle recorded a `moveTo` before its `arc`, and Chromium then records the circle as a general path. A round point is now one bare `arc`. In headless Chromium 158 on an Apple M3 Max, one paint of 5,000 points with rings takes 2.5 ms in place of 4.7 ms, and one paint of 10,000 points takes 2.3 ms in place of 6.2 ms (a 960 by 400 canvas at a device pixel ratio of 2, median of 4 interleaved rounds). A 3D plot, which paints each frame of a rotation, gets the same gain. In Chromium, the edge pixels of a round point change: it has the antialiasing of a circle again, as before 0.94.0. The other point shapes paint the same pixels.

- [#1850](https://github.com/ngrok/mantle/pull/1850) [`95517a3`](https://github.com/ngrok/mantle/commit/95517a387e6e34f3d2b7de85d569e8ac93be954a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Screen readers announce more of what changes, and say less twice:

  - `MultiSelect` says which value a removed tag held, such as "Removed apple", in a polite status. It says nothing when a controlled `value` keeps the tag.
  - `ThemeSwitcher` says the theme a click applied, such as "Dark theme", in a polite status.
  - `Popover.Content` takes its dialog name from its trigger when it opens. An `aria-label` or `aria-labelledby` replaces it.
  - `Command.Input` is named "Search" when it has no other name: no `label`, `aria-label`, `aria-labelledby`, `<label>`, `title`, or `placeholder`.
  - The tooltips of `Sidebar.Trigger` and `AppLayout.SidePanelTrigger` no longer repeat the button's name as its description.
  - An arrow key in `Tabs` selects the tab before it takes focus, so NVDA reads the tab once. A tab's `onFocus` that calls `preventDefault()` no longer stops that selection. To stop an arrow key, call `preventDefault()` in the `onKeyDown` of the tab that has focus.
  - In a modal `Dialog`, `Sheet`, or `AlertDialog`, Tab and Shift+Tab reach the next field when the field that loses focus renders on blur, such as a field that clears its error.

- [#1790](https://github.com/ngrok/mantle/pull/1790) [`58fabc2`](https://github.com/ngrok/mantle/commit/58fabc2f0f570f2969b397c529204411a84856da) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Place `Popover`, `Tooltip`, `HoverCard`, and `DropdownMenu` from script in each browser, not with CSS anchor positioning. Chromium lays out an anchor-positioned element again on each frame of a transition on it, so each open fade cost about 12 layouts. Now an open costs one. The floats look and act the same.

- [#1817](https://github.com/ngrok/mantle/pull/1817) [`bee7c57`](https://github.com/ngrok/mantle/commit/bee7c57941a8028db8887a2bc45d3de6d66ca0e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog.Body` and `Sheet.Body` take a Tab while they scroll and hold no tab stop of their own, so a keyboard user can scroll them with the arrow keys in each browser. Chromium does this for each scroll container, and Safari does not. A body that does not scroll, or that holds a link, button, or field, gets no extra tab stop. Pass `tabIndex` to turn the automatic tab stop off.

  In a DOM with no `ResizeObserver`, such as jsdom, the body takes no automatic tab stop.

- [#1813](https://github.com/ngrok/mantle/pull/1813) [`604fb6f`](https://github.com/ngrok/mantle/commit/604fb6f2e0c5df8aef36ff2ccf33a9bb9852b7ca) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Floats, picker lists, and `OtpInput` work in jsdom, which has no `IntersectionObserver`, `ResizeObserver`, `scrollIntoView`, or `CSS.supports`. `Select`, `Combobox`, `MultiSelect`, `DropdownMenu`, `Popover`, `Tooltip`, and `HoverCard` threw when they opened, and the `Command` list threw when it rendered. `DropdownMenu` also threw on a keyboard open, and `OtpInput` threw on paste. Where an API is missing, a float places itself when it opens and on scroll and resize, and a list shows no edge cue.

- [#1798](https://github.com/ngrok/mantle/pull/1798) [`da5e434`](https://github.com/ngrok/mantle/commit/da5e434d1d63186b5f766c42957e195d0c1d4cd9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep focus on the `Select.Trigger` after a press outside the open list, as in 0.94.1 and as with a native select. A press on blank space closed the list and moved focus to the body. The press cancels its `pointerdown`, so a browser that still sends a `mousedown` after that, such as some touch browsers, can still move focus.

- [#1806](https://github.com/ngrok/mantle/pull/1806) [`7045798`](https://github.com/ngrok/mantle/commit/70457982c029b22b83d8e2ab9b65e4f10c94172a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Trigger` shows the focus ring for keyboard use only, as `Button` does. A click that opens the list no longer shows the ring, and after the list closes, the clicked trigger no longer keeps the accent border. A Tab to the trigger and a failed `required` check still show them. In Chromium and WebKit, an arrow key in the open list also shows them; Firefox does not re-check `:focus-visible` on a key press after a click. The open list keeps the accent border on the trigger. `Combobox` and `MultiSelect` still show the ring on each focus, because the user types into them.

- [#1763](https://github.com/ngrok/mantle/pull/1763) [`4b9fc34`](https://github.com/ngrok/mantle/commit/4b9fc34b82a531daf62a629f5f9b13099daf4f3a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Server code can now call mantle's plain helpers, such as `extractThemeCookie`, `getStoredTheme`, `getOffsetPaginatedSlice`, `parseValidation`, `selectAllChecked`, `breakpoints`, and the `OtpInput` `REGEXP_ONLY_*` patterns. Before this change, these helpers shipped in `"use client"` chunks, so a React Server Components host turned each one into a client reference that throws when a server component or a loader calls it. The import paths do not change.

  The build now fails when a subpath exports a plain helper from a `"use client"` chunk. Helpers that read a browser-only API, such as `readThemeFromHtmlElement` and `makeToast`, stay client code. `@ngrok/mantle/button`, `dialog`, `sheet`, and `icons` also load on the server now; before, their Phosphor icon imports threw on load.

- [#1770](https://github.com/ngrok/mantle/pull/1770) [`f7f9bed`](https://github.com/ngrok/mantle/commit/f7f9bed2fb07024dd56032e25aa9f262922e5809) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.Nav` renders its nav once, in the browser's `<dialog>`. Above the root's `mobileBreakpoint` the closed `<dialog>` has no box, so the panel sits in the row as before. Below it the same tree is the mobile sheet. Before this change, a phone hydrated the desktop nav, removed it, and mounted every row again in a Radix `Sheet` on each open.

  - A tap opens the sheet with no React render. In the docs app-shell demo on a phone at 4× CPU slowdown, the open's Interaction to Next Paint falls from 232 ms to 72 ms (median of 10), with the `Tooltip.Trigger` fix in this release.
  - The browser traps focus, makes the page inert, closes the sheet on Escape or a click on the backdrop, and returns focus to the trigger. Page scroll locks while the sheet is open.
  - Alone, `Sidebar` costs 14.3 KB less gzip JS. On a page that also renders a `DropdownMenu`, it costs 1.4 KB less.
  - The look, the public API, and the expanded and collapsed state, with its cookie, do not change.

  Behavior to know when you upgrade:

  - The closed sheet keeps the nav in the document, so `Sidebar.Trigger` names it in `aria-controls` at every state.
  - The mobile panel's `data-slot` is `sidebar-nav`, no longer `sidebar-nav sheet-content`. The `<dialog>` around it is `data-slot="sidebar-positioner"`. On desktop the `<dialog>` takes `role="generic"`, so screen readers meet only the `<nav>` landmark.
  - An uncontrolled sheet calls `onOpenMobileChange` only when it opens or closes, not when `setOpenMobile` asks for the state it already has. `setOpenMobile(true)` above the breakpoint does nothing.
  - Floats and dialogs in the open sheet mount in the `<dialog>`, above the panel. Toasts move above the open sheet.

- [#1720](https://github.com/ngrok/mantle/pull/1720) [`3fd5c5a`](https://github.com/ngrok/mantle/commit/3fd5c5a322c8006007cf19ba97e9c64b10b26fbd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar` now yields its width to an open `AppLayout.SidePanel`. While the panel is open in a window narrower than the `--container-side-panel-lane` theme token (`56.5rem`), an expanded sidebar collapses, so the panel sits beside the page and does not float over it. When the panel closes, unmounts, or the window widens, a sidebar that the panel collapsed expands again. If the reader toggles the sidebar in between, their choice stands.

  The behavior is built in. No prop turns it on, and `Sidebar.Root` and `AppLayout.SidePanelRoot` can nest in either order. `onOpenChange` reports only the reader's toggles, so a sidebar cookie keeps their preference. `useSidebar().open` reports the state on screen.

  If you copied `AssistantSidebarRoot` from the Assistant Across Routes recipe, replace it with `Sidebar.Root` and delete your copy. The recipe no longer has that part.

  Docs: https://mantle.ngrok.com/components/navigation/sidebar#yielding-to-a-side-panel

- [#1879](https://github.com/ngrok/mantle/pull/1879) [`30c7cc4`](https://github.com/ngrok/mantle/commit/30c7cc4be27de342e9d410fce430f7c201ebaa4e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `RadioGroup` and `Checkbox` JSDoc now names their card layouts: `RadioGroup` for a single choice between selectable cards, and `CheckboxGroup` for cards where the user picks several. `dist/agent.json` carries the new text.

- [#1812](https://github.com/ngrok/mantle/pull/1812) [`a4f3ae5`](https://github.com/ngrok/mantle/commit/a4f3ae5b5d9b29e68bbc8c48d7f8056621eff97e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A press beside the thin `Slider` track now reaches it: the track takes presses 24px tall with a mouse and 44px tall with a finger, and its look and layout stay the same. A press on the track glides the thumb and the range to the new value in 200ms on `ease-out-strong`. A drag, a key press, and reduced motion still move the thumb at once. The root has `data-track-press` while the thumb glides.

  See https://mantle.ngrok.com/components/forms/slider.

- [#1823](https://github.com/ngrok/mantle/pull/1823) [`431bf43`](https://github.com/ngrok/mantle/commit/431bf438a1382ad32d6569758f7cc83b4d1d99a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SliderValue` shows a `Slider`'s value in a small label while a pointer or a finger drags a thumb, and hides it at rest and under keyboard focus. Place it inside `Slider`. It sits above each thumb and follows it, or with `placement="track"`, above the center of the track. CSS places it, and a label at a thumb stays inside the slider at each end. The new `formatValue` prop sets its text and `aria-valuetext` on each thumb. The root has `data-dragging` during a drag. A slider without `SliderValue` renders as before.

  See https://mantle.ngrok.com/components/forms/slider.

- [#1739](https://github.com/ngrok/mantle/pull/1739) [`d859fd1`](https://github.com/ngrok/mantle/commit/d859fd1535018b3c54e7bbe05a05a55f6edd6a17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slot` no longer uses `@radix-ui/react-slot`. Mantle now owns the prop merge: the child's event handler runs before the `Slot`'s, refs from both sides receive the element (a ref callback cleanup runs on unmount), and `aria-describedby` ids from both sides are joined without duplicates. `Slot` stays a server component.

  A part that is not set leaves the child's own prop alone, so `Slot` sends no `undefined` props to the child. Unlike the Radix slot, `Slot` does not unwrap a lazy child from a React Server Components payload. Pass it an element.

  A page that renders `Button` with no Radix part ships about 0.9 KB (gzip) less JavaScript. A page that also renders a Radix part, such as `Tooltip`, ships about 0.2 KB more until that part moves off Radix, because Radix keeps its own slot.

- [#1794](https://github.com/ngrok/mantle/pull/1794) [`2296580`](https://github.com/ngrok/mantle/commit/2296580d1d01460c6d77a985891128048beafc51) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Opening a select, menu, or dialog no longer restyles every element on the page in Chromium. `Table.Head` and `Table.Foot` drew their row dividers with `:last-child` and `:first-child` selectors. With those selectors in the stylesheet, Chromium restyled the whole subtree of an element that stopped being a last child, such as the app root when a portal is appended to `<body>`. The dividers look the same. A consumer utility that targets the divider cells with a selector weaker than the old one, such as `[&>tr>*]:border-t-0` on `Table.Foot`, can now win where it lost before.

- [#1768](https://github.com/ngrok/mantle/pull/1768) [`822bc2c`](https://github.com/ngrok/mantle/commit/822bc2c90ffd786f76cd4072146db4f6fa50680d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Root` watches its overflow with one `ResizeObserver` and no `MutationObserver`. An edit to a cell that does not change the size of the table no longer makes the table read its layout. The `data-x-overflow`, `data-x-scroll-end`, and `data-sticky-active` attributes do not change.

- [#1742](https://github.com/ngrok/mantle/pull/1742) [`5167129`](https://github.com/ngrok/mantle/commit/5167129919742cc907b8aad192cefd15a7d34f7f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Root` no longer tracks whether its content is scrolled to the start, which it never used. The React Compiler memoizes its overflow observer, so the observer no longer wraps its result in `useMemo`. Its data attributes and behavior do not change, and the `table` bundle is 23 bytes (gzip) smaller.

- [#1733](https://github.com/ngrok/mantle/pull/1733) [`591a5c8`](https://github.com/ngrok/mantle/commit/591a5c806804e6721e9608728e61295c51e6362b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DataTable` and `Table` now say that row expansion is a `DataTable` feature. The `@useWhen` text and the `@siblings` boundaries of both name a detail panel and sub-rows. The `Table` JSDoc names `renderExpanded` and `getSubRows`. An agent that reads `Table` switches to `DataTable` instead of building its own expandable rows.

- [#1848](https://github.com/ngrok/mantle/pull/1848) [`0b1f8a2`](https://github.com/ngrok/mantle/commit/0b1f8a2395caaabc059b69a9e2319064a2c74de9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs` and `HeadlessTabs`: keyboard focus in a horizontal list no longer throws where `scrollIntoView` is missing, such as plain jsdom, which also has no `matchMedia`. Focus still moves, and the tab does not scroll. Browsers are not affected.

- [#1871](https://github.com/ngrok/mantle/pull/1871) [`245b368`](https://github.com/ngrok/mantle/commit/245b368b715f2de0bd62223293ba8c1c65300c13) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - After hydration, an inactive `Tabs.Content` or `HeadlessTabs.Content` with `hiddenUntilFound` has `aria-hidden`. Before, Chromium put it in the accessibility tree as an empty tab panel, and in Chromium, Firefox, and WebKit `getByRole("tabpanel")` found two panels. The server HTML leaves `aria-hidden` out, so a panel that the browser reveals before hydration stays readable. Find-in-page still reveals the panel and activates its tab.

- [#1749](https://github.com/ngrok/mantle/pull/1749) [`7cfc95c`](https://github.com/ngrok/mantle/commit/7cfc95c888197f5f1ef1aaa0315538a09751b194) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Register the semantic color tokens with `@theme inline reference`. Tailwind no longer writes 73 `--token: var(--token)` declarations into `@layer theme`, so the compiled CSS is 4.0 KB smaller (minified). The utilities and the resolved colors do not change.

  The removed declarations refer to themselves, so they were invalid. The theme rules override them on `:root`, so pages see no change. In a shadow root that adopts mantle's CSS, `:host` now inherits the page value of each token. Before, each token was invalid on the host.

- [#1764](https://github.com/ngrok/mantle/pull/1764) [`e821887`](https://github.com/ngrok/mantle/commit/e8218870d633d95cc52c5fb45f4b29a8416b94a2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeSwitcher` and `ThemeSwitcherIcon` show the right icon from the first paint, with no `Skeleton` placeholder. CSS picks the sun or the moon from the theme class on `<html>`, which `PreventWrongThemeFlashScript` and `ThemeProvider` set before paint. The server HTML is the same for every stored theme, hydration needs no second render, and a theme or OS change renders nothing. The switcher keeps no media query list of its own.

  The server HTML takes the default accessible name of `ThemeSwitcher` ("Switch to dark theme", "Switch to light theme (system default)", and so on) from CSS generated content, so the name is correct before hydration and with no JavaScript, and the page text stays free of it. After mount, an `aria-label` holds the same name and follows the theme with no render, so a test in jsdom or happy-dom finds the switcher with `getByRole("button", { name: "Switch to dark theme" })`. A `label` still sets `aria-label`.

  The new `root-dark:` variant matches when the root paints dark, with the same selector as the dark theme block. Unlike `dark:`, a `.dark` class on another ancestor does not match it.

  See https://mantle.ngrok.com/components/forms/theme-switcher.

- [#1827](https://github.com/ngrok/mantle/pull/1827) [`9534089`](https://github.com/ngrok/mantle/commit/95340892d9c3d7c2ac19c998e1c7453f429b815e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `@ngrok/mantle/time-zone` (preview). It renders dates in the visitor's time zone on the server, with no hydration mismatch.

  - `TimeZoneScript` stores the browser's time zone in the `mantle-tz` cookie before hydration. On an `ngrok.com` or `ngrok.ai` host, the cookie covers every subdomain of that site.
  - `readTimeZoneCookie` reads the zone from a `Cookie` header in a loader. It returns only a valid zone name.
  - `TimeZoneProvider` gives the zone to `LocalTime` and `useTimeZone`. The server and the hydration render use the cookie's zone, then the browser's zone. A request with no cookie renders UTC first.
  - `LocalTime` renders a `<time>` element with the instant in `datetime` and the text in the visitor's zone. It stamps `data-slot="local-time"`.
  - `formatDateTime` formats a date in a required time zone. It is safe to call on the server.

  See https://mantle.ngrok.com/components/preview/time-zone.

- [#1767](https://github.com/ngrok/mantle/pull/1767) [`c5934b1`](https://github.com/ngrok/mantle/commit/c5934b1401b9f52d88e036e7e19e5b116b3a29f3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Toaster` no longer puts sonner on a page's critical path. The toast code loads in its own chunk when the browser is idle after hydration, or on the first `makeToast` call if that comes first. In a Vite build of a page with `ThemeProvider`, `Button`, `Toaster`, and one `makeToast` call, the toast code adds 3.1 KB gzip to the entry chunk instead of 12.0 KB. `Toaster` also no longer reads the theme, so a theme change does not render it again.

  A toast made before the chunk loads waits for it, and the waiting toasts show in call order. This includes a toast made before hydration. If the chunk fails to load, the page keeps working, `reportError` reports the error, and the next `makeToast` call tries the load again. A browser that caches failed module fetches fails that retry too. The notifications landmark is in the page from hydration on, as before, and the Alt+T shortcut does not change.

  `makeToast` still returns the toast's ID. When you pass no `id`, the ID is now a negative number that mantle makes, unique on the page, not a positive number from sonner.

- [#1757](https://github.com/ngrok/mantle/pull/1757) [`72fd45a`](https://github.com/ngrok/mantle/commit/72fd45aac8dedf260281a0ba1a397cd34fc816c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Toaster` renders its toasts in a container on `<body>` after hydration, instead of in place. While a `Dialog`, `AlertDialog`, `Sheet`, or the mobile `Sidebar.Nav` is open as a modal, the container moves into it, so a toast fired from the dialog paints above it, takes clicks, and stays live for screen readers. The server no longer renders the empty toast region.

- [#1770](https://github.com/ngrok/mantle/pull/1770) [`f7f9bed`](https://github.com/ngrok/mantle/commit/f7f9bed2fb07024dd56032e25aa9f262922e5809) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A tap on a `Tooltip.Trigger` no longer opens its tooltip on the focus that the tap causes. A tap focuses the trigger after `pointerup`, so the tooltip opened there and the tap's click closed it again in the same frame. A keyboard focus still opens the tooltip, also after a touch press that becomes a scroll. On a phone at 4× CPU slowdown, this takes about 40 ms off the tap that opens the mobile `Sidebar` sheet.

- [#1730](https://github.com/ngrok/mantle/pull/1730) [`920f52e`](https://github.com/ngrok/mantle/commit/920f52e5cbb6abf95c9c783632651fcc1d94c321) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Compound components now tree-shake: a bundle keeps only the parts an app reads. `DropdownMenu`, `Dialog`, `Field`, and the other 45 compound namespaces are ES module namespaces instead of objects. Imports, call sites, types, and editor hovers stay the same: `import { DropdownMenu } from "@ngrok/mantle/dropdown-menu"` and `<DropdownMenu.Item>` read as before.

  In a Vite 8 build, a page that renders `Button` with a few parts each of `DropdownMenu`, `Tabs`, `Accordion`, `Card`, and `Dialog` ships 154.5 KB of mantle JavaScript instead of 185.9 KB (minified). `Field` with `Item`, `Label`, and `Control` drops from 124.2 KB to 38.0 KB, because the popover behind `Field.Help` no longer comes along.

  A namespace is now a read-only module namespace object. Spreading or iterating one still works. Assigning to one of its parts (`Dialog.Root = …`) now throws at runtime, and TypeScript does not flag it.

## 0.94.1

### Patch Changes

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` and `dist/llms.txt` now name the hosted MCP server, `https://mantle.ngrok.com/mcp`, in `endpoints.mcp`. `dist/llms.txt` now tells agents to read the type declarations that `package.json#exports` names, because some subpaths do not ship a `.d.ts` file with the same name.

  `agent.json` now reads a JSDoc that has a `//` comment between it and its declaration, so `useCallbackRef` has its summary and example.

  The npm pages of all three packages now link to the package directory in the repository, and list keywords for search.

- [#1697](https://github.com/ngrok/mantle/pull/1697) [`6d6ad8c`](https://github.com/ngrok/mantle/commit/6d6ad8c9c0f869cc6a995f3d86e8158f333b07cb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts work with a finger. Drag sideways across a `BarChart`, `LineChart`, `AreaChart`, or 2D `ScatterPlot` to move the tooltip to the datum under your finger. A drag does not call `onDatumActivate`; a tap does. A vertical drag still scrolls the page, and a pinch still zooms it. The tooltip stays when you lift your finger, and a tap outside the chart hides it. A long press no longer selects the plot or opens the browser's callout menu.

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Ship mantle's design tokens in the Design Tokens Community Group (DTCG) format, version 2025.10.

  - `@ngrok/mantle/tokens.json` holds every token with its light theme value: the color palette and the semantic colors, font stacks, font weights, font sizes, spacing, radii, shadows, z-index, breakpoints, container widths, and timing functions.
  - `@ngrok/mantle/tokens.dark.json` holds the tokens that change in the dark theme.
  - `@ngrok/mantle/tokens.resolver.json` is a DTCG resolver document that applies the dark file for the `dark` context.

  A token path joined with `-` names its Tailwind theme variable, so `color.sky.500` is `--color-sky-500`. The fluid font sizes `text-lg` to `text-9xl` use `clamp()`, which DTCG cannot express, so the files list them under `$extensions` with their CSS values.

- [#1701](https://github.com/ngrok/mantle/pull/1701) [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `Popover`, `DropdownMenu`, `Select`, `HoverCard`, or `Tooltip` outside a `Dialog`, `AlertDialog`, or `Sheet` paints under that overlay when it opens after the overlay. Escape from the overlay's content now closes the overlay, and the float stays open. Before, Escape closed the hidden float, and the overlay stayed open. A `Popover` that opens under an overlay also no longer moves focus out of the overlay. The overlay content's `onEscapeKeyDown` still runs first and can keep the overlay open.

- [#1701](https://github.com/ngrok/mantle/pull/1701) [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The JSDoc in the built types and the package READMEs no longer use em-dash asides: each one is now a parenthetical, a colon, or a separate sentence. Editor hover text and `llms.txt` now read the same as the docs pages.

  The screen-reader caption on a chart's data table now reads `Visitors by month: chart data.` instead of `Visitors by month — chart data.` An accessible-name query in a test that matches the old caption needs the new text.

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The published files keep the `"use client"` directive. Each `dist` chunk that holds a client component or hook now starts with `"use client"`, so a React Server Components host treats mantle components as client components. A compound component such as `Popover` is one object, and a server component cannot read a part of a client object, such as `Popover.Root`. Render compound components from a client component.

  Chunks with no client code stay free of the directive, so server code can call them: `@ngrok/mantle/cx`, `@ngrok/mantle/utils`, `@ngrok/mantle/types`, `@ngrok/mantle/color`, and `canUseDOM` from `@ngrok/mantle/browser-only`.

- [#1704](https://github.com/ngrok/mantle/pull/1704) [`1b5e06f`](https://github.com/ngrok/mantle/commit/1b5e06f5316ffb13a5258a4e85db790ede28bfe9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `Dialog`, `AlertDialog`, or `Sheet` now yields to a popup that a script shows in a frame above it. A payment script puts such a popup on `<body>` for a 3-D Secure challenge and for a wallet sign-in. Before, the focus trap took focus back from the popup when the script moved focus there, and Escape closed the overlay under the popup. Stripe then put back the `<body>` style it saved while the overlay was open, with `pointer-events: none`, and the page took no clicks until a reload.

  While the frame of the popup is on top at the center of the viewport:

  - Focus that a script moves into the popup stays there.
  - Escape does not close the overlay. It moves focus into the popup, and the popup then takes the keyboard.
  - A click in the popup is not an outside click.
  - The overlay removes the `aria-hidden` that it put on the popup, when the page gets a focus event for the move into the popup. Firefox sends no such event when focus was in another frame or on `<body>`.

  The overlay finds the popup with a hit test, so an `onEscapeKeyDown` guard for a payment popup can go. For an Escape that the overlay yields, the content's `onEscapeKeyDown` still runs, and it gets an event that is already prevented. A click in the popup does not reach `onPointerDownOutside` or `onInteractOutside`.

  A popup counts when the element on top at the center of the viewport is a frame that takes pointer input, in a child of `<body>` that has a `position` and a `z-index` at or above the `z-60` of the overlay. An open overlay sets `pointer-events: none` on `<body>`: Stripe's popups set `pointer-events: auto` themselves, and a frame that does not needs that rule in your CSS. A popup that shows page elements at the center of the viewport does not count. A toast or another `overlay-prompt` element takes clicks only, as before.

  Your code still does two things:

  - Close the overlay only after the popup closes. An overlay that closes under a popup can get stale state back from the script: a `<body>` style with `pointer-events: none`, and `aria-hidden` on the page.
  - Move focus when the script gives you the result. The browser does not return focus to the overlay when the popup closes.

  Docs: https://mantle.ngrok.com/components/overlays/sheet#third-party-popups

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - More parts stamp a `data-slot`, so you can style or query them the same way as their siblings:

  - `Popover.Trigger`, `Popover.Anchor`, and `Popover.Close`: `popover-trigger`, `popover-anchor`, and `popover-close`.
  - `Sheet.Trigger` and `Sheet.Close`: `sheet-trigger` and `sheet-close`.
  - `SplitButton.PrimaryAction`, `SplitButton.MenuTrigger`, `SplitButton.MenuContent`, and `SplitButton.MenuItem`: `split-button-primary-action`, `split-button-menu-trigger`, `split-button-menu-content`, and `split-button-menu-item`.
  - `Field.Label` and `Field.HelpTrigger`: `field-label` and `field-help-trigger`.

  Each slot joins in front of the slot of the part it wraps. For example, a `Popover.Trigger asChild` around a `Button` renders `data-slot="popover-trigger button"`. Match one slot with `[data-slot~="button"]`, not `[data-slot="button"]`.

  `Field.Legend` and `List.Item` now join a `data-slot` that you pass in front of their own slot, instead of letting yours replace it.

  `MultiSelect.Group` now merges your `className` with its default margin, as `Combobox.Group` does. Before, your `className` replaced the margin.

  A part rendered outside its root now throws an error that names the root: `Alert`, `AlertDialog`, `DataTable`, and `CursorPagination.PageSizeSelect` and `CursorPagination.PageSizeValue`.

- [#1700](https://github.com/ngrok/mantle/pull/1700) [`d3de9c8`](https://github.com/ngrok/mantle/commit/d3de9c8fcaf3e8498d4c8a1841d524a98813b25e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `@ngrok/mantle/source-all.css` now scans only the JavaScript in `dist`. Before, Tailwind also scanned the type declarations, `agent.json`, `llms.txt`, and the codemods, and emitted CSS for the class names in their JSDoc examples, which no component renders. The CSS output is about 5 KB smaller (minified), and the scan is faster.

  `@ngrok/mantle/highlight-utils` no longer loads the Tailwind class merge engine, so its bundle is about 29 KB smaller (raw).

- [#1701](https://github.com/ngrok/mantle/pull/1701) [`46841eb`](https://github.com/ngrok/mantle/commit/46841eb142622f21c8cd9f112360747505ea47e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useTheme` and `useAppliedTheme` no longer cause a hydration mismatch on a page rendered without `ssrCookie`, such as a prerendered page. During hydration, both return the theme the server rendered. The next render returns the stored theme from the cookie.

- [#1705](https://github.com/ngrok/mantle/pull/1705) [`5c490b1`](https://github.com/ngrok/mantle/commit/5c490b13d82e20cef7061ae858096b6c67e364dc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` keeps the server HTML of a `Suspense` boundary that is still loading after hydration. Before, when the stored theme was not the server theme, the provider changed the theme after hydration in a context update. React then removed the server HTML of each boundary that was not hydrated, and mounted its content again. The provider now keeps the theme in a store, so a theme change re-renders only the hydrated components that read the theme.

## 0.94.0

### Minor Changes

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking: every chart series names its color.** `BarChart.Bar`, `LineChart.Line`, `AreaChart.Area`, and `ScatterPlot.Point` take a required `color`: a mantle color name, the same `Color` that `Badge` takes (`"blue"`, `"emerald"`, `"danger"`, `"neutral"`, …), or any CSS color. The chart no longer picks a color for a series.

  - Gone: the `"chart-1"` to `"chart-8"` and `"chart-other"` token names, the `--color-chart-1` to `--color-chart-8` and `--color-chart-other` custom properties, the `seriesSlot` prop, and the point shape paired to a slot.
  - New: one `--color-chart-<name>` token per color name. It paints that color's 500 step in dark mode and its 600 step in light mode. Functional names alias the hue their status color uses, and `neutral` is the color for an "Other" series.
  - A series that sets no `shape` wears the circle.
  - A textured bar paints a light tint of its color, with the marks in the full color, so two series of one color stay apart by texture.

  Keep a chart to 8 series: the top 7, plus one "Other" series in `neutral`. The chart docs gain a "Color and accessibility" section with the WCAG 2.2 SC 1.4.11 guidance and its exemptions.

  Migration guide: https://mantle.ngrok.com/migrations/0014-chart-named-colors-migration. The codemod `0014` renames the tokens and replaces `seriesSlot`; the type checker names each series that still needs a `color`.

- [#1683](https://github.com/ngrok/mantle/pull/1683) [`78664bc`](https://github.com/ngrok/mantle/commit/78664bc0badbe483c9ef7bb6865ef2286258ba33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart`, `LineChart`, and `AreaChart` paint into an `<svg>` instead of a `<canvas>`. The marks, axes, tooltip, keyboard model, description, and data table are the same, and a browser test paints each scene as SVG and as canvas and compares the pixels. The SVG paints mantle's color tokens as CSS, so a theme switch repaints no chart, the chart reads no computed style to paint, and the page holds no canvas bitmaps.

  Measured with the docs site's chart bench on a page of 100 line chart cards (Chromium 158 on Linux with a software GPU, median of 3 runs, this release against the last one): main-thread time at load fell from 824 ms to 225 ms, a data replace from 481 ms to 25 ms, and a hover sweep from 1,452 ms to 315 ms. Bar chart cards and a 100-row table of sparklines improved by similar ratios. The SVG paths are DOM nodes, so the same page holds about 700 more DOM nodes and 3 to 5 MB more JavaScript heap.

  The paint surface is now `data-slot="bar-chart-svg"` (`line-chart-svg`, `area-chart-svg`). `ScatterPlot` still paints on canvas.

  To migrate, point selectors and tests that read `[data-slot="bar-chart-canvas"]` (or a bare `canvas` inside a chart) at `[data-slot="bar-chart-svg"]`, and read the SVG's paths in a test that read canvas pixels. See https://mantle.ngrok.com/migrations/0013-chart-svg-renderer-migration.

- [#1657](https://github.com/ngrok/mantle/pull/1657) [`1dcd48b`](https://github.com/ngrok/mantle/commit/1dcd48b6a3adbd71690ee1c4549f4d9a2a386267) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `SegmentedControl`, a row of segments that picks one value from a few short options, like a view or an environment switch. It replaces `RadioGroup.ButtonGroup` and `RadioGroup.Button`, which are gone.

  - `SegmentedControl.Root` replaces `RadioGroup.ButtonGroup`, and `SegmentedControl.Item` replaces `RadioGroup.Button`. Import them from `@ngrok/mantle/segmented-control`. The props are the same: `value`, `defaultValue`, `onChange`, `name`, and `disabled`.
  - It is a radio group underneath. `SegmentedControl` and `RadioGroup` share one primitive, so the roles, the arrow keys, `Field.Control`, and form submission with a `name` work the same, in a plain form or with TanStack Form.
  - The control is a dim track, and a raised thumb slides to the checked item. The slide runs in every browser, and with reduced motion the thumb moves at once.
  - A mouse or a finger can drag the thumb. It follows the pointer, stays inside the track, and on release slides to the nearest enabled item and checks it. A flick carries it further. A drag that goes up or down more than sideways does not start, so the page still scrolls. Mantle adds no dependency for the drag.
  - While a drag runs, the root has `data-dragging`, and the item under the thumb has `data-thumb-over`.
  - The `data-slot` values are `segmented-control` and `segmented-control-item`, in place of `radio-group-button-group` and `radio-group-button`.

  To migrate, rename the parts and change the import. The codemod does both: `npx --yes --package=@ast-grep/cli@0.51.2 ast-grep scan --rule node_modules/@ngrok/mantle/dist/migrations/0015-segmented-control.yml --update-all <path>`. The guide is at https://mantle.ngrok.com/migrations/0015-segmented-control-migration, and the docs are at https://mantle.ngrok.com/components/forms/segmented-control.

### Patch Changes

- [#1684](https://github.com/ngrok/mantle/pull/1684) [`7df1440`](https://github.com/ngrok/mantle/commit/7df14405402e2482e414fde496a79c26f3742c65) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Alert.DismissIconButton` stays at the trailing edge when the alert also has an `Alert.ExpandButton`. The expand button now moves to the left of the dismiss button. `AlertCenter.Bar` gets the same order. Put `Alert.ExpandButton` before `Alert.DismissIconButton` in your markup so the Tab order matches the visual order.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart` draws its bars in one new look:

  - Bars fill their category step except for a 2px gap (1px, then none, as the step narrows). A sparse chart keeps its bars at the same width as before, because the thickness cap still holds them at 60% of a wide step.
  - A bar, or a whole stack, rounds both ends at 2px. Before, only the data end rounded, at 4px.
  - Stacked segments are 1px apart. Before, they were 2px apart.
  - A chart with no axis and no grid runs its bars to the edges of its box, keeps 12% headroom over the tallest bar instead of a rounded-up maximum, and draws no zero rule.
  - A stacked chart grows each column as one bar when it enters: every series rises together, and each seam stays inside the bar. A series that enters later still grows on top of the settled stack.
  - On a stacked chart with two or more series, the tooltip leads with a Total row, and the hover snapshot carries `total`. A `valueFormat` receives `"total"` as the `dataKey` for that row.

  The API does not change.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart` with `orientation="horizontal"` sizes its category gutter from the category names on the first layout. Before, the first layout measured index ticks, so with `animate={false}`, `mode="static"`, or reduced motion the gutter was as wide as the label `0` and clipped the category names until the data or the size changed.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The screen-reader text of a chart now matches what the chart shows:

  - On a time scale, each row header of the data table holds the formatted date in `<time dateTime>`, and `CopyButton` writes ISO 8601, for a `Date`, an epoch number, and a date string alike. Before, an epoch number read as `1,784,332,800,000`.
  - On a linear scale, a row whose x has no text form (`null`, a missing key, `NaN`, or an infinite number) shows an em dash in the table, as its value cells do. Before, it read `null`, `undefined`, `NaN`, or `∞`.
  - An announcement follows a keyboard step and nothing else. Before, each data update announced the datum under a parked keyboard cursor again, and updates faster than 120 ms kept a real step silent.
  - The chart announces a step to a datum that reads the same as the last one.
  - An announcement uses the `labelFormat` and `valueFormat` of the `Tooltip` part when they return a string or a number, so a unit such as `120ms` reaches a screen reader. A stacked chart announces the Total first, as the tooltip shows it.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Two chart fixes:

  - A chart `CopyButton` keeps its own `data-slot` (for example `bar-chart-copy-button`) when you pass a `data-slot`. Your value goes first, and selectors for the chart slot still match.
  - The plot of a `pending` chart fades out and back in on the `ease-out-strong` curve. Before, it faded out but snapped back. With reduced motion, the fade does not animate.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts keep their focus indicator and their cursor in forced-colors mode (Windows High Contrast). The focused chart and the focused scrollable `Legend` show an outline, where before the mode removed the focus ring, a box shadow, and nothing replaced it. The crosshair paints in the system highlight color, the hover band gets an outline in that color, and the hover dots and the tooltip's series key keep their series color.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - An interactive chart makes its three hover layers (`bar-chart-crosshair`, `bar-chart-hover-band`, and `bar-chart-markers`, and the same slots in the other chart families) the first time it shows an active datum: on the first hover, the first keyboard step, or a controlled `activeIndex`. Before, each chart made them when it activated, so a page of cards held three layers for each chart that nobody pointed at. A selector or a test that reads a layer before any hover now finds nothing.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart places its hover readout right in the first frame, and the hover layers cost the page less:

  - The tooltip no longer paints one frame at a stale position each time the pointer enters a chart. Before, the first frame used the size of the empty tooltip (or no size on the first hover), so on an 80 px chart the readout showed up to 66 px too low and then jumped.
  - The crosshair, the hover band, the marker dots, and the tooltip move with a 2D `translate`. With `translate3d`, each chart that a reader pointed at kept up to four compositor layers. A test that parses the `transform` of a hover layer must read `translate(…)`.
  - A `Tooltip` part that registers again (an inline `valueFormat` in an app without the React Compiler does so on each parent render) no longer repaints the marks.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A focused chart takes only the keys and the buttons it uses:

  - A chord with Alt, Ctrl, or Meta passes to the browser. Before, a chart moved its point cursor and cancelled the key, so the history shortcuts (Alt or Cmd with the left or right arrow key) did nothing while a chart held focus. Ctrl+Home and Ctrl+End no longer step the cursor; Home and End do.
  - The chart cancels Escape, Enter, and Space only while a datum is active. With no readout open, Escape now reaches the surface around the chart, so a floating `AppLayout.SidePanel` or a native `<dialog>` closes, and Space scrolls the page.
  - A held Enter or Space calls `onDatumActivate` once.
  - On `BarChart` with `orientation="horizontal"`, the down and up arrow keys step through the categories, and Page Down and Page Up jump forward and back. The left and right arrow keys still work.
  - Only the primary button activates a datum. Before, a middle click called `onDatumActivate`, and so did a right click on a platform that opens the context menu on release. A right or middle press no longer rotates a 3D `ScatterPlot`.
  - A click on a chart with a controlled `activeIndex` reports the datum under the pointer in `onDatumActivate`. Before, it reported the controlled datum when the consumer did not echo the index before the release.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts skip work that changes no pixel:

  - A web font that loads repaints only a chart that draws text. A chart with no axis, no grid, and no labeled reference line stays as it is.
  - A chart above 2,500 rows keeps no per-datum tween buffers: 24 bytes less per row for each series, 4.8 MB for 100,000 rows of two series.
  - `BarChart`, `LineChart`, and `AreaChart` stay off the far visibility band, which only frees a canvas bitmap. A page of 300 charts holds 600 observer entries in place of 900.
  - One intersection delivery starts one 4 ms activation slice. Before, it started up to three in one task.
  - A chart that throws while it activates no longer leaves the charts queued behind it blank.
  - In a browser without `scrollMargin` on `IntersectionObserver` (Safari before 26, Firefox before 141), a sparkline in a `Table` activates when it nears the viewport. Before, every sparkline in the table activated at mount.
  - An SVG chart at rest holds no copy of its path strings.

- [#1683](https://github.com/ngrok/mantle/pull/1683) [`78664bc`](https://github.com/ngrok/mantle/commit/78664bc0badbe483c9ef7bb6865ef2286258ba33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `BarChart.List`, `LineChart.List`, `AreaChart.List`, and `ScatterPlot.List`. Wrap a list of chart Roots, such as one chart per card, in a `List`, and the charts share one `role="status"` live region. A page of 100 interactive charts mounts one live region instead of 100. Each chart keeps its own tooltip, description, and data table.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart plays its motion only while it is on screen. A chart paints one viewport ahead of the scroll, and before, each chart in that band ran every update tween, every axis glide, and every tick-label fade in full: on a list, one half to two thirds of the charts that animated a data update were off screen. A chart that is near the viewport but off screen now paints an update settled, in one frame.

  The value axis also stops its glide when the marks are within half a device pixel of their target. Before, it ran 40 frames at 60 Hz for a change of any size, and each frame painted the whole chart.

  Two changes are visible. A chart that scrolls into view in the middle of an update shows the settled data. On a band or point scale, when the categories change and their count stays the same (a sliding window of time buckets), the marks snap to their new values, where before each bar slid into the value of its neighbor. The value axis still glides.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts ship no d3 code. Mantle computes time-axis ticks, tick labels, and line and area paths with its own code, and `@ngrok/mantle` no longer depends on `d3-scale`, `d3-shape`, `d3-time`, or `d3-time-format`. The package ships the d3 license for the code that mantle ported, in `src/components/chart/d3-license.md`.

  The ticks, the labels, and the paths are the same as before. Tests compare the ticks and labels with `d3-scale`'s `scaleTime` across 4,000 time domains, and again in six time zones that change their offset, and compare each line and area path with `d3-shape` call for call.

  The removal takes about 13 KB of JavaScript (minified and gzipped) out of each chart family: about 6 KB with `d3-scale`, which also pulled in `d3-interpolate` and `d3-color`, and about 7 KB with the other three packages.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A print paints every chart settled: tick labels and gridlines at full opacity, and each mark at the end of a tween that was in flight. Before, a chart with an axis or a grid that was more than one viewport from the screen printed its labels and gridlines at 41% opacity.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ScatterPlot` loads its 3D code (the camera, the rotation drag, the projection, and the cube frame) as a separate chunk when a chart with a `zKey` mounts. A 2D scatter plot never downloads it and ships 47.5 KB instead of 48.3 KB (minified and gzipped). A 3D scatter plot paints its plot once the 2.6 KB chunk arrives, so it loads 50.0 KB in total.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart`, `LineChart`, and `AreaChart` no longer load the scatter plot's code: its point paint, its hit test, its 3D camera and rotation drag, and its cube frame. Only `ScatterPlot` loads that code now, so each of the other chart families ships 2.3 KB less JavaScript (minified and gzipped, 50.6 KB to 48.3 KB).

- [#1683](https://github.com/ngrok/mantle/pull/1683) [`78664bc`](https://github.com/ngrok/mantle/commit/78664bc0badbe483c9ef7bb6865ef2286258ba33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts on one page share one animation frame: a theme switch, a resize, or a data push across 100 charts asks for one frame instead of 100, and every chart commits inside it. A chart's tooltip also measures its size through the one `ResizeObserver` the page's charts share, instead of one observer per chart that stayed connected for the chart's lifetime.

- [#1683](https://github.com/ngrok/mantle/pull/1683) [`78664bc`](https://github.com/ngrok/mantle/commit/78664bc0badbe483c9ef7bb6865ef2286258ba33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts now paint and free their canvases at the distances their docs give. A chart paints once it comes within one viewport of the visible area. It frees its canvas three viewports away. The visibility observers set both `rootMargin` and `scrollMargin`, and browsers apply both margins to the document's own scroller. Firefox adds the two. Chromium and WebKit resolve the `scrollMargin` percentage against the viewport that `rootMargin` already widened, so the paint band reached four viewports past each edge of the visible area, and the release band reached 24. On a long page, nearly every chart painted at mount, and no chart freed its canvas. The observers now set `scrollMargin` alone, which widens the viewport and every scrolling panel by the same margin. A browser without `scrollMargin` support keeps `rootMargin` and the scroll-panel fallback.

  Measured in Chromium 156 on Linux, on a list of 100 bar charts (median of 5 runs): 36 charts paint at mount instead of 96, the first full paint lands 47–60 ms sooner, and 76 canvases stay live after a scroll to the bottom and back instead of 100. The scroll now pays for the charts that paint later: 148–159 ms of main-thread time instead of 52–70 ms.

- [#1657](https://github.com/ngrok/mantle/pull/1657) [`1dcd48b`](https://github.com/ngrok/mantle/commit/1dcd48b6a3adbd71690ee1c4549f4d9a2a386267) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.Input` uses a 16px font on a touch screen, like `Input` and `TextArea`. iOS Safari zooms the page when it focuses a field with a font smaller than 16px, so the 14px field zoomed in and made the page overflow when you tapped it. The field stays 14px with a mouse.

- [`c9cbecd`](https://github.com/ngrok/mantle/commit/c9cbecd7551732a36826bd778c13cde08a9c8fc0) Thanks [@forzalupo](https://github.com/forzalupo)! - `Empty.Title` and `Empty.Description` use `text-pretty`, so the last line of long copy does not end on a single word.

- [#1690](https://github.com/ngrok/mantle/pull/1690) [`d835af5`](https://github.com/ngrok/mantle/commit/d835af506111b45a81e3b34668ef646541706b58) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `RadioGroup` `useWhen` in `dist/agent.json` now says "a few fixed options", so an agent that asks for one value from a few fixed options finds `RadioGroup` first.

- [#1681](https://github.com/ngrok/mantle/pull/1681) [`8d3a536`](https://github.com/ngrok/mantle/commit/8d3a536c91ebd792e3dc38856f3e24b7e7064647) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` lists more aliases, so an agent finds the mantle part for these names:

  - `segmented control`: `SegmentedControl`
  - `searchable select`: `Combobox`
  - `sparkline`: `BarChart`, `LineChart`, and `AreaChart`

  The `Sidebar` `useWhen` also names its app and account switchers.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `IconSwap` hides an inactive icon with `visibility: hidden` when its exit transition ends. Before, the hidden loading spinner of each `IconButton`, and of each `Button` with an `icon`, held a paused animation, and Chromium kept one compositor layer for the spinner and one for the icon beside it. A page of 100 cards with one `IconButton` each held 130 such layers, and each layer made every compositing update of the page slower.

  Measured with the docs site's chart bench on that page (Chromium 158 on Linux with a software GPU, median of 3 interleaved runs): the page holds 5 compositor layers at load in place of 135, and the main-thread time of one pointer move over a chart fell from 9.7 ms to 4.4 ms. The swap looks the same, and under reduced motion it is still instant.

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `@tanstack/react-virtual` from 3.14.23 to 3.14.26.

- [#1685](https://github.com/ngrok/mantle/pull/1685) [`95ac12a`](https://github.com/ngrok/mantle/commit/95ac12aef39a33076644f50e7b5e8471cdd5b7d9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `@ariakit/react` from 0.4.42 to 0.4.43. Build with pnpm 12.19.0, Node 26.13.1, `tsdown` 0.23.7, and `oxc-transform-react` 0.158.0.

- [#1666](https://github.com/ngrok/mantle/pull/1666) [`ac18ed0`](https://github.com/ngrok/mantle/commit/ac18ed0509dae4cad34e396c0dfb3ae474c10719) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Build with pnpm 12.17.0 and typecheck with `tsrs` 0.21.0. The published code does not change.

- [#1665](https://github.com/ngrok/mantle/pull/1665) [`07b43fd`](https://github.com/ngrok/mantle/commit/07b43fd822c2de0e63ff9529bf7780d0b380d3fd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Root`: let password managers fill the one-time code again. The hidden input no longer carries the ignore attributes for 1Password, Bitwarden, Dashlane, and Proton Pass, because those attributes also stop the fill. It keeps `data-lpignore`, because LastPass does not fill one-time codes.

  Add `passwordManagerIgnoreProps` to `@ngrok/mantle/input`. Spread it on an input that is not a credential, such as a search box, to keep password managers off it.

- [#1673](https://github.com/ngrok/mantle/pull/1673) [`3ab32c8`](https://github.com/ngrok/mantle/commit/3ab32c8aa2ac82571fb42a4fa8cae3ce5e09df25) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `PaginationRange` to `@ngrok/mantle/pagination`: the count line beside a paginated list or table, such as "1–20 of 2,396 domains".

  - It takes `offset`, `pageSize`, and `total`, so it works with `useOffsetPagination` beside a `Table` (`offset`) and with a TanStack table instance beside a `DataTable` (`pageIndex * pageSize` and `getRowCount()`).
  - It renders a `role="status"` live region, so a screen reader announces the new range when the page changes. The element stays in the DOM while the list is empty.
  - It shows the total alone when one page holds every row, and no text for an empty list. `noun` sets the counted noun in both forms, and defaults to "result" and "results".
  - It carries `data-slot="pagination-range"` and takes `asChild`.

  The `Table` and `DataTable` JSDoc now carry large-list guidelines (paginate past 100 rows, search the whole list, paginate before you virtualize) and a pagination example with `CursorPagination` and `PaginationRange`.

  https://mantle.ngrok.com/components/navigation/pagination#paginationrange

- [#1657](https://github.com/ngrok/mantle/pull/1657) [`1dcd48b`](https://github.com/ngrok/mantle/commit/1dcd48b6a3adbd71690ee1c4549f4d9a2a386267) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Restyle the radio controls:

  - `RadioGroup.Indicator`: the default circle is outlined when unchecked and filled when checked. On hover, the outline or the fill moves toward more contrast.
  - `RadioGroup.ListItem` and `RadioGroup.Card`: the item changes its background on hover and when checked, like a `SelectableList` row. Hover and focus no longer change the border color. A checked `RadioGroup.Card` has a translucent accent border, like an info `Alert`.
  - `RadioGroup.List`: the group has one border and an inner gap, like `SelectableList`. Each item is a rounded row with no border.

  See https://mantle.ngrok.com/components/forms/radio-group.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ScatterPlot`:

  - The arrow keys step one point at a time at any density. Before, a plot with four or more rows for each device pixel of width stepped several rows at a time, as a decimated line chart does, and most points had no keyboard path.
  - The loader reports a failed load of the 3D code once for each attempt, where before each 3D chart on the page reported it. The chart tries again after 1 s, 4 s, and 16 s, and on the next press or data update, so a chart that is idle recovers from a failed request.
  - A series that is not revealed yet makes no draw call. A plot of 10,000 points one viewport below the fold made about 840,000 canvas calls that drew nothing.
  - The 2D hit test reads only the rows within the hit radius of the pointer, found with a binary search over the sorted x values.

- [#1686](https://github.com/ngrok/mantle/pull/1686) [`5fd9ac3`](https://github.com/ngrok/mantle/commit/5fd9ac330925e3a0f06ed34e6c168540a0306df7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Each component docs page now has search aliases: the names that other UI libraries use for the same part, such as `data grid` for `DataTable`, `date picker` for `Calendar`, and `tag` for `Badge`. `dist/agent.json` and `dist/llms.txt` include them, so an agent that searches with the name from another library finds the mantle part.

  The `Separator` `@useWhen` now says to wrap a text label and separators in a `HorizontalSeparatorGroup` to make a divider with a label in the middle or at one end. Agents that search the manifest for a labeled divider now find `Separator`.

- [#1688](https://github.com/ngrok/mantle/pull/1688) [`39addaf`](https://github.com/ngrok/mantle/commit/39addaf4a8ae78d21666efc2503303a6947bcbda) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A theme swap restyles the document one time in place of three, so the reveal starts sooner and fast clicks on a `ThemeSwitcher` keep up on a large page.

  Before, `setTheme` set an attribute on `<html>` that turned on a `transition: none` rule for every element, then changed the theme, then removed the attribute. Each step was a full style pass. The swap now cancels the transitions that the new theme starts, in script, and marks each open dialog or menu itself so that its exit animation stops. A page that holds more than about 2,000 elements with a transition keeps the rule, because the browser's list of running transitions costs more there.

  On the Bar Chart docs page (12,645 elements), one swap fell from 262 ms to 161 ms of main-thread time, and its style time from 171 ms to 55 ms.

- [#1673](https://github.com/ngrok/mantle/pull/1673) [`3ab32c8`](https://github.com/ngrok/mantle/commit/3ab32c8aa2ac82571fb42a4fa8cae3ce5e09df25) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `TruncatedText`: mount fast in large tables, and keep the ellipsis flush against the tail in any font.

  - Each instance renders once on mount. One batch after the commit measures every instance that mounted: it reads all of them, then writes all of them, before the browser paints. In a production build with 152 rows, the mount commit drops from 23 ms to 3 ms.
  - The tooltip mounts on the first hover or keyboard focus while the value overflows. A missing `TooltipProvider` now throws at that moment, not at mount. The root still carries `data-state="closed"` before the tooltip mounts.
  - One `ResizeObserver` serves every instance. A resize writes `data-truncated` in the same frame, so the ellipsis no longer lags one frame behind the container.
  - In a proportional font, the head now ends at the last glyph that fits with the ellipsis, so no gap shows between the ellipsis and the tail.
  - In Safari, `head` now keeps its whole lead, such as `mem_…A8KImPbQ` and not `mem…A8KImPbQ`, and the root no longer reserves an empty cell after the tail. The measurement reads the visually hidden copy of the value, because WebKit clips a text range at a `text-overflow` ellipsis.
  - In Safari, a tooltip whose value wraps now gets lines of near-equal length. WebKit does not balance text that breaks between letters, so the last line held a few characters.
  - A page change in a large table commits faster. The measurement reads every width through one text range, so a text write no longer visits thousands of ranges. In a production build with 500 rows, a page change drops from 73 ms to 51 ms in a proportional font, and from 54 ms to 32 ms in a monospace font.
  - The measured widths go on the head and the tail, not on the root, so a write restyles only those two segments. With 500 rows, a mount drops from 69 ms to 60 ms, and a resize frame in a proportional font drops from 28 ms to 23 ms.
  - In Firefox, a value in a container narrower than its tail no longer writes its styles in every frame while the page is idle. Firefox reads a text width up to 1e-5 px apart after the text moves, and the measurement now rounds each width to 1/64 px.
  - Inside a `Dialog`, a `Popover`, or other content that opens with a zoom, `data-truncated`, the tab stop, and the ellipsis no longer depend on the scale at the time of the measurement.
  - A clipped value no longer keeps its tab stop when an element above it becomes a link or another control after mount.
  - A value that React renders into a same-origin frame now gets its measured fit and lead.

  https://mantle.ngrok.com/components/data-display/truncated-text

- [#1672](https://github.com/ngrok/mantle/pull/1672) [`f5ef94d`](https://github.com/ngrok/mantle/commit/f5ef94d2a96b202966d49f1e52bc460e9ecf2e1b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `@useWhen` tag to the JSDoc of every component and layout, and a `@siblings` tag where a component has a close alternative. `dist/agent.json` carries the tags as `useWhen` and `siblings`, so an agent can pick a component from an intent such as "confirm before delete". The `AlertDialog` record also lists the aliases `confirm` and `confirmation`.

## 0.93.7

### Patch Changes

- [#1652](https://github.com/ngrok/mantle/pull/1652) [`a6a8581`](https://github.com/ngrok/mantle/commit/a6a85814d6be91e323e7f071596805c5a71a3d63) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Set `engines.node` to `^26.0.0`. Node 26 is the active LTS release.

## 0.93.6

### Patch Changes

- [#1650](https://github.com/ngrok/mantle/pull/1650) [`10d8045`](https://github.com/ngrok/mantle/commit/10d80452fdbf2e5d78ade941dee417ce4cb2c8cd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document how to style the head and the tail of `TruncatedText`. Style each segment from the root with `*:data-[slot=truncated-text-head]:` and `*:data-[slot=truncated-text-tail]:` classes. The ellipsis takes the head's color, so `*:data-[slot=truncated-text-head]:text-muted` mutes an ID's type prefix and the ellipsis together. A value no longer than `tail` has an empty head, so its tail draws the ellipsis in the tail's color. Add `data-truncated:` first to color the segments only while the value overflows.

## 0.93.5

### Patch Changes

- [#1648](https://github.com/ngrok/mantle/pull/1648) [`5e98020`](https://github.com/ngrok/mantle/commit/5e9802071143ab6251c2c6d6840589c9d08be5cf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep the `Accordion.Content` transitions when ⌘F opens a closed section.

  The find-in-page reveal turned the transition off until the section closed, and a closed section removed an inline `transition` from its `style` prop on mount. The reveal now turns the transition off only while it lays the content out, then restores the inline value.

  See https://mantle.ngrok.com/components/data-display/accordion.

## 0.93.4

### Patch Changes

- [#1646](https://github.com/ngrok/mantle/pull/1646) [`c6e8949`](https://github.com/ngrok/mantle/commit/c6e8949388266de631f3cbb5706b1e3b886a567c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Show the find-in-page highlight when ⌘F opens a closed `Accordion` section.

  The browser opened the section, but the height transition started the content at zero height. The match was clipped when the browser painted its highlight, so no highlight showed. The reveal now turns the transition off for that paint, and closing the section restores it.

  See https://mantle.ngrok.com/components/data-display/accordion.

## 0.93.3

### Patch Changes

- [#1643](https://github.com/ngrok/mantle/pull/1643) [`943c2ff`](https://github.com/ngrok/mantle/commit/943c2ff4fb8b6e81c630ce6c55c9b8040f7e08a7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `head` prop to `TruncatedText`, fit its tooltip to the value, and drop its help cursor.

  - `head` is the most graphemes that show before the ellipsis. A value longer than `head + tail` graphemes always clips to that shape, and the root shrinks to fit. For an ngrok resource ID, `head={id.indexOf("_") + 1}` keeps the type prefix: `mem_…A8KImPbQ`. The component measures the lead, so a caller needs no `ch` math and no monospace font.
  - The tooltip is up to 24rem wide, so a resource ID fits on one line. A longer value no longer leaves one or two characters alone on the last line: the lines have near-equal length, and the tooltip narrows to the longest line.
  - A truncated value no longer shows the `help` cursor on hover. The cursor is the default text cursor, like a value that fits.

  See https://mantle.ngrok.com/components/data-display/truncated-text.

## 0.93.2

### Patch Changes

- [#1641](https://github.com/ngrok/mantle/pull/1641) [`08e9ff1`](https://github.com/ngrok/mantle/commit/08e9ff1266244bb7e988dac2054d22052e40ece6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ThemeSwitcherIcon` and `useThemeToggle` to `@ngrok/mantle/theme-switcher`, and let `ThemeDropdownMenuItem` take `children`. You can now put the theme toggle icon where you want it in a menu row, such as first, to line up with the icons of other rows.

  - `ThemeDropdownMenuItem` takes `children` in place of its default row. Put a `ThemeSwitcherIcon` where the icon goes. With no `children`, the item renders the same row as before.
  - `ThemeSwitcherIcon` is the `ThemeSwitcher` icon on its own: a sun or a moon for the applied theme, in a `<span data-slot="theme-switcher-icon">`. The new theme grows in a circle from it.
  - `useThemeToggle` returns `disabled`, `label`, and `onSelect` for a `DropdownMenu.Item` that you compose yourself. A press flips the theme and keeps the menu open.

  ```tsx
  <ThemeDropdownMenuItem>
  	<ThemeSwitcherIcon />
  	Theme
  </ThemeDropdownMenuItem>
  ```

  See https://mantle.ngrok.com/components/forms/theme-switcher#laying-out-the-row.

## 0.93.1

### Patch Changes

- [#1636](https://github.com/ngrok/mantle/pull/1636) [`122e171`](https://github.com/ngrok/mantle/commit/122e1710b71edaa7f010aa5e4186fc5044e7a763) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs.Trigger`: a mouse press no longer shows the keyboard focus ring. Before, a click after a Tab key press showed the ring on the clicked tab in Chromium, because Radix focuses the trigger from script and Chromium gives that focus the ring state of the element that had focus before. Keyboard focus still shows the ring.

  The label text is not selectable (`select-none`), so a selection across the page copies no tab labels.

  An `asChild` link trigger now activates on click, not on the press. Before, a press released off the link switched the tab but followed no link, so the panel and the URL disagreed. The link also no longer starts a drag on a small mouse move, which cancelled the click.

- [#1639](https://github.com/ngrok/mantle/pull/1639) [`dce0a88`](https://github.com/ngrok/mantle/commit/dce0a881238df2bb2e3904e4cb6b1e202db460a7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` and `useInitialHtmlThemeProps` no longer throw in a sandboxed iframe that blocks cookies. In an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`, a read of `document.cookie` throws a `SecurityError`. In such a frame, mantle now reads the theme from `ssrCookie`, so the client agrees with the server HTML. With no `ssrCookie`, it renders the default theme.

## 0.93.0

### Minor Changes

- [#1622](https://github.com/ngrok/mantle/pull/1622) [`c05af74`](https://github.com/ngrok/mantle/commit/c05af740debf9d95a218a44cc514b5ac286c651b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Query` and `@ngrok/mantle/query-filter`, the filter language it speaks.

  `Query` is a single-line filter field where free text and `key:value` qualifiers interleave, such as `is:shared -staging api`. The field colors each token in place. A suggestion popover completes keys and values while the caret stays in the field. The field is a real `<input role="combobox">`, so the caret, selection, IME composition, paste, and undo stay native.

  ```tsx
  import { type FilterGrammar, filterItemsByQuery } from "@ngrok/mantle/query-filter";
  import { Query } from "@ngrok/mantle/query";

  <Query.Root
  	grammar={projectFilterGrammar}
  	items={projects}
  	value={query}
  	onValueChange={setQuery}
  >
  	<Query.Input
  		aria-label="Filter projects"
  		placeholder="Filter projects, or type a filter like is:shared"
  	/>
  	<Query.Content>
  		<Query.List>{(suggestion) => <Query.Item suggestion={suggestion} />}</Query.List>
  		<Query.Empty />
  		<Query.Footer>
  			<Query.Legend />
  			<Query.KeyboardHints />
  		</Query.Footer>
  	</Query.Content>
  </Query.Root>;
  ```

  - `Query.Root` owns the caret, the open state, and the active suggestion, and lays out its children in a row. It is controlled only: pass `value` and `onValueChange`. Pass `items` for live match counts, or leave it out when a server runs the query.
  - `Query.Input` is the field, with a leading magnifier and a clear button that shows while the query has text. It takes the `<input>` props, such as `disabled`, `required`, `readOnly`, and `validation`, as `Input` does. Its children render inside the field as inline actions, before the clear button. `clearLabel` names the clear button, and `onClear` runs after a clear. Inside `Field.Control`, it takes its `id`, `name`, and ARIA wiring from the `Field.Item`. Keys, values, and `OR` use the `CodeBlock` colors. Set `--query-key-color`, `--query-value-color`, or `--query-operator-color` to change them.
  - `Query.Content` is the suggestion popover. You compose its parts, and you leave out a part to remove it. It accepts the `Popover.Content` props, such as `side` and `id`, except the ones it owns.
  - `Query.List` is the listbox, grouped under "Filter by", "Exclude", and "Values". Its child is a function that gets each suggestion and returns a `Query.Item`.
  - `Query.Item` is one suggestion row. It shows the label, the description, and the match count, or the children you pass. Call `preventDefault()` in its `onClick` to skip the insert.
  - `Query.Empty` shows when no suggestion matches, and the popover stays open. By default, it says what the field accepts at the caret.
  - `Query.Footer` stays under the rows while they scroll, and it joins the input's description while the popover is open. It takes `asChild`.
  - `Query.Legend` shows the syntax the grammar honors. `Query.KeyboardHints` shows the keys the field answers to, and `enterHint` names what Enter does.
  - Data attributes: `data-slot` is `query`, `query-input`, `query-input-actions`, `query-content`, `query-list`, `query-item`, `query-empty`, `query-footer`, `query-legend`, and `query-keyboard-hints`. `data-highlighted` marks the active row, or the row under the pointer.

  `@ngrok/mantle/query-filter` has no React import, so a server or a script can parse and match with the same rules. It exports the `FilterGrammar` contract, `defineRemoteFilterGrammar`, the total parser `parseFilterQuery`, `toggleFacet` to add or remove one qualifier, the matchers `filterItemsByQuery` and `countItemsByQuery`, `getFilterSuggestions`, and `getHighlightSegments`. For a natural-language search, `describeFilterGrammar` describes the language as JSON for a model, and `checkFilterQuery` finds the unknown keys and values in the query that the model returns, and the bare terms that a `"conjunction"` grammar cannot run. These two helpers are in preview, so their API can change.

  The engine is faster than the copy it replaces in ngrok's apps. It compiles a query once per pass, reads each item's search text by index, and counts the value suggestions over the items the rest of the query keeps. Median times on 50,000 items:

  | Case                                           | Before  | After  |
  | ---------------------------------------------- | ------- | ------ |
  | Filter by one term                             | 2.9 ms  | 1.3 ms |
  | Filter by qualifiers, an exclusion, and a term | 4.7 ms  | 1.8 ms |
  | Filter with `OR`                               | 4.9 ms  | 2.6 ms |
  | Filter by three exclusions                     | 5.4 ms  | 2.6 ms |
  | Count a new query                              | 3.1 ms  | 1.3 ms |
  | Value suggestions, the rest narrows            | 12.8 ms | 2.1 ms |
  | Value suggestions, the rest keeps all          | 15.4 ms | 4.7 ms |
  | Value suggestions after a refetch              | 12.4 ms | 3.3 ms |

  For each items array, the caches cost up to one pointer and 4 bytes per item, and at most 1,000 counts.

  Docs: https://mantle.ngrok.com/components/forms/query and https://mantle.ngrok.com/utils/query-filter

### Patch Changes

- [#1630](https://github.com/ngrok/mantle/pull/1630) [`061c62a`](https://github.com/ngrok/mantle/commit/061c62a75facb5782a9d0eaa2a6a355bd67b72dc) Thanks [@joelhans](https://github.com/joelhans)! - `dotenv` joins the supported code block languages. `mantleCode("dotenv")`, Markdown fences, and the server highlighter render `.env` files with Shiki's dotenv grammar, which ships in the existing `shiki` dependency. Before this change, a `dotenv` fence was not highlighted, and the rehype plugin left it as a plain `<pre>` without `CodeBlock` styles.

- [#1622](https://github.com/ngrok/mantle/pull/1622) [`c05af74`](https://github.com/ngrok/mantle/commit/c05af740debf9d95a218a44cc514b5ac286c651b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useDebouncedCallback` accepts a callback with typed parameters, such as `(query: string) => void`. Before, TypeScript rejected every callback that did not take `unknown` arguments, including the one in the hook's own example.

- [#1627](https://github.com/ngrok/mantle/pull/1627) [`4970366`](https://github.com/ngrok/mantle/commit/4970366fbc4fbab0ef1b71084a0f166a659a4ca9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the indentation of tab-indented code in `CodeBlock` on Firefox. A tab now shows as two spaces in every browser. The code block wrote `-moz-tab-size: 2px`, which Firefox reads over `tab-size`, so each tab was 2px wide. `CodeBlock.Code` now ignores a `MozTabSize` in its `style` prop for the same reason.

- [#1631](https://github.com/ngrok/mantle/pull/1631) [`b6cd8a6`](https://github.com/ngrok/mantle/commit/b6cd8a63db9854776456c644c1a072788c352ee3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `@tanstack/react-virtual` from 3.14.22 to 3.14.23.

- [#1629](https://github.com/ngrok/mantle/pull/1629) [`c9c50aa`](https://github.com/ngrok/mantle/commit/c9c50aa05d3fcd384639c621b25d4ecbc86e76a4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Show `Sandbar` above an open `Dialog`, `AlertDialog`, or `Sheet` and its scrim. Before, the overlay covered the bar. A click on the bar, or in a menu or popup opened from the bar, now does not dismiss the overlay, the same as a toast. A menu or popup opened from the bar shows above the bar.

- [#1634](https://github.com/ngrok/mantle/pull/1634) [`977abd8`](https://github.com/ngrok/mantle/commit/977abd85024191a3ef5167464c4cf6f36d9e2d46) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep the `Slider` thumb white in dark mode for better contrast.

## 0.92.1

### Patch Changes

- [#1620](https://github.com/ngrok/mantle/pull/1620) [`694c2dd`](https://github.com/ngrok/mantle/commit/694c2dd26042c070407482c16acbc38c9e05e93a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `TruncatedText` clips its head and keeps its tail again. In 0.92.0, Tailwind compiled the head and tail `max-width` rules to invalid CSS, and the browser dropped them. A long value overflowed its box, so a sibling such as the `IdTag` copy button painted over the text.

## 0.92.0

### Minor Changes

- [#1619](https://github.com/ngrok/mantle/pull/1619) [`914629c`](https://github.com/ngrok/mantle/commit/914629c51b8686f14cbe8f14746ec3de8e074899) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantle.css` holds the dark theme too, so an app loads one stylesheet.

  Each page makes one fewer render-blocking stylesheet request. The CSS is also smaller over the wire, because the two themes compress as one file. With every mantle class in the build, minified, the CSS goes from 41.0 KB to 38.4 KB with gzip (−6.6%), and from 29.9 KB to 27.6 KB with Brotli (−7.4%).

  **Breaking:**

  - `@ngrok/mantle/mantle-dark.css` is gone. Delete its `?url` import and every use of the URL, its CSS `@import`, and the `mantle-dark-styles` `<link>` in a non-React `<head>`.
  - `MantleStyleSheets`, `mantleStyleSheetUrls`, `MantleStyleSheetsProps`, and `MantleThemeCssUrls` are gone from `@ngrok/mantle/theme`. Delete `<MantleStyleSheets />` and its `mantleStyleSheetUrls` call. `PreventWrongThemeFlashScript` stays in `<head>`.

  The resolved colors do not change, with one exception. When the `<html>` theme class and `data-applied-theme` disagree, the light rule now wins. Before, the stylesheet order decided. `ThemeProvider` and `PreventWrongThemeFlashScript` keep the two in step, so this affects only a page whose writers get different `forceTheme` values.

  The codemod deletes the imports, the element, and the call. Migration guide: https://mantle.ngrok.com/migrations/0012-single-stylesheet-migration

### Patch Changes

- [#1615](https://github.com/ngrok/mantle/pull/1615) [`1d37d30`](https://github.com/ngrok/mantle/commit/1d37d30f1988400fc010fb57799c50c903bf709b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Accordion.TriggerIcon` now stays centered on the first line of the trigger label when the label wraps. Before, it was centered on the full trigger height.

- [#1610](https://github.com/ngrok/mantle/pull/1610) [`81ee570`](https://github.com/ngrok/mantle/commit/81ee570d604be04daf75e55ad5fb52c850aed52b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `$cssProperties` from `@ngrok/mantle/types` now checks each key of an object literal. A key that starts with `--` is still a valid CSS variable, and the return type is still React's `CSSProperties`, so `style={$cssProperties({ "--gap": 8, ...style })}` compiles as before. A misspelled key that does not start with `--`, such as `displya`, now fails to compile. Before, it compiled and had no effect. Fix the spelling at that call site.

- [#1610](https://github.com/ngrok/mantle/pull/1610) [`81ee570`](https://github.com/ngrok/mantle/commit/81ee570d604be04daf75e55ad5fb52c850aed52b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useUndoRedo` spells its constraint `T extends {}`, the type that `NonNullable<unknown>` resolves to. Calls compile as before.

- [#1616](https://github.com/ngrok/mantle/pull/1616) [`a511d5e`](https://github.com/ngrok/mantle/commit/a511d5e1b7ac3cf20d5fd734e89dd94ae52e8942) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `isApplePlatform` returns `false` during a server render. Before this release, it read the `navigator` global, which Node 21 and later also define, so a server on macOS could report an Apple platform and the client could then hydrate a different shortcut hint.

  The source now passes the stricter lint rules that the ngrok frontend repo uses. The other changes are internal and do not change behavior.

  Tailwind classes in the source use their canonical form. The default `preferredWidth` of `Sheet.Content` is now spelled `sm:max-w-120`, which is the same width as `sm:max-w-[30rem]`.

- [#1612](https://github.com/ngrok/mantle/pull/1612) [`895815b`](https://github.com/ngrok/mantle/commit/895815b6de614d9de7fe48a9efc9d833c80b1887) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Every component and hook in `dist` now ships React Compiler output, except the virtualization hook inside `List`. That hook opts out on purpose with `"use no memo"`, because the compiler cannot model `@tanstack/react-virtual`. Before this release, the compiler skipped `useInertSiblings` and the click handler of `DataTable.ControlCell` and gave no warning, so those two had no memoization. Both now compile. Their behavior does not change.

  The mantle build now fails when the compiler cannot compile a function, so a function that the compiler skips with no warning can no longer reach a release.

  What changes for you:

  - `useInertSiblings` and `DataTable.ControlCell` get the same memoization as the rest of mantle.
  - You do not need to change your code.

- [#1614](https://github.com/ngrok/mantle/pull/1614) [`b868a2b`](https://github.com/ngrok/mantle/commit/b868a2b62521a1c67cdd846d78a219195b81a020) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The mantle build now runs every React Compiler validation, and lint enforces every rule that ports a compiler diagnostic. To pass them, these parts move a state update out of an effect, or make an effect read each value in its dependency list:

  - `List` grid navigation clamps its active row during render when the list shrinks. A shrink that clamps the row now takes 1 commit instead of 2.
  - Charts read the `aria-labelledby` text for the data-table caption with `useSyncExternalStore`. A chart mount with `aria-labelledby` now takes 2 commits instead of 3. When `aria-labelledby` names an element that contains the chart, the caption skips the text of the data table.
  - `Sandbar.Root` sets its presence during render when `open` changes. Open and close still take 2 commits each.
  - `AppLayout.SidePanel` resets its transition gate during render when it opens. An open still takes 2 commits.
  - Charts clear the keyboard announcement during render, and the color effect passes `className` and `style` to the engine.
  - `CodeBlock.Code` attaches the fold handler only to highlighted HTML, the only HTML that has fold toggles.

  What changes for you:

  - No API changes. You do not need to change your code.
  - The validations do not change compiler output. A build with them and a build without them are byte-identical.
  - The commit counts come from a React `Profiler` probe in the unit test environment, the same on 3 runs, against the previous source.

- [#1617](https://github.com/ngrok/mantle/pull/1617) [`21f2f37`](https://github.com/ngrok/mantle/commit/21f2f373ff3175ff21b25e816203eac46edf6ece) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix three behaviors that surprised consumers, and document the others in JSDoc and on the docs site.

  - `Separator`, and so `Tabs.Separator`, no longer shrinks to zero height in a flex container that overflows, such as a scrolling `Dialog.Body`. A `className` with a `shrink` class still wins.
  - The `Sidebar.Root` `⌘B` / `Ctrl+B` shortcut now does nothing when an earlier `keydown` listener called `preventDefault()`, as the `Command.DialogRoot` `⌘K` shortcut already does.
  - The `--shadow-*` tokens are now CSS custom properties on `:root`, so a stylesheet that Tailwind does not process can read `var(--shadow-md)`. See https://mantle.ngrok.com/base/shadows.

  New JSDoc notes:

  - `Button`: pass an icon through the `icon` prop, never as a child. The `icon` gets `size-5` unless the icon sets its own size, `asChild` wraps a plain `<a>` and not `Anchor`, and the `disabled={!isReady || isPending}` pattern.
  - `Combobox.Input`: Enter never submits a parent form while the combobox is open, with a free-text example. `Combobox.Root`: control `open` when you render `Combobox.Content` conditionally. `Combobox.Content`: children must be items, groups, or separators.
  - Charts: a `xKey`, `dataKey`, or `zKey` that no row has throws. The Root is `aspect-video` by default, the legend scrolls past `max-h-16`, and a `mode="decorative"` chart hides its children from assistive technology.
  - `ThemeProvider`: the `mantle-ui-theme` cookie and the events that apply it again. Set the cookie and reload in browser automation.
  - `Dialog.Content`, `Sheet.Content`, and `AlertDialog.Content`: the `overlay-prompt` class lets UI such as a consent banner take clicks above an open overlay. It does not reach the keyboard or assistive technology.
  - `useInView`: do not combine `once: true` with `initial: true`.
  - `Breakpoint`: `xs` (480px) is wider than most phones, so give each `xs:` class an unprefixed base.
  - The docs site lists the reserved `⌘K` and `⌘B` chords at https://mantle.ngrok.com/accessibility#reserved-keyboard-shortcuts.

## 0.91.1

### Patch Changes

- [#1609](https://github.com/ngrok/mantle/pull/1609) [`b26cff1`](https://github.com/ngrok/mantle/commit/b26cff129c79cadcd9cb21d0c2eb33c79e4b30a8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.Workspace` fills the frame at every width again. It no longer caps at `--app-layout-max-width` or centers with `mx-auto`, so on an ultrawide monitor the rail, the card, and the side panel span the whole window and leave no empty bands at the sides. The `--app-layout-max-width` variable is gone and has no effect.

  See https://mantle.ngrok.com/layouts/app-layout#applayoutworkspace.

- [#1608](https://github.com/ngrok/mantle/pull/1608) [`258e10f`](https://github.com/ngrok/mantle/commit/258e10fc48fb5d5c5c1ae027b4a061c6a126debb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Align component motion with the mantle motion rules.

  - `Popover`, `Tooltip`, `HoverCard`, `DropdownMenu`, `Select`, `Dialog`, `AlertDialog`, and `Sheet` now enter in 200ms and exit in 150ms on the `ease-out-strong` curve. Under `prefers-reduced-motion`, they open and close without animation.
  - `Dialog`, `AlertDialog`, and `Sheet` play their exit animation again. Since 0.83.8, they unmounted at once on close.
  - Floating content (`Popover`, `Tooltip`, `HoverCard`, `DropdownMenu`, and `Select`) now slides 4px instead of 8px. It slides back on exit, so the exit mirrors the enter.
  - `Sandbar` now enters in 200ms instead of 400ms and exits in 150ms on `ease-out-strong`.
  - The `Sandbar` blocked-navigation shake and the `MultiSelect` locked-tag shake now play the form-control error shake: 4px, settling in 300ms. A shake that repeats while one runs restarts it.
  - The `Switch` thumb, the `ProgressBar` indicator, and the `Alert`, `CodeBlock`, and `SplitButton` carets now move in 200ms on `ease-out-strong`, and stay still under `prefers-reduced-motion`.
  - The `PasswordInput` visibility icon now opens from half height on `ease-out-strong`.

- [#1606](https://github.com/ngrok/mantle/pull/1606) [`d9444ef`](https://github.com/ngrok/mantle/commit/d9444ef60c705ffeccff6eb1c7c2199c818f1421) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Run one theme view transition at a time. A theme change during a reveal now ends the reveal and applies the theme without motion. Fast clicks on `ThemeSwitcher` no longer start a new view transition inside the click handler of a skipped one, which can crash the Chrome renderer.

## 0.91.0

### Minor Changes

- [#1600](https://github.com/ngrok/mantle/pull/1600) [`8ef6e80`](https://github.com/ngrok/mantle/commit/8ef6e80cef3e424ffcddc6d3fbff6c78490df249) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Animate icon swaps. The outgoing icon fades, shrinks, and blurs out while the next icon comes into focus. A second swap during the motion reverses it from its current value. With reduced motion, the swap is instant.

  - `Button` and `IconButton`: the `isLoading` spinner swaps with the `icon`.
  - `CodeBlock.CopyButton` and the `Chart` copy buttons: the copy icon swaps with the check icon.
  - `ThemeSwitcher.Trigger`: the icon swaps when the applied theme changes.

  Each icon stays mounted, so the `Button` and `IconButton` icon is now inside a `<span data-slot="icon-swap">`, in a `<span data-slot="icon-swap-item">`. The item that shows has `data-state="active"`. The hidden items have `data-state="inactive"` and `aria-hidden="true"`. A `[&>svg]` selector on a button no longer reaches its icon; use `[&_svg]` instead. See the migration guide: https://mantle.ngrok.com/migrations/0010-button-icon-swap-migration

- [#1599](https://github.com/ngrok/mantle/pull/1599) [`a913c10`](https://github.com/ngrok/mantle/commit/a913c1006e81002e7bd4acd4be936d70632cb1f5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the high-contrast themes, simplify the theme script, and make `ThemeSwitcher` a light/dark toggle. See the [migration guide](https://mantle.ngrok.com/migrations/0011-eliminate-high-contrast-migration); its codemod rewrites most call sites.

  - **Two themes.** `Theme` is `"system" | "light" | "dark"`, and `ResolvedTheme` is `"light" | "dark"`. The `@ngrok/mantle/mantle-light-high-contrast.css` and `@ngrok/mantle/mantle-dark-high-contrast.css` exports and the `high-contrast:` and `dark-high-contrast:` variants are gone. `"system"` follows `prefers-color-scheme` only; `prefers-contrast` no longer changes the theme.
  - **A stored high-contrast preference degrades.** A `light-high-contrast` cookie reads as `light` and a `dark-high-contrast` cookie reads as `dark`. `ThemeProvider` rewrites the cookie on mount.
  - **Smaller theme script.** `PreventWrongThemeFlashScript` reads the cookie and sets the theme class. It no longer writes a cookie or reads the legacy `localStorage` key.
  - **`MantleStyleSheets` renders one `<link>`.** It takes `darkCssUrl` only, and `mantleStyleSheetUrls` takes `{ darkCssUrl }`. The `lightHighContrastCssUrl`, `darkHighContrastCssUrl`, `forceTheme`, `ssrCookie`, and `nonce` props and the `fixMediaScriptContent` export are gone.
  - **`ThemeSwitcher` is a toggle.** `<ThemeSwitcher />` replaces `ThemeSwitcher.Root`, `ThemeSwitcher.Trigger`, and `ThemeSwitcher.Content`. A click flips between light and dark. A click back to the OS setting stores `"system"`, so a second click always returns to the OS default. Its accessible name says which theme the click shows. `ThemeSwitcherProps` replaces the three part prop types.
  - **`ThemeDropdownMenuItem` replaces `ThemeDropdownMenuRadioGroup`.** It is the toggle in menu form: one "Theme" row that ends in the `ThemeSwitcher` icon. Put it at the top level of an account menu, with no submenu. A press flips light and dark the same way a `ThemeSwitcher` click does, and the "System Preference" option is gone. The menu stays open, and the new theme grows in a circle from the icon. Under `forceTheme`, the item is disabled. `ThemeDropdownMenuItemProps` replaces `ThemeDropdownMenuRadioGroupProps`, and a `label` prop replaces `aria-label` and `aria-labelledby`.
  - **A forced page disables the toggle.** Under a `ThemeProvider` with `forceTheme`, `useAppliedTheme` returns the forced theme, and `ThemeSwitcher` shows that theme and is disabled. A click there changed only a preference the page did not show.

### Patch Changes

- [#1602](https://github.com/ngrok/mantle/pull/1602) [`b304302`](https://github.com/ngrok/mantle/commit/b30430223dad22e25bf56b8e2ff85c2f92f4891a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix chart y-axis labels that overlap at short plot heights, and fix other chart papercuts.

  - **`YAxis` fits its ticks to the plot height.** A vertical value axis keeps about 28px for each tick, and it skips a label that would overlap its neighbor. A 64px chart over a `[0, 200]` domain now paints `0` and `200`, not five stacked labels.
  - **`YAxis` `tickCount` is a maximum.** The axis selects a larger step when the human-friendly step gives more ticks than you asked for: `tickCount={3}` over `[0, 200]` paints `0, 100, 200`, not `0, 50, 100, 150, 200`. When you omit `tickCount`, the axis still aims for about 5 ticks.
  - **`tickFormat` receives a second argument.** On `YAxis` it is `{ defaultLabel, step }`. On `XAxis` it is `{ defaultLabel }`. `defaultLabel` is the label the axis paints without a formatter, and its precision follows the step, so a formatter that adds a unit no longer has to guess the precision: ``tickFormat={(value, { defaultLabel }) => `$${defaultLabel}`}``. Formatters that take one argument keep working.
  - **`Legend` no longer takes the plot's height.** The legend is at most 64px tall (`max-h-16`) and scrolls past that, so a chart with many series keeps its plot in a fixed-height `Root`. Set a `max-h-*` class in `className` to change the bound. When the legend scrolls, it is in the Tab order, so a keyboard user can scroll it.
  - **A `dataKey`, `xKey`, or `zKey` typo error lists the keys of every row.** It listed only the keys of the first row, so a key that only later rows carry was missing from the list.
  - **`dist/llms.txt` says that it is an index.** It points agents at the bundled `.d.ts` files for props.
  - **A streaming chart paints faster.** The left-edge fade no longer copies the whole canvas each frame. It paints the grid beneath the faded marks, so the chart keeps one canvas, not two.
  - **A live line or area chart scrolls at one constant speed.** When appends arrive at a steady rate, the chart measures the time between them and glides the x domain to each new target over that interval. The domain chased each target, so the chart surged right after an append and nearly stopped before the next one. In a 60-point stream with an append every 200ms, the fastest frame scrolled 11.6 times as far as the slowest, and 8.4% of frames stalled. The fastest frame now scrolls 1.05 times as far as the slowest, and no frame stalls. When an append does not move the x domain, the chart does not paint. A data swap, reduced motion, and `animate={false}` keep their behavior.
  - **Charts paint and ingest with less CPU and less garbage.** Axis labels are formatted and measured once, not on every frame, and measured again when a web font loads. Bars reuse their geometry objects across frames. Same-alpha gridlines share one stroke. A continuous-x ingest uses typed arrays, not one object per row. A pointer hover no longer rewrites unchanged hover-dot styles, and it no longer re-renders the screen-reader announcer. An axis, grid, or tooltip registration no longer re-renders the legend or the data table. Measured in headless Chromium with React's production build (mean of 3 runs):

    | Scenario                                 | Metric                                | Before | After |
    | ---------------------------------------- | ------------------------------------- | -----: | ----: |
    | 800-category × 3-series bar chart, tween | main-thread ms per frame              |   0.69 |  0.29 |
    |                                          | chart-code KB allocated per frame     |    236 |    29 |
    |                                          | `measureText` calls per frame         |     25 |     0 |
    | 20k-point area chart, window slides      | ms per data update (React + ingest)   |   5.40 |  2.65 |
    |                                          | chart-code KB allocated per frame     |    840 |   253 |
    | 4-series line chart, pointer sweep       | `setAttribute` calls per pointer move |    4.1 |  0.13 |

- [#1605](https://github.com/ngrok/mantle/pull/1605) [`6ff2f24`](https://github.com/ngrok/mantle/commit/6ff2f2415cdff40af5dcdf3c32cb4df8a5717ecb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Shake a form control once when it enters the error state. The control moves 4px and settles in 300ms. It does not shake again while the error stays, on focus, or on blur. It shakes again only after the error clears and comes back. With reduced motion, the control does not move.

  - `Input`, `PasswordInput`, `TextArea`, `Combobox.Input`, `MultiSelect.Trigger`, and `Select.Trigger` shake when `validation` becomes `"error"`.
  - An `Input` whose `InputCapture` alone has `validation="error"` now shows the red border and shakes. Before, the outer chrome stayed gray.
  - `MultiSelect.Input` now gets `aria-invalid` from the `validation` and `aria-invalid` props on `MultiSelect.Trigger`. Before, a trigger outside a `Field.Item` showed the error but did not report it to assistive technology.
  - `Checkbox` and `Switch` do not shake.
  - The new `animate-shake` utility applies the same motion to your own control.

- [#1597](https://github.com/ngrok/mantle/pull/1597) [`f6fc775`](https://github.com/ngrok/mantle/commit/f6fc7750da01f71e2a9723a6d32ff51a226aec52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `@tanstack/react-virtual` from 3.14.21 to 3.14.22.

- [#1599](https://github.com/ngrok/mantle/pull/1599) [`a913c10`](https://github.com/ngrok/mantle/commit/a913c1006e81002e7bd4acd4be936d70632cb1f5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `RadioGroup.Button` keeps its label on one line. A long label no longer wraps and spills out of the fixed-height segment; the segment grows to fit the label instead.

- [#1603](https://github.com/ngrok/mantle/pull/1603) [`e0aec73`](https://github.com/ngrok/mantle/commit/e0aec73bbf1b6dd56cc0ea870f79ada589d13e4b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` shares the theme cookie across `ngrok.ai` and its subdomains, such as `app.ngrok.ai`. It sets `domain=.ngrok.ai` on those hosts, as it sets `domain=.ngrok.com` on `ngrok.com` hosts. A theme choice on `app.ngrok.ai` now also applies on `ngrok.ai`. One cookie cannot span `ngrok.com` and `ngrok.ai`, so each site keeps its own choice.

- [#1601](https://github.com/ngrok/mantle/pull/1601) [`1592f2e`](https://github.com/ngrok/mantle/commit/1592f2e15f4809ab8d540c850ea55fe8ee31312c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeSwitcher` animates the theme swap. The new theme grows in a circle from the button in a 400ms view transition, so every color changes in the same frame. Color transitions stop until the swap ends. Under `prefers-reduced-motion: reduce`, or in a browser without view transitions, the swap happens at once.

  The reveal is part of `setTheme` from `useTheme`, so every theme change in an app runs it, such as a command palette action or a settings page. `setTheme` takes a second argument, `{ origin }`, the element the circle grows from. When it is omitted, the circle grows from the focused element, else from the center of the viewport. `setTheme` also takes an updater, `(theme) => next`, that reads the latest theme when two presses come before the first swap runs. A dialog overlay or a dropdown menu that closes as the swap starts leaves at once, so it does not freeze outside the circle. The new `SetThemeOptions` type describes the options.

## 0.90.4

### Patch Changes

- [#1595](https://github.com/ngrok/mantle/pull/1595) [`02a61a1`](https://github.com/ngrok/mantle/commit/02a61a1fba5885f465446394dc4f8cb64722ccfb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a column width setting to `DataTable`. Set `meta: { width: "fit" }` on a column, and pass `column` to its `DataTable.Header` and to each `DataTable.Cell`. The column is then only as wide as its widest value, on one line, and the spare width goes to the other columns. You no longer need `className="w-px"` on the header and `className="whitespace-nowrap"` on each cell.

  - `DataTable.Cell` is now a `DataTable` part. It takes an optional `column` prop, and its `data-slot` is `"data-table-cell table-cell"`.
  - `DataTable.Header` and `DataTable.Cell` stamp `data-column-width="fit"` on a fit column.
  - mantle adds `width` to TanStack Table's global `ColumnMeta` interface. A table with a `columnMeta` slot must add the new `DataTableColumnMeta` type to its slot type.

  See https://mantle.ngrok.com/components/data-display/data-table#sizing-a-column-to-its-content.

## 0.90.3

### Patch Changes

- [#1591](https://github.com/ngrok/mantle/pull/1591) [`5ba2ca6`](https://github.com/ngrok/mantle/commit/5ba2ca6e036e036e59e7eb9c8c4ac20ec23121a6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep `Accordion.Trigger` the same size when its section opens. The trigger no longer moves 8px of its bottom padding to `Accordion.Body`, so the header and the gap to the content stay still while only `Accordion.Content` moves. `Accordion.Body` now has `pt-1`, which keeps the focus ring off the first line. The content height and opacity, and the caret, ease with the strong ease-out curve. The caret no longer turns when the user prefers reduced motion. Remove a `data-state-open:pb-4` override from `Accordion.Trigger`; it is now the default.

- [#1591](https://github.com/ngrok/mantle/pull/1591) [`5ba2ca6`](https://github.com/ngrok/mantle/commit/5ba2ca6e036e036e59e7eb9c8c4ac20ec23121a6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `DataTable.ControlCell`, a `<td>` for a row's expand toggle or selection checkbox. A click on its padding focuses and clicks the control, and no click in it reaches a clickable row. The control aligns with the first line of a multi-line row. The cell shows a pointer cursor while it holds an enabled control. When its control is disabled, a click reaches the row.

  Support sub-rows in `DataTable.RowExpandButton`. For a row with sub-rows, the accessible label is `Expand …` / `Collapse …`. The button sets `aria-controls` only when the row also renders a detail panel through `renderExpanded`. Previously it pointed `aria-controls` at a missing element.

  When `DataTable.RowExpandButton` expands a row, its sub-rows and `DataTable.ExpandedRow` fade in and the rows below slide down, with a 200 ms strong ease-out. When it collapses a row, that content fades out while the rows below slide up over it, and a click during the collapse reverses it. The motion is off when the user prefers reduced motion.

- [#1594](https://github.com/ngrok/mantle/pull/1594) [`c2c9c6e`](https://github.com/ngrok/mantle/commit/c2c9c6ee80d0e6d08e2d16d8e1bffa58dba84dfe) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stop a closed `AppLayout.SidePanel` from sliding when the viewport crosses `mobileBreakpoint` or the rail changes. When a close ends, the transition stays off until the next open, so the closed panel changes presentation at once. An open and a close still slide, and a merged `duration-*` still sets how long a close runs.

## 0.90.2

### Patch Changes

- [#1581](https://github.com/ngrok/mantle/pull/1581) [`d781768`](https://github.com/ngrok/mantle/commit/d781768e511f5172c34a5b5adbaf48105c598426) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `2xs` size to `IconButton`: a 20px box with a 16px icon. Use it for a copy button or another action inside a `DescriptionList` row, so the row keeps the same height as a row without an action. `2xs` is for `IconButton` only; `Button` and `SplitButton` keep the shared `xs` to `xl` scale.

- [#1580](https://github.com/ngrok/mantle/pull/1580) [`49e26df`](https://github.com/ngrok/mantle/commit/49e26df00af0f5f0b730269b8ba7d4ab70a2a866) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `@tanstack/react-virtual` from 3.14.19 to 3.14.21.

- [#1585](https://github.com/ngrok/mantle/pull/1585) [`d5ce63a`](https://github.com/ngrok/mantle/commit/d5ce63a656ba0d46dfd8f7a423b826d486735921) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Root`: stop password managers from taking over the OTP input. The hidden input now carries the ignore attributes for 1Password, Bitwarden, Dashlane, LastPass, and Proton Pass, so their badges and fill prompts stay off the slots. To let one fill the code, pass its attribute as `undefined`.

- [#1576](https://github.com/ngrok/mantle/pull/1576) [`a3546a4`](https://github.com/ngrok/mantle/commit/a3546a4e2013625a23e79a087ed0b3edde441b03) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.SearchTrigger` now seeds the palette query with a typed character that is more than one code point, such as a skin-tone emoji or a decomposed accent. Before, `searchActionFromKeyDown` counted code points, so it read such a key as a named key and dropped the character.

## 0.90.1

### Patch Changes

- [#1572](https://github.com/ngrok/mantle/pull/1572) [`869cd53`](https://github.com/ngrok/mantle/commit/869cd53923afbffb7facbe35047fabd3280c4c67) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Strata.Section` sizes its columns `minmax(0, 1fr) minmax(0, 2fr)` instead of `1fr 2fr`, and below `md` it sizes its one stacked track `minmax(0, 1fr)` instead of the implicit `auto`. A bare `1fr` track and an implicit track both have an `auto` minimum that resolves to the content's min-content width, so one nowrap value in `Strata.Body` (a URL, an ID, a token) widened the section past its container and the page scrolled sideways. Each call site patched both columns with `min-w-0`.

  The tracks now shrink to the room the section has, at every width. A `truncate` child clips with an ellipsis, and `wrap-anywhere` or `break-all` wraps, with no `min-w-0` on `Strata.Header` or `Strata.Body`. Remove a `min-w-0` you set on either part for this reason; it is now redundant. The split is still one to two, and `--strata-columns` still re-splits it. Keep the `minmax(0, …)` form in an override: `--strata-columns: 1fr 1fr` brings the overflow back.

  Docs: https://mantle.ngrok.com/components/structure/strata#column-split

- [#1572](https://github.com/ngrok/mantle/pull/1572) [`869cd53`](https://github.com/ngrok/mantle/commit/869cd53923afbffb7facbe35047fabd3280c4c67) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs.Root` calls `onValueChange` once per activation. Radix activates a trigger on mousedown and moves focus to it in the same handler, and the focus activates it again before a controlled root re-renders, so a controlled `Tabs.Root` heard the same value twice in one dispatch. A tab strip that navigates in `onValueChange` then navigated twice, and a strip that writes a URL param wrote it twice.

  The root now passes a repeated value through only when the dispatch has ended: a later press on the same trigger, which a consumer that kept the old value sees as a new request, still fires. Remove a guard you added for this in `onValueChange`; it is now redundant.

- [#1572](https://github.com/ngrok/mantle/pull/1572) [`869cd53`](https://github.com/ngrok/mantle/commit/869cd53923afbffb7facbe35047fabd3280c4c67) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `TruncatedText` stands down inside a control. While its value overflowed, the root became a tab stop and a tooltip trigger wherever it rendered, so a value inside a `<button>`, an `<a href>`, an `Accordion.Trigger`, a `RadioGroup` item, a menu item, or a tab nested a second focusable element in the control, which is invalid HTML and a second Tab stop for the same thing.

  Inside a control the root now takes no `tabIndex` and renders no tooltip, so it stamps no `data-state`. The segments still clip, `data-truncated` still lands, and the visually hidden copy still gives the control's accessible name the whole value. A `tabIndex` prop still wins. Wrap the control in `Tooltip` when a sighted reader needs the full value; the root no longer stops that tooltip from opening while its value fits. The server render and the first client render assume no control, like they assume no overflow. After that, every commit checks again from the root's parent, so a root that `asChild` renders as a control is not inside one, and a control that gains or loses its `href` or role around a mounted root takes effect without a remount.

  Docs: https://mantle.ngrok.com/components/data-display/truncated-text#accessibility

## 0.90.0

### Minor Changes

- [#1404](https://github.com/ngrok/mantle/pull/1404) [`2e5a336`](https://github.com/ngrok/mantle/commit/2e5a336cb3b83f8dc47e5be6361b46dd9c0fa7ee) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Strata`, a page of titled sections where each one's title and description sit beside its content. It is
  the shape of a settings page, a resource configuration editor, and any form long enough that each group needs
  its own sentence — see [the docs](https://mantle.ngrok.com/components/structure/strata).

  ```tsx
  import { Strata } from "@ngrok/mantle/strata";

  <Strata.Root>
  	<Strata.Section>
  		<Strata.Header>
  			<Strata.Title>Providers</Strata.Title>
  			<Strata.Description>What providers keys may call.</Strata.Description>
  		</Strata.Header>
  		<Strata.Body>
  			<ProviderScopePicker />
  		</Strata.Body>
  	</Strata.Section>
  	<Strata.Section>
  		<Strata.Header>
  			<Strata.Title>Routing rules</Strata.Title>
  			<Strata.Description>Define how requests are authenticated.</Strata.Description>
  		</Strata.Header>
  		<Strata.Body>
  			<RoutingRuleList />
  		</Strata.Body>
  	</Strata.Section>
  </Strata.Root>;
  ```

  The parts:

  - **`Root`** is the stack. It rules a hairline between adjacent `Section` children — never above the first or
    below the last — and it scopes `--strata-columns` for all of them.
  - **`Section`** is one titled band, and it owns its own vertical rhythm (`py-8 first:pt-0`) rather than taking
    it from `Root`, so a lone section reads correctly. Below the `md` breakpoint it stacks `Header` above `Body`;
    at `md` and up it splits the two into a `1fr 2fr` grid.
  - **`Header`** is the introductory column — `Title` and `Description`, spaced by `gap-2`. It renders a semantic
    `<header>`, which is generic rather than a second `banner` landmark because it sits inside `Section`'s
    `<section>`.
  - **`Title`** renders an `<h2>`, one level below the page's `<h1>`. Compose `asChild` with the right element
    when the sections sit deeper in the outline.
  - **`Description`** renders a `<p>` in muted body text. Optional.
  - **`Body`** is the content column, and its `gap-4` spaces stacked controls.

  `Section` takes no accessible name, so a page of sections adds no `region` landmarks — the `Title` headings
  already carry the outline, and a landmark list only stays useful while `main` and `nav` are easy to find in it.
  Set `aria-labelledby` to the `Title`'s `id` only when a section is a destination a reader jumps back to. To tell
  apart controls that read alike across two sections, reach for `Field.Set` and `Field.Legend` instead —
  assistive technology announces a landmark on entry, never per control.

  Public CSS variable:

  | CSS Variable       | Default   | Description                                                                                                                              |
  | ------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
  | `--strata-columns` | `1fr 2fr` | The `grid-template-columns` value at `md` and up. Set it on `Root` to re-split every section, or on one `Section` to move only that one. |

  Every part stamps a `data-slot` (`strata`, `strata-section`, `strata-header`, `strata-title`,
  `strata-description`, `strata-body`) and accepts `asChild`.

### Patch Changes

- [#1367](https://github.com/ngrok/mantle/pull/1367) [`4a976be`](https://github.com/ngrok/mantle/commit/4a976be1f5a812002d7818060b80852563b8e012) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `countryCodes` no longer lists `"016"` twice. The list had 739 entries for 738 distinct codes.

- [#1563](https://github.com/ngrok/mantle/pull/1563) [`79ca242`](https://github.com/ngrok/mantle/commit/79ca242f9b3198d2dc05fce458a701189bcaa6ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add three hooks to `@ngrok/mantle/hooks` for a surface that turns modal or dismissible in place, with no portal and no remount. `AppLayout.SidePanel` composes all three; see [the hooks page](https://mantle.ngrok.com/hooks).

  - **`useFocusTrap(ref, { active })`** keeps keyboard focus inside an element: on activation it moves focus to the first tab stop inside, else to the element itself (which gets `tabindex="-1"` for the trap's lifetime when it has none), and retries over frames when the element opens with a transition and holds nothing focusable yet. While active, `Tab` on the last tab stop wraps to the first and `Shift+Tab` on the first wraps to the last, in document order, and a child that prevents the default on `Tab` keeps it. It traps the keyboard only, so a menu or popover that portals out of the element keeps working; pair it with `useInertSiblings` to block pointer focus. Flip `active` to engage and release the trap on one mounted element.
  - **`useInertSiblings(ref, { active })`** sets `inert` on every other child of the element's parent while active, including a sibling that mounts later, and clears what it set on release. It reaches siblings only, so a notice above the row stays usable.
  - **`useSwipeToDismiss(handleRef, { target, direction, property, threshold, flickVelocity, active, onDismiss })`** makes an element a swipe handle that drags `target` toward one edge and calls `onDismiss` past 25% of its size or on a flick faster than 0.4 CSS pixels per millisecond. The target follows the pointer one to one, a shorter drag springs back on the target's own transition, a drag the wrong way meets rubber-band resistance, and a gesture that runs across the direction never starts. `property` picks what the drag writes: `translate` slides the target, and `flex-basis` shrinks a flex item the way a lane collapses. `property` and `active` take a function for a condition CSS owns, such as a panel that floats under one media query and sits in a lane under another.

- [#1564](https://github.com/ngrok/mantle/pull/1564) [`2cfa2d3`](https://github.com/ngrok/mantle/commit/2cfa2d3feff259912aea8182796f32eb87f6b2e3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump the runtime dependencies to their latest patch release:

  - `@ariakit/react` from 0.4.41 to 0.4.42
  - `@tanstack/react-virtual` from 3.14.18 to 3.14.19

  No API change.

- [#1562](https://github.com/ngrok/mantle/pull/1562) [`4915582`](https://github.com/ngrok/mantle/commit/49155820cad909fa40c5432d184a7a38fe66555c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Ship the migration guides as ast-grep codemods. Every migration under `/migrations` that has a syntactic rewrite now ships its rules in the package at `dist/migrations/<NNNN>-<slug>.yml`, and each guide opens with a `Codemod` section that names what the rules apply and what stays manual.

  Run one against your source from a `@ngrok/mantle` install:

  ```sh
  npx --yes --package=@ast-grep/cli@0.50.0 ast-grep scan --rule node_modules/@ngrok/mantle/dist/migrations/0008-tabs-separator.yml --update-all src
  ```

  From a mantle checkout, `pnpm -w run migrate 0008 <path>` runs the same rules, and `--dry-run` prints the rewrites first. Run your formatter after either command: a codemod keeps the surrounding layout as it found it.

- [#1562](https://github.com/ngrok/mantle/pull/1562) [`4915582`](https://github.com/ngrok/mantle/commit/49155820cad909fa40c5432d184a7a38fe66555c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `dist/agent.json` now carries the full agent manifest: every component with its import path, status, summary, JSDoc summary, `@example` blocks, search aliases, and sibling boundaries, plus the hooks and utilities with their examples. `dist/llms.txt` lists every module on one line with its import path and summary. Both match what `https://mantle.ngrok.com/api/components.json` serves, so an agent with no network reads the same records from `node_modules`.

  Card, Well, Separator, and Empty now state their sibling boundaries in `@useWhen` and `@siblings` JSDoc tags. The manifest exposes them as `useWhen` and `siblings`, and the docs pages carry a matching "When to use" section.

- [#1563](https://github.com/ngrok/mantle/pull/1563) [`79ca242`](https://github.com/ngrok/mantle/commit/79ca242f9b3198d2dc05fce458a701189bcaa6ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.SidePanel` now floats over the card whenever the `AppLayout.Workspace` row is too narrow to hold the rail, the card, and the panel at full width, whatever the viewport is. Before, only `mobileBreakpoint` decided, so an expanded rail at a tablet width squeezed the page narrower than the panel beside it.

  `AppLayout.Workspace` is the container named `app-layout-workspace`, and the threshold follows the rail beside the card, read through `:has()` on `Sidebar.Nav`'s `data-slot` and `data-state`:

  - `--container-side-panel-lane` (`56.5rem`: the expanded rail at 13rem, the card at the panel's floor of 21rem, the panel at 21rem, and the three gutters) while a direct child of the row is an expanded `Sidebar.Nav`.
  - `--container-side-panel-lane-icon-rail` (`46.75rem`: the same row with the icon rail at 3.25rem) with a collapsed rail, no rail, or a rail that is a sheet.

  So collapsing the rail at a tablet width returns the panel to the lane beside the page. Raise either token in `@theme` for a wider rail or panel.

  The panel's widths now read the row, not the viewport. The default `--app-layout-side-panel-width` is `clamp(21rem, 24cqw, 27rem)`, a quarter of the row, so a row that `--app-layout-max-width` caps on a wide screen holds the panel at its 21rem floor and the page keeps the rest. Before, `24vw` of a 1920px viewport put a 27rem panel beside a page narrower than the panel. The floating strip is `min(24rem, 100cqw - 5rem)`, so a row narrower than the strip never holds a panel wider than itself.

- [#1563](https://github.com/ngrok/mantle/pull/1563) [`79ca242`](https://github.com/ngrok/mantle/commit/79ca242f9b3198d2dc05fce458a701189bcaa6ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.SidePanel` can now be swiped away in every presentation, a floating one is an overlay the reader can dismiss, and a covering one is modal.

  - **`AppLayout.SidePanelHeader` is a swipe handle**, through the new `useSwipeToDismiss` hook. A drag toward the end edge follows the pointer one to one: a floating panel slides, and a panel in the lane shrinks the way its close animation does, so the page grows under the finger. A release past 25% of the panel's width, or a flick, closes it. A shorter drag springs back on the panel's own 200ms ease-out, so `motion-reduce:` turns it into a cut, and a drag the wrong way meets rubber-band resistance. The row is `touch-pan-y`, so a vertical swipe still scrolls, and a tap on a control in the row stays a tap.
  - **`Escape` closes a floating panel** while focus is inside it. An open combobox or popover inside the panel takes the first `Escape`, and the next one closes the panel. The root then returns focus to the trigger outside, as on every close. A panel in the lane is a docked pane and ignores `Escape`.
  - **A covering panel is modal.** When the panel covers the row from gutter to gutter (one breakpoint below `mobileBreakpoint`), the row's other children, the card and the rail, go `inert` while it is open, and a focus trap wraps `Tab` inside it and moves focus into it on open. The one `<aside>` stays mounted across the lane, the float, and the cover, so a conversation keeps its DOM and the trap turns on and off with the viewport. The `complementary` landmark keeps its name.

- [#1560](https://github.com/ngrok/mantle/pull/1560) [`bd24dff`](https://github.com/ngrok/mantle/commit/bd24dffbb0fc18d7e27bc2548e854f2329407d6b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.Trigger` and `AppLayout.SidePanelTrigger` now default to `size="sm"`, so they sit level with the other `size="sm"` ghost icon buttons in an `AppLayout.Header` row. Both parts take a `size` prop to change it, and `IconButton`'s `data-size` reflects the value. Pass `size="md"` to keep the old height.

## 0.89.0

### Minor Changes

- [#1557](https://github.com/ngrok/mantle/pull/1557) [`5221685`](https://github.com/ngrok/mantle/commit/52216851da4fe298a40798913007311b9d242cd4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Button` and `IconButton` now stamp `data-disabled` and `data-loading` by presence alone: `data-disabled=""` while the button resolves disabled (`disabled`, `aria-disabled="true"`, or `isLoading` with no explicit `disabled`), and `data-loading=""` while `isLoading`. An enabled, idle button carries neither attribute, and `disabled={false}` keeps a loading button enabled with `data-loading` alone. Before, every button carried both with a `"true"` or `"false"` value, and mantle's `data-disabled:` variant matches the attribute's presence, so a consumer's `data-disabled:` style fired on every button.

  Migration: a selector on a value no longer matches: `[data-disabled="true"]`, `[data-disabled="false"]`, `[data-loading="true"]`, and `[data-loading="false"]`. Match presence instead: `[data-disabled]` and `[data-loading]`, or the `data-disabled:` variant, and `:not([data-disabled])` for the enabled state. `Sandbar.SaveButton` and `Sandbar.DiscardButton` reflect the same two attributes from the `Button` they render.

- [#1547](https://github.com/ngrok/mantle/pull/1547) [`550b9c9`](https://github.com/ngrok/mantle/commit/550b9c9f2ca44583c6521bf1776ddc6585350ae0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking: a chart's screen-reader data table mounts once focus lands inside the chart, not at mount.** Every interactive `LineChart.Root`, `BarChart.Root`, `AreaChart.Root`, and `ScatterPlot.Root` now mounts dormant. A dormant chart ingests its data, throws its `dataKey` and `xKey` invariants (on a continuous x scale, against the rows with a finite x, the rows the chart plots), and answers the keyboard. It mounts the sr-only data table once it engages: once focus lands inside it (the interaction overlay is the Tab stop, and a focusable part composed inside the Root, such as `CopyButton`, counts too). It never goes dormant again. Visibility never engages a chart: a chart that scrolls into view paints, and it mounts no table. The Root stamps `data-state="dormant"` and then `data-state="engaged"` after the props spread, so a `data-state` you pass does not override it.

  Why: on a page of 100 line charts, the sr-only table was 162 of each chart's 171 DOM nodes, every chart painted at mount, and the 100 canvases held 535 MB of backing store at DPR 2. A reader sees about four of them. A list page is worse: it renders a sparkline chart in every table cell, two per row, forty in view at once. A table that mounted on visibility would add thousands of nodes nobody asked for, and a screen reader navigating that list would meet a nested table inside every cell. The always-rendered description names what each chart holds, Tab into a chart gives the full table, and the keyboard point cursor reads every value.

  Paint has its own gate, and it never mounts the table. A dormant chart is a shell: the wrapper, the plot box, the interaction overlay, its description, and the live region. The `<canvas>`, the crosshair, the hover band, and the markers (`data-slot="<kind>-canvas"`, `"-crosshair"`, `"-hover-band"`, `"-markers"`) are absent from server HTML and from a dormant chart; the Root inserts them, outside React, when the chart activates: within one viewport of the visible area (in every direction, nested scroll containers included), on focus, or before print. A page that activates many charts at once runs them in slices of a few milliseconds, on-screen charts first, and yields between slices, so a table of 200 sparklines never blocks input for a frame. An activated chart resolves its colors, allocates its canvas, and paints in the same task. A pointer press on a chart whose activation is still queued activates it first, so the first click on a chart activates its datum. Every chart in a document reports its size through one shared `ResizeObserver`, and the chart module builds its `Intl` formatters on first use instead of at import. `beforeprint` activates and paints every chart synchronously, and `afterprint` releases the ones out of view. Focus inside a chart also activates it, so a chart focused with `preventScroll` is not blank, and it stays painted while it holds focus; on blur the viewport gate owns it again, and a chart beyond the far band gives up its canvas. Three viewports away a chart releases its canvas memory, and it repaints on the way back. On a browser without `IntersectionObserver`'s `scrollMargin`, a chart inside a scrolling panel observes the near and far bands from the panel, and the panel's own position gates them: a panel below the fold activates nothing, and a panel that scrolls away releases its charts. The enter animation plays when a reader first sees a chart, not when it mounted offscreen. A chart inside a hidden tab paints when the tab shows it. The tooltip surface (`data-slot="<kind>-tooltip"`) mounts on the first hover or keyboard step and stays; a chart nobody points at holds none. A list of 100 charts now pays for the handful a reader can see.

  A new sr-only description is the interaction overlay's single `aria-describedby` target, and it replaces the unslotted instructions span. It renders on every interactive chart from the first render at `data-slot="line-chart-description"`, `"bar-chart-description"`, `"area-chart-description"`, or `"scatter-plot-description"`. Its text is the chart kind, the number of data points (categories on a bar chart; on a continuous x scale, the rows with a finite x, the ones the chart plots), the x range from the first point to the last (`at X` for one point), the series labels, and then the unchanged keyboard instructions: "Line chart with 30 data points from Jul 1, 2026 to Jul 30, 2026. Series: Requests, Errors. Use the left and right arrow keys to move between data points, Page Up and Page Down to jump by a tenth of the data, Home and End to jump to the first and last, Enter or Space to activate the current point, and Escape to dismiss the readout." With no data it reads "Line chart with no data." in place of the count and range. Server HTML carries the plain count alone. The range waits for hydration, because `Intl` output differs by locale, and the series labels register in layout effects, so both render on the client. A dormant chart has no table yet, so this sentence is what a screen reader gets from it.

  A decorative chart renders no description, no table, and no `data-state`: it has no overlay, so focus can never engage it. It paints on the same visibility gate as an interactive chart. A Root that turns interactive later mounts its description then, series labels included, and a Root that turns decorative unmounts its tooltip surface. The polite live region (`role="status"`) still mounts with the Root.

  Migrate a test suite that queries the canvas, the hover layers, or the tooltip surface at mount:

  - Under a real browser, the canvas and the hover layers arrive in the observer task after mount: `await waitFor(() => expect(container.querySelector("canvas")).toBeInTheDocument())`. Under the happy-dom stub `@ngrok/mantle` ships for its own tests, they are there after `render()`.
  - The tooltip surface exists after the first hover or keyboard step: `await user.tab(); await user.keyboard("{ArrowRight}")` before you query `data-slot="<kind>-tooltip"`.

  Migrate a test suite that queries the table at mount:

  - Focus the chart before you query the table: `await user.tab()`, or `element.focus()` inside `act` on the `role="application"` overlay, then `getByRole("table")`. `await findByRole("table")` covers a focus that lands asynchronously.
  - A stubbed `IntersectionObserver` under happy-dom, or no `IntersectionObserver` at all under jsdom, paints the chart and mounts no table. A stub is no longer a way to reach the table.
  - A real browser mounts the table on the same focus, so a chart in view still needs a Tab or a `focus()` call before its table exists.

  An agent that reads chart data from the DOM focuses the chart, waits for `data-state="engaged"` on the Root, then reads the `data-slot="<kind>-data-table"` element. Scrolling the chart into view is not enough. `CopyButton` hands over the same rows as markdown with neither step.

  Docs: https://mantle.ngrok.com/components/charts/line-chart#accessibility, https://mantle.ngrok.com/components/charts/bar-chart#accessibility, https://mantle.ngrok.com/components/charts/area-chart#accessibility, https://mantle.ngrok.com/components/charts/scatter-plot#accessibility

- [#1547](https://github.com/ngrok/mantle/pull/1547) [`550b9c9`](https://github.com/ngrok/mantle/commit/550b9c9f2ca44583c6521bf1776ddc6585350ae0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking: the chart Roots take `mode` in place of the `decorative` boolean.** `LineChart.Root`, `BarChart.Root`, `AreaChart.Root`, and `ScatterPlot.Root` take `mode?: "interactive" | "static" | "decorative"`. `"interactive"` is the default and is the chart as it always was. `"decorative"` is the old `decorative` behavior under a new name, with one change: its plot now holds the canvas alone, with no hover layers (`data-slot="<kind>-crosshair"`, `"-hover-band"`, `"-markers"`), because nothing can hover it. `"static"` is new. Replace `decorative` with `mode="decorative"`; nothing else about a decorative chart changes. The migration guide is at https://mantle.ngrok.com/migrations/0009-chart-root-mode-migration.

  `mode="static"` is a chart a reader glances at while the exact values sit beside it as text: a sparkline in a table row or a card, a trend in a print report. The plot is a named `role="img"`, with the same `aria-label` or `aria-labelledby` an interactive chart takes and an `aria-describedby` to the description (the chart kind, the count, the x range, and the series labels, without the keyboard instructions), so a screen reader hears what the chart holds without a Tab stop. There is no interaction overlay: no hover band, no tooltip, no keyboard point cursor, no data table, no live region, and no `data-state`. At activation its plot holds the canvas alone; the crosshair, hover band, and marker layers never mount. A composed `Tooltip` part has no effect. Pointer events pass through to the row or card behind it. The series keep their colors. `animate` defaults to `false` in static mode, because a list of sparklines that each play a reveal as the reader scrolls is motion with no information in it; pass `animate` to play it. The interaction props (`activeIndex`, `onActiveIndexChange`, `onDatumActivate`) do not compile on a static chart, and a name is required, as on an interactive one. A `mode` picked at runtime must satisfy every mode it can take: `mode={isPlaceholder ? "decorative" : "interactive"}` still needs a name. A static or decorative Root type (`LineChartRootProps<Row, "static">`) requires `mode`.

  Why: noninteractive is not decorative. A sparkline beside a total still tells a reader when activity happened and how it varied, so it keeps a name and a description, and only its values live in the text beside it. One hundred sparklines in a table as one hundred Tab stops is a focus order no reader wants, and a readout only a pointer can reach fails WCAG 1.4.13, so a static chart offers neither. A chart that is the only source of its values stays interactive.

  The `mode` prop's JSDoc carries a table of the three modes with the use case and the reader's experience of each, and a full-tree example per mode. `ChartMode` is exported from every chart family. The [Sparklines in a List](https://mantle.ngrok.com/recipes/sparklines-in-a-list) recipe now renders static sparklines.

  Migrate a test suite that reaches a sparkline:

  - A static chart is `getByRole("img", { name })`, not `getByRole("application", …)`, and `user.tab()` skips it.
  - A static chart mounts no data table and no tooltip surface, so a test that waited for either on a sparkline asserts the description instead: `expect(image).toHaveAccessibleDescription(/^Bar chart with 30 categories/)`.

  Docs: https://mantle.ngrok.com/components/charts/line-chart#modes, https://mantle.ngrok.com/components/charts/bar-chart#modes, https://mantle.ngrok.com/components/charts/area-chart#modes, https://mantle.ngrok.com/components/charts/scatter-plot#modes

- [#1550](https://github.com/ngrok/mantle/pull/1550) [`dbf2900`](https://github.com/ngrok/mantle/commit/dbf2900f49b2bc3a31d7bd129b1621f2d9005760) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `TruncatedText`, which renders one long opaque value (a URL, a resource ID, an image reference, a token) on a single line. When the value overflows its container, the head clips with one ellipsis and the last `tail` graphemes (8 by default) stay visible, so the part that tells two values apart never disappears. When the value fits, it renders plain. When the container is narrower than the tail itself, the tail clips at its start, so the end of the value is the last thing to go. A tooltip shows the full value on hover only while the value overflows. Like every mantle tooltip, it needs a `TooltipProvider` ancestor. The root carries `user-select: all`, so one click selects the whole value across both segments, and a copy yields the full string with no ellipsis and no line break. A visually hidden copy of the value is what assistive technology reads, as one string, and the two visible segments are hidden from it. The root, the head, the tail, and the hidden copy stamp `data-slot="truncated-text"`, `"truncated-text-head"`, `"truncated-text-tail"`, and `"truncated-text-value"`. While the value overflows, the root stamps `data-truncated`. The root carries `translate="no"` by default. Pass `asChild` to render the value inside another element, such as a `<code>`. Import it from `@ngrok/mantle/truncated-text`.

  Docs: https://mantle.ngrok.com/components/data-display/truncated-text

### Patch Changes

- [#1555](https://github.com/ngrok/mantle/pull/1555) [`5b0389b`](https://github.com/ngrok/mantle/commit/5b0389b8514b3afac16f2a192a515ffbce030d6e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout` gains a side panel, its state owner and trigger, cookie persistence for it, and a width cap for wide screens.

  `AppLayout.SidePanel` (`data-slot="app-layout-side-panel"`) is a second card after `AppLayout.Content`, for an assistant, a details pane, or any surface that opens beside the page and closes again. It renders an `<aside>`, the `complementary` landmark, with the same card treatment as the content card, and reads like a `Sheet` with no focus trap and no backdrop. Three parts fill it: `AppLayout.SidePanelHeader` (`data-slot="app-layout-side-panel-header"`), the toolbar row on the same band as `AppLayout.Header` so the two rows center on one line; `AppLayout.SidePanelBody` (`data-slot="app-layout-side-panel-body"`), the scroll region, the same box as `AppLayout.Body` with no landmark; and an optional `AppLayout.SidePanelFooter` (`data-slot="app-layout-side-panel-footer"`), a bar pinned to the bottom edge outside the scroll region.

  `AppLayout.SidePanelRoot` owns whether the panel is open, the way `Sidebar.Root` owns the rail: `open` + `onOpenChange` controlled, or `defaultOpen` uncontrolled, closed by default. It is renderless; wrap `AppLayout.Workspace` with it. `AppLayout.SidePanelTrigger` (`data-slot="app-layout-side-panel-trigger"`) is the ghost `IconButton` that toggles it, with `aria-expanded`, `aria-controls`, `data-state`, and a tooltip with its label, the same shape as `Sidebar.Trigger`; it needs a `TooltipProvider` ancestor. `useSidePanel()` returns `open`, `setOpen`, `toggle`, and `panelId` for a custom control; `setOpen` keeps one identity across renders, so it is safe in an effect dependency list. When the panel closes while focus is inside it, the root moves focus to the first trigger outside the panel that can take focus. The return runs on every close, whether a trigger, `setOpen`, or a controlled parent closed the panel. A trigger that CSS hides at the current breakpoint, or a disabled one, cannot take focus either, so a responsive header with one trigger per breakpoint lands on the visible one.

  Open, the panel takes `--app-layout-side-panel-width` beside the card (`clamp(21rem, 24vw, 27rem)`) and the card absorbs the difference. Closed, it collapses to nothing and goes `inert`, with its children still mounted so a conversation keeps its scroll position and its in-flight reply across a close and a reopen. The change animates `flex-basis` alone over 200ms on the new `--ease-out-strong` theme token (`cubic-bezier(0.23, 1, 0.32, 1)`), the way the rail collapses: the `<aside>` is a clip box and the card is an inner column pinned at the open width, so nothing inside reflows or moves, a second click mid-flight reverses the run, `motion-reduce:` turns it into a cut, and the transition holds until one frame after hydration (`data-hydrated`) so a state the client corrects after the server render snaps instead of sliding. Below `mobileBreakpoint` (`"sm"`, `"md"`, or `"lg"`, `"lg"` by default) the panel floats over the card. Closed, it slides off the end edge and goes `invisible` the instant the slide ends (`visibility` rides the transition), so a row that `--app-layout-max-width` caps inside the frame has no panel strip beside it. One breakpoint lower it covers the card from gutter to gutter. With `"sm"` there is no lower breakpoint, so the panel covers the card from gutter to gutter as soon as it floats. The panel stamps `data-state="open" | "closed"` and `data-hydrated`.

  `extractSidePanelStateCookie`, `serializeSidePanelStateCookie`, and `SIDE_PANEL_STATE_COOKIE_NAME` (`"mantle-side-panel-state"`) persist the state to a cookie the server can read, the same pair the sidebar ships: read the cookie in the loader into `defaultOpen`, and write it from `onOpenChange`, so the server HTML carries the right state with no first-frame correction.

  `AppLayout.Workspace` now caps at `--app-layout-max-width` (`128rem`, 2048px) and centers in the frame, so an ultrawide monitor gets a centered shell instead of a card stretched across it. The cap is the width at which a 13rem rail, a `max-w-7xl` page with its padding, and an open side panel at its 27rem cap are each at full size. `AppLayout.Root` still paints `bg-base` edge to edge, and `AppLayout.Notice` still spans the full window. Set the variable to `none` on `AppLayout.Root` to let the row fill any width, and merge `className="ml-0"` on the workspace to pin the row to the start edge. The workspace is also `relative` and `min-w-0`, so a floating side panel resolves against the row and a nested row cannot push the panel off the window.

  Docs: https://mantle.ngrok.com/layouts/app-layout#side-panel

- [#1547](https://github.com/ngrok/mantle/pull/1547) [`550b9c9`](https://github.com/ngrok/mantle/commit/550b9c9f2ca44583c6521bf1776ddc6585350ae0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart resolves its theme tokens from the Root's computed style in one read. The computed value of a custom property arrives with every `var()` substituted, and the canvas parses the `oklch()` and `color-mix()` strings mantle's tokens resolve to, so one `getComputedStyle` read of the Root resolves every series and chrome color inside that Root's own cascade. A `--color-chart-N` override scoped to one Root still wins for that chart alone, as before. A bare `currentColor` resolves from the Root's computed `color`. A custom `ReferenceLine` color resolves through the same read. A hidden probe element now exists only as a fallback for a value the canvas cannot parse, such as `light-dark()` or a `currentColor` nested inside `color-mix()`, and it mounts inside the plot box (`data-slot="<kind>-plot"`), not in the Root's own child list, so a structural selector on the Root's children never counts it.

  Before, every color read appended a probe `<span>` to the Root, read its computed `color`, and removed it, and each insertion forced a style recalculation of the whole chart subtree: 17 per chart, 1,704 for a list of 100 charts, 177 ms of style time at mount on an M3 Max. A chart now costs one style read per resolution pass. One theme observer per document invalidates the colors, and it ignores a same-value attribute rewrite. A new `className` or `style` on the Root invalidates them too, so a `--color-chart-N` or `color` override that changes after the first paint repaints; an equal inline `style` object on a re-render does not.

- [#1559](https://github.com/ngrok/mantle/pull/1559) [`dd7e5de`](https://github.com/ngrok/mantle/commit/dd7e5deff06b91a3590736befd670c740aedd866) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog.Header` now stacks `Dialog.Title` and `Dialog.Description` in a column and keeps every other child, `Dialog.CloseIconButton` included, on the title's row. The header was one unwrapped flex row, so the composition the docs show put the description beside the title and the title shrank to a few characters. A long title still truncates beside the close button, and a description in `Dialog.Body` renders as before.

  The stack keys on the `data-slot` of the header's direct children. A wrapper around the title and the description owns their layout, so the `min-w-0 flex-1` wrapper workaround still works.

- [#1557](https://github.com/ngrok/mantle/pull/1557) [`5221685`](https://github.com/ngrok/mantle/commit/52216851da4fe298a40798913007311b9d242cd4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Every part now joins an incoming `data-slot` ahead of its own instead of replacing it, the contract COMPONENT_SPEC.md §3.2 states and that `Sidebar`, `Tabs`, `Select`, and `AppLayout` already kept. A `data-slot` reaches a part two ways: mantle's `Slot` forwards an `asChild` ancestor's chain, and a wrapper passes its own name as a prop. The `Slot` path already joined. The prop path replaced one name with the other, so a wrapper's surface lost the inner part's slot: `Sidebar.Trigger`'s tooltip read `sidebar-trigger-tooltip` with no `tooltip-content`, `Sandbar.SaveButton` read `sandbar-save-button` with no `button`, and `DataTable.Root` read `data-table` with no `table`.

  Each such surface now carries the chain in DOM order, ancestors first: `sidebar-trigger-tooltip tooltip-content`, `sandbar-save-button button`, `data-table table`, `alert-center-bar alert`, `icon svg-only`, and so on. Every part accepts `data-slot` in its props type through `WithDataSlot`, and each part's docs table shows the value it renders.

  A selector on `[data-slot~="button"]` now reaches a `Sandbar.SaveButton`, and `[data-slot~="sandbar-save-button"]` still matches it. An exact `[data-slot="sandbar-save-button"]` match does not, and exact matching was never the documented way to target a slot. A Tailwind variant of the form `[&_[data-slot=x]]` is an exact match too: write `[&_[data-slot~=x]]`.

- [#1546](https://github.com/ngrok/mantle/pull/1546) [`e42a878`](https://github.com/ngrok/mantle/commit/e42a878f34a353445237234209e49722c3d6fca3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the runtime dependencies to their latest patch or minor release:

  - `@ariakit/react` from 0.4.40 to 0.4.41
  - `@radix-ui/react-dialog` from 1.1.23 to 1.3.1
  - `@radix-ui/react-dropdown-menu` from 2.1.24 to 2.2.1
  - `@radix-ui/react-hover-card` from 1.1.23 to 1.2.1
  - `@radix-ui/react-popover` from 1.1.23 to 1.3.1
  - `@radix-ui/react-progress` from 1.1.16 to 1.2.1
  - `@radix-ui/react-select` from 2.3.7 to 2.4.1
  - `@radix-ui/react-slider` from 1.4.7 to 1.6.1
  - `@radix-ui/react-slot` from 1.3.3 to 1.5.0
  - `@radix-ui/react-switch` from 1.3.7 to 1.4.1
  - `@radix-ui/react-tabs` from 1.1.21 to 1.2.1
  - `@radix-ui/react-tooltip` from 1.2.16 to 1.4.1
  - `@tanstack/react-table` from 9.2.4 to 9.3.1
  - `@tanstack/react-virtual` from 3.14.13 to 3.14.18

  No API change. `TruncatedText` keeps its contract under the new Radix tooltip: the root still carries no `aria-describedby` for the tooltip, so a screen reader reads the value once. A consumer's own `aria-describedby` still lands on the root.

- [#1555](https://github.com/ngrok/mantle/pull/1555) [`5b0389b`](https://github.com/ngrok/mantle/commit/5b0389b8514b3afac16f2a192a515ffbce030d6e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar` rows now move with the rail. A `Sidebar.ItemButton`, a `Sidebar.SearchTrigger`, a `Sidebar.SwitcherTrigger`, a `Sidebar.Separator`, and `Sidebar.Body`'s trailing padding used to take their collapsed or expanded shape on the first frame of a toggle, so the current row snapped to full width while the rail was still 52px wide and then grew with it. Each now transitions its width, padding, and margin on the rail's own 200ms ease-out clock, so the row and the rail grow and shrink together, and a second toggle mid-flight reverses from where the first one got to. A collapsing row clips its label with no ellipsis, so the narrowing shows no shimmer of dots. The rail's own width transition moves from `ease-linear` to the same curve. `Sidebar.GroupLabel`'s fade moves from `ease-linear` to the same curve. That curve is a new theme token, `--ease-out-strong` (`cubic-bezier(0.23, 1, 0.32, 1)`), a strong ease-out for UI that enters, exits, or changes shape, also available as the `ease-out-strong` utility. The transitions honor `motion-reduce:` and hold until one frame after hydration, the way the rail's width transition does, and a merged `transition-none` or `duration-*` replaces them through tailwind-merge.

  A `Sidebar.ItemButton` or a `Sidebar.SwitcherTrigger` composed as a `DropdownMenu.Trigger` or a `Dialog.Trigger` inside `Sidebar.Tooltip` now keeps its open highlight. The tooltip trigger's own `data-state` replaces the menu trigger's on the row, so the highlight also keys on `aria-expanded`, which the menu trigger stamps and the tooltip trigger does not.

  `useSidebar()`'s `setOpen` and `setOpenMobile` now keep one identity across renders, the same contract `useSidePanel()`'s `setOpen` has, so either is safe in an effect dependency list beside an inline `onOpenChange` or `onOpenMobileChange`.

## 0.88.0

### Minor Changes

- [#1527](https://github.com/ngrok/mantle/pull/1527) [`6f6a27b`](https://github.com/ngrok/mantle/commit/6f6a27b9f9ed55ba7dc072db381c8c6d53beb6db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking: `Tabs.List` draws no border.** The `hideBorder` prop and the `data-hide-border` attribute are gone, and so is the side border of a vertical classic list. The new `Tabs.Separator` part draws the hairline instead. Compose it directly after `Tabs.List`:

  ```tsx
  <Tabs.Root defaultValue="account">
  	<Tabs.List>
  		<Tabs.Trigger value="account">Account</Tabs.Trigger>
  		<Tabs.Trigger value="password">Password</Tabs.Trigger>
  	</Tabs.List>
  	<Tabs.Separator />
  	<Tabs.Content value="account">…</Tabs.Content>
  	<Tabs.Content value="password">…</Tabs.Content>
  </Tabs.Root>
  ```

  Why: a horizontal list is a scroll container, and it carries negative margins and padding so the focus ring has room. A border painted on the list itself had to live inside that padding, so it stopped short of the root's edges and faded with the triggers under the scroll mask. The separator is a sibling of the list, so it spans the root's full width, never scrolls, and never fades.

  A horizontal `Tabs.List` now stretches across its own focus-ring margins instead of taking the root's width. Its triggers reach the root's right edge and line up with the separator; they stopped 8px short before.

  `Tabs.Separator` composes the mantle `Separator`. It paints the `separator` color token, follows the root's `orientation` (under the list when horizontal, beside the list when vertical), is decorative by default (`role="none"`), and accepts `semantic` and `asChild`. It stamps `data-slot="tabs-separator"`, `data-orientation`, and `data-separator`. As the root's direct child it pulls itself up by the new `--tabs-gap` CSS variable and sits flush against the list while the content keeps the gap. Inside a wrapper of your own, the offset stays off.

  `Tabs.Root` now sets `--tabs-gap` (default `1rem`) and reads it for its `gap`. Set the variable, not a `gap-*` class, to change the space between the list and the content. A `gap-*` class changes the gap alone and leaves the separator's offset at `1rem`.

  Migrate:

  - Add `<Tabs.Separator />` after every classic `Tabs.List` that relied on the default border. A pill list never drew one.
  - Delete `hideBorder` from every `Tabs.List`. A list that had `hideBorder` needs no separator.
  - Replace a `[data-hide-border]` selector with a `[data-slot~="tabs-separator"]` selector, or with its absence.
  - On a `Tabs.Root` that holds a `Tabs.Separator` as a direct child, replace a `gap-*` class with `[--tabs-gap:…]`.

  Migration guide: https://mantle.ngrok.com/migrations/0008-tabs-separator-migration

  API reference: https://mantle.ngrok.com/components/navigation/tabs#tabsseparator

### Patch Changes

- [#1538](https://github.com/ngrok/mantle/pull/1538) [`1720c3c`](https://github.com/ngrok/mantle/commit/1720c3c180744be019a472710820480781bcf22a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DescriptionList.Root` sizes its value column `minmax(0, 1fr)` instead of `1fr`. A bare `1fr` track has an `auto` minimum that resolves to the value's min-content width, so a long single-line value (a URL, an ID, a token) widened the column and the list scrolled sideways. An ellipsis never appeared, and each call site patched the column with `min-w-0` on `DescriptionList.Value`.

  The column now shrinks to the room left beside the label. A `truncate` child clips with an ellipsis, and `wrap-anywhere` or `break-all` on the value or on a child wraps it, with no `min-w-0` on `DescriptionList.Value`. Remove a `min-w-0` you set on `DescriptionList.Value` for this reason; it is now redundant.

  Content that cannot shrink and has no scroll container of its own (a wide table, a `pre`) now overflows its cell past the row stripe. `DescriptionList.Root` still scrolls to reveal it. Give that content `overflow-x-auto` to scroll it inside the row instead.

  Docs: https://mantle.ngrok.com/components/data-display/description-list#long-values

- [#1540](https://github.com/ngrok/mantle/pull/1540) [`9016164`](https://github.com/ngrok/mantle/commit/9016164c88666a139ed9a806cfeccfba4804b7a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `react-day-picker` from 10.0.1 to 10.0.2. `Calendar` picks up its fixes with no API change.

- [#1531](https://github.com/ngrok/mantle/pull/1531) [`ad96b54`](https://github.com/ngrok/mantle/commit/ad96b540359aa81c6e4e8ecb92d0d1e50680c683) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.Nav` now stamps `data-hydrated` one frame after hydration instead of in the hydration commit. A persisted-collapsed state that a controlled `open` applies after hydration (the `useLocalStorage` recipe) used to commit in the same flush as the stamp, so the collapse animated shut on page load. It now snaps into place.

  `Sidebar.Nav` and `Sidebar.GroupLabel` key their hydration gates off `data-hydrated` in CSS instead of toggling classes in JS, with one negated variant per gate: `max-{breakpoint}:not-data-hydrated:hidden` for the pre-hydration visibility gate, `not-data-hydrated:transition-none` for the panel's width transition, and `group-not-data-hydrated/sidebar-nav:transition-none` for the label's fade. The gates no longer override consumer utilities: a `className` display utility holds above `mobileBreakpoint` before hydration as well as after, and a consumer `transition-none` or `duration-*` now replaces the default transition through tailwind-merge.

  `Sidebar.Nav` also owns `data-state` and `data-hydrated`: a value passed through props no longer overrides either.

  `useIsHydratedAfterPaint` is a new hook in `@ngrok/mantle/hooks`. It returns `false` on the server, in the hydration render, and in the mount commit, then `true` from the next animation frame. Use it to gate a CSS transition that must not run on a post-hydration state correction, where `useIsHydrated` flips too early. `Sidebar.Nav` stamps `data-hydrated` from it.

- [#1527](https://github.com/ngrok/mantle/pull/1527) [`6f6a27b`](https://github.com/ngrok/mantle/commit/6f6a27b9f9ed55ba7dc072db381c8c6d53beb6db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Every `Tabs` part now joins an incoming `data-slot` chain instead of replacing it, so a part rendered through an `asChild` ancestor keeps its own slot beside the ancestor's: `data-slot="app-layout-body tabs"`. Before, the ancestor's value won and the part's slot disappeared.

  `Tabs.Badge` now accepts `ref`.

  Every `Tabs` part documents the `data-*` attributes it stamps, including the `data-orientation`, `data-state`, and `data-disabled` values Radix sets, in both the JSDoc and the API reference: https://mantle.ngrok.com/components/navigation/tabs#api-reference

## 0.87.0

### Minor Changes

- [#1526](https://github.com/ngrok/mantle/pull/1526) [`9ed4e53`](https://github.com/ngrok/mantle/commit/9ed4e53c1a083c9c4ec2e58cb6595828fc8f387e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AppLayout.Body` renders mantle's `Main` landmark by default: `<main id="main" tabIndex={-1}>` with `data-slot="app-layout-body main"`. A skip link's default target now lands on the shell's only scroll container with no extra composition, so arrows, `Space`, and `PageDown` scroll the page as soon as the jump lands. `id` and `tabIndex` are no longer props on `AppLayout.Body`, for the same reason they are not props on `Main`.

  This is a breaking change for a shell embedded in a page that already owns a `main` landmark (a docs demo, a test, a widget inside another layout). There the body now renders a second `main` with a duplicate `id`. Migrate:

  - In a shell that owns the document, replace `<AppLayout.Body asChild><Main>…</Main></AppLayout.Body>` with `<AppLayout.Body>…</AppLayout.Body>`. The old form still renders one `main`, but the inner `Main` is redundant.
  - In an embedded shell, replace `<AppLayout.Body>` with `<AppLayout.Body asChild><div>…</div></AppLayout.Body>`. The part adds its classes and `data-slot="app-layout-body"` to your element and no landmark.
  - Replace a selector that matched `[data-slot="app-layout-body"]` exactly with `[data-slot~="app-layout-body"]`, because the default body's `data-slot` now ends in `main`.

  `AppLayout.Header` gains three slots that carry the row's flex, so no call site sets `flex-1`, `min-w-0`, `shrink-0`, or `ml-auto` itself:

  - `AppLayout.HeaderStart` (`data-slot="app-layout-header-start"`) is `shrink-0`: the home of `Sidebar.Trigger`, at the row's start.
  - `AppLayout.HeaderContent` (`data-slot="app-layout-header-content"`) is `min-w-0 flex-1`: the home of the `Breadcrumb` trail. It fills the row and gives width back first, so a long trail scrolls inside it instead of pushing the actions off the card.
  - `AppLayout.HeaderActions` (`data-slot="app-layout-header-actions"`) is `ml-auto shrink-0`: the page's actions, at the row's end. It takes only the width its children need and grows to the left as actions are added.

  Each slot is a flex row with the header's own `gap-2`, accepts `asChild`, and appends its own `data-slot` after any you forward. A header composed without the slots renders as before.

  Every page in an app that renders `AppLayout` renders one `AppLayout.Header`, with `Sidebar.Trigger` in `AppLayout.HeaderStart` and the route's breadcrumb trail in `AppLayout.HeaderContent`. The App Layout docs state that requirement and show the canonical shell: the shell renders `AppLayout.Content` around its `<Outlet />`, and each route renders `AppLayout.Header` and `AppLayout.Body` itself, so an action reads the page's own state. The docs compose the three slots in the app shell, standalone, editor, and landmark examples. A shell-owned header whose actions come from React Router route handles is the documented deviation: https://mantle.ngrok.com/recipes/header-actions-from-routes

  Migration guide: https://mantle.ngrok.com/migrations/0007-app-layout-header-slots-migration

  API reference: https://mantle.ngrok.com/layouts/app-layout#applayoutbody

### Patch Changes

- [#1524](https://github.com/ngrok/mantle/pull/1524) [`4854ba3`](https://github.com/ngrok/mantle/commit/4854ba3c7afcbaea0dbb767018aacfc41d0a9edd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sheet` parts now read a private Radix dialog scope, so each one binds to the nearest `Sheet.Root` and to nothing else. A `Command.SearchTrigger`, `Command.DialogTrigger`, `Dialog.Trigger`, or `Dialog.Close` rendered inside `Sheet.Content` (a `Sidebar.Nav` below its `mobileBreakpoint`, say) now reaches the `Dialog.Root` or `Command.DialogRoot` above the sheet instead of toggling the sheet. Before this fix, a click on the search row in the mobile sidebar closed the sheet and never opened the palette.

  Two undocumented shapes now fail fast instead of controlling the wrong overlay:

  - A `Dialog.Trigger` or `Dialog.Close` inside a sheet with no `Dialog.Root` above it throws Radix's "must be used within `Dialog`". Use `Sheet.Trigger` and `Sheet.Close` to control a sheet.
  - A `Sheet.Trigger`, `Sheet.Close`, or `Sheet.CloseIconButton` inside a `Dialog.Content` with no `Sheet.Root` above it throws the same error. Use `Dialog.Close` there.

  The Sheet docs state the binding rule: https://mantle.ngrok.com/components/overlays/sheet#sheetroot

  The Command docs now put `Command.DialogRoot` above `Sidebar.Nav`, where `⌘K` outlives the mobile sheet and the search row inside the sheet still opens the palette: https://mantle.ngrok.com/components/navigation/command#in-a-sidebar

## 0.86.3

### Patch Changes

- [#1521](https://github.com/ngrok/mantle/pull/1521) [`a48d20b`](https://github.com/ngrok/mantle/commit/a48d20bbb81ed331d7021658f310658a7b947220) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox` and `MultiSelect` import ariakit from `@ariakit/react/combobox` and `@ariakit/react/store` instead of the `@ariakit/react` barrel. The barrel re-exports every ariakit component, so one `Combobox` import evaluated tabs, menus, dialogs, and the rest. Every other component that wraps a Radix or sonner primitive now imports it by name as well, so no mantle module holds a namespace import of a primitive. No public API changes.

  A production bundle does not change, because `@ariakit/react` and `@ariakit/react-components` both set `sideEffects: false` and a bundler already drops the unused chunks. A dev server evaluates the module graph on every SSR request, and a test runner that isolates each file in a fresh process evaluates it once per file. Both see the saving. The table reports a fresh Node 24 process per import with the ESM `import` condition, five rounds, and the median wall time:

  | Entry point                  | Modules before | Modules after | Import time before | Import time after |
  | ---------------------------- | -------------- | ------------- | ------------------ | ----------------- |
  | `@ngrok/mantle/combobox`     | 293            | 135           | 211 ms             | 87 ms             |
  | `@ngrok/mantle/multi-select` | 312            | 157           | 218 ms             | 96 ms             |
  | `@ngrok/mantle/dialog`       | 87             | 87            | 32 ms              | 32 ms             |
  | `@ngrok/mantle/select`       | 97             | 97            | 37 ms              | 37 ms             |
  | `@ngrok/mantle/toast`        | 34             | 34            | 16 ms              | 16 ms             |
  | `@ngrok/mantle/button`       | 28             | 28            | 17 ms              | 16 ms             |

  The Radix and sonner rows do not move, because each of those packages already ships one component per package. Those imports change for consistency only.

## 0.86.2

### Patch Changes

- [#1511](https://github.com/ngrok/mantle/pull/1511) [`e26dc3b`](https://github.com/ngrok/mantle/commit/e26dc3bf8d7fdbf66120cdde02841a7fac6249aa) Thanks [@randseay](https://github.com/randseay)! - `Table.Header` changes from `px-4` to `px-3`, so the column label aligns with the `p-3` body text in `Table.Cell`. Body cells do not move and the row height does not change. A header that sets its own horizontal padding keeps it, because a consumer `className` wins through tailwind-merge.

## 0.86.1

### Patch Changes

- [#1512](https://github.com/ngrok/mantle/pull/1512) [`0ca0fbd`](https://github.com/ngrok/mantle/commit/0ca0fbd22f05fff9c2181c5f63f24ede6756d8bc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.DialogRoot` and `Sidebar.Root` no longer throw on a `keydown` that carries no `key`.

  Both bind a `window` listener for their chord. The listener reads `event.key.toLowerCase()`. The DOM type promises a string, so the read looked safe. A browser extension or a password manager can dispatch a bare `Event("keydown")` instead of a real `KeyboardEvent`. The listener then threw `Cannot read properties of undefined (reading 'toLowerCase')` on the page. Both listeners now read the key optionally. They ignore an event that names no key.

## 0.86.0

### Minor Changes

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Content` no longer accepts `asChild`. The prop is omitted from its props type.

  The content renders the scroll buttons and the viewport around your items, so there is no single child for a slot to clone. `asChild` hands `Slot` every child, and `Slot` takes exactly one, so the prop threw `Primitive.div failed to slot onto its children` at render. The docs page has carried that warning since the part shipped. The type error now names the problem at compile time instead.

  **Migration.** A call site that passes `asChild` to `Select.Content` crashes today, so nothing working breaks. Style the part with `className` instead.

  `Select.Trigger`, `Select.Item`, `Select.Group`, `Select.Label`, and `Select.Separator` keep `asChild`.

### Patch Changes

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertCenter.Item` no longer crashes on a page a browser translation engine has translated. The item portals its `children` into a per-id host element, and a portal owns no node of its own, so React removed each of those children from the host one at a time. When a child was a bare string, Google Translate had already reparented that text node into a `<font>` wrapper, and the `removeChild` raised `NotFoundError`. React re-threw the raw `DOMException`, which tore down the React root and blanked the page. Dismissing the alert and navigating away from the route both took that path, and both are the documented way to remove an item.

  `children` now render inside a `<div data-slot="alert-center-item-label">`, which is the only node the portal puts in the host. React removes that element instead of a text node, and an element removal cannot throw. A lone string child also moves onto React's `textContent` path, which wipes the translation wrapper, so a swap between text and an element inside the item is safe too.

  The wrapper is `display: contents`, so it adds no box: `Alert.Icon` and `Alert.Content` stay direct flex items of the banner chrome and keep its `gap`. The bar's exit ghost now reads the wrapper's children rather than the host's, so an item whose children render nothing still captures no ghost. `alert-center-item-label` is public API, and the docs page lists it beside `alert-center-item-host`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `routeBreadcrumb.content` now documents what a content crumb must render: a host element at its root, never bare text. `Breadcrumb.List` renders an `<ol>`, so the crumb's outermost node is a direct child of a list. A bare string there is a text node React removes by itself, and a browser translation engine has reparented it first, so the removal throws and the page goes blank. No wrapper can fix it from mantle's side, because a `Breadcrumb.Item` wrapper would nest an `<li>` in an `<li>`.

  The JSDoc on the `content` factory and on the `Crumb` union both carry the contract, and the breadcrumbs recipe states it above every content-crumb example. The type still takes `ReactNode`; narrowing it to `ReactElement` is a breaking change and waits for the next `minor`.

- [#1508](https://github.com/ngrok/mantle/pull/1508) [`fc71cca`](https://github.com/ngrok/mantle/commit/fc71cca330e3aae43efb3773a568a59e3025ef62) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump runtime dependencies: `@ariakit/react` to 0.4.40 and `@tanstack/react-virtual` to 3.14.13.

  The `@ariakit/react` bump reaches `Combobox` and `MultiSelect`, whose items build on ariakit's `Command`. Version 0.4.40 fixes `Command` keyboard activation with Enter and Space in Vitest's default jsdom environment, so a consumer test that runs in jsdom and presses Enter or Space on an item now selects it. The fix only reaches jsdom.

  The `@tanstack/react-virtual` bump reaches `List.VirtualRoot` and `SelectableList.VirtualViewport`, which compose the virtualizer's `measureElement` onto each row as a ref callback. The virtualizer no longer calls `flushSync` from that callback, so React's development build no longer logs the `flushSync` warning when a row measures. The bump also keeps a row's key in the measurement cache, so a `getItemKey` callback that reads mutable data cannot change the identity of a measured row, and the debounced scroll-end fallback now reads the current scroll offset instead of overwriting a measurement adjustment with stale state.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AreaChart`, `BarChart`, `LineChart`, and `ScatterPlot` no longer crash their `Tooltip` and `Legend` render props on a page a browser translation engine has translated. Both host elements stay mounted for the life of the chart, so React removed a render prop's text nodes one at a time whenever the content went away: the pointer left the plot, the chart lost focus, `Escape` dismissed the readout, or keyboard stepping cleared the point cursor. Google Translate reparents each of those text nodes into a `<font>` first, and the `removeChild` threw `NotFoundError`, which tore down the React root and blanked the page. A readout that returned a fragment of bare text, such as `<>{hover.xValue}: {value}</>`, hit it on the first mouse-out.

  A `children` readout now renders inside a `<div data-slot="area-chart-tooltip-label">`, and a `children` legend inside `<div data-slot="area-chart-legend-label">`. The other three charts spell them `bar-chart-`, `line-chart-`, and `scatter-plot-`. React removes that element instead of the text nodes, and an element removal cannot throw. Each div is `display: contents`, so it adds no box: your content stays a direct layout child of the tooltip or the legend, and a `className` you pass to either part keeps laying it out. The default readout and the default legend are unchanged and render no such div.

  The eight slots are public API. The JSDoc and the docs-page API reference for each part list them.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `@example` on `useCommandDialog` no longer teaches a shape that crashes a translated page. It rendered `Search everything for “{query}”` as three children of a `Command.Item`, and `Command.DialogRoot` resets the query on every open, so React removed the middle text node between two literal siblings. A browser translation engine reparents that node first, so the removal threw `NotFoundError` and blanked the page. The example is one template literal now, which makes the interpolation a lone child React writes through `textContent`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DataTable.ActionCell` and `DataTable.ActionHeader` now render `children` inside a label span: `data-table-action-cell-label` and `data-table-action-header-label`. Both cells hold a sticky-column indicator beside `children`, so a bare text child was never a lone child. On a page a browser translation engine had translated, the removal React runs when the content changes shape or goes away raised `NotFoundError` and blanked the page. A placeholder cell that gains an action button, and an `ActionHeader` whose `children` fall back to the built-in `sr-only` label, both took that path.

  Moving the indicator after `children` cured its own mount and nothing else, so the 2026-08-04 guarantee for `ActionHeader` was narrower than the docs stated. The label span covers the removal and the type swap the move never reached.

  Both spans are `display: contents`, so no layout moves. The two slots are public API, and the docs page lists each beside its cell.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DropdownMenu.SubTrigger`, `DropdownMenu.CheckboxItem`, and `DropdownMenu.RadioItem` now render `children` inside a label span: `dropdown-menu-sub-trigger-label`, `dropdown-menu-checkbox-item-label`, and `dropdown-menu-radio-item-label`. Each part renders a caret or a check indicator that never unmounts, so a bare text label was never a lone child. On a page a browser translation engine had translated, the removal React runs when the label changes shape or goes away raised `NotFoundError` and blanked the page. Each span stays mounted, so a lone string label takes React's `textContent` path, which wipes the translation wrapper instead of removing a node the item no longer owns. Each span is `display: contents`, so an icon and its label stay flex items of the item and keep its `gap`.

  **Migration.** An icon you pass as a child of one of these three parts is now a grandchild, so a `[&>svg]` class on the item no longer reaches it. Each part's own default moved with it, to `[&>[data-slot=<part>-label]>svg]:size-5`. Change a `[&>svg]:…` override of your own to the matching `[&>[data-slot=<part>-label]>svg]:…`. That form shares the default's variant prefix, so tailwind-merge drops the default instead of shipping both. A `[&_svg]:…` class, or a class on the icon itself, is not enough: it also loses on specificity to the item's extra attribute selector. `DropdownMenu.Item` renders no sibling and no wrapper, so its `[&>svg]` default is unchanged.

  The three slots are public API, and the docs page lists each beside its part.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect.Item` now renders `children` inside a `<div data-slot="multi-select-item-label">`. The selected-state check is a permanent element sibling, so a bare text label was never a lone child: on a page a browser translation engine had translated, the removal React runs when the label changes shape or goes away raised `NotFoundError` and blanked the page. The wrapper stays mounted, so a lone string label takes React's `textContent` path, which wipes the translation wrapper instead of removing a node the option no longer owns.

  The wrapper is a `<div>` because a custom option layout is often a `MediaObject`, whose root is a `<div>` that a `<span>` may not contain. It is `display: contents`, so a child of your own stays a flex item of the option and any `flex-1` on it still resolves.

  `multi-select-item-label` is public API, and the docs page lists it beside `multi-select-item`.

- [#1509](https://github.com/ngrok/mantle/pull/1509) [`171c72d`](https://github.com/ngrok/mantle/commit/171c72d278d0327ffb11172fa163e07ca175a183) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `asChild` now works on `DropdownMenu.SubTrigger`, `DropdownMenu.CheckboxItem`, `DropdownMenu.RadioItem`, `Select.Trigger`, `Select.Item`, and `MultiSelect.Item`.

  Each of the six renders a second element beside your children: a submenu caret, or a check indicator. The prop threw at render on every one of them, because the slot received two children and takes exactly one. Each part now clones your single child as its element and moves the label span and that second element inside it. Your child keeps its own props, and the part's class names, data attributes, and `ref` merge onto it.

  ```tsx
  <DropdownMenu.RadioItem value="small" asChild>
  	<Link to="?size=small">Small</Link>
  </DropdownMenu.RadioItem>
  ```

  The label wrapper each part carries for translated pages rides along, so a bare string inside your child stays safe on both paths.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Trigger` now renders `children` inside a `<span data-slot="select-trigger-label">`. The caret is a permanent element sibling, so a bare text child was never a lone child: on a page a browser translation engine had translated, the removal React runs when that child changes shape or goes away raised `NotFoundError` and blanked the page. A trigger that renders `selected ? <span>{selected.label}</span> : "Select"` took that path on the first pick. The span stays mounted, so a lone string child takes React's `textContent` path, which wipes the translation wrapper instead of removing a node the trigger no longer owns.

  The span is `display: contents`, so `Select.Value` stays a flex item of the trigger and keeps its `gap`.

  **Migration.** `Select.Value` is now a grandchild of the trigger, so a `[&>span]` class on the trigger reaches the wrapper instead. The part's own defaults moved with it, from `[&>span]:line-clamp-1 [&>span]:text-left` to `[&>[data-slot=select-trigger-label]>span]:line-clamp-1` and `[&>[data-slot=select-trigger-label]>span]:text-left`. Change a `[&>span]:…` override of your own to the matching `[&>[data-slot=select-trigger-label]>span]:…`. That form shares the default's variant prefix, so tailwind-merge drops the default instead of shipping both. An unchanged `[&>span]:line-clamp-none` now lands on the wrapper: `line-clamp` sets `display`, which gives the wrapper a box and takes `Select.Value` out of the trigger's flex row.

  `select-trigger-label` is public API, and the docs page lists it beside `select-trigger`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SelectableList.Empty` no longer crashes on a page a browser translation engine has translated. The part is a `role="status"` live region that stays mounted, so React removes the message from inside it when the filter matches options again. A message built from more than one node, such as `No results for <strong>{query}</strong>.`, puts real text nodes there. Google Translate reparents each one first, and the `removeChild` threw `NotFoundError`, which tore down the React root and blanked the page. One keystroke in each direction was enough to hit it.

  The message now renders inside a `<span data-slot="selectable-list-empty-label">`. React removes that element instead of the text nodes, and an element removal cannot throw. The span is `display: contents`, so it adds no box: the message stays a direct child of the centered region, and the layout is unchanged. A message that is a lone string also takes React's `textContent` path now, which wipes the translation wrapper instead of fighting it.

  The new slot is public API. The JSDoc and the docs-page API reference list it beside `selectable-list-empty`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SelectableList.SelectAll` now renders `children` inside a `<span data-slot="selectable-list-select-all-label">`. The checkbox is a permanent element sibling, so a bare text label was never a lone child: on a page a browser translation engine had translated, the removal React runs when a count-aware label swaps to an element raised `NotFoundError` and blanked the page.

  The span is `display: contents`, so the checkbox and the label stay flex items of the header and keep its `gap`.

  `selectable-list-select-all-label` is public API, and the docs page lists it beside `selectable-list-select-all`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.Trigger`, `Sidebar.Tooltip`, and `Sidebar.SearchTrigger` no longer crash on a page a browser translation engine has translated. Both defects were the same shape: a `shortcut` crossing `null` changed the rendered node type, so React deleted the whole child list instead of appending. The translated label was reparented by then, and that removal raised `NotFoundError`, which tore down the React root and blanked the page.

  The shared tooltip body always renders its `<span data-slot="sidebar-tooltip-row">` now, and only the chord chips are conditional, so a `shortcut` that resolves after the first paint appends beside an element. `Sidebar.SearchTrigger` branches on `asChild` rather than on `shortcut`, and its `<span data-slot="sidebar-search-trigger-shortcut">` is always mounted on the default `button` path. That span is `display: none` while it is empty, so a row with no chord keeps its layout and its flex `gap` exactly as before. Under `asChild` the span is absent, which keeps `Slot` at exactly one child.

  Each part also wraps the content a consumer passes, because a mounted chord span leaves a bare text label with a sibling and crashes the consumer's own label swap. The tooltip body wraps `label` in a `<span data-slot="sidebar-tooltip-label">`, and `Sidebar.SearchTrigger` wraps `children` in a `<span data-slot="sidebar-search-trigger-label">` on the default `button` path. Both are `display: contents`, so neither adds a box. The chord chips carry `sidebar-tooltip-shortcut` and `sidebar-search-trigger-shortcut`. All five slots are public API, and the docs page lists each beside its part.

  **Migration.** The leading icon in a `Sidebar.SearchTrigger` is now a grandchild on the default `button` path, so the part's own `[&>svg:first-child]` utilities gained a `[&>[data-slot=sidebar-search-trigger-label]>svg:first-child]` twin. Both forms ship, so a direct leading icon on the `asChild` path keeps its size and its colors exactly as before. Add the matching slot-scoped form to a `[&>svg]:…` override of your own, or it stops reaching the icon on the `button` path.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs.Trigger` now renders `children` inside a `<span data-slot="tabs-trigger-label">`, on the plain path and the `asChild` path alike. The active-tab decoration is a permanent element sibling, so a bare text label was never a lone child: on a page a browser translation engine had translated, the removal React runs when the label changes shape or goes away raised `NotFoundError` and blanked the page. The span stays mounted, so a lone string label takes React's `textContent` path, which wipes the translation wrapper instead of removing a node the trigger no longer owns. The span is `display: contents`, so the icon, the label, and `Tabs.Badge` stay flex items of the trigger and keep its `gap`.

  **Migration.** An icon you pass as a child of a trigger is now a grandchild, so a `[&>svg]` class on the trigger no longer reaches it. The part's own default moved with it, from `[&>svg]:size-5` to `[&>[data-slot=tabs-trigger-label]>svg]:size-5`. Change a `[&>svg]:…` override of your own to the matching `[&>[data-slot=tabs-trigger-label]>svg]:…`. That form shares the default's variant prefix, so tailwind-merge drops the default instead of shipping both. A `[&_svg]:…` class, or a class on the icon itself, is not enough: it also loses on specificity to the trigger's extra attribute selector. An unchanged `[&>svg]:…` override now matches nothing, and the default survives beside it.

  `tabs-trigger-label` is public API, and the docs page lists it beside `tabs-trigger`.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Toast.Root` now renders `children` inside a `<div data-slot="toast-label">`. The intent accent bar is a permanent element sibling, so a bare text child was never a lone child: on a page a browser translation engine had translated, the removal React runs when the content changes shape or goes away raised `NotFoundError` and blanked the page. A toast that `makeToast` updates in place under a repeated id took that path.

  The wrapper is a `<div>` because `Toast.Message` renders a `<p>`, which a `<span>` may not contain. It is `display: contents`, so the icon, the message, and an action stay flex items of the root and `Toast.Message`'s `flex-1` still resolves.

  `toast-label` is public API, and the docs page lists it beside `toast`. It wraps everything you pass the root, not only the message text.

- [#1505](https://github.com/ngrok/mantle/pull/1505) [`748773c`](https://github.com/ngrok/mantle/commit/748773c0269f26c893d9e6b54aeac8e434c4306e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tooltip.Content` now renders `children` inside a `<div data-slot="tooltip-label">`. The arrow is a permanent element sibling, so a bare text body was never a lone child of the surface: React held a real text node for it, and on a page a browser translation engine had translated, the removal React runs when the body changes shape or goes away raised `NotFoundError` and blanked the page. The wrapper stays mounted, so a lone string body takes React's `textContent` path, which wipes the translation wrapper instead of removing a node the surface no longer owns.

  The wrapper is a `<div>` because a tooltip body is often a `<p>`, which a `<span>` may not contain. It is `display: contents`, so it adds no box and every child of your body stays a layout child of the surface.

  `tooltip-label` is public API, and the docs page lists it beside `tooltip-content`. `TooltipProvider` no longer stamps `data-slot="tooltip-provider"`: the Radix provider renders no DOM, so that attribute named an element that never existed.

## 0.85.2

### Patch Changes

- [#1501](https://github.com/ngrok/mantle/pull/1501) [`b4f2d00`](https://github.com/ngrok/mantle/commit/b4f2d006e871a6e5f190b62f45e90a5d32e2a7ad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Every `Select` part now joins a `data-slot` you pass ahead of its own slot instead of replacing it, so `<Select.Trigger data-slot="app-trigger">` renders `data-slot="app-trigger select-trigger"` and both hooks keep working.

  The docs page and the JSDoc now list the data attributes each part stamps: `data-state`, `data-placeholder`, `data-disabled`, and `data-validation` on `Select.Trigger`; `data-state`, `data-side`, and `data-align` on `Select.Content`; and `data-state`, `data-highlighted`, and `data-disabled` on `Select.Item`. Every `Select.Root` prop carries a description.

  `Select.Content` no longer animates when the user prefers reduced motion.

- [#1501](https://github.com/ngrok/mantle/pull/1501) [`b4f2d00`](https://github.com/ngrok/mantle/commit/b4f2d006e871a6e5f190b62f45e90a5d32e2a7ad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select` no longer crashes on a page a browser translation engine has translated. Radix portals the selected item's text into `Select.Value` and keys the placeholder, so React removed a bare text node from the trigger whenever the value changed, the placeholder gave way to a first value, or the select unmounted on navigation. Google Translate reparents that text node first, and the `removeChild` threw `NotFoundError`, which tore down the React root and blanked the page.

  `Select.Item` now renders `children` inside a `<span data-slot="select-item-label">`. `Select.Value` renders `placeholder` inside a `<span data-slot="select-placeholder">` and your own `children` inside a `<span data-slot="select-value-label">`. React removes those elements instead of a text node, and an element removal cannot throw. Each span is `display: contents`, so it adds no box: your own item or value content stays the direct layout child of the value node, and a trigger override such as `[&>span]:flex-1` keeps working. A lone string child on `Select.Value` also takes React's `textContent` path now, which wipes the translation wrapper, so a swap between text and an element there is safe too.

  `Select.Value` also carries `data-slot="select-value"`. All four slots are public API, and the data-attribute tables on the docs page list them. You no longer need to wrap item labels in your own `<span>`.

  `translate="no"` on a `Select.Item` now also rides on the label span, so the copy the trigger shows stays untranslated. Set it on an item whose label is an ID, a path, a filename, or a key.

## 0.85.1

### Patch Changes

- [#1447](https://github.com/ngrok/mantle/pull/1447) [`886cb87`](https://github.com/ngrok/mantle/commit/886cb8798820827ee53cfa94842cb92cc4d1eb17) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Ship React Compiler output in the published package. Components and hooks come precompiled with automatic memoization, so consumers get the render-performance win without running the compiler themselves. React 19, which the package already requires, carries the `react/compiler-runtime` import the compiled code uses. The build runs the compiler through `oxc-transform-react`, the Rust port of the React Compiler.

  `DataTable` compiles too. TanStack Table v9 keeps its `row`, `column`, and `header` objects stable, so the parts that read state through them (`Header`, `Row`, `HeaderSortButton`, `RowExpandButton`, `ExpandedRow`) now read it inside a TanStack `Subscribe` boundary, as TanStack's React Compiler guide describes. Each boundary also re-runs when `useTable` receives new options. `DataTable.Row` subscribes to the whole table state, so a column's `cell` renderer can keep reading `row.getIsSelected()` and similar methods, and can keep closing over your component's values. `List.VirtualRoot` reads `useVirtualizer` through an opted-out hook and compiles otherwise.

  Treat props as immutable. A compiled component memoizes on prop identity, so an object or array mutated in place after you passed it does not re-render the component. This was already the React contract; the compiler now relies on it.

  Measured in headless Chromium against a tree of 12 cards with an 8-row table each (288 leaf elements), median time per update, production React:

  | Scenario                                                 | Uncompiled mantle | Compiled mantle |
  | -------------------------------------------------------- | ----------------: | --------------: |
  | Parent re-render, mantle props unchanged, app uncompiled |            1.0 ms |          0.8 ms |
  | Parent re-render, mantle props unchanged, app compiled   |            1.0 ms |         <0.1 ms |
  | One leaf label changes                                   |            1.0 ms |          0.8 ms |
  | Mount, app uncompiled                                    |            2.9 ms |          3.2 ms |
  | Mount, app compiled                                      |            2.1 ms |          2.1 ms |

## 0.85.0

### Minor Changes

- [#1492](https://github.com/ngrok/mantle/pull/1492) [`82d2c3b`](https://github.com/ngrok/mantle/commit/82d2c3ba4a0e6d1f719ab561e666f3765df9b07f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Move `DataTable` to TanStack Table v9 (`@tanstack/react-table` 9.2.4). v9 stores table state in TanStack
  Store atoms, registers features per table so unused ones tree-shake away, and works with the React Compiler.
  `@ngrok/mantle/data-table` still re-exports everything from `@tanstack/react-table`, so no app needs a direct
  dependency on it. Follow the migration guide:
  https://mantle.ngrok.com/migrations/data-table-tanstack-v9-migration

  **Breaking: the table instance you build changes.** Every `DataTable` part keeps its name and props, but the
  TanStack calls around it move to the v9 API:

  ```tsx
  // before
  import {
  	DataTable,
  	createColumnHelper,
  	getCoreRowModel,
  	getSortedRowModel,
  	useReactTable,
  } from "@ngrok/mantle/data-table";

  const columnHelper = createColumnHelper<Payment>();
  const columns = [columnHelper.accessor("email", {/* … */})];
  const table = useReactTable({
  	data,
  	columns,
  	getCoreRowModel: getCoreRowModel(),
  	getSortedRowModel: getSortedRowModel(),
  });
  const sorting = table.getState().sorting;

  // after
  import {
  	DataTable,
  	createColumnHelper,
  	createSortedRowModel,
  	rowSortingFeature,
  	sortFn_alphanumeric,
  	sortFn_datetime,
  	sortFn_text,
  	tableFeatures,
  	useTable,
  } from "@ngrok/mantle/data-table";

  const features = tableFeatures({
  	rowSortingFeature,
  	sortedRowModel: createSortedRowModel(),
  	sortFns: {
  		alphanumeric: sortFn_alphanumeric,
  		datetime: sortFn_datetime,
  		text: sortFn_text,
  	},
  });
  const columnHelper = createColumnHelper<typeof features, Payment>();
  const columns = columnHelper.columns([columnHelper.accessor("email", {/* … */})]);
  const table = useTable({ features, data, columns });
  const sorting = table.state.sorting;
  ```

  - `useReactTable` is now `useTable`, and its options require `features` from `tableFeatures({ … })`.
  - The `get*RowModel()` options are gone. The core row model is automatic. Register the rest as feature and
    slot pairs: `rowSortingFeature` + `sortedRowModel: createSortedRowModel()`, `columnFilteringFeature` (+
    `globalFilteringFeature`) + `filteredRowModel: createFilteredRowModel()`, `rowPaginationFeature` +
    `paginatedRowModel: createPaginatedRowModel()`, `rowExpandingFeature` + `expandedRowModel:
    createExpandedRowModel()`, `columnGroupingFeature` + `groupedRowModel: createGroupedRowModel()`,
    `rowSelectionFeature`, `columnVisibilityFeature`.
  - `createColumnHelper<TData>()` is now `createColumnHelper<typeof features, TData>()`, and the column array
    must go through `columnHelper.columns([ … ])`. A bare array no longer typechecks against the `columns`
    option.
  - `table.getState()` is now the `table.state` property.
  - `sortingFn` is now `sortFn`, and a string name resolves only against the `sortFns` slot. Register
    `sortFn_alphanumeric`, `sortFn_datetime`, and `sortFn_text` there to keep v8 auto-sort behavior; without a
    slot, auto-sort falls back to `sortFn_basic`. The exported `sortFns` and `filterFns` registries are deprecated in
    v9, so import the functions you use.
  - A column's `filterFn: "auto"` default and every string name resolve only against the `filterFns` slot. A grouped
    total with `aggregationFn: "auto"` or a string name resolves only against `aggregationFns`, and it needs
    `rowAggregationFeature` registered. A function value bypasses both slots. Register
    `includesString: filterFn_includesString` to keep v8 column filtering on string columns, and `sum: aggregationFn_sum`
    to keep v8 totals on group rows. Without them, a column filter returns every row and a group row's `getValue()` is
    `undefined`; only a development build warns.
  - The instance types gain a leading `TFeatures` parameter: `Column<typeof features, TData, TValue>`,
    `Row<typeof features, TData>`, `Table<typeof features, TData>`, `ColumnDef`, `HeaderContext`, `CellContext`, and
    `TableOptions`. State types such as `SortingState` and `ExpandedState` are unchanged.

  **What the mantle parts now require.** `DataTable.HeaderSortButton` accepts a `column` only from a table that
  registers `rowSortingFeature`, and `DataTable.RowExpandButton` accepts a `row` only from a table that registers
  `rowExpandingFeature`. Both are compile-time errors on that prop. `DataTable.Row`,
  `DataTable.EmptyRow`, and `DataTable.ExpandedRow` work with or without `columnVisibilityFeature`: with it they
  respect hidden columns, without it they render every column. `DataTable.Header` sets `aria-sort` only when the
  table can sort.

  **Not supported.** mantle does not re-export the deprecated `@tanstack/react-table/legacy` shim
  (`useLegacyTable`, `legacyCreateColumnHelper`, the `get*RowModel` stubs). Move each table to `useTable`
  instead.

  **Performance.** Measured against `main` (v8) with a 6-column sortable table built from the `DataTable` parts, in
  headless Chromium on production React 19.2.8, medians of 3 rounds:

  | Rows   | Mount                  | Parent re-render, same props | Sort toggle            | New `data` array, same length | Retained heap after mount |
  | ------ | ---------------------- | ---------------------------- | ---------------------- | ----------------------------- | ------------------------- |
  | 1,000  | 33.6 → 31.1 ms (−7%)   | 8.2 → 7.4 ms (−10%)          | 14.5 → 11.7 ms (−19%)  | 14.3 → 11.9 ms (−17%)         | 9.8 → 7.4 MiB (−24%)      |
  | 10,000 | 378.6 → 344.1 ms (−9%) | 78.4 → 73.6 ms (−6%)         | 263.5 → 238.9 ms (−9%) | 143.3 → 121.4 ms (−15%)       | 105.8 → 82.0 MiB (−23%)   |

  A consumer bundle that registers only `rowSortingFeature` is 0.8 kB gzip smaller than its v8 equivalent
  (35.4 → 34.6 kB). A bundle that registers every stock feature is 5.5 kB larger (36.8 → 42.3 kB), because v9
  features carry code that v8 shipped inside core. Register only the features a table uses.

### Patch Changes

- [#1493](https://github.com/ngrok/mantle/pull/1493) [`4ae38d3`](https://github.com/ngrok/mantle/commit/4ae38d342e4e0a2088e5ce6a6f49ad70a9f8a4fd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Root` no longer forces a layout inside React's commit. Its overflow observer used to read `scrollWidth`
  in a layout effect on mount, which laid out the whole table before React could finish the commit. The first
  read now runs in the `ResizeObserver` callback, after the browser's own layout, and a `flushSync` there keeps
  `data-x-overflow`, `data-x-scroll-end`, and `data-sticky-active` on the first painted frame. On a 1,000-row
  `DataTable` the mount commit drops from about 31 ms to 14 ms, and from about 344 ms to 142 ms at 10,000 rows.
  Time to first paint is unchanged, because the browser lays out the table either way.

## 0.84.3

### Patch Changes

- [#1489](https://github.com/ngrok/mantle/pull/1489) [`af79e2e`](https://github.com/ngrok/mantle/commit/af79e2e7259100bc46e3c4b2ab824b49dd242518) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PasswordInput` now animates its eye icon on every visibility change, including a change to `showValue` from another control. Before this change, only a click on the built-in toggle animated the icon, so a page that reveals several fields from one control swapped the icons with no motion. The icon no longer animates when a controlled consumer ignores the toggle, because the icon did not change. Reduced motion still turns the animation off. The docs page shows a controlled example under [Visibility state](https://mantle.ngrok.com/components/forms/password-input#visibility-state).

- [#1489](https://github.com/ngrok/mantle/pull/1489) [`af79e2e`](https://github.com/ngrok/mantle/commit/af79e2e7259100bc46e3c4b2ab824b49dd242518) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PasswordInput` now documents every data attribute it stamps, in its JSDoc and on its docs page: `data-slot="input-capture"` on the `<input>`, and `data-disabled` and `data-validation` on the chrome, beside the two `data-slot` values it already listed. `PasswordInputProps` gained a JSDoc summary. See the [PasswordInput API](https://mantle.ngrok.com/components/forms/password-input#passwordinput).

## 0.84.2

### Patch Changes

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Accordion` collapsed content now leaves the accessibility tree and the tab order in every browser, as the docs state. In browsers that support `hidden="until-found"`, nothing changes: the content carries that attribute and find-in-page can still reveal it. In other browsers, and in the server HTML, the collapsed `Accordion.Content` now carries `inert`. Before this change those browsers kept the collapsed content, and any buttons or links inside it, focusable and readable while it was clipped to zero height.

  `Accordion.Trigger` now carries `aria-controls`, and `Accordion.Content` carries the matching `id`, as the WAI-ARIA disclosure pattern requires. `Accordion.Item` generates the id so the pair matches in the server HTML, and `id` is no longer a prop on `Accordion.Content`.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertDialog.Content` now carries `role="alertdialog"`, and a pointer interaction outside the content no longer closes the dialog. The docs already promised that the user must acknowledge an alert dialog; before this change the content had `role="dialog"` and a click on the backdrop dismissed it. Escape, `AlertDialog.Cancel`, and `AlertDialog.Close` still close it. Your `onInteractOutside` handler still runs; the content calls `event.preventDefault()` after it.

  The `AlertDialog.Icon` JSDoc and docs now describe its real props (`svg` on an `<svg>` element, no `asChild`), and every namespace member's JSDoc summary matches its part.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Anchor` renders `rel="noopener noreferrer"` when `target="_blank"` and `rel` is omitted. The JSDoc and docs page promised this default; the code never set it. A `rel` you pass is used as-is. The `icon` prop is now decorative by default (`aria-hidden` unless the SVG carries a name, a role, or an explicit `aria-hidden`), as the docs already said, and the docs API table gains the `rel` row.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make a disabled or loading `Button` and `IconButton` inert under `asChild`. The native `disabled` attribute does nothing on an `<a>`, so before this change a disabled `asChild` link announced `aria-disabled="true"` but stayed in the tab order and still navigated on click. The child now gets no `disabled` attribute; it gets `aria-disabled="true"`, `tabIndex={-1}`, and a click on it is cancelled before its own handler or a router runs. The cancel replaces the child's own `onClickCapture` while disabled, because Radix runs a child handler before a slot handler. The dimmed styling applies through `aria-disabled` as well as `disabled`. Pointer events stay on, so a `Tooltip` that explains why the button is disabled still opens on hover.

  `disabled` and `isLoading` now always win: `aria-disabled={false}` can no longer re-enable a button the caller disabled.

  The JSDoc and the docs pages now list every data attribute both buttons emit (`data-appearance`, `data-intent`, `data-size`, `data-loading`, `data-disabled`, and `data-icon-button`), name `isLoading` where they once named a `state` prop that never existed, and document `ButtonGroup`.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Calendar` now merges `className` with `classNames.root` instead of letting a `classNames.root` replace it. Its JSDoc documents the `data-slot="calendar"` hook and states that it is a month grid with no text entry.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Align the `Card` namespace JSDoc with each part's declaration, so `Card.Root`, `Card.Body`, `Card.Header`, and `Card.Title` show one summary in every editor surface.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Close accessibility and documentation gaps shared by `BarChart`, `LineChart`, `AreaChart`, and `ScatterPlot`.

  - The sr-only keyboard instructions now name every key the chart handles: Left and Right, Page Up and Page Down, Home and End, Enter or Space, and Escape. They named only Left, Right, Home, End, and Enter before.
  - A `decorative` chart is now `inert`, so a composed `CopyButton` inside the hidden backdrop is no longer a tab stop.
  - `CopyButton` announces "Copied" through an always-mounted `role="status"` element after a copy. The icon swap was the only feedback before. A second copy inside the two-second reset window is announced again.
  - The sr-only data table caption now reads the text of the `aria-labelledby` element, so a chart named by a heading gets a distinct caption instead of "Chart data".
  - `BarChart.Grid`, `BarChart.XAxis`, `BarChart.YAxis`, and `BarChart.ReferenceLine` JSDoc now state the horizontal-orientation behavior, and the `Grid` default reads "perpendicular to the bars".

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Checkbox` sets `aria-readonly="true"` when `readOnly` is set. The native `readonly` attribute is inert on a checkbox, so mantle blocks the toggle with a click guard; assistive technology now hears the state instead of a toggle that fails in silence.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Choice.Description` no longer takes `id`. `Choice.Root` owns that id and points the control's `aria-describedby` at it; a consumer `id` replaced it and left the reference dangling. The id is now stamped after the props spread, so a wider props object cannot override it either.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Close accessibility gaps in `CodeBlock`.

  - The `<pre>` no longer carries `aria-expanded`, which is not valid on a `<pre>`. It now carries `data-state="collapsed" | "expanded"` while a `CodeBlock.ExpanderButton` is composed, and the collapsed max height reads that attribute. `CodeBlock.ExpanderButton` keeps its own `aria-expanded` and `aria-controls`. If you styled the collapsed state with the `aria-collapsed:` variant on the `<pre>`, use `data-[state=collapsed]:` instead.
  - Line numbers are `aria-hidden`, so a screen reader reads the code, not "1 const x".
  - `CodeBlock.CopyButton` announces "Copied" through an always-mounted `role="status"` element after a copy. A second copy inside the two-second reset window is announced again.
  - `CodeBlock.ExpanderButton` no longer types `asChild`. The prop threw at runtime, because the button renders its own label and caret.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Combobox.Group`, `Combobox.GroupLabel`, and `Combobox.ItemValue` summaries in the built types now carry the same wrapping and `aria-labelledby` guidance as the docs page.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.Shortcut` now locks `translate="no"`, like `Kbd`, so a browser translator never renames a shortcut key. `MetaKey` hides its glyph from assistive technology, so a screen reader reads its label ("Command" or "Control") once. The `translate` prop is removed from its type. The search icon in `Command.Input` is hidden from assistive technology, and the `Command.SearchTrigger`, `Command.DialogRoot`, and `Command.DialogContent` summaries in the built types now match their docs: `SearchTrigger` renders no DOM of its own.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix the `DataTable` header accessibility contract.

  - `DataTable.Header` takes an optional `column`. When the column is sorted, the cell carries `aria-sort="ascending"` or `"descending"`. Pass the same `column` you pass `DataTable.HeaderSortButton`.
  - `DataTable.HeaderSortButton` keeps the column label as its accessible name. It no longer prepends a screen-reader-only "Column sorted in … order" sentence, so the name does not change on every click and a label query matches the column name alone. The sort state lives in `aria-sort` on the header cell and `data-sort-direction` on the button.
  - A column that cannot sort (`disableSorting`, or `enableSorting: false` on the column) renders its label as plain text. It was a focusable button whose click did nothing.
  - `DataTable.ActionHeader` renders a screen-reader-only "Actions" label when you pass no children, so the action column has a name.
  - `DataTable.EmptyRow` spans the visible leaf columns, not every registered column, so a hidden column no longer stretches the empty state past the table.
  - `data-expanded` on `DataTable.Row` is now documented.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DescriptionList` exports `DescriptionListItemProps`, `DescriptionListLabelProps`, and `DescriptionListValueProps` alongside `DescriptionListProps`. A `data-slot` passed to `DescriptionList.Root` now joins in front of `"description-list"` instead of replacing it, and every part documents its `data-slot`. The part summaries in the built types now match their declarations.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog.Description` JSDoc: the namespace copy now states that the part renders a `div` and takes `asChild`, the same as the part declaration.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DropdownMenu.Shortcut` locks `translate="no"`, so a browser translation engine cannot rename a shortcut key; the prop is omitted from its type. The `DropdownMenu.SubTrigger` JSDoc and docs now say it opens on hover, ArrowRight, or Enter, not on focus.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Empty.Title` is typed as `ComponentProps<"h3">`, so it accepts `ref` as the docs state. The docs now give `Empty.Icon`'s real size (`size-10`) and say the icon is decorative by default.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `HoverCard` JSDoc: the `Content` and `Portal` namespace summaries now match their parts, including that content mounts into the nearest layer container when `container` is omitted.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Icon` and `SvgOnly` are decorative by default. They now render `aria-hidden="true"` unless the props or the svg element carry a name (`aria-label`, `aria-labelledby`, a `<title>` child, or Phosphor's `alt`), a `role`, or an explicit `aria-hidden`. A bare Phosphor icon sets none of these, so before this change every icon that sat next to a text label inside an `<a>`, a `<span>`, or a `<div>` was an unnamed graphic to a screen reader. Every mantle part that renders a decorative icon through these primitives (`Anchor`, `Badge`, `Button` with `asChild`, `Alert.Icon`, `AlertDialog.Icon`, `Empty.Icon`, `Toast.Icon`, and the menu carets and checks) inherits the fix.

  When an icon is the only thing that conveys its meaning, pass `role="img"` and `aria-label` and it stays exposed.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the unused `color` mode from `InlineIconProps`. No icon implemented the `"auto"` branded fill it described, and every consumer omitted the prop; the ngrok marks fill with `currentColor`, so the `color` CSS property sets the fill. `Omit<InlineIconProps, "color">` still compiles.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Input` no longer stamps `data-disabled="false"` when it receives `aria-disabled="false"`. The `data-disabled:` variant matches attribute presence, so the stray value dimmed an enabled control.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Kbd` docs and JSDoc no longer recommend `aria-label` on the `<Kbd>`. The `<kbd>` element has the `generic` role, which prohibits naming, so a screen reader does not read that label reliably and audit tools flag it. Every example now names a symbol key with a visually hidden label inside the `<Kbd>` and marks the glyph `aria-hidden`.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Label` stamps `data-disabled` instead of `aria-disabled` for its disabled style. A `<label>` has no role that supports `aria-disabled`, so the attribute conveyed nothing to assistive technology. Style the disabled state with `data-disabled:`; the old `aria-disabled:` hook no longer matches.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `List.Root`, `List.VirtualRoot`, and `List.Item` summaries in the built types now match their declarations, and the props docs name `isItemDisabled` among the grid-only knobs that `List` omits.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Main` no longer accepts `id` or `tabIndex`. It always stamps `id="main"` and `tabIndex={-1}`, because `SkipToMainLink` targets `#main` and focuses it, and a value passed through props was silently discarded before this change.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MediaObject.Root`, `MediaObject.Media`, and `MediaObject.Content` now forward every `<div>` prop. Before this change they kept only `className`, `style`, `children`, and `ref`, so an `id`, an `aria-*` attribute, a `data-*` attribute, or an `onClick` was dropped in silence while the docs said "All props from div". A `data-slot` chain from an `asChild` ancestor joins ahead of each part's own slot name instead of replacing it.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect` tags now use a valid ARIA structure. `MultiSelect.TagValues` renders the tags inside a `role="list"` named "Selected values" (set `aria-label` to change it), and each `MultiSelect.Tag` is a `role="listitem"` that marks itself `data-active` while it has focus. Before this change every tag was a `role="option"` with no listbox around it, and the option role's presentational children flattened the "Remove …" button out of the accessibility tree. `MultiSelect.Trigger` is now `role="presentation"` instead of an unnamed `role="group"`; the input's label names the control.

  If you render custom tags through the `MultiSelect.TagValues` render function, give them `role="listitem"`, and query them by that role or by `data-slot="multi-select-tag"` in tests.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Root` documents its accessible-name contract. The hidden input needs a name: inside a `Field.Item`, `Field.Label` supplies it; on its own, pass `aria-label`. The docs examples that render the control on its own now do so.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CursorPagination.PageSizeSelect` names its combobox "Items per page" by default. Its visible text is only the current value, so a screen reader had no stable name for it. Pass `aria-label` to override the name. The dead `value` attribute on the trigger button is gone.

  `useOffsetPagination`'s `goToLastPage` stays on page 1 for an empty list. It set the 1-indexed `currentPage` to 0 and the `offset` to a negative number.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover` JSDoc: each namespace member's summary now matches its part. `Popover.Trigger` opens on click; the namespace copy claimed it also opened on focus.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document the accessible name contract for `ProgressBar` and `ProgressDonut`. Both render `role="progressbar"`, so they need a name: pass `aria-label`, or `aria-labelledby` that points at a visible label. Every docs and JSDoc example now does. The JSDoc and docs also state that a `value` outside `0..max` renders as indeterminate, list the emitted data attributes, drop a stale `viewBox` rationale from `strokeWidth`, and correct the `ProgressDonut.Indicator` examples to set the color with `className`, not the SVG `color` attribute.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `QrCode.Frame` is now an image to assistive technology. It always carries `role="img"` and takes `aria-label` or `aria-labelledby` for its name; when neither is set, the name falls back to "QR code". Pass a label that says what the code encodes, such as "QR code for ngrok.com". Before this change, a screen reader met an unnamed graphic. `role` is no longer a `Frame` prop.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `RadioGroup` accessibility and documentation fixes.

  - `RadioGroup.Item` shows a focus ring when it renders a custom `RadioGroup.Indicator` or none. Before, only the default indicator's circle drew a ring, so an item with custom children had no visible focus.
  - The items no longer forward `aria-describedby` from `Field.Control`. Headless UI strips the value, so the prop was dead; the JSDoc already said the attribute does not propagate.
  - `RadioGroup.Indicator` drops a `name` that `Choice.Indicator` injects for a control, so the presentational `<div>` no longer carries an invalid attribute.
  - The `RadioGroup.InputSandbox` JSDoc now states what the sandbox does: a click inside it still selects the radio and focus returns to the input, and keys other than Enter and Tab stop there.
  - The docs no longer claim that each item renders a real `<input type="radio">`. Each item is a `div[role="radio"]`; the group renders one hidden input for form submission when it has a `name`. The examples drop `<label htmlFor>` pairs, which cannot bind to a `div[role="radio"]`, and every standalone group carries an accessible name.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SandboxedOnClick` with `asChild` no longer stamps `role="presentation"` on the child. A presentational role on a link or a button is an ARIA conflict that user agents ignore and audit tools flag. The default `<div>` keeps the role, and the child keeps its own.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Select.Root`'s `onBlur` now fires when the trigger button blurs. Before this change the prop was stored and never called, so a form library's `field.handleBlur` never ran for a `Select`. It runs after any `onBlur` you pass on `Select.Trigger`.

  The docs now list `Select.Item`'s `icon` prop and `Select.Content`'s `position` prop with its `"popper"` default, and the `Select.Root` and `Select.Trigger` summaries in the built types carry the same validation and `Field.Control` guidance as the docs page.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The search icon in `SelectableList.Filter` is hidden from assistive technology. Every `SelectableList` part summary in the built types now matches its declaration, so hover documentation and the docs page say the same thing.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `HorizontalSeparatorGroup` accepts `ref`, as the docs said it did. Its props are now `ComponentProps<"div">` instead of `HTMLAttributes<HTMLDivElement>`. The data attributes both parts emit (`data-orientation`, `data-separator`, `data-horizontal-separator-group`, and each `data-slot`) are now documented in the JSDoc and on the docs page.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sheet` JSDoc and docs now say the sheet slides in from the left or right edge. `side` accepts `"left" | "right"` only; the docs listed `"top"` and `"bottom"`, which the type never accepted.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Skeleton` renders `aria-hidden="true"` by default, as its docs already described. Pass `aria-hidden={false}` to opt out, which `Breadcrumb.Skeleton` does because its `role="status"` announcer lives inside the bar. The props type now uses `Omit` to drop `children`; the earlier `Exclude` was a no-op on an object type.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SkipToMainLink` joins a `data-slot` you pass with its own `"skip-to-main-link"` instead of replacing it, like the layout parts do. The focus call no longer passes `preventScroll`, so a target below the fold scrolls into view when the link is activated and a sighted keyboard user sees where focus went.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slider` documentation matches the code. The `color` default is `"bg-accent-600"`, not `"bg-accent-500"`; `minStepsBetweenThumbs` defaults to `1`, not `0`; `showTicks` spreads one tick per `step` evenly across the track, so the ticks do not land on the step values when the range is not a multiple of `step`; and `aria-labelledby` names every thumb with the same text, so a range slider should prefer `aria-label`, which derives a name per thumb.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document the `data-slot="split-button"` and `data-size` attributes that `SplitButton.Root` emits, in the JSDoc and the docs API reference.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A click on a read-only `Switch` now reaches ancestor click handlers. The guard still calls `preventDefault`, which Radix reads to skip the toggle, but no longer calls `stopPropagation`, so a clickable row around a read-only switch gets its click.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Table.Header` defaults `scope` to `"col"`. Pass `scope="row"` for a header cell inside a body row. The docs now say that `Table.Root` attaches `ref` to its inner scroll container and that `Table.Caption` is the table's accessible name.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tabs.Trigger` with `asChild` no longer forces `tabIndex={0}` onto its child. Radix rotates `tabIndex` so only the active tab is a Tab stop, and the forced value put every tab, for example every router link in a list, into the Tab order.

  `Tabs.List` no longer scrolls a trigger into view when a pointer press focuses it. It scrolled the pressed tab to the center before the click fired, so an off-center `asChild` link moved out from under the pointer and never navigated. Keyboard focus still scrolls the focused tab to the center.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeDropdownMenuRadioGroup` now names its `role="group"`: "Theme" by default, `aria-label` to rename it, or `aria-labelledby` to point at a visible heading. Before this change the group had no name. The pre-hydration `Skeleton` inside `ThemeSwitcher.Trigger` renders as a `<span>`, so the server HTML no longer puts a `<div>` inside a `<button>`. The `ThemeSwitcher.Trigger` and `ThemeSwitcher.Content` summaries in the built types now match their declarations.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useTheme` throws outside a `ThemeProvider`, as its JSDoc always claimed. Before this change the context was seeded with a `["system", () => null]` tuple, so a call outside the provider returned a setter that did nothing.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - - `Toast.Icon` renders a custom `svg` for `intent="info"`. Before this change the info branch ignored `svg` and always drew the default icon.
  - `Toaster` converts a `duration_ms` of `0` or less to `Number.POSITIVE_INFINITY`, as the docs describe and as `makeToast` already did. Before this change `0` fell back to sonner's 4000ms default and a negative value dismissed at once.
  - `Toast.Root` no longer advertises `asChild` in its props type. The root renders the intent accent bar next to `children`, so a slot always threw at runtime.

- [#1478](https://github.com/ngrok/mantle/pull/1478) [`36aceb1`](https://github.com/ngrok/mantle/commit/36aceb1196407fb0155c4fbe21a944ffe89722ff) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Tooltip.Content` no longer advertises `asChild` in its props type. The content renders its own arrow next to `children`, so a slot always threw at runtime. `Tooltip.Root` no longer stamps a `data-slot`, because the Radix root renders no DOM for it to land on.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - When `type`, `value`, and the set of open sections are unchanged, `Accordion.Root` now keeps its context identity across parent renders. Before this change, every parent render rebuilt the context, so:

  - every `Accordion.Item` recomputed its state,
  - every `Accordion.Content` removed and re-added its `beforematch` listener, and
  - a `memo()` wrapper around an item never skipped a render.

  The accordion still calls the latest `onValueChange` you pass.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertCenter.Bar` now compiles under the React Compiler. It keeps the most recent top alert in React state instead of a ref it read during render; that ref read made the compiler skip the whole component. Nothing changes at runtime: when the alerts empty, the chrome keeps that alert's intent and `data-alert-id` until the exit slide completes.

- [#1486](https://github.com/ngrok/mantle/pull/1486) [`2824f38`](https://github.com/ngrok/mantle/commit/2824f388345a558b11cf5b02a1e5f33d24cfdc29) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `AlertCenter.Item` takes an optional `order`, so you can decide which of two same-intent alerts the bar shows.

  The center ranks alerts by `intent`, then by `order`, then by arrival. Lower comes first. Items that share an order keep arrival order, and an item with no order follows every item that declares one, so ordering your own alerts never lets another author's items cut in. `intent` still decides the tier: a `warning` with `order={0}` never outranks a `danger`.

  Set it when two same-intent alerts come from independent sources. Two queries answer in either order, so before this change the bar showed whichever alert registered first, and nothing later repaired it, because arrival order is sticky for the store's lifetime. Every current consumer keeps its current order: an item with no `order` ties with every other undeclared item, so the comparator falls through to arrival. See the [AlertCenter.Item API](https://mantle.ngrok.com/components/feedback/alert-center#alertcenteritem).

- [#1485](https://github.com/ngrok/mantle/pull/1485) [`1d64033`](https://github.com/ngrok/mantle/commit/1d6403317f1b821b3759b7ca03de7fec6e4d6148) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Alert.DismissIconButton` now moves keyboard focus to a neighbor when its dismissal unmounts the alert. Before, the unmount removed the focused button and focus fell to `<body>`. The next Tab restarted at the top of the page, and a screen reader user got no confirmation that the alert left. Now, when the alert unmounts while the dismiss button holds focus, focus moves to the nearest tabbable element outside the alert: the next one in document order, or the previous one when nothing follows. If your `onClick` handler or a layout effect places focus first, that choice stands. `AlertCenter.DismissIconButton` is unchanged: the center still lands focus on the next alert's control, or on the main landmark when no alert is left. The docs page shows the pattern under [Dismissal](https://mantle.ngrok.com/components/feedback/alert#dismissal).

- [#1477](https://github.com/ngrok/mantle/pull/1477) [`26161ca`](https://github.com/ngrok/mantle/commit/26161ca64319c686e9b8e7a21df4ea757a38e874) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Document how to announce a dynamic `Alert`. `Alert.Root` has no ARIA role of its own, so an alert that your code inserts after an action is silent to a screen reader. Pass `role="alert"` so a screen reader announces it. Assistive tech can miss a live region that mounts already populated, so for an error the user must act on, also move focus to the alert with `tabIndex={-1}`. For a less urgent message, pass `role="status"` on a region that is already mounted and write the message into it. The role passes through to the rendered `<div>` as before; the JSDoc and the docs page now show the pattern with a live example.

- [#1482](https://github.com/ngrok/mantle/pull/1482) [`9dba9ea`](https://github.com/ngrok/mantle/commit/9dba9ea6fa0996a269a335fab9dd97dd4d98b3ad) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump runtime dependencies: `@ariakit/react` to 0.4.39 and `@tanstack/react-virtual` to 3.14.11.

  The `@ariakit/react` bump changes the DOM of `MultiSelect.Content`, which renders a modal popover by default. A modal popover with no dismiss button renders a visually hidden fallback button so assistive technology users who cannot press Escape or click outside are not trapped. That button used to be the first child of the `listbox` element, where a `listbox` may not own a `button`. It now renders next to the `listbox`, still inside the modal context. The button is still hidden and still not reachable with Tab, so only a CSS selector on the popover's first child or a test that queries for a button inside the `listbox` sees the change.

  The `@ariakit/react` bump also fixes a one-frame stale highlight in `Combobox` and `MultiSelect`: with `autoSelect` on, the previously active option no longer stays highlighted for one frame after the filtered list changes.

  The `@tanstack/react-virtual` bump reaches `List.VirtualRoot` and `SelectableList.VirtualViewport`. When a row grows while the list is pinned to the end, the virtualizer re-issues the scroll compensation the browser clamped, so the viewport no longer lands short of the last row.

- [#1473](https://github.com/ngrok/mantle/pull/1473) [`fc58b80`](https://github.com/ngrok/mantle/commit/fc58b802e2960994c8836b9140d003a0bbf5e5f9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump build and runtime dependencies: `tsdown` and `@tsdown/css` to 0.23.0, and `oxc-parser` to 0.149.0.

  `tsdown` builds all three packages, so every published bundle and `.d.ts` file now comes from the new bundler. The public API does not change.

  `oxc-parser` is a runtime dependency of `@ngrok/mantle-vite-plugins` and `@ngrok/mantle-server-syntax-highlighter`, so an install of either package resolves the new version.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Calendar` JSDoc and docs page now state the server-rendering contract. If you omit `today`, `DayPicker` reads the clock during render, once on the server and again in the browser. If the two clocks or time zones disagree on the date, the `today` highlight and its `Today, …` label land on different days. React then reports a hydration mismatch. Under SSR, pass `today` and `defaultMonth` (or `month`) from one request-scoped date. Nothing changes at runtime.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Calendar` now passes `DayPicker` one stable `components` object, and a `classNames` object that changes only when your `className`, `classNames`, or `mode` changes. Before this change, every `Calendar` render handed `DayPicker` two new objects, so `DayPicker` rebuilt its date model and month grid on each render and remounted both navigation carets. A controlled picker re-renders on every day click, so that rebuild ran on each click. Selection, navigation, and your `classNames` and `components` overrides behave as before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `LineChart`, `AreaChart`, and `ScatterPlot` read data faster on continuous x scales. On a `"time"` scale the chart used to keep one `Date` object per row for the life of the data, so a streaming chart with 100,000 rows carried 100,000 `Date` objects across every append. The chart now builds the `Date` (or the number on a `"linear"` scale) when it publishes a hover snapshot or an `onDatumActivate` event, so each data update is faster and no per-row `Date` stays resident. The `xValue` you receive is unchanged in type and value; it is now a fresh `Date` per snapshot, so a `Date` you mutate in a handler never changes what the tooltip shows next. Band and point scales keep the raw category values as before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Cut per-frame work in the chart paint loop. A stacked chart above 2,500 rows, or one dense enough to decimate, re-sorted its series list twice per series on every animated frame and again on every hover sync to find each series' stack boundary; the paint loop now reads the boundary by the series' paint index. The hover overlay and the hover snapshot now read a cached series list instead of re-sorting the series on every sync. The chart now creates the reduced-motion media query once instead of once per animated frame. It still reads the live preference, so a mid-session toggle snaps the next frame as before. Nothing visible changes.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart no longer keeps an enter transition for every series `dataKey` it ever rendered. A long-lived chart whose series set churns, such as a top-N chart that swaps keys as traffic shifts, used to accumulate one transition per key for the life of the chart and tick each of them on every animated frame. When a series part unmounts, the chart now drops its enter transition. One behavior follows from this: a series part that unmounts and later mounts again plays its enter transition again, the same as a new series. A prop change on a mounted series still keeps its transition state.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `yDomain` change on a chart no longer re-reads the data. Changing `yDomain` on `LineChart`, `AreaChart`, `BarChart`, or `ScatterPlot` used to re-ingest every row of every series, rebuild the stack, and drop the decimation cache, although none of those depend on the y domain. The chart now re-aims the value axis directly, so a slider or a toggle that drives `yDomain` from state stays smooth on large data. With `animate` on, the axis still glides to the new domain. With `animate` off, or under reduced motion, it snaps.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The chart `Root`, the tooltip surface, and `CopyButton` no longer use three patterns the React Compiler rejects: a ref written through the context state object, a consumer ref written directly inside an effect, and optional calls inside a `try` block. Behavior does not change. A consumer `ref` on a `Tooltip` part still receives the tooltip element, honors a callback ref's cleanup, and resets an object ref to `null` on unmount.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Hovering or keyboard-stepping a chart no longer re-renders the sr-only data table or the legend. Both parts read only the registered series, which a hover publish carries unchanged, so they now subscribe to the series alone. Before this change a dense line chart reconciled up to 150 table rows on every index change under the pointer, which competed with the canvas overlay for the frame. The tooltip and the live region still update on every hover.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The chart engine now reads each series' point glyph from the published series metadata instead of resolving the slot assignment again on every painted frame. Line markers, scatter points, and the 3D scatter allocate less per frame during tweens and rotation drags. The glyph a series wears does not change.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A chart re-render with unchanged `Tooltip` props no longer re-registers the tooltip. Before this change, every render of a parent that composed `BarChart.Tooltip`, `LineChart.Tooltip`, `AreaChart.Tooltip`, or `ScatterPlot.Tooltip` tore down and re-created the registration. Each registration republished to the legend, the tooltip, the live region, and the sr-only data table. It also repainted the canvas with nothing changed. A dashboard that re-renders once a second for an unrelated reason paid a full repaint per chart per second. The part now re-registers only when one of its props changes by identity. An inline function or object still counts as a change on every render: a `labelFormat`, `valueFormat`, `footer`, or `children` function, a `footer` element, or an `onClick` handler or `style` object among the div props. Pass stable values to skip the republish.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Checkbox` now sets the native `indeterminate` property in a layout effect, before the browser paints. Before this change, a `Checkbox` with `checked="indeterminate"` or `defaultChecked="indeterminate"` could paint one frame as a plain unchecked box on mount, after hydration, or after an async update, and then switch to the indeterminate visual.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A callback `ref` on `CodeBlock.Code` is now called once, when the `<pre>` mounts, as long as you pass the same function on each render. When the `<pre>` unmounts, React runs the cleanup your callback returned, or calls the callback once with `null`. Before this change every re-render of the block, including each `CodeBlock.ExpanderButton` click, called the ref with `null` and then with the node again, so a ref that measures or observes the `<pre>` did its setup work several times per block.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A collapsible `CodeBlock` that mounts on the client now paints collapsed on its first frame. `CodeBlock.ExpanderButton` registers with `CodeBlock.Root` in a layout effect, so the `<pre>` carries `data-state="collapsed"` before the browser paints the mount. Before this change the block painted at full height for one frame and then snapped to the collapsed height, which shifted the content below it on every client-side navigation. Server HTML still renders the `<pre>` without `data-state`, so a server-rendered block collapses at hydration as before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.CopyButton` now compiles under the React Compiler. Its click handler no longer calls `onClick` and `onCopy` with `?.()` inside the `try` block. The compiler cannot lower that shape, so it left the whole component uncompiled. `CopyButton` now gets the same compiler memoization as its siblings. Nothing changes at runtime: `onClick`, `onCopy`, and `onCopyError` fire as before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.ExpanderButton` now carries `aria-controls` in the server HTML. `CodeBlock.Root` generates the `<pre>` id, so the button and the `<pre>` agree before hydration. Before this change the id reached the button through a mount effect, so the server HTML and the first client render had a button with `aria-expanded` but no `aria-controls`. The `<pre>` id is still a generated value with no stable format.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Combobox.Item` no longer wraps each item in a context provider that nothing read. `Combobox.ItemValue` takes the item value from ariakit's own item context, as before, so the rendered DOM, the data attributes, and the match highlighting are unchanged. A long list mounts one React node less per item.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.DialogRoot` now reads `onOpenChange` through a ref, so the value `useCommandDialog()` returns keeps its identity across parent renders. Before this change, an inline `onOpenChange` arrow gave that value a new identity on every parent render. Every consumer of the hook, `Command.SearchTrigger` and `Command.Input` included, re-rendered with it. The callback you pass still runs on every open and close, and the latest one always wins.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Command.Empty` renders nothing in the server HTML and in the hydration pass. cmdk counts matching items in a layout effect, which never runs on the server. Before this change, a server-rendered inline `Command.Root` palette painted "No results found." above its full list until hydration. The message now appears only on the client, and only when no item matches the query. A palette with no items shows its empty state one render after hydration instead of in the server HTML.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A callback `ref` on `Checkbox`, `Select.Root`, `Select.Trigger`, `Table.Root`, `Tabs.List`, or `TextArea` now fires once when the element mounts, as long as you pass the same function on each render. When the element unmounts, React runs the cleanup your callback returned, or calls the callback once with `null`. Before this change, every re-render of the component detached and re-attached the ref, so your callback ran with `null` and then with the element again on each render. A `ref` that measures the element, registers it, or starts an observer now does that work once. A `Select.Trigger` re-render also no longer round-trips two state updates through the Radix `Select` root. `Dialog.Content`, `Sheet.Content`, and `AlertDialog.Content` no longer pay an extra render pass on each re-render.

  If you pass a different `ref` on a later render, React detaches the old ref and attaches the new one at once, as it does on a plain element. `Accordion`, `Alert`, `AlertCenter`, `Breadcrumb`, `Chart`, `Choice`, `List`, and `Sandbar` already fired your `ref` once per mount, but they attached a swapped `ref` only when the element next mounted. They now attach it at once too.

- [#1483](https://github.com/ngrok/mantle/pull/1483) [`636934f`](https://github.com/ngrok/mantle/commit/636934f0454a3d699974a1c55e9e2a251c01053c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CursorPagination.Root` accepts a controlled `pageSize`. Pass it with `onChangePageSize` to own the page size yourself, for example in a URL search param, and `CursorPagination.PageSizeSelect` shows the value you pass. Before this change the select was uncontrolled and seeded once from `defaultPageSize`, so a page size that changed outside the component, such as a browser history move that rewrote the URL, never reached the select. `defaultPageSize` still works for the uncontrolled case; pass exactly one of the two. `onChangePageSize` on `Root` also runs in the uncontrolled case, so you can read the change without a callback on `PageSizeSelect`.

  `CursorPagination.PageSizeSelect` now renders its trigger text, such as "50 per page", in the server HTML. Before this change Radix filled the trigger on the client after hydration, so the first paint showed an empty trigger.

  The `DataTable` pagination recipe, in its JSDoc and on both docs pages, now passes the table's live page size as `pageSize`, so the select follows a `table.setPageSize()` call from anywhere.

- [#1486](https://github.com/ngrok/mantle/pull/1486) [`2824f38`](https://github.com/ngrok/mantle/commit/2824f388345a558b11cf5b02a1e5f33d24cfdc29) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DataTable.Row` and `DataTable.ActionCell` now guard a clickable row the way the docs always said a consumer should.

  - `DataTable.ActionCell` stops a click inside it from reaching the row's `onClick`, and keeps the click's default action, so an action menu opens without the row navigating. Before, the cell only documented that guard, and a forgotten `onClick={(event) => event.stopPropagation()}` navigated the user away when they opened the menu. Your own `onClick` on the cell still runs, and the `<td>` keeps its `role="cell"`. The `stopPropagation` handler in your code is now redundant and can go.
  - `DataTable.Row` runs `onClick` only for a plain primary click. A modified click (`⌘`, `Ctrl`, `Shift`, `Alt`), a non-primary button, and a click that ends a text selection inside the row all skip it. The link inside the row answers a modified click with a new tab, and a drag-select copies text, so neither is a request to navigate.
  - `DataTable.Row` stamps `data-clickable` when `onClick` is set, so a test or a stylesheet has a stable hook instead of the `cursor-pointer` class.
  - A `Table.Body` row now highlights when a link or button inside it has visible focus, the same way it highlights under the pointer, so a keyboard user sees the row-scale target too.
  - The docs now say why the link in the primary cell is the keyboard path, why the row keeps `role="row"`, and how to wrap that link in `SandboxedOnClick` with `asChild` and `allowClickEventDefault`. See [Navigating on row click](https://mantle.ngrok.com/components/data-display/data-table#navigating-on-row-click).

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog.Content`, `Sheet.Content`, and `AlertDialog.Content` now let Radix own `aria-describedby`. When you render a `Description` part, the content's `aria-describedby` points at that description as soon as the content opens. When you render none, the content carries no `aria-describedby`. Before this change, a mantle wrapper tracked the same presence in its own state and effect, so every root and every open paid for that work twice. An explicit `aria-describedby` on the content still wins.

- [#1477](https://github.com/ngrok/mantle/pull/1477) [`26161ca`](https://github.com/ngrok/mantle/commit/26161ca64319c686e9b8e7a21df4ea757a38e874) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Field.Item` now takes an `id` for the focusable control. `Field.Control` splats it onto the control and `Field.Label` uses it as the default `htmlFor`, so a Playwright locator or an anchor link can find the control by a stable id. When omitted, `Field.Item` generates a stable id as before. An `id` on the control element itself is still overwritten: `Field.Item` owns the control's `id`, `name`, `aria-*`, and `validation`.

  Before this change, an `id` on `Field.Item` landed on its wrapping `<div>`. It now names the control, and the wrapper carries no id. This matches `Choice.Root`, whose `id` also names the control. The migration guide is at [mantle.ngrok.com/migrations/field-item-owns-control-id-migration](https://mantle.ngrok.com/migrations/field-item-owns-control-id-migration).

  ```tsx
  <Field.Item name="password" id="login-password">
  	<Field.Label>Password</Field.Label>
  	<Field.Control>
  		<PasswordInput autoComplete="current-password" />
  	</Field.Control>
  </Field.Item>
  ```

- [#1477](https://github.com/ngrok/mantle/pull/1477) [`26161ca`](https://github.com/ngrok/mantle/commit/26161ca64319c686e9b8e7a21df4ea757a38e874) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Field.Label` no longer takes `htmlFor`, and `Field.Control` no longer takes `id`. `Field.Item` owns the control id: its `id` prop names the control, `Field.Control` splats it onto the focusable child, and `Field.Label` always points its `htmlFor` at it. A label and its control can no longer drift apart. Outside a `Field.Item`, `Field.Label` renders a `<label>` with no `for` attribute; use `Label` from `@ngrok/mantle/label` there.

  Migration: delete every `htmlFor` on `Field.Label` and every `id` on `Field.Control`. Move a literal id that must stay stable to `id` on the surrounding `Field.Item`. The full guide, with before and after examples, is at [mantle.ngrok.com/migrations/field-item-owns-control-id-migration](https://mantle.ngrok.com/migrations/field-item-owns-control-id-migration).

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Field.Item`, `Field.Errors`, and `Field.ErrorList` now document when the inferred `"error"` state applies. The inference runs on the client, so it applies after hydration. The server HTML carries the error list. Until the page hydrates, the control is not marked invalid (`aria-invalid="true"`) and has no `aria-errormessage`, and the item has no `data-validation="error"`. For an error that renders on the server, set `validation={messages.length > 0 && "error"}` on `Field.Item`; the explicit state is in the server HTML from the first paint. The docs page gains a "Server-rendered errors" section with that idiom.

  `Field.Item` also keeps its context identity stable when `validation` is explicit. Before this change, the first message a `Field.Errors` or `Field.ErrorList` mounted or unmounted rebuilt the context, so `Field.Label`, `Field.Control`, and `Field.Description` re-rendered on that transition. The rendered DOM and ARIA output are unchanged.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `isCountryCode` now checks a `Set` built once at module load instead of scanning the 751-entry `countryCodes` array on every call, so narrowing one code per table row no longer costs a linear scan per row. The results are unchanged: a string in `countryCodes` returns `true`; a lowercase code, a number, an array, `null`, or `undefined` returns `false`.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MetaKey`, `Command.SearchTrigger`, and `Sidebar.Trigger` now resolve the host platform in the first render of a client mount. Before this change they rendered the non-Apple answer (`⌃`, `Control+K`, `Control+B`), committed, and then corrected themselves in an effect, so a palette that opened on macOS committed twice and could show `⌃` before `⌘`. The server HTML and the hydration render still carry the non-Apple answer, and React still corrects them once after hydration, so nothing changes for a server-rendered page's first paint.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useBreakpoint` now returns the real breakpoint in the first render of a client mount. Before this change, the first client render of any consumer returned `"default"`. React then forced a second render with the real value, so a layout keyed on the breakpoint could paint its mobile variant for one frame on a desktop viewport. The same happened on every mount after the last consumer unmounted and the viewport changed in between. The server render and the hydration render still return `"default"`.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useMatchesMediaQuery` now constructs one `MediaQueryList` per hook instance and reuses it across renders and change notifications. Before this change every render called `window.matchMedia` again, which parsed the query and allocated a new list each time. The returned value and the change subscription behave as before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `usePrefersReducedMotion` now returns the real preference in the first render of a client mount. Before this change every mount rendered `true` (reduce motion), committed, and then re-rendered with the real value from an effect. A dialog or carousel that mounted after hydration and picked its duration from the hook started with no animation, then flipped to the animated variant after paint. Its entrance animation skipped or restarted. The server render and the hydration render still return `true`, so nothing animates before hydration.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useUndoRedo` now derives `canUndo` and `canRedo` from state instead of reading its history refs during render. The history itself still lives in refs, so two `undo` or `redo` calls inside one event handler still return successive snapshots. The returned object and the re-render timing are unchanged; the hook now follows the Rules of React.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A callback `ref` passed to `Input` or `InputCapture` now fires once when the `<input>` mounts, as long as you pass the same function on each render. When the `<input>` unmounts, React runs the cleanup your callback returned, or calls the callback once with `null`. Before this change, every re-render of the component detached and re-attached the ref, so the callback saw `null` and then the element again on each re-render. A callback ref that measures the element or sets state no longer pays a layout read or an extra render per re-render.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `isInput` from `@ngrok/mantle/input` now returns `false` on the server. Before this change, a call with a non-null value in a loader, an action, or a render helper threw `ReferenceError: HTMLInputElement is not defined`, because Node declares no `HTMLInputElement`. In the browser nothing changes.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect.Content` now decides whether to turn off Ariakit's body scroll lock from the enclosing overlay's layer container alone, instead of also probing the DOM for a `data-mantle-modal-content` ancestor after mount. Inside `Dialog`, `Sheet`, and `AlertDialog` the result is the same, because each renders its content inside its layer container. If your own overlay carries `data-mantle-modal-content` outside a mantle overlay, Ariakit's lock now stays on there; pass `preventBodyScroll={false}` to turn it off. As before, `preventBodyScroll` overrides the default in either direction.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `MultiSelect.Item` now reads the `lockedValues` of `MultiSelect.TagValues` from React state that `MultiSelect.Root` owns, instead of a ref that `TagValues` wrote during render. A value you lock or unlock while the popover is open now takes effect on the next click, even when your items keep the same element identity across renders (a memoized item list, or a consumer compiled with the React Compiler). Before, such an `Item` kept the lock state from its first render: a click in the popover could still deselect a newly locked value, and a newly unlocked one stayed stuck. The lock also no longer depends on `MultiSelect.Trigger` rendering before `MultiSelect.Content`. `TagValues` and `Item` now compile under the React Compiler; the render-time ref writes and reads made the compiler skip both parts before.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - When `MultiSelect.TagValues` unmounts, it now drops its keyboard handler and its locks. Before, `MultiSelect.Input` kept calling the handler from the last render of `TagValues`, so Backspace on an empty input removed the value that was last at that time. `MultiSelect.Item` also kept honoring locks for a tag list that no longer existed.

- [#1483](https://github.com/ngrok/mantle/pull/1483) [`636934f`](https://github.com/ngrok/mantle/commit/636934f0454a3d699974a1c55e9e2a251c01053c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useOffsetPagination` accepts `defaultPage`, a controlled `page` with `onPageChange`, and `resetPageOnListSizeChange`. Pass `page` and `onPageChange` to keep the page outside the hook, for example in the URL; the hook calls `onPageChange` with the next page and reads the page back from the prop. Set `resetPageOnListSizeChange: false` to stay on the current page when `listSize` changes: `currentPage` clamps to the new `totalPages` instead of returning to page 1, so a background refetch that changes the list length no longer moves the user. The default stays `true`. `currentPage` normalizes a `page` or `defaultPage`: a value past the last page clamps to it, a fraction rounds down, and `NaN` reads as 1, so a malformed URL param cannot produce a `NaN` offset.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `PasswordInput` now treats `showValue` as a controlled prop, as its docs state. When you pass `showValue`, the toggle button no longer flips the visibility on its own: it calls `onValueVisibilityChange` with the next value, and the input follows the prop. Before this change, a click revealed the value even while `showValue` stayed `false`, so the input drifted from the prop until the prop changed. A `showValue` change now also applies in one render, with no intermediate frame that shows the old `type`, `aria-pressed`, or icon.

  If you pass a static `showValue` and rely on the built-in toggle to flip the visibility, pass `onValueVisibilityChange` and write the next value back into `showValue`, or omit `showValue` to keep the toggle uncontrolled.

- [#1477](https://github.com/ngrok/mantle/pull/1477) [`26161ca`](https://github.com/ngrok/mantle/commit/26161ca64319c686e9b8e7a21df4ea757a38e874) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make the `PasswordInput` visibility toggle a keyboard-reachable toggle button, and give the input a stable `id`.

  - The toggle is now in the tab order. Enter and Space toggle visibility and keep focus on the button. It was `tabIndex={-1}` before, so a keyboard user could not reach it.
  - The toggle carries `aria-pressed` for its state and `aria-controls` that points at the input.
  - When `disabled` is set, the toggle is disabled too. Tab skips the component, and Enter or Space cannot reveal the value.
  - The accessible name is now the fixed string "Show value". It no longer changes with state, and it no longer contains "password", so a substring label query for the input (`getByLabel("Password")` in Playwright) matches one element. The previous names were "Turn password visibility on" and "Turn password visibility off".
  - The input uses the `id` you pass, or a generated one when you pass none. Inside a `Field.Item`, the id comes from `Field.Item`'s `id` prop.
  - The toggle stamps `data-slot="password-input-toggle"`.

  `Input` no longer moves focus into the input when a keyboard user activates a focusable adornment inside it. A pointer click on an adornment still focuses the input.

  Update tests that select the toggle by its old name. The migration guide is at [mantle.ngrok.com/migrations/field-item-owns-control-id-migration](https://mantle.ngrok.com/migrations/field-item-owns-control-id-migration).

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ProgressDonut.Root` now compiles under the React Compiler. It builds the track circle's `style` object before the context `useMemo`, so the compiler can preserve that memo instead of skipping the component. Nothing changes at runtime: the rendered `<svg>`, its ARIA attributes, its data attributes, and the `--radius` variable are the same.

- [#1486](https://github.com/ngrok/mantle/pull/1486) [`2824f38`](https://github.com/ngrok/mantle/commit/2824f388345a558b11cf5b02a1e5f33d24cfdc29) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - A `Choice.Description` inside a `RadioGroup` item is now the radio's `aria-describedby`, and the `Choice.Title` alone is its accessible name.

  `role="radio"` flattens its children, so before this change a `Choice.Title` and `Choice.Description` inside a radio merged into one name, such as "Free Up to 3 projects and 1 member." Now `Choice.Title` and `Choice.Description` register their ids with the radio item, which points `aria-labelledby` at the title and `aria-describedby` at the description. This works in every item variant: `RadioGroup.Item`, `RadioGroup.ListItem`, `RadioGroup.Card`, and `RadioGroup.Button`. A `Choice` next to a checkbox or a switch is unchanged, and `Choice.Title` now carries an `id`, which defaults to a generated one.

  The same change lets a radio item inside `Field.Control` pick up the field's `aria-describedby`, so `Field.Description` and `Field.Errors` now describe each radio in that composition. Before, Headless UI's `Radio` wrote its own empty `aria-describedby` over the value, and the docs said the attribute did not propagate. Each item variant now renders its own element through Headless UI's `as` prop and stamps the ids after that spread. See [Rich option layout with Choice](https://mantle.ngrok.com/components/forms/radio-group#rich-option-layout-with-choice).

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `SelectableList.Root` no longer re-renders every mounted row when a parent render passes a new inline `onValueChange` or `onQueryChange`. Before this change, an inline callback (`onValueChange={(values) => form.setValue("keys", values)}`) rebuilt the list context on every parent render, so every row re-rendered even when `value`, `options`, and `query` were unchanged. `Root` still calls the latest `onValueChange` and `onQueryChange` you pass.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.ItemButton` and `Sidebar.SearchTrigger` now merge their shared row classes through the `cx` argument cache. Before this change, each row render rebuilt and re-hashed a long class string. A navigation that re-renders every row of a large sidebar paid that cost once per row. The rendered `className` is unchanged.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - The `Table` and `Tabs` source files now start with the `"use client"` directive. The published build strips the directive, so nothing changes for you today. A host that reads the source in a React Server Components tree now sees `Table` and `Tabs` as client components.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` now compiles under the React Compiler. Its effect cleanup held optional chaining inside a `try` block. The compiler cannot lower that shape, so it skipped the whole component. The cleanup now calls a module function that owns the `try`. Behavior is unchanged: the cross-tab `BroadcastChannel` still closes on unmount, and a `close()` that throws is still swallowed.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `ThemeProvider` now takes an optional `ssrCookie` prop: the theme cookie pair from `extractThemeCookie` that `MantleStyleSheets` and `useInitialHtmlThemeProps` already accept. On the server, the provider seeds `useTheme` and `useAppliedTheme` from it, so the hydrated client renders the same markup as the server. Before this change the server always rendered `system`. A user with a stored theme then hit a hydration mismatch in every component that rendered from the theme on the server. On a dark-theme page, `AutoThemeIcon` kept the server's sun glyph after hydration. The client still reads `document.cookie`, so an omitted `ssrCookie` behaves as before. Pass the value from your root loader: `<ThemeProvider ssrCookie={loaderData?.ssrCookie}>`.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useCallbackRef` from `@ngrok/mantle/hooks` now accepts a callback with typed parameters, such as `(values: string[]) => void`. Before this change, its generic constraint rejected any callback whose parameters were narrower than `unknown`, so only a callback with no parameters, or with parameters typed `unknown`, compiled. The returned function keeps the exact signature of the callback you pass.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `List.VirtualRoot` and `SelectableList.VirtualViewport` now render the first slice of rows in the server HTML. Before this change, the server emitted the collection chrome with its full height and `aria-rowcount` but zero rows, so a server-rendered long list showed a tall empty box until hydration and no rows at all without JavaScript. `estimateItemHeight` and `overscan` size the slice; the rest of the rows mount after hydration measures the real viewport. The first client render matches the server, so this adds no hydration mismatch.

- [#1487](https://github.com/ngrok/mantle/pull/1487) [`467350f`](https://github.com/ngrok/mantle/commit/467350f5c2606b2ff411360b98b800786f1ef149) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `List.VirtualRoot` and `SelectableList.VirtualViewport` no longer re-render every mounted row each time the visible window moves. The row key function handed to the virtualizer now keeps its identity across renders, so the virtualizer keeps its measurements and a scroll over measured rows re-renders only the rows that enter or leave the window. A row whose measured height differs from `estimateItemHeight` still re-renders the mounted rows once on the frame that measures it. Row keys still follow your `key` props across a reorder or filter.

## 0.84.1

### Patch Changes

- [#1470](https://github.com/ngrok/mantle/pull/1470) [`b5f83e8`](https://github.com/ngrok/mantle/commit/b5f83e888cd564da4d319dda6dee10d383bf38c9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Choice.Description` now forwards its click to the sibling `Choice.Label`, so the whole content column toggles the control. The accessible name stays the label alone, and the description stays wired through `aria-describedby`.

  The forward skips a click on a link, a button, a form control, a nested label, a `<details>`, or an ARIA widget inside the description: the same rule a `List` row applies to its own click-to-activate. It runs after a consumer `onClick`, so `event.preventDefault()` cancels it. After it forwards, it marks the click handled, so a click on a `SelectableList` row's description toggles the row once. When the choice uses `Choice.Title`, the description forwards nothing, because an ancestor already owns that click. The description also shows the pointer cursor when a `Choice.Label` precedes it.

  `List` and `SelectableList` rows now also defer a bare row click that lands inside a `<details>`, so a `<summary>` toggle no longer activates the row.

- [#1471](https://github.com/ngrok/mantle/pull/1471) [`b5dd7a6`](https://github.com/ngrok/mantle/commit/b5dd7a6c0c6fdbf589327c36e645d3ad74dcbe54) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `useLocalStorage` and `useSessionStorage` now guard every storage access. Before, a `setItem` that threw (a full origin, Safari private browsing, blocked site data) skipped the sync event, so the hook's value never advanced and the caller got no signal: a dismissible banner that gates its visibility on the stored value never closed. A storage read that threw during render took down the subtree.

  If a write fails, the hook now keeps the value in memory, so every same-key instance still advances until the page reloads. A later write that succeeds, or a `storage` event from another document, restores storage as the source of truth. If the browser denies storage access, the read resolves to the default instead of throwing.

- [#1470](https://github.com/ngrok/mantle/pull/1470) [`b5f83e8`](https://github.com/ngrok/mantle/commit/b5f83e888cd564da4d319dda6dee10d383bf38c9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slot` no longer erases a component child's own `data-slot`. It passed `data-slot: undefined` to the child when neither side set one, and a part that spreads its props after its own `data-slot` lost the attribute. `Field.Control` wraps its child in `Slot`, so a `Checkbox` or `Choice.Root` inside one rendered without `data-slot="checkbox"` or `data-slot="choice"`.

## 0.84.0

### Minor Changes

- [#1463](https://github.com/ngrok/mantle/pull/1463) [`178b4d3`](https://github.com/ngrok/mantle/commit/178b4d30ff50c8515c017d949dadd62930f216c5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `LiveRegion`, a persistent, visually hidden live region that announces its text to screen readers when the text changes. The `politeness` prop picks the urgency: `"polite"` (the default) renders `role="status"` and `aria-live="polite"`, and `"assertive"` renders `role="alert"` alone, because a redundant `aria-live` makes VoiceOver on iOS announce the message twice. The region stamps `aria-atomic="true"` and `data-slot="live-region"`, takes `asChild`, and treats the derived `role` and `aria-live` as defaults a consumer prop can override. Keep the region mounted from first paint and swap only its children: a region created after the fact announces unreliably.

  Docs: https://mantle.ngrok.com/components/primitives/live-region

- [#1463](https://github.com/ngrok/mantle/pull/1463) [`178b4d3`](https://github.com/ngrok/mantle/commit/178b4d30ff50c8515c017d949dadd62930f216c5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `VisuallyHidden`, a primitive that renders content for screen readers without showing it. It renders a `<span>` clipped to a one-pixel box (never `display: none`), stamps `data-slot="visually-hidden"`, and takes `asChild` to hide a more semantic element (a `<caption>`, a `<legend>`, a heading). Do not use it to name an icon-only control: voice-control software skips a control whose only label is hidden DOM text, so use `aria-label` there instead.

  Docs: https://mantle.ngrok.com/components/primitives/visually-hidden

### Patch Changes

- [#1459](https://github.com/ngrok/mantle/pull/1459) [`edbca2c`](https://github.com/ngrok/mantle/commit/edbca2c9e91edf0f1232f59670a63494e8bdd89c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `@ariakit/react` to 0.4.38.

  The ariakit bump changes keyboard activation in mantle's ariakit-backed parts (`Combobox`, `MultiSelect`): the click that `Enter` or `Space` synthesizes on an item is now a `PointerEvent` with `pointerId: -1` and an empty `pointerType`, the same shape browsers dispatch for a click no pointer caused, so an `onClick` handler that reads `event.pointerType` or checks `instanceof PointerEvent` now sees the native shape.

  It also fixes hover handling while the popup is closed: an item's hover no longer activates it or clears the active item, so a collapsed list no longer changes value or moves focus on a stray hover.

- [#1459](https://github.com/ngrok/mantle/pull/1459) [`edbca2c`](https://github.com/ngrok/mantle/commit/edbca2c9e91edf0f1232f59670a63494e8bdd89c) Thanks [@dependabot](https://github.com/apps/dependabot)! - `Sandbar` now attaches a rejection handler to the shake animation's `finished` promise. Canceling a shake (a rapid second blocked attempt, or unmount mid-wiggle) rejects that promise with an `AbortError`, which surfaced as an unhandled rejection in test environments such as happy-dom 20.12.0.

- [#1464](https://github.com/ngrok/mantle/pull/1464) [`86758b4`](https://github.com/ngrok/mantle/commit/86758b433d0870c7f06f6c10441a655f1a146aee) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update the `source-all.css` header comment: it no longer recommends the retired `mantleTwSourcePlugin` for apps that use a subset of mantle. Import `source-all.css` alongside `mantle.css` to register mantle's Tailwind sources.

## 0.83.9

### Patch Changes

- [#1450](https://github.com/ngrok/mantle/pull/1450) [`32a7532`](https://github.com/ngrok/mantle/commit/32a7532695c7e8b05d26a93defdb4a31b283d2c3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `IconButton` and `PasswordInput`'s visibility toggle now carry their accessible name as `aria-label` instead of a visually hidden `<span>`. Voice-control tools (Rango, Voice Control, Voice Access) treat DOM text as a visible label, so they skipped these icon-only buttons. Screen readers announce `aria-label` the same way, so nothing changes for them.

  `IconButtonProps` now rejects `aria-label` (typed `never`): the `label` prop is the single way to name the button. Components built on `IconButton` (`ThemeSwitcher.Trigger`, `Sidebar.Trigger`, `DataTable.RowExpandButton`, `CodeBlock.CopyButton`, and the chart copy buttons) inherit the fix.

- [#1427](https://github.com/ngrok/mantle/pull/1427) [`00c346c`](https://github.com/ngrok/mantle/commit/00c346c0425be34b5aa01795a64faf09cec0a354) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `@ariakit/react` to 0.4.37, `@tanstack/react-virtual` to 3.14.10, `input-otp` to 1.5.0, and `sonner` to 2.0.8.

  The ariakit bump changes two behaviors in mantle's ariakit-backed parts (`Combobox`, `MultiSelect`): a select-style popup now takes focus every time it opens, not only when the trigger itself had focus, and a prop set to an explicit `undefined` now behaves like an omitted prop, so the component keeps its computed default.

  The `input-otp` bump hardens `OTPInput`: the browser no longer spellchecks the code, a 16px font-size fallback prevents the iOS focus zoom, and the library's own container now carries `translate="no"`, which backs up the lock mantle already puts on each slot.

## 0.83.8

### Patch Changes

- [#1443](https://github.com/ngrok/mantle/pull/1443) [`d17713d`](https://github.com/ngrok/mantle/commit/d17713d61db4be1906729b192fec195e88b2f954) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.Code` no longer bounces at the ends of its horizontal scroll range — `overscroll-behavior-x: none` also keeps the scroll from chaining to the page.

- [#1443](https://github.com/ngrok/mantle/pull/1443) [`d17713d`](https://github.com/ngrok/mantle/commit/d17713d61db4be1906729b192fec195e88b2f954) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.Code` pins the line-number gutter while the code scrolls horizontally.

  The gutter — line numbers and fold toggles — now sticks to the left edge of the scrollport, and an opaque backdrop masks the code sliding under it. Blocks without line numbers scroll as one unit, unchanged.

- [#1443](https://github.com/ngrok/mantle/pull/1443) [`d17713d`](https://github.com/ngrok/mantle/commit/d17713d61db4be1906729b192fec195e88b2f954) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.Code` no longer shows a horizontal scrollbar when every line fits the container.

  Every rendered line reserved `3.5rem` of right padding to clear the copy button. That reserve widened the code's intrinsic width, so a block whose longest line fit the container still scrolled sideways. Now the full clearance sits on the first two lines only — the only lines the copy button overlaps — and only when a `CodeBlock.CopyButton` is rendered. Every line keeps a `1rem` reserve, so a line at the end of the scroll range stays clear of the container's edge.

- [#1444](https://github.com/ngrok/mantle/pull/1444) [`408092f`](https://github.com/ngrok/mantle/commit/408092fea1372275fd20b35c272a5c78190b09db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stack floating UI in two tiers so a background popover can never paint over an open dialog.

  Overlays — `Dialog`, `AlertDialog`, `Sheet`, and `Command.DialogRoot` — now render at `z-60`, above the float tier. Floats — `Popover`, `Tooltip`, `Select`, `DropdownMenu`, and `HoverCard` — stay at `z-50` and portal into the nearest overlay's positioner instead of `document.body`. A float composed inside an overlay now always paints above the overlay that owns it. A float outside every overlay always paints below the overlay tier. Before this change every layer shared `z-50` and the most recently mounted one won, so a popover that opened late — an onboarding popover after hydration, for example — painted on top of an open full-bleed dialog.

  The positioner is a new styling hook on each overlay: `data-slot="dialog-positioner"`, `data-slot="alert-dialog-positioner"`, and `data-slot="sheet-positioner"`.

  An explicit `container` on `Dialog.Portal` or `HoverCard.Portal` now also carries into the parts that portal internally, so the content lands in that container — before, the inner portal ignored it.

  Notes, for the rare consumer that depended on the old stacking:

  - Custom fixed chrome at `z-50` that must paint above an open mantle overlay needs `z-60` or higher.
  - CSS that selects a float's portal as a direct `body` child (for example `body > [data-radix-popper-content-wrapper]`) no longer matches when the float is composed inside an overlay. Select the float's `data-slot` instead.

  `Combobox.Content` (renders in place), `MultiSelect.Content` (portals into the overlay's `data-mantle-modal-content`), and `Toast` (sonner's own viewport, far above both tiers) keep their placement.

## 0.83.7

### Patch Changes

- [#1441](https://github.com/ngrok/mantle/pull/1441) [`d9829f3`](https://github.com/ngrok/mantle/commit/d9829f348b016b1207b4db1a037f8e379f4ef283) Thanks [@forzalupo](https://github.com/forzalupo)! - `Sidebar` ships a narrower default expanded panel: `--sidebar-width` is now `13rem` (208px), down from `16rem` (256px). `--sidebar-row-width` follows to `12rem` (192px), so menus floored at that token stay flush with a row.

  Override `--sidebar-width` (on `Sidebar.Nav` or at `:root`) if you want the previous width back. See https://mantle.ngrok.com/components/navigation/sidebar#width.

## 0.83.6

### Patch Changes

- [#1432](https://github.com/ngrok/mantle/pull/1432) [`391093a`](https://github.com/ngrok/mantle/commit/391093afd7216dab1ccbd1ae554eccf1b4a6c8df) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add three Breadcrumb pieces for the crumbs that are not plain links, all documented on the [Breadcrumb page](https://mantle.ngrok.com/components/navigation/breadcrumb):

  - `Breadcrumb.Label` — the crumb that is not a link: a level with no page of its own, such as a section whose index URL only redirects (`Settings` in `Settings > General`). It renders a muted `<span>` with `data-slot="breadcrumb-label"`, no `href`, and no `aria-current`, and supports `asChild` like every other part.
  - `Breadcrumb.Skeleton` — the placeholder crumb for a label that is still loading: one `<li>` rendered as a crumb-sized pulsing bar (`data-slot="skeleton breadcrumb-skeleton"`), plus a screen-reader-only `role="status"` announcement (`label` defaults to "Loading breadcrumbs…"). The bar is `w-24` by default; pass a `w-*` utility for a best-guess width, so the row keeps its shape when the real crumbs arrive.
  - The route-trail model, exported from `@ngrok/mantle/breadcrumb` and router-agnostic: the `routeBreadcrumb` factory creates link, label, and content crumbs as a discriminated `Crumb` union; `buildCrumbs` derives a `ResolvedCrumb` trail from any matches carrying `id`, `pathname`, and `handle` (react-router's `UIMatch` satisfies this structurally); `hasBreadcrumb` is the type guard; `BreadcrumbHandle<TMatch>` types a route's `handle` export.

  The [breadcrumbs-from-routes recipe](https://mantle.ngrok.com/recipes/breadcrumbs-from-routes) now builds on these exports, so the only file an app copies is the renderer. It covers the prefix crumb (`routeBreadcrumb.label`) and the query-backed crumb: a content crumb shares the page's query and falls back to `Breadcrumb.Skeleton` while the query is pending.

## 0.83.5

### Patch Changes

- [#1412](https://github.com/ngrok/mantle/pull/1412) [`3d5b964`](https://github.com/ngrok/mantle/commit/3d5b964b306d5cc8ac44014be167cbd09e504a00) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `IconButton` gains the `filled` appearance, and narrows `intent` to `"neutral"`.

  Before this, `IconButton` stopped at `ghost` and `outlined`. A primary action that happened to be icon-only had
  no way to carry the weight its text-labelled sibling carried, so call sites either dropped to `outlined` or
  hand-rolled the fill. `filled` closes that: `appearance="filled" intent="neutral"` is the same solid box on both
  components.

  `intent` now takes `"neutral"` alone. An icon carries no text to name the action a tone colors, so an accent or
  danger icon button reads as decoration rather than as a warning. `intent="accent"` and `intent="danger"` are a
  type error on `IconButton` and on the wrappers that forward the prop — `Dialog.CloseIconButton`,
  `Sheet.CloseIconButton`, `Field.HelpTrigger`, `DataTable.ExpandButton`, and `Sidebar.Trigger`. Reach for `Button`
  where the tone carries meaning. The prop stays required, so a call site reads the same on both components, and a
  later widening costs no second break. `data-intent` is still stamped, always `"neutral"`.

  `link` stays off the appearance union. An icon-only link has no text to read as a link.

  One shared pair also drifted between the two components. `Button`'s `outlined` + `neutral` kept its accent border
  while focused and hovered, but dropped back to the resting border the moment the button was pressed;
  `IconButton` held the accent border through the press. `Button` now holds it too, so a focused button and a
  focused icon button draw the same border for the whole click.

  ```tsx
  <IconButton appearance="filled" intent="neutral" icon={<PlusIcon />} label="Create endpoint" />
  <IconButton appearance="ghost" intent="neutral" icon={<TrashIcon />} label="Delete endpoint" />
  ```

- [#1425](https://github.com/ngrok/mantle/pull/1425) [`25ed46c`](https://github.com/ngrok/mantle/commit/25ed46c5c85807967f26df8f3e0cfbed626991df) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `terraform` and `tf` join the supported code block languages. `mantleCode("terraform")`, Markdown fences, and the server highlighter render HCL with Shiki's Terraform grammar, which ships in the existing `shiki` dependency.

  Terraform blocks fold as bracket pairs — `resource "type" "name" { … }`, object values, and multi-line lists all get gutter toggles. Indentation normalizes to spaces, which matches `terraform fmt`.

- [#1419](https://github.com/ngrok/mantle/pull/1419) [`5ee7365`](https://github.com/ngrok/mantle/commit/5ee736595b0106d2fb873e93e3501610cafbd2d8) Thanks [@forzalupo](https://github.com/forzalupo)! - `TextArea` now renders its default appearance at the same font size as `Input` and `Select`, and its
  `monospaced` appearance a step smaller.

  The default (non-monospaced) `TextArea` only set `pointer-coarse:text-base`, so on a fine pointer (desktop) it
  had no font-size class and fell back to the 16px UA/root default — 2px larger than the `text-sm` (14px) that
  `Input` and `Select` use. Adding the missing `text-sm` base brings it in line: 14px on desktop, 16px on touch,
  matching the other form controls.

  The `monospaced` appearance drops from the arbitrary `0.8125rem`/`0.9375rem` sizes to `text-xs/5` on desktop
  (12px font with the `text-sm` `1.25rem` line-height, so its rows and baseline stay aligned with the default
  appearance) and `pointer-coarse:text-base` (16px) on touch. The 16px touch size matches the other form
  controls and, crucially, stays at or above the 16px threshold that iOS Safari uses to decide whether to
  auto-zoom into a focused field — so tapping the monospaced textarea on iOS no longer triggers a zoom.

## 0.83.4

### Patch Changes

- [#1409](https://github.com/ngrok/mantle/pull/1409) [`272814d`](https://github.com/ngrok/mantle/commit/272814d08655ece08f0c8ece1d1d6caf2b4116aa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Alert.ExpandButton` renders its caret through `Button`'s `icon` slot, rather than as a third child beside the
  count and the word.

  The slot is what the caret wanted all along. It sizes the glyph, holds it at `shrink-0`, tightens the padding on
  its side, and hands its place to the spinner when a button loads. `iconPlacement="end"` keeps the caret where it
  has always drawn, after the label.

  The control renders `+3 more ⌄` as it did before, and the count keeps the `min-width` that stops a two-digit
  count from shifting the label. Its own padding moves to `ps-1.5 pe-1`, which keeps the caret side `0.125rem`
  tighter than the text side.

  That last part is worth knowing at any call site. A button with an icon tightens the icon side through a `ps-*`
  or `pe-*` longhand, and a `px-*` override cannot beat a longhand — both survive the class merge, and Tailwind
  emits the longhand last. Override the padding of a button with an icon in longhands too.

- [#1409](https://github.com/ngrok/mantle/pull/1409) [`272814d`](https://github.com/ngrok/mantle/commit/272814d08655ece08f0c8ece1d1d6caf2b4116aa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Button` and `Badge` render their label slot with `display: contents`, so the wrapper 0.83.3 added changes no
  layout.

  That release wrapped `children` in a `<span data-slot="button-label">` to keep a browser translation engine
  from crashing the page. The span was also a box, which made every child one flex item: a call site that passed
  more than one child lost the container's `gap` between them, and a `min-width` on a child lost the formatting
  context that held it. `Alert.ExpandButton` rendered `+3more` instead of `+3 more ⌄`.

  The span now generates no box. Every child is a flex item of the button or the badge again, the `gap` falls
  between them, and a child's own width applies — the layout matches the release before the wrapper. The span
  stays in the DOM, so the crash fix stands: an icon's `insertBefore` still names an element, never a text node
  the engine reparented.

  This restores the shape a chip or a picker trigger needs, where the label absorbs the slack between two icons:

  ```tsx
  <Button
  	appearance="outlined"
  	intent="neutral"
  	className="max-w-48 min-w-0 justify-start"
  	icon={<KeyIcon />}
  >
  	<span className="min-w-0 flex-1 truncate text-left">{selectedLabel}</span>
  	<CaretDownIcon />
  </Button>
  ```

  `flex-1` and `min-w-0` reach that span only while it is a flex item of the button, so the wrapper's box dropped
  both and the label pushed past `max-w-48` instead of clamping.

  `Anchor` is unchanged. Its label span never changed layout, because an anchor lays its children out in inline
  flow.

- [#1409](https://github.com/ngrok/mantle/pull/1409) [`272814d`](https://github.com/ngrok/mantle/commit/272814d08655ece08f0c8ece1d1d6caf2b4116aa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Slot` now renders `translate="no"`, so a browser translation engine skips the passcode character
  inside it.

  A one-time passcode is never translatable. An engine that treats the character as prose shows the reader a
  character the code does not contain, and the reader types it back.

  The attribute also protects the render. Google Translate wraps each text node in a `<font>`, which detaches
  the node React holds. The next keystroke then makes React remove a node its parent no longer owns, and the
  DOM raises `NotFoundError` — which tears down the root when no error boundary sits above it. Backspacing a
  digit on a translated page hit this. `translate="no"` prevents it, because the engine never enters the slot.

  The slot omits `translate` from its props type, so passing it is a compile error, and it stamps the attribute
  after the props spread, so a wider props object cannot carry a value past the type either. `Kbd` and
  `CodeBlock.Code` already lock the attribute the same way.

  ```tsx
  import { OtpInput } from "@ngrok/mantle/otp-input";

  // <div data-slot="otp-input-slot" … translate="no">4</div>
  <OtpInput.Root maxLength={6}>
  	<OtpInput.Group>
  		<OtpInput.Slot index={0} />
  	</OtpInput.Group>
  </OtpInput.Root>;
  ```

## 0.83.3

### Patch Changes

- [#1405](https://github.com/ngrok/mantle/pull/1405) [`aebf20c`](https://github.com/ngrok/mantle/commit/aebf20cad8f821fe0c06bd0f687430c49e8c7b2f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Popover` and `HoverCard` now export an `Arrow` part — a tip that points from the content at what it is anchored
  to. Render it as a child of the content:

  ```tsx
  import { Button } from "@ngrok/mantle/button";
  import { Popover } from "@ngrok/mantle/popover";

  <Popover.Root>
  	<Popover.Anchor asChild>
  		<button type="button">Anchor</button>
  	</Popover.Anchor>
  	<Popover.Trigger asChild>
  		<Button type="button" appearance="outlined" intent="neutral">
  			What moved?
  		</Button>
  	</Popover.Trigger>
  	<Popover.Content side="right">
  		<Popover.Arrow />
  		<p>Products moved up here.</p>
  	</Popover.Content>
  </Popover.Root>;
  ```

  Radix positions the part with floating-ui's arrow middleware, so the tip stays centered on the anchor when
  collision detection shifts or flips the content. A hand-rolled tip is a fixed offset, so it drifts off the anchor as soon as the
  content moves, and it needs a pinned `align` per anchor to land on the right row at all.

  Mantle styles the tip to read as a continuation of the content's edge. `Popover.Content` and
  `HoverCard.Content` both paint a `bg-popover` fill behind a `border-popover` edge, and Radix renders the arrow
  as an `svg`, where `bg-*` paints nothing. Each arrow is therefore two layers: a polygon filled with the popover
  surface, and a polyline that strokes the two slanted edges only. The base carries no stroke and sits 1px inside
  the content, so the fill covers the content's own border across the base and the two border lines read as one.

  The tip carries its own shadow, built from the same `--shadow-color` and `--shadow-first-opacity` tokens the
  content's `shadow-md` uses. `box-shadow` stops at the content's border, so a tip without one reads as pasted on.
  A `clip-path` trims that shadow at the base, because the arrow paints above the content and the shadow would
  otherwise darken the content's interior. It is one wide, faint layer, matching what the content's shadow leaves
  along the edge the tip grows out of — a tighter layer muddies a shape this small. The offsets are symmetric,
  since Radix rotates the arrow's wrapper per side and an offset shadow would swing with it.

  `Popover.Content` and `HoverCard.Content` now set `position: relative`. The arrow's wrapper is absolutely
  positioned, and the open animation's `scale` made the content that wrapper's containing block for the length of
  the animation and no longer — which moved the arrow 1px the moment the animation ended. Positioning the content
  keeps the containing block the same before, during, and after. Two side effects a consumer can observe: an
  absolutely-positioned child of the content now anchors to the content, and the content's `z-50` now applies to
  the content itself rather than only being read off it, so the content is a stacking context.

  The border stroke is 1.5px against the content's 1px border. Antialiasing spreads a diagonal hairline across
  two device rows at partial coverage, so a geometric 1px reads thinner than the content's axis-aligned edge.
  Measured against that edge at both 1x and 2x, 1.5 is the width that matches it.

  `data-slot` is `popover-arrow` and `hover-card-arrow`. `width` defaults to `14` and `height` to `7`; Radix adds
  the measured height to `sideOffset`, so the tip lands `sideOffset` pixels from the anchor. Neither part takes
  `asChild`, because a swapped element loses the two-layer shape — restyle with `className` (`fill-*` for the
  surface, and target the `polyline` child for the edge), remembering that the part already sets `filter` and
  `clip-path`.

  `Tooltip` needs no new part: `Tooltip.Content` already renders its own arrow.

- [#1405](https://github.com/ngrok/mantle/pull/1405) [`aebf20c`](https://github.com/ngrok/mantle/commit/aebf20cad8f821fe0c06bd0f687430c49e8c7b2f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Code`, `Kbd`, `CodeBlock.Code`, and `CodeBlock.Title` now render `translate="no"`, so a browser translation
  engine skips the text inside them.

  A translation engine translates the text inside `<code>` and `<kbd>` like any other prose. A translated CLI
  flag, YAML key, env var, or shortcut key is wrong, and the reader copies it anyway. `translate` is the standard
  way to mark a subtree an engine must skip, and code content is the clearest place to set it, because code must
  never be translated.

  The attribute also protects the render. Google Translate replaces each text node with a `<font>` wrapper, which
  detaches the text nodes React holds. React then either writes an update into a node the DOM no longer shows —
  stale text, no error — or calls `removeChild` on a node that moved and throws `NotFoundError`, which tears down
  the root when no error boundary sits above it. `translate="no"` on the element, or on any ancestor, prevents
  both, because the engine never enters the subtree.

  Two of the four lock the attribute, and two leave it overridable, on whether the part can ever hold prose.

  `Kbd` and `CodeBlock.Code` lock it. A key and a block of code are never translatable, so both omit `translate`
  from their props type — passing it is a compile error — and both stamp the attribute after the props spread, so
  a wider props object cannot carry a value past the type either.

  `Code` and `CodeBlock.Title` keep the prop. `Code` also styles terms that are not code, and `CodeBlock.Title`
  takes arbitrary children, so `translate="no"` is a default rather than a rule: pass `translate="yes"` when the
  content is prose.

  ```tsx
  import { Code } from "@ngrok/mantle/code";
  import { Kbd } from "@ngrok/mantle/kbd";

  // <code data-slot="code" … translate="no">npm install</code>
  <Code>npm install</Code>;

  // <kbd data-slot="kbd" … translate="no">K</kbd>
  <Kbd>K</Kbd>;

  // <code data-slot="code" … translate="yes">dashboard</code>
  <Code translate="yes">dashboard</Code>;
  ```

  `CodeBlock.Title` is included because the title usually names a file — `example.ts` — and a translated filename
  names a file that does not exist.

- [#1408](https://github.com/ngrok/mantle/pull/1408) [`0f50685`](https://github.com/ngrok/mantle/commit/0f5068570c3e105a800f0b32e140f761f8c59871) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix a crash on browser-translated pages. `Button` threw `DOMException: Failed to execute 'insertBefore' on 'Node'` the moment `isLoading` turned on, which tore down the React root and blanked the page. `Badge`, `Anchor`, `DataTable.HeaderSortButton`, and `DataTable.ActionHeader` shared the same failure.

  Google Translate wraps each text node in a `<font>` element, which reparents the original node: React's reference to it stays alive, but its parent is now the `<font>`. An `insertBefore` aimed at that node then names a child its parent no longer owns, and the DOM raises `NotFoundError`. Every affected component rendered a conditional element immediately before bare `children`, so the first click of any submit button threw before the loading spinner could render.

  `Button`, `Badge`, and `Anchor` now render `children` inside a span carrying a new `data-slot` — `button-label`, `badge-label`, and `anchor-label`. Each one is public API: target it to style the label, for example with `min-w-0 truncate` to clamp a long one. `DataTable.HeaderSortButton` keeps its screen-reader sort announcer mounted at all times, and `DataTable.ActionHeader` renders its sticky-column indicator after `children`.

  One layout note. The label is a single flex item, so `Button`'s and `Badge`'s `gap` falls between the icon slot and the label, never between two `children`. A call site that passed an icon as a child instead of through `icon` loses that gap, and `<Button icon={<PlusIcon />}>Create endpoint</Button>` is the intended shape. A call site that keeps a trailing hint as a child owns its own spacing.

## 0.83.2

### Patch Changes

- [#1398](https://github.com/ngrok/mantle/pull/1398) [`60057c6`](https://github.com/ngrok/mantle/commit/60057c6721ff4b47f1dc6b86e2cd9aacd26c2f8a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart` bars now grow with the category spacing instead of stopping at 24px, so a chart with few categories
  no longer reads gap-toothed.

  Seven days across a wide card used to paint 24px bars inside a 93px step, which left 69px of air beside every
  bar. A bar now fills its slot up to a cap of 60% of one step, floored at the old 24px and ceilinged at 64px:
  those seven bars paint about 56px.

  - **A dense chart is untouched.** The floor and the fill rule meet at a step of exactly 40px, so every chart
    whose categories sit closer than that paints the pixels it painted before.
  - **The ceiling stops the other extreme.** Two categories across a 650px plot would fill 195px each unclamped,
    and a bar that wide reads as a panel rather than a mark.
  - **Grouped series split the band as before,** and each bar fills its own slot up to the same cap, so a group
    tightens rather than outgrowing its category.
  - **Horizontal bars follow the same rule** on their own band axis.

  The thickness reads the step alone, so the same data at the same width always paints the same pixels, and the
  curve rises with no jump at either clamp — a row arriving or a container resize can never pop the bars to
  another width. `chart/bar-geometry.test.ts` pins the rule and
  `chart/bar-thickness.browser.test.tsx` measures the painted bars.

  There is no `barSize` prop, and this adds none: bar thickness stays a property of the layout.

  Docs: https://mantle.ngrok.com/components/charts/bar-chart#barchartbar

- [#1398](https://github.com/ngrok/mantle/pull/1398) [`60057c6`](https://github.com/ngrok/mantle/commit/60057c6721ff4b47f1dc6b86e2cd9aacd26c2f8a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `BarChart.Root`, `LineChart.Root`, `AreaChart.Root`, and `ScatterPlot.Root` now paint a `decorative` chart
  neutral: every series wears the new `--color-chart-decorative` fill instead of its categorical slot.

  A decorative chart is the backdrop behind an empty-state message. Its values are not information, so nothing
  about a mark may read as a series — the fill outranks both `seriesSlot` and a series' own `color`, and it
  reaches the canvas, the legend swatches, and the tooltip strokes from one place. Slots keep resolving
  underneath it, so a chart that leaves `decorative` gets its palette back unshuffled.

  **The fill is also what keeps an overlaid message readable, with no help from the call site.**
  `Empty.Description` sits on `text-muted`, which measures 4.88:1 on a bare light card — 0.38 over the 4.5:1
  floor for 14px text, so any tint under that copy spends the headroom. `--color-chart-decorative` is the
  darkest neutral step that still clears the floor in all four themes: 4.56:1 in light, 4.93:1 in dark, 9.08:1
  in light-high-contrast, and 8.14:1 in dark-high-contrast. `chart/decorative-contrast.test.tsx` measures every
  theme, and `chart/decorative-paint.browser.test.tsx` samples the painted canvas.

  - **`--color-chart-decorative` is a new token, one per theme, aliased to that theme's `neutral-200`.**
    Redeclare it on a Root to retune one chart —
    `className="[--color-chart-decorative:var(--color-neutral-100)]"` — and re-measure the copy against the
    value you pick.
  - **No scrim, no dimming, and no blur.** A blur leaves the color under the middle of a mark where it was, and
    dimming a categorical slot far enough to rescue `text-muted` erases the chart.

  Every `decorative` chart picks the fill up with no call-site change. Drop an `opacity-*` you added to a
  decorative chart to tame its colors — the fill replaces it, and dimming on top only washes the marks out.

  An interactive chart is unchanged. It carries real data, so it is never a backdrop.

  Docs: https://mantle.ngrok.com/components/charts/bar-chart#decorative-charts

- [#1401](https://github.com/ngrok/mantle/pull/1401) [`b53e6fb`](https://github.com/ngrok/mantle/commit/b53e6fbe91a6062008fa2feffe397f62d0650ba1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Sidebar.Header` now stacks rows below its alignment band, so a pinned search row can sit under the product
  switcher without resizing the `AppLayout.Header` toolbar.

  `--sidebar-header-height` did two jobs at once: it fixed the header's height, and it named the band an
  `AppLayout.Header` toolbar matches. Stacking a switcher row and a `Sidebar.SearchTrigger` in the header
  therefore meant raising the token, which grew the toolbar from 54px to 78px and left neither row on the
  toolbar's center.

  The header is now a grid whose first track is that token. Its first child centers on the band, every later
  child takes its own row below, and the header grows to fit. The toolbar keeps matching the switcher row alone:

  ```tsx
  <Sidebar.Header>
  	{/* the first child keeps the band, so the toolbar keeps its 54px */}
  	<Sidebar.SwitcherTrigger>…</Sidebar.SwitcherTrigger>
  	{/* its own row below, pinned above the scrolling body */}
  	<Sidebar.SearchTrigger>…</Sidebar.SearchTrigger>
  </Sidebar.Header>
  ```

  Rows after the first stack flush, the way rows stack in `Sidebar.Footer` — the band's own lower half is the
  space between them. The second row also inherits the header's gutter, so it lines up with the navigation rows
  without a copy of `Sidebar.Body`'s padding. The header reserves no scrollbar gutter, so on a platform whose
  scrollbars take space the row runs wider than the rows inside `Sidebar.Body`.

  A single-row header with no layout overrides on it renders exactly as before, pixel for pixel. If you already
  stack two rows in `Sidebar.Header`, check three things:

  - **Delete the `--sidebar-header-height` override you raised for the taller header.** The token is now the
    first row's band, so a raised value moves the switcher row and the toolbar down together while the header
    keeps growing for the second row — and everything below the header moves down with it.
  - Keep the aligned row as the header's **first direct child**. A wrapper around both rows takes the band
    itself, and a first row taller than the band overflows it — raise the token instead.
  - The header is a grid now, so `items-*` is what centers the first row on the band (under the old flex column
    it only moved rows horizontally), a flex property on a direct child (`flex-1`) no longer sizes it, and a
    `className` that replaces the header's `display` drops the band with it.

## 0.83.1

### Patch Changes

- [#1395](https://github.com/ngrok/mantle/pull/1395) [`f5a47f4`](https://github.com/ngrok/mantle/commit/f5a47f4cb2059b8a3dd6e8e22c57a2f203b2b754) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `@ariakit/react` runtime dependency from 0.4.35 to 0.4.36.

  `Combobox.Root` and `MultiSelect.Root` pass their props to Ariakit's `ComboboxProvider`, and their prop
  types are Ariakit's `ComboboxProviderProps`, so 0.4.36's store changes reach both:

  - **The combobox store now separates the input text from the selection.** `inputValue`,
    `defaultInputValue`, and `setInputValue` control the query text. Ariakit marks the older `value`,
    `defaultValue`, and `setValue` names deprecated — they still work, and code that controls a
    `Combobox.Root` query through `value` / `setValue` should move to `inputValue` / `setInputValue`.
  - **The store gained `selectOnMove`**, which selects the active item as the user moves through the list
    with the popover open. It defaults to `false`, so no existing call site changes.
  - **`Combobox.Content` and `MultiSelect.Content` are Ariakit `ComboboxPopover`s**, so three of its fixes
    reach them:
    - A click on the popover's empty space no longer pulls focus into the popover, which used to leave the
      arrow keys unable to move through the items.
    - A non-modal popover now honors a consumer's `getPersistentElements` callback, so interacting with the
      elements it returns no longer dismisses the popover.
    - An item no longer renders as a tab stop for a frame while the list mounts.
  - **A combobox popover now closes across a same-origin iframe boundary** — when focus moves from an
    embedded popup to the ancestor document, or when a pointer interaction happens in an existing sibling
    frame. Ariakit still ignores a real browser or application window blur.

  Mantle's own API does not change.

- [#1392](https://github.com/ngrok/mantle/pull/1392) [`ed5b1e6`](https://github.com/ngrok/mantle/commit/ed5b1e6f786fdf3947081028a03db8562ba15846) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `appearance` to `Dialog.Content`, so a full-page or edge-to-edge dialog is one prop instead of a
  class recipe.

  ```tsx
  // a card, capped — the default, unchanged
  <Dialog.Content preferredWidth="max-w-2xl">

  // fills the 16px-inset box, still a rounded card
  <Dialog.Content appearance="full-page">

  // fills the whole viewport, square and unbordered
  <Dialog.Content appearance="full-bleed">
  ```

  | `appearance`   | Width                      | Viewport inset | Corners and border   |
  | -------------- | -------------------------- | -------------- | -------------------- |
  | `"centered"`   | capped at `preferredWidth` | 16px           | rounded and bordered |
  | `"full-page"`  | fills the box              | 16px           | rounded and bordered |
  | `"full-bleed"` | fills the box              | none           | square, no border    |
  - **Every dialog already sat 16px from each viewport edge.** `Dialog.Content` positions itself inside a
    `fixed inset-4` wrapper, which nothing documented, so filling that box meant discovering
    `preferredWidth="max-w-none"` and adding `h-full` by hand. Going edge to edge meant more: the wrapper takes
    no props, so the only way out was `fixed inset-0` on the content, which escapes the wrapper only because the
    wrapper happens not to be a containing block for fixed elements. `appearance="full-bleed"` sets the
    wrapper's inset directly instead.
  - **The three values move together as one decision**, because a dialog that fills the viewport has no width
    left to cap and no corner left to round. `preferredWidth` therefore belongs to `"centered"` only —
    `<Dialog.Content appearance="full-bleed" preferredWidth="max-w-lg" />` is a type error rather than a prop
    that silently does nothing. A computed `appearance` still typechecks, so a consumer can toggle between
    appearances from state.
  - **`"full-bleed"` keeps its backdrop.** The content opens at `zoom-in-95`, so a sliver of viewport edge stays
    uncovered for the length of the animation, and the overlay is what fills it.
  - **`Dialog.Content` now stamps `data-appearance`** with the resolved value, so consumer CSS can target a
    full-bleed dialog without threading a class through.
  - `appearance` defaults to `"centered"`, which paints exactly what `Dialog.Content` painted before, so no
    existing call site changes.

  `Dialog` also ships its first test file, covering the three appearances, the width cap, dismissal, and the
  type-level contract.

  Docs: https://mantle.ngrok.com/components/overlays/dialog#full-page-dialog

## 0.83.0

### Minor Changes

- [#1380](https://github.com/ngrok/mantle/pull/1380) [`c2f1cb0`](https://github.com/ngrok/mantle/commit/c2f1cb0c681d674b60cf0ec978cdf95bfb9db7dc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add **`Avatar`** — a small image representing a person or an account, with a text or icon fallback for when
  there is no picture, or before one loads. Import from `@ngrok/mantle/avatar`.

  ```tsx
  import { Avatar } from "@ngrok/mantle/avatar";

  // an account: a rounded square whose color is derived from its id
  <Avatar.Root appearance="square" colorSeed={account.id}>
  	<Avatar.Fallback name={account.name} />
  </Avatar.Root>

  // a person: a circle, with the fallback covering the load and any failure
  <Avatar.Root>
  	<Avatar.Image src={user.avatarUrl} alt="Jane Doe" />
  	<Avatar.Fallback name="Jane Doe" />
  </Avatar.Root>
  ```

  - **`Avatar.Root`** owns the shape, size and surface. `appearance="circle"` (default) is a person;
    `appearance="square"` is a rounded square for the things people belong to — an account, workspace, or team.
    Keeping the two shapes distinct is what lets a row showing both stay legible without labels. It is `size-7`
    and `shrink-0`, so the flex rows an avatar usually sits in cannot squeeze it; `className` merges last, so
    `className="size-10"` wins.
  - **`colorSeed`** hashes a stable id into one of 17 swatches and switches the foreground to
    `text-static-white`, so a subject keeps its color across renders, sessions, devices and the server with
    nothing stored. Seed it with an **id, not a display name** — a rename would otherwise recolor the avatar.
    Omit it for a neutral surface.
  - **`Avatar.Image`** is a plain `<img>` layered over the fallback — no wrapper library, no loading state. The
    server renders it, the browser fetches while it parses HTML, and a cached image is on screen in the first
    frame; a loading one shows initials through it, and a failed one unmounts itself and reveals them again.
    `onError` runs first and can `preventDefault()` to keep the image mounted, and changing `src` is always a
    fresh attempt. Its **`alt` is required** — stricter than the `<img>` element, because an avatar is the one
    image everyone forgets and an `<img>` with no `alt` announces its URL. Pass `alt=""` when adjacent text
    already names the subject, which is the common case.
  - **`Avatar.Fallback`** takes either `children` (an icon, a monogram) or `name`, which renders at most two
    uppercase initials — punctuation stripped, code points kept whole so an emoji-leading name survives, casing
    locale-invariant so SSR and the client agree. The two are mutually exclusive in the type. Derived initials
    are `aria-hidden`, because they abbreviate a name the page already carries beside the avatar; announcing them
    would read it twice ("A C Acme Corp"). Name the root (`role="img"` + `aria-label`) when the avatar is the only
    thing identifying its subject.
  - Every part takes `asChild` and stamps `data-slot` (`avatar`, `avatar-image`, `avatar-fallback`), joining an
    ancestor-forwarded chain rather than replacing it. `Avatar.Root` renders a `<span>`, so it stays valid inside
    the `<button>` of a switcher row.

  **`Sidebar.AccountAvatar` and `Sidebar.UserAvatar` are removed.** They were the same component twice, scoped to
  a place an avatar has no reason to be scoped to — the sidebar — which is why the ngrok dashboard already
  hand-rolled its own copy of the initials and swatch logic beside them. Migration:

  ```tsx
  // before
  <Sidebar.AccountAvatar accountId={account.id} accountName={account.name} />
  // after
  <Avatar.Root appearance="square" colorSeed={account.id}>
  	<Avatar.Fallback name={account.name} />
  </Avatar.Root>

  // before
  <Sidebar.UserAvatar alt="Jane Doe" />
  // after
  <Avatar.Root aria-label="Jane Doe" className="text-muted" role="img">
  	<Avatar.Fallback>
  		<UserIcon className="size-4" />
  	</Avatar.Fallback>
  </Avatar.Root>

  // before — with a photo
  <Sidebar.UserAvatar src={user.avatarUrl} alt="Jane Doe" />
  // after
  <Avatar.Root>
  	<Avatar.Image src={user.avatarUrl} alt="Jane Doe" />
  	<Avatar.Fallback name="Jane Doe" />
  </Avatar.Root>
  ```

  The swatch palette and its hash are unchanged, so accounts keep the colors they already have. Two behavior
  notes: the person silhouette is gone in favor of any icon you compose (the docs use Phosphor's `UserIcon`), and
  `data-slot="sidebar-account-avatar"` / `"sidebar-user-avatar"` become `"avatar"` — update any selector or test
  matching them.

  Docs: https://mantle.ngrok.com/components/data-display/avatar

- [#1382](https://github.com/ngrok/mantle/pull/1382) [`2f1d03c`](https://github.com/ngrok/mantle/commit/2f1d03c4da2e7d059b1535c8e862de738ae00bd7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Command: a search trigger, a stateful `DialogRoot`, and the `⌘K` shortcut.**

  **`Command.SearchTrigger`** is a new part that makes any control behave like a search field that opens the palette. It renders no DOM of its own — it clones its single child — so presentation belongs entirely to that child and the part never has an opinion about how the trigger looks or how it behaves in a collapsed sidebar rail. The child stays a `<button>`, not a text field: it opens a modal palette, so it announces "has popup dialog" while looking like a field. Because a search-shaped control invites typing, typing works — a printable keystroke or a paste opens the palette with that text already in `Command.Input`, so no character is lost.

  It ships the accessibility rather than leaving it to the call site: `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`, `data-state`, and focus restoration come from the dialog trigger it composes; `aria-keyshortcuts` announces the `⌘K` binding that is usually drawn but never spoken; and it adds no accessible name, so the child's visible label is the name and the two cannot drift apart. Its `data-slot="command-search-trigger"` joins ahead of the child's own.

  `Command.DialogRoot` is now a real state owner instead of an alias for `Dialog.Root`. It owns:

  - **The open state**, controlled (`open` / `onOpenChange`) or uncontrolled (`defaultOpen`) — unchanged for existing consumers.
  - **The query text**, which is what makes seeding work: the seed and the open state land in one state update, so `Command.Input` mounts with the character already in it rather than racing the dialog's mount. Every open starts from a known query — the seed, or empty — so dismissing and reopening never resurrects the previous search. Read it with `useCommandDialog().query` when your palette does its own matching; `Command.Input` still accepts `value` to take the query over completely.
  - **The `⌘K` / `Ctrl+K` shortcut**, new and on by default (`keyboardShortcut`). It claims the event (Firefox binds `⌘K` to its own search bar), keeps the two platform modifiers distinct so macOS's native `Ctrl+K` still works, has exactly one owner per window so two palettes never open on one keypress, and yields inside `contenteditable` hosts and `<textarea>`s where `⌘K` is already bound.

  **If you already bind `⌘K` yourself, pass `keyboardShortcut={false}`** — otherwise the chord has two owners after this upgrade. `Command.SearchTrigger` then adds no `aria-keyshortcuts`, and `useCommandDialog().keyboardShortcut` reports the same flag so your row can drop its visible `⌘K` hint too — the UI never advertises a binding mantle does not own.

  Also new, for triggers that cannot use `Command.SearchTrigger` at all: `useCommandDialog()` (`open`, `setOpen`, `openWithQuery`, `toggle`, `query`, `setQuery`, `keyboardShortcut`), and the pure helpers `searchActionFromKeyDown` / `searchActionFromPaste`, which classify a keystroke or paste into a `SearchAction` — `seed`, `open`, or `ignore`. They handle the cases a hand-rolled `event.key.length === 1` check gets wrong: `Space` seeding a stray space, astral characters counted as two and dropped, composition in an input method editor silently doing nothing, and paste doing nothing at all.

  `Command.DialogContent` now takes over the dialog's initial focus so the caret lands at the end of a seeded query — Radix's own open-autofocus selects the focused field's whole value, which would make the first keystroke after a seeded open replace the seed instead of extending it.

  In a sidebar, the control it wraps is [`Sidebar.SearchTrigger`](https://mantle.ngrok.com/components/navigation/sidebar#sidebarsearchtrigger) — see that component's own release note.

  Docs: https://mantle.ngrok.com/components/navigation/command

- [#1341](https://github.com/ngrok/mantle/pull/1341) [`6793a7c`](https://github.com/ngrok/mantle/commit/6793a7c5f5d52b8b0192ccdab1edcf2551f8ea10) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add **`invert-theme`** — a first-class class that renders a DOM subtree in the opposite theme.

  Add the `invert-theme` class to any element and its subtree renders in the opposite theme of the page: light ⇄ dark and light-high-contrast ⇄ dark-high-contrast. The island is styled by the opposite theme's own definitions (each theme block's selector list also targets `.invert-theme` subtrees on its pair partner's pages), so every mantle component and color token inside works there — no conditional rendering, no per-component overrides.

  **Action required if you pass `forceTheme` anything other than `"dark"`.** `forceTheme` now belongs on four components, not one. Applying the pair partner means a forced page has the opposite theme's stylesheet live, so the theme class on `<html>` is what decides which one wins. `ThemeProvider`, `PreventWrongThemeFlashScript`, `preventWrongThemeFlashScriptContent()`, and `useInitialHtmlThemeProps` all accept `forceTheme` and pin the class, `data-applied-theme`, and the pre-paint write to it. **If you use `forceTheme` on `MantleStyleSheets`, pass the same value to those too** — otherwise a user whose stored preference resolves to dark gets `<html class="dark">` on a `forceTheme="light"` page and it paints dark. Before this release `forceTheme="light"` rendered no link tags at all, so the same page painted light. `forceTheme="dark"` renders and applies exactly what it did before, so it needs no change. The stored preference is still read and `setTheme` still writes it, so `data-theme` and theme switchers are unaffected. See [Locking a page to one theme](https://mantle.ngrok.com/components/primitives/theme#locking-a-page-to-one-theme).

  - `MantleStyleSheets` now applies theme _pairs_ together: the active theme's pair partner also gets `media="all"`, so inverted islands always have their opposite theme's CSS applied. `forceTheme` renders the forced theme's pair of link tags (`forceTheme="light"` now renders the dark link).
  - **An applied theme now outranks the stored preference in the CSS.** Every theme block guards its `data-theme` selector with `:not([data-applied-theme])`, so `[data-theme="dark"]` no longer selects the dark block on a page whose `data-applied-theme` says otherwise. This is what makes a forced page hold its theme while `data-theme` keeps the preference for the theme switcher. `data-theme` on its own still selects a theme, so a consumer who sets it without a provider is unaffected. If you set both attributes yourself to disagreeing values, the applied one now wins.
  - **Payload note.** Applying the pair partner makes it render-blocking, so a light page now blocks first paint on `mantle-dark.css` (~16 KB raw / ~4.5 KB gzip) and a high-contrast page on both high-contrast sheets (~30 KB raw / ~8.4 KB gzip combined), whether or not it renders an island. There is no opt-out. `mantle.css` itself grows only by what islands need — from ~34 KB to ~53 KB raw, and from ~8 KB to ~13 KB gzip: Tailwind's default light palette is materialized in a rule scoped to the island selector, so it never reaches `:root` and cannot override a consumer's own `@theme { --color-<ramp>-<stop>: … }`. The flip side is that an island restores mantle's pinned defaults, so a ramp you rebrand applies to the page but not inside an island.
  - `Sandbar`'s floating panel is now an `invert-theme` island: the bar, its buttons, and any custom composed children all render inverted from the page theme in all four themes — matching the origin design.
  - Documented on the Theme page, including the limitations: portaled floating content escapes the island (pass `invert-theme` to the floating part's `className`), theme-variant utilities (`dark:*`, …) keep page-theme semantics, nesting is idempotent, and shadows flip with the island (shadow tokens resolve at the consuming element, keeping the island's interior coherent).

- [#1341](https://github.com/ngrok/mantle/pull/1341) [`6793a7c`](https://github.com/ngrok/mantle/commit/6793a7c5f5d52b8b0192ccdab1edcf2551f8ea10) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add **`Sandbar`** — a floating save bar for unsaved changes.

  `Sandbar` is a persistent, decision-bearing bar that floats near the bottom edge of the viewport. It surfaces pending state — primarily a form's unsaved ("dirty") changes — and stays until the user resolves it: save or discard. Unlike Toast, which announces something that already happened and leaves on its own, a Sandbar waits for the user's decision. (The name: a sandbar is a bar that blocks navigation.)

  - Compound parts: `Sandbar.Root` (always-mounted, controlled `open` prop), `Sandbar.Message`, `Sandbar.Actions`, `Sandbar.SaveButton`, `Sandbar.DiscardButton`. There is deliberately no error part — a failed save is reported contextually in the form (field message, or a form-level `Alert` that takes focus), because the bar carries the _pending decision_, not the outcome of the request
  - Accessible by default: persistent polite + assertive live regions announce opening, pending saves, and blocked navigation; the panel is a `role="group"` named by the visible message; focus is parked and restored around loading/close transitions; Escape is intentionally inert
  - `handleRef` receives a `SandbarHandle` — `shake(options?: { announcement?: string })` wiggles the panel (skipped under `prefers-reduced-motion`) and always announces assertively; wire it to your router's navigation guard
  - Sonner-style interruptible motion: state-driven CSS transitions (a reopen mid-exit retargets smoothly from the panel's current position); the panel slides fully off the viewport edge with a motion-led, late fade — 400ms enter, 200ms exit — degrading to fade-only under reduced motion
  - Data attributes: every part stamps a `data-slot` (`sandbar`, `sandbar-message`, `sandbar-actions`, `sandbar-save-button`, `sandbar-discard-button`) and joins any incoming chain ahead of its own name, so `asChild` composition accumulates the whole chain instead of clobbering it. The panel also stamps `data-state="open" | "closed"`, which drives the enter/exit transition. No public CSS variables.

  Import it: `import { Sandbar } from "@ngrok/mantle/sandbar"`.

  Docs: https://mantle.ngrok.com/components/feedback/sandbar

- [#1382](https://github.com/ngrok/mantle/pull/1382) [`2f1d03c`](https://github.com/ngrok/mantle/commit/2f1d03c4da2e7d059b1535c8e862de738ae00bd7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **`Sidebar.SearchTrigger`: the sidebar's search row.**

  A new part for the top of `Sidebar.Body` (or `Sidebar.Header`, under the switcher) — the row that opens a search or command palette.

  It is deliberately a navigation row and not a text field. The chrome is a `Sidebar.ItemButton`'s, down to the 28px chip it becomes in the collapsed icon rail, because a search entry point in a sidebar is one of the rows rather than a form control wedged among them. `Sidebar.ItemButton` and `Sidebar.SearchTrigger` now share one row-chrome constant instead of repeating it, because "these are the same row" is the contract: a search row whose geometry drifts from the navigation rows below it reads as a foreign control.

  Its `shortcut` prop takes the keyboard hint — usually `<><MetaKey /><Kbd>K</Kbd></>` — and reveals it only on hover or keyboard focus, so the resting panel stays quiet. The hint is `aria-hidden` (the `aria-keyshortcuts` that `Command.SearchTrigger` adds announces the chord) and dropped outright in the rail, where the row's label is clipped rather than removed so the button keeps its accessible name as a chip. `shortcut` and `asChild` are mutually exclusive in the type: the hint is a sibling this part renders, and a slotted child is cloned rather than wrapped, so there is nowhere to put one.

  The row is styling only — it is not wired to any state. Compose it with [`Command.SearchTrigger`](https://mantle.ngrok.com/components/navigation/command#commandsearchtrigger) for the dialog wiring and the typing behavior, and with `Sidebar.Tooltip` so the row keeps a visible label in the rail.

  `Sidebar.Tooltip` also gained a `shortcut` prop, which renders the chord after the label. The rail hides a row's own hint along with its text, so the tooltip is where a pointer user can still learn it.

  `Sidebar.Header` is a fixed height so it can align with an `AppLayout.Header` toolbar, and that height is sized for one row. If you stack the switcher and the search row there, raise `--sidebar-header-height` on a **common ancestor of both rows** — `<AppLayout.Root className="[--sidebar-header-height:6rem]">`. Setting it on `Sidebar.Nav` only looks right: custom properties inherit downward, so `AppLayout.Header` would keep the `4.5rem` default and the two rows would stop being center-aligned.

  Docs: https://mantle.ngrok.com/components/navigation/sidebar#sidebarsearchtrigger

- [#1382](https://github.com/ngrok/mantle/pull/1382) [`2f1d03c`](https://github.com/ngrok/mantle/commit/2f1d03c4da2e7d059b1535c8e862de738ae00bd7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **`Sidebar.Trigger` gets a tooltip and announces the shortcut it binds.**

  `Sidebar.Root` has bound `⌘B` / `Ctrl+B` since the sidebar shipped, but the trigger told nobody: assistive technology got no `aria-keyshortcuts`, and pointer users got no label at all — the button is icon-only at every breakpoint, and its name was `sr-only`.

  Both are fixed. The trigger now stamps `aria-keyshortcuts` (`"Meta+B"` on Apple platforms, `"Control+B"` elsewhere), resolved after hydration like every platform-modifier read: the server renders the non-Apple answer because it cannot know the host, and an effect corrects it. And it renders a tooltip showing `label` — plus the new `shortcut` prop, for the visible `⌘B` chips (`shortcut={<><MetaKey /><Kbd>B</Kbd></>}`). Unlike `Sidebar.Tooltip`, that tooltip is not gated on the rail state, because the trigger has nothing else to read at any width.

  Under `Sidebar.Root keyboardShortcut={false}`, the trigger omits both the attribute and the chips, so it can never advertise a binding that is not bound. `useSidebar()` exposes the same `keyboardShortcut` flag so a custom trigger can be equally honest.

  **`Sidebar.Trigger` now requires a `TooltipProvider` ancestor**, like any `Tooltip.Root` — and like `Sidebar.Tooltip` already did. Rendering one without a provider throws. Mount a single provider at your app root, decoupled from the sidebar and the app layout, so the app-wide tooltip delay stays app-wide:

  ```tsx
  import { TooltipProvider } from "@ngrok/mantle/tooltip";

  <TooltipProvider>
  	<App />
  </TooltipProvider>;
  ```

### Patch Changes

- [#1389](https://github.com/ngrok/mantle/pull/1389) [`793d82a`](https://github.com/ngrok/mantle/commit/793d82ad822886aaffbc53193a84486ceca2f980) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Keep a long `Breadcrumb` trail on one row: it now scrolls sideways with a faded edge instead of wrapping.

  An app header is one row tall, so the trail wrapping onto a second row pushed the page down and left the
  current page in the wrong place. `Breadcrumb.List` is now the scroll container, and its edges carry the same
  `scroll-fade-x` mask as `Tabs.List` — the edge with crumbs beyond it fades out, and the edge with nothing
  beyond it stays flush.

  The trail starts at its end, because the end is the current page. It scrolls itself there whenever that end
  moves — on mount, when a navigation swaps the crumbs, and when the row around it resizes — and leaves the
  reader's own scroll position alone the rest of the time, including while a crumb holds focus. Tabbing to a
  crumb the trail has scrolled past stays the browser's own job; the list carries `scroll-padding` the width of
  the fade zone, so that crumb lands clear of the fade rather than under it.

  Two supporting changes make that work in a real header:

  - `Breadcrumb.Root` carries `min-w-0`, so inside a flex row such as `AppLayout.Header` the landmark gives up
    width to the row instead of pushing its siblings out of it.
  - `Breadcrumb.Item` and `Breadcrumb.Separator` no longer shrink, so a crumb keeps its label on one line and
    the trail scrolls instead of breaking a label in two.

  No prop, part, or export changed. Two things follow from the mask, both covered on the
  [scroll fade](https://mantle.ngrok.com/base/scroll-fade) page: it fades everything `Breadcrumb.List` paints,
  its own background and border included, so keep that styling on a wrapper; and it owns the element's
  `mask-image`, so a second mask on the same element replaces it.

  To keep the old wrapping behavior, hand the scrollport back:

  ```tsx
  <Breadcrumb.List className="flex-wrap overflow-x-visible">
  ```

  Without a scroll container the mask has nothing to animate against, so it stays fully opaque and the row wraps
  as before. See https://mantle.ngrok.com/components/navigation/breadcrumb#overflow.

- [#1390](https://github.com/ngrok/mantle/pull/1390) [`c117f9e`](https://github.com/ngrok/mantle/commit/c117f9ec67f22ce63475effed0af135d657fad3c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Every chart repaints: all eight series colors change, in all four themes.** `BarChart`, `LineChart`,
  `AreaChart`, and `ScatterPlot` all paint from the same eight `--color-chart-*` slots. Every slot gets a new
  value here. The slot count stays at eight. The token names stay the same, so only the values move.

  **What was wrong.** The palette gates measured adjacent pairs only — `chart-1` against `chart-2`, `chart-2`
  against `chart-3`, and so on down the order. A chart puts pairs on screen that those gates never looked at:

  - a legend lists all eight slots in one column;
  - a scatter mark can neighbor any other mark;
  - fixed series slots can leave the painted slots non-consecutive.

  Over all 28 pairs the shipped palette fell to ΔE 1.90 under simulated color vision deficiency (CVD) in
  `light` and in `dark`, 1.55 in `light-high-contrast`, and 1.71 in `dark-high-contrast`. At 1.90, `chart-1`
  and `chart-7` are one color to a deuteranope. A two-series chart on those slots reads as a single series.

  **What it is now.** Each theme declares its own eight colors. All 28 pairs clear the ΔE 15 floor for
  full-color vision and the ΔE 8 target under simulated CVD. The worst pair in any theme measures 9.55. The
  gate suite runs the all-pairs comparison in every theme from here on. It also holds each theme to the
  contrast that theme measures today, rather than to the flat 3:1 minimum.

  | Theme                 | All-pairs ΔE, full color | All-pairs ΔE, simulated CVD | Lowest contrast   |
  | --------------------- | ------------------------ | --------------------------- | ----------------- |
  | `light`               | 7.53 → 15.475            | 1.90 → 9.580                | 3.584:1 → 3.610:1 |
  | `dark`                | 7.53 → 15.072            | 1.90 → 9.551                | 3.625:1 → 3.652:1 |
  | `light-high-contrast` | 6.32 → 15.145            | 1.55 → 9.617                | 3.651:1 → 3.696:1 |
  | `dark-high-contrast`  | 8.45 → 15.054            | 1.71 → 9.572                | 6.762:1 → 6.763:1 |

  Contrast rose a little in three themes and held in the fourth, so no theme regressed. No lightness band moved
  or widened to fit a new color. `light`, `dark`, and `light-high-contrast` keep every slot inside their band.
  `dark-high-contrast` keeps the above-the-ceiling waiver it already carried, with its marks between lightness
  0.672 and 0.898. A slot also keeps its family across the four themes: the largest hue drift for any slot is
  11.32 degrees. Every literal sits inside the sRGB gamut, so no browser clamps a mark to a color nobody
  measured.

  **The overflow gray is the one distance that got worse.** Every series past the eighth wears
  `--color-chart-other`. In `dark`, the closest categorical slot to that gray falls from ΔE 4.86 to 3.81 under
  simulated CVD. The other three themes rise: `light` to 6.24, `light-high-contrast` to 8.72, and
  `dark-high-contrast` to 3.12. No palette closes the gap. The overflow has to be achromatic so it reads as
  "not a category", and the dichromacy simulations strip chroma, so a gray always lands near a mark of its own
  lightness. The gate suite now records each theme's distance, so it cannot shrink further unseen. Keep folding
  the tail into one "Other" series rather than painting a ninth.

  **Slot 6 changes family, from orange to magenta.** Orange sits between slot 4 and slot 8 on the hue circle.
  Deuteranopia pulls those three toward one another, and that span cannot carry three marks. Magenta near hue
  334 sits away from both. That one substitution is what buys the all-pairs result. The families in slot order
  now read: blue, green, pink, red-orange, teal, magenta, violet, amber. Slot 4 spans hue 31 in `light` to hue
  43 in `dark-high-contrast`, so it reads as a red on a white card and as a burnt orange on a black one.

  **The slots are bespoke `oklch()` literals now, not aliases of Tailwind ramp steps.** A published ramp step
  lands where its own designer put it. The ramps cannot supply eight all-pairs-safe colors: they top out at
  seven in `dark` and six in `dark-high-contrast`. Each theme file therefore carries its own eight literals.
  One consequence for anyone who re-tunes mantle's ramps: a chart slot no longer follows a ramp step. A
  consumer who redeclares `--color-blue-500` no longer moves `chart-1`. Override the chart token itself
  instead.

  **To retheme one built-in slot, redeclare the token on the chart's `Root`:**

  ```tsx
  <BarChart.Root className="[--color-chart-1:var(--color-brand)]" data={monthlySpend} xKey="month">
  	<BarChart.Bar dataKey="endpoints" label="Endpoints" />
  </BarChart.Root>
  ```

  The engine resolves every token through a probe inside `Root`, so the declaration wins for that chart and
  leaves every other chart on the page alone. For one series rather than one slot, pass the `color` prop:

  ```tsx
  <BarChart.Bar dataKey="requests" color="var(--color-brand)" />
  ```

  Either way, measure your own color against the eight slots. The gates validate the palette mantle ships, not
  the colors you put in its place.

  Docs: [Chart color tokens](https://mantle.ngrok.com/components/charts/bar-chart#chart-color-tokens).

- [#1390](https://github.com/ngrok/mantle/pull/1390) [`c117f9e`](https://github.com/ngrok/mantle/commit/c117f9ec67f22ce63475effed0af135d657fad3c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **A series that sets no `shape` now wears the glyph paired to its series slot.** Unless a consumer picked a glyph
  by hand, every line, area, and scatter series used to draw a circle. Shape carried no identity of its own. Slot 1
  now takes the circle, slot 2 the square, slot 3 the triangle, slot 4 the diamond, and four new glyphs carry slots
  5 through 8. Every line, area, and scatter chart gains a second identity channel with no code change — a distinct
  color and a distinct glyph, on the canvas marks, the hover dots, and the legend keys.

  **`PointShape` grows from four values to eight**, one per series slot: `"circle"`, `"square"`, `"triangle"`,
  `"diamond"`, `"triangle-down"`, `"plus"`, `"cross"`, `"star"`. The four additions:

  - **`"triangle-down"`** — the triangle mirrored, apex down.
  - **`"plus"`** — a filled Greek cross whose arms are a third of its span, not a stroked line pair.
  - **`"cross"`** — that plus turned 45°, so a solid X.
  - **`"star"`** — a filled five-pointed star at the classic pentagram notch.

  All four paint on the canvas marks, on the DOM hover dot, and on the legend key. The key's `data-shape` attribute
  carries the new values for consumer CSS.

  **Every glyph carries the circle's fill area**, so no series reads heavier than its neighbors. Each new size
  solves area = πr² the way the shipped three do: the mirrored triangle keeps the triangle's 1.55r circumradius, the
  plus reaches 1.189r, the cross reaches the same 1.189r because a rotation keeps the area, and the star's outer
  radius is 1.673r against an inner 0.639r. On a real canvas the four measure between 0.994 and 1.000 of the
  circle's ink, inside the band the shipped four already span.

  Two surfaces cannot hold that contract exactly, and both predate this change. The hover dot and the legend key
  clip a box rather than trace a path, so a polygon there paints its own share of the box — the shipped triangle
  already paints 64% of the circle's ink, and the star paints 39%. Line and scatter markers stroke a 2px surface
  ring on the glyph's own outline, and that ring eats inward along the whole perimeter, so a spiky glyph keeps less
  of its fill: at the default marker radius the plus and the cross keep about half the circle's colored ink, and the
  star about 44%.

  **The pairing reads the series slot.** Automatic series take unreserved slots in composition order. A series with
  `seriesSlot={3}` wears the triangle from whatever position it registers in. A series with `seriesSlot="other"`
  wears the circle. Several series may share one slot. If another channel must tell them apart, give each member its
  own `shape` or `texture`.

  **Automatic glyphs follow the current composition.** Removing an automatic series closes the gap. When a series
  must keep one color-and-shape identity as siblings appear or disappear, set `seriesSlot`.

  **An explicit `shape` still wins.** The paired glyph is a default, not a policy. A chart that already sets `shape`
  on every series paints exactly as it did before.

  **Bar series are unchanged.** A bar encodes identity by `texture` rather than by glyph, and texture stays opt-in —
  nothing assigns one for you. `shape` serves the line, area, and scatter marks.

- [#1390](https://github.com/ngrok/mantle/pull/1390) [`c117f9e`](https://github.com/ngrok/mantle/commit/c117f9ec67f22ce63475effed0af135d657fad3c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `seriesSlot` to `BarChart.Bar`, `LineChart.Line`, `AreaChart.Area`, and `ScatterPlot.Point` for charts that need a fixed visual identity.

  Series receive unreserved slots in composition order. Set `seriesSlot` to give a series a fixed visual identity. Slots `1` through `8` select the built-in color-and-shape pair. `"other"` selects the neutral tail treatment. Several related series may share one slot.

  Automatic assignments now derive from the currently composed series. Removing an automatic series closes the gap. Mantle reserves fixed slots before automatic series take the remaining slots.

  The `color` and `shape` props now override only their own channels. They do not change slot assignment. When the intent is to select the fourth built-in identity rather than to override only the paint, replace `color="chart-4"` with `seriesSlot={4}`.

- [#1390](https://github.com/ngrok/mantle/pull/1390) [`c117f9e`](https://github.com/ngrok/mantle/commit/c117f9ec67f22ce63475effed0af135d657fad3c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Bar Chart: two new fill textures, one per color slot.** `BarChart.Bar`'s `texture` prop takes eight values now —
  `"solid"`, `"hatch"`, `"hatch-reverse"`, `"crosshatch"`, `"perpendicular"`, `"parallel"`, `"grid"`, `"dots"` — one for
  each of the palette's eight validated color slots. Both additions paint on the bars and on the series' legend key. The
  key's `data-texture` attribute carries the new values for consumer CSS.

  **`"parallel"`** inks one rung per tile along the bar's length: vertical lines on vertical bars, horizontal lines on
  horizontal bars. It is the exact complement of `"perpendicular"`, whose rung runs across the bar's length instead. Both
  rung textures flip with the Root's `orientation`, in opposite senses, so a horizontal chart keeps the two apart.

  **`"grid"`** inks both rung directions at once — the orthogonal lattice against `"crosshatch"`'s diagonal one. It is
  direction-free: an `orientation` change leaves the lattice identical. Two rung directions ink twice over, so its rungs
  are thinner than `"perpendicular"`'s lone rung; at the rung width a grid tile would read as a darker solid. Both new
  tiles measure inside the ink-coverage band the five non-solid values before them set, so a textured series never shouts
  over a solid one.

  Texture stays a redundant identity encoding alongside color, never decoration. The ink is tone-on-tone — a darker step
  of the series' own fill — so a chart keeps its series apart without color vision, in grayscale print, and under forced
  colors. Keep it opt-in: leave the first series solid and texture the rest, or texture only the pair that color alone
  cannot separate.

  **Several series may share one series slot on purpose.** Set the same `seriesSlot` on every member, then give each
  member its own `texture`. The chart reserves that slot once. Three series with `seriesSlot={1}` and three textures
  leave seven slots for their automatic siblings, so ten series paint in categorical colors and none falls to
  `--color-chart-other`.

  Four things to know before you reach for it:

  - **Every member sets the same `seriesSlot`.** Mantle reserves fixed slots before automatic series take the remaining
    slots.
  - **Give every member a distinct `texture`.** Nothing checks it. Two series may share one slot with the same texture,
    paint pixel-identically, and draw no warning.
  - **A member that drops `seriesSlot` needs a slot of its own.** It takes the next unreserved slot in composition order.
  - **One hue across several series reads as one group.** Reach for the technique when those series really do belong
    together, keep the legend on screen, and check the shared token against its neighbors first. Texture is a second
    encoding on top of a legal color, and it never makes an illegal color legal: a pair under the colorblind-safe floor
    stays illegible whatever the fill.

  Eight series or fewer is still the default advice — rank by the window's total, keep the top seven, and sum the rest
  into one `"Other"` series. A shared slot is the narrow exception, for series that really do belong together.

  Docs: [Textures](https://mantle.ngrok.com/components/charts/bar-chart#textures) and
  [Chart color tokens](https://mantle.ngrok.com/components/charts/bar-chart#chart-color-tokens).

- [#1387](https://github.com/ngrok/mantle/pull/1387) [`69d6c7b`](https://github.com/ngrok/mantle/commit/69d6c7ba9b5ba94163a2b86dad93a613068327a4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `Choice` publishing none of its per-part documentation, so hovering `Choice.Root` in an editor showed
  nothing.

  Each `Choice` part carries a summary, a `@see` link to its docs anchor, and an `@example` in the source, and
  none of it reached the published types. The namespace object was declared with an explicit type annotation —
  `const Choice: { Root: typeof Root; … } = { … } as const` — and the build emits the annotation in place of
  the documented object literal. `dist` shipped a bare member list. `Choice` was the only namespace in the
  package written that way, so every other compound component already documented its parts here.

  The annotation is gone. `as const` alone emits the same named member types and keeps the documentation, and
  it restores the `readonly` modifiers the annotation was discarding: `readonly Root: typeof Root` instead of
  `Root: typeof Root`. The parts, their props, and their runtime behavior are unchanged.

  `COMPONENT_SPEC.md` asks for the annotation when a member's type comes from a third-party namespace, and it
  now records this cost, because the published types are the only channel that feeds editor tooltips.

- [#1371](https://github.com/ngrok/mantle/pull/1371) [`0d9bf76`](https://github.com/ngrok/mantle/commit/0d9bf76e077d6b0707db1dc1d1487d3c20a2cfec) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `@tanstack/react-virtual` runtime dependency to 3.14.9.

- [#1378](https://github.com/ngrok/mantle/pull/1378) [`4b74f6c`](https://github.com/ngrok/mantle/commit/4b74f6cd5bec5c9774823ae798e15f564b438bcd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `Sidebar.Tooltip` popping a label when the panel collapses, with no pointer anywhere near the row.

  The part gated its `Tooltip.Content` on the collapsed rail state but left `Tooltip.Root` to manage its own
  open state — and Radix's pointer close path lives _inside_ the content, which tracks the pointer leaving the
  trigger. With the content withheld, nothing could close it: the pointer crossing an expanded row on its way
  to the collapse trigger latched that row's label open, invisibly, and collapsing the panel then mounted every
  latched label at once. The app shell demos put the account switcher row right beside the `Sidebar.Trigger`, so
  a tooltip appeared on nearly every collapse. The same stale open state pointed the row's `aria-describedby` at
  an id that was not in the document and left `data-state="instant-open"` on rows in the expanded panel.

  A row wrapped in a menu or dialog trigger latched the same way without any hover: closing the overlay restores
  focus to the row, and Radix opens a tooltip on focus. In the shell demos that is the account switcher, which
  is why collapsing right after using its menu showed the account's name in the rail.

  The rail state is now a veto on a controlled open state rather than a gate on the content, and a rail toggle
  resets it, so:

  - the expanded panel and the mobile sheet keep every row at `data-state="closed"` with no `aria-describedby`;
  - collapsing or expanding dismisses the label instead of replaying a stale one — including the reverse case,
    where a label shown in the rail survived an expand and reappeared on the next collapse;
  - the label closes when the pointer leaves the row. `disableHoverableContent` moves that close onto the
    trigger, which is mounted at every rail state, and a rail label has nothing to hover into — per the
    WAI-ARIA tooltip pattern it holds no interactive content.

  Opening is unchanged otherwise: the pointer entering a row in the collapsed rail, or focus reaching it, still
  shows the label. `Tooltip.Root` still stays mounted at every rail state, so toggling the rail never drops
  focus off the row the user was on.

- [#1386](https://github.com/ngrok/mantle/pull/1386) [`9db190a`](https://github.com/ngrok/mantle/commit/9db190a647644f2c73d2ee74164f4d343e8e1820) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `BarChart` rendering on stacked charts whose series are zero on most columns — the shape a "usage by
  provider" or "usage by access key" chart produces. Five defects, all of which got louder as the series count
  grew.

  **The rounded cap went to the last-registered series, not to the segment on top.** `rounded` came from
  `seriesIndex === specs.length - 1`, computed once per series outside the per-column loop. A value of exactly
  `0` is not a gap — it stacks with `lower === upper` — so the last series pushed a zero-extent rect carrying the
  column's only rounded corner, and the renderer dropped it for having no height. Two columns with
  pixel-identical silhouettes rendered one square and one capped, decided by which alphabetically-sorted series
  happened to have data. `computeStackBoundaries` now records the data end of each column's positive and
  negative pile, and the cap goes to every segment reaching that end within a pixel. Pixel distance settles the
  sub-pixel case too: a series contributing a fraction of a pixel paints no ink, so it can no longer take the
  cap away from the segment the column actually shows.

  **The 2px surface gap carved against nothing.** The old gate asked only `seriesIndex > 0`, which never asked
  whether a segment painted below. With sparse data the first painted segment routinely sits at a nonzero series
  index with a stacked lower boundary still at `0`, so the whole column lifted 2px off the zero baseline and
  showed the grid through the seam. The gate is now the zero pixel: a column whose stack below rounds to no ink
  stays welded to the axis.

  **The gap also erased segments shorter than 2px.** Subtracting the full gap from a 1px segment pushed its
  baseline edge past its data edge, and the renderer drew the inverted rect on the wrong side of its own
  boundary — or dropped it outright when the two edges met. Sub-cent contributions against a dollar-scale axis
  land in that regime constantly. The carve now takes at most half the segment, so a taller segment always
  paints taller.

  **Diverging stacks capped the wrong end.** `computeStackBoundaries` stores a negative segment inverted, so
  reading `lower` as the baseline side put the cap, the enter reveal, and the gap on the edge facing zero. Each
  segment now picks its ends by pile.

  **`orientation="horizontal"` had all four defects verbatim.** Both orientations now share one pure
  `stackedSegmentEdges` helper instead of mirrored copies.

  Alongside those, three fixes to how a bar chart reads under the pointer:

  - **The hover band no longer washes over its neighbors.** It drew at `max(step, 24)px` while the hit region is
    exactly one step, so above roughly 43 categories the highlight reached into the next bar — at 60 categories,
    a third of the way — and at the last category it spilled past the plot edge. The band now covers the same
    span the hit test inverts, and it centers itself when a dense axis drives the step below a pixel.
  - **A stacked segment resolves by containment.** `onDatumActivate`'s `dataKey` came from the nearest cumulative
    boundary, which is right for a stacked line or area, where the mark _is_ the boundary. For a bar the mark is
    the filled span, so the half of every segment nearer the baseline reported the series below it.
  - **A tooltip no longer covers the x-axis tick labels.** The vertical clamp reached the bottom of the plot
    wrapper, which is the row the axis band reserves for its labels. The clamp now holds the readout inside the
    plot rect and falls back to the wrapper's top edge only for a readout too tall to fit.

  Finally, **an all-zero bar or area chart keeps its baseline at the axis minimum.** Nicing a flat domain pads it
  to `[-1, 1]`, which floated the zero line through the middle of the plot on a chart whose minimum is
  documented as fixed at `0` — visible on any "no usage yet" card.

  Two additions cover all four chart families:

  - **The three hover layers now carry a `data-slot`.** `<family>-crosshair`, `<family>-hover-band`, and
    `<family>-markers` join the slots the Root already stamps, so a consumer restyles a layer through the slot
    instead of a structural child selector. Each family's docs page gains a data-attribute table listing the
    Root's whole slot inventory. The layers mount on every kind, and the engine writes their geometry as inline
    styles — restyle color and border, and leave the transform alone.
  - **The docs describe paint order precisely.** The store keys a series' paint position to its `dataKey` on first
    registration. Series that mount together register in composition order, but a series that mounts later paints
    last whatever its position in the JSX. A `dataKey` that returns resumes its original position, and reordering
    the parts of a mounted chart restacks nothing. Nine sentences across the four pages and their JSDoc twins said
    otherwise.

  Nothing here changes a prop or an export. Grouped bars, single-series bars, and the line and scatter families
  keep their geometry.

- [#1385](https://github.com/ngrok/mantle/pull/1385) [`6e679f6`](https://github.com/ngrok/mantle/commit/6e679f6efcb96b843a504805dd291e69a2e08e87) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rewrote comments and JSDoc across the library against the new `CONVENTIONS.md § Writing` standard. This is a
  prose change: no component behavior, API, prop, type, or class name moves. The rewritten JSDoc ships in the
  published `.d.ts`, so consumers see it in editor tooltips.

  Seven JSDoc blocks were wrong before this pass, so their published text changes meaning:

  - **`Select.Value`** now names the case where the styling restriction bites: under
    `Select.Content position="item-aligned"`, Radix measures this element's box to align the open list over the
    selected item. The old text gave the instruction with no reason.
  - **`Table.Root`** names what it does — it draws the border and rounded corners, and scrolls wide content
    horizontally with a fading scroll edge. The old summary called that "additional functionality".
  - **`Select.Item`** points at `onValueChange` instead of the deprecated `onChange`.
  - **`Combobox.ItemValue`** says that `value` and `userValue` override the defaults only when you pass them.
  - **`TooltipProvider`** restores the one-instance rule and names what a second provider actually changes: it
    applies its own timing props to its subtree, and it tracks `skipDelayDuration` separately, so a pointer
    that moves between the two waits the delay again.
  - **`useBreakpoint`** states what it returns — the largest matching Tailwind breakpoint, or `"default"` below
    `2xs` — rather than narrating `useSyncExternalStore`.
  - **`useIsBelowBreakpoint`** states what it returns: `true` while the viewport is narrower than the given
    breakpoint.

  Several summaries that restated their own identifier now name what the part does that a sibling does not.
  `Card.Header`, `Card.Footer`, `Card.Title`, `Command.Root`, `Command.Input`, `Command.List`, `Command.Empty`,
  `Command.Group`, `Command.Item`, `Combobox.Root`, `MultiSelect.Root`, `Tabs.Root`, `Tabs.Badge`,
  `AlertDialog.Root`, `Table.Root`, and `Theme` are the visible ones, and each docs-page copy moved with them.

  `Tabs.Root` and `Combobox.Root` state what they own rather than which parts read it. The earlier wording named
  the parts that read the context, which under-reported the reach: `Tabs.Content` carries `data-orientation`
  through Radix's own context, and `Combobox.ItemValue` and `Combobox.Group` read the ariakit store through
  ariakit. `Tabs.Root` now names the `data-orientation` and `data-appearance` attributes it stamps, which any
  descendant can select against.

  Four summaries no longer read as a copy of a sibling's:

  - **`IconButton`** leads with what makes it an icon button — one icon and nothing else, with the required
    `label` prop carrying the accessible name. It opened with `Button`'s three sentences verbatim.
  - **`Switch`** names its difference from `Checkbox`: no indeterminate state. The two shared one sentence.
  - **`Icons`**, **`Pagination`**, and **`Theme`** say what their module exports. Each published only
    "Re-exports for the … component."
  - **`Alert.Icon`** was missing a verb, and its three copies disagreed three ways.

- [#1378](https://github.com/ngrok/mantle/pull/1378) [`4b74f6c`](https://github.com/ngrok/mantle/commit/4b74f6cd5bec5c9774823ae798e15f564b438bcd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Modernize the `Sidebar` and `AppLayout` class strings to Tailwind v4 syntax. The compiled CSS is unchanged —
  these are the shorthands v4 added for what the bracket forms already expressed:

  | Before                                      | After                                     |
  | ------------------------------------------- | ----------------------------------------- |
  | `w-[var(--sidebar-width,16rem)]`            | `w-(--sidebar-width,16rem)`               |
  | `m-[var(--app-layout-card-gutter,0.5rem)]`  | `m-(--app-layout-card-gutter,0.5rem)`     |
  | `group-data-[hydrated]/sidebar-nav:`        | `group-data-hydrated/sidebar-nav:`        |
  | `group-has-[[data-slot~=sidebar-header]]/…` | `group-has-data-[slot~=sidebar-header]/…` |
  | `[border-radius:0.625rem]`                  | `rounded-[0.625rem]`                      |
  | `[&>:first-child]:size-7`                   | `*:first:size-7`                          |

  The CSS variables, their fallbacks, and the selectors they compile to are identical — the variable shorthand
  carries its fallback (`w-(--sidebar-width,16rem)` still emits `width: var(--sidebar-width,16rem)`), and both
  `:has()` forms match the same `data-slot` token. Only the class strings on the elements changed, so update any
  test or stylesheet that matches them literally.

## 0.82.1

### Patch Changes

- [#1375](https://github.com/ngrok/mantle/pull/1375) [`e57524a`](https://github.com/ngrok/mantle/commit/e57524a47ad7070fc4d522a33442a68bf375ed7b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix six defects and restructure `AppLayout`, from migrating the ngrok dashboard onto the app shell
  ([#1374](https://github.com/ngrok/mantle/issues/1374)). Every one of these failed **silently**, which is what
  made them expensive.

  **`AppLayout` is restructured, and this is breaking.** The card now reads like every other mantle surface —
  `Content` wrapping `Header` + `Body`, the same shape as `Sidebar.Nav`, `Dialog.Content`, `Sheet.Content`, and
  `Card.Root`:

  ```
  AppLayout.Root                        AppLayout.Root
  ├── AppLayout.Notice                  ├── AppLayout.Notice
  └── AppLayout.Body          ─────►    └── AppLayout.Workspace
      └── AppLayout.Inset                   └── AppLayout.Content
          └── AppLayout.Content                  ├── AppLayout.Header
              └── AppLayout.Header               └── AppLayout.Body
  ```

  Migration, in order:

  1. **`AppLayout.Body` → `AppLayout.Workspace`** (the row holding the rail beside the card). Same classes,
     and `data-slot="app-layout-workspace"`.
  2. **`AppLayout.Inset` is removed.** Its child moves up to be a direct child of `AppLayout.Workspace`; the
     card gutter it owned is now `AppLayout.Content`'s own margin, driven by the new public
     `--app-layout-card-gutter` (default `0.5rem`). The gutter has to belong to the card — the only other
     element that could hold it also contains the rail, so padding there pushed the sidebar off the window
     edge and broke the flush collapsed icon rail.
  3. **`AppLayout.Body` is now the page region**, and the shell's only scroll container. Render your
     `<Outlet />` here, and **compose `Main` onto it via `asChild` instead of onto `AppLayout.Content`** —
     `SkipToMainLink` focuses `#main`, so the landmark has to _be_ the scrollport or arrows, `Space`, and
     `PageDown` do nothing after a skip. `data-slot="app-layout-body"` now names this element.
  4. **`AppLayout.Header` renders a `<div>`, not a `<header>`**, and is no longer `sticky`. With `Main` on
     `AppLayout.Body`, a `<header>` here would have no sectioning ancestor and would therefore _become_ the
     ARIA `banner` landmark. Compose your own element with `asChild` if you need one.

  There is deliberately **no `Footer` part**. A bar pinned to the bottom of the card is almost always a page's
  own — an editor's validity line, a save bar — and a route rendering through an `<Outlet />` inside
  `AppLayout.Body` could never reach a shell-level one, because it would be a sibling of the region the route
  renders into. The docs show how to pin one inside the page region with three flex rules instead.

  **Fixes:**

  - **`AppLayout.Content` is now a containing block** (`relative`). It was a scroll container but not
    positioned, so absolutely-positioned page content resolved against `AppLayout.Root` — `fixed inset-0` in a
    real shell — and painted across the sidebar rail.
  - **A page can finally fill the card.** `AppLayout.Header` was `sticky` but _in flow_ inside a
    `display: block` scroll container, so a page using `h-full` overflowed by exactly the toolbar's height
    (measured: 54px), leaving a bottom-pinned bar below the fold on every load. The toolbar is now a
    `shrink-0` sibling _outside_ the scrollport, so it is pinned by construction, cannot be overlapped by a
    page's own `sticky top-0`, and steals no height. `AppLayout.Body` is a flex item that is **block inside**,
    which is what lets `h-full` fit the card while `mx-auto max-w-7xl` still centers — as a flex _child_, auto
    margins beat `align-items: stretch` and that container would shrink-to-fit, getting narrower as the
    viewport got wider.
  - **`AppLayout.Content` is `overflow-clip`, not `overflow-hidden`.** `hidden` is a scroll container that
    paints no scrollbar: a toolbar wider than the card let <kbd>Tab</kbd> scroll it sideways, translating the
    header and page out of view with no way back.
  - **`Slot` composes a render-prop `className` or `style` instead of dropping it.** A function `className`
    resolved to `""` through `cx` and a function `style` was overwritten by prop merging, so a react-router
    `NavLink` composed through an `asChild` mantle part silently lost `className={({ isActive }) => …}` — the
    row's highlight just never turned on. `Slot` now composes a function of the same shape, forwarding the
    child's own arguments to the child's function and merging the resolved value at the usual child-wins
    precedence, so `<Sidebar.ItemButton asChild><NavLink className={({ isActive }) => …} /></Sidebar.ItemButton>`
    works and no longer needs `current` derived from `useMatch` for accessibility (`NavLink` sets
    `aria-current="page"` itself). `Slot` never calls the function, so it needs to know nothing about the
    argument. Parts that forward `asChild` straight to a Radix primitive (`Tooltip.Trigger`,
    `DropdownMenu.Trigger`, `Dialog.Trigger`) still use Radix's own slot, which joins a function `className`
    into the class string — nest a mantle-backed part inside those.
  - **`Sidebar.ItemButton` styles its current row from `aria-current="page"` as well as `data-current`.** The
    row's visual state and its announced state now come from the same attribute, whichever side sets it — so a
    composed child that already resolved the match marks itself and gets mantle's own row treatment:
    `<Sidebar.ItemButton asChild><NavLink to="/endpoints">…</NavLink></Sidebar.ItemButton>` highlights with no
    `current`, no `useMatch`, and no `className`. Before this, a `NavLink` was announced as the current page but
    looked like every other row unless the parent re-derived the route to pass `current`, or hand-rolled the
    active styling in app code. `current` is unchanged and still sets both attributes; keep using it for rows
    whose parent knows (a plain `Link`, a custom matcher).

  - **`extractSidebarStateCookie` no longer throws on a malformed cookie.** Its documented contract already
    said it answers `undefined` for an unparseable value, but the raw `decodeURIComponent` call raised
    `URIError` on a bad percent-escape — and a `Cookie` header is client-controlled, so a single corrupt or
    hostile value (`mantle-sidebar-state=%E0%A4%A`) failed the server render on **every** page load until the
    user cleared it by hand. Cookie reading is now one shared internal helper used by
    `extractSidebarStateCookie`, `extractThemeCookie`, and `getStoredTheme`, which also fixes a latent
    truncation bug: the theme readers split on `=` and so would cut a value at its first `=`.
  - **`AppLayout.Root` clips instead of hiding.** `overflow-hidden` is a scroll container that paints no
    scrollbar — the same trap `AppLayout.Content` was fixed for on this branch, one level up. Anything wider
    than the frame let <kbd>Tab</kbd> scroll the entire shell sideways, and on a frame pinned with
    `fixed inset-0` that is the whole window, with no scrollbar and no gesture to bring it back.
    `AppLayout.Root` is now `overflow-clip`, which is not a scroll container at all.
  - **Two `AlertCenter.Item`s sharing an `id` now throw instead of failing silently.** The projection keys one
    stable host per id, so two concurrently mounted items with the same id rendered both children sets into one
    host — duplicated, interleaved content. It fails fast with a descriptive message naming the id. Unmounting
    and remounting the same id is unaffected: a dismissed alert that returns still resumes its original
    position.

  **Additive API:**

  - **`Sidebar.AccountAvatar` and `Sidebar.UserAvatar` accept `asChild`.** Both render a single `<div>`, which
    is invalid inside a `<button>` — pass an empty element (`<span />`) to swap it. The avatar's own content
    (the derived initials; the `src` image or silhouette) renders inside your element.
  - **`Sidebar.Tooltip` takes `Tooltip.Content`'s props.** It was a closed `{ children, label }` object, so the
    tooltip surface it renders was unreachable and `side="right"` was hardcoded. `className`, `style`, `ref`,
    `data-*`, positioning props such as `align` and `sideOffset`, and `asChild` now land on the tooltip; `side`
    is a prop defaulting to `"right"`. `children` stays a required single element.
  - **New `data-slot` hooks:** `alert-center-bar-wrapper` (the presence wrapper that owns `data-state`),
    `alert-center-dismiss-icon-button`, and `alert-center-announcer` (the `role="status"` live region).
    `AlertCenter.Bar`, `AlertCenter.Content`, and `AlertCenter.DismissIconButton` now join an incoming
    `data-slot` chain rather than replacing it — note the dismiss button's own slot value replaces the
    inherited `alert-dismiss-icon-button`; `Alert`'s `data-alert-dismiss` attribute is unchanged.

  - **`Sidebar.Separator`, `Sidebar.AccountAvatar` and `Sidebar.UserAvatar` join an incoming `data-slot`
    instead of being clobbered by it.** All three stamped their slot name before spreading rest props, so a
    consumer-passed or ancestor-forwarded `data-slot` replaced `sidebar-separator` /
    `sidebar-account-avatar` / `sidebar-user-avatar` outright and any styling or test selector targeting them
    silently stopped matching. They now merge the incoming chain ahead of their own name, like every other
    sidebar part.
  - **`⌘B` / `Ctrl+B` respects the platform and text fields.** The sidebar shortcut accepted _either_ modifier
    on _every_ platform, so on macOS `Ctrl+B` — the native emacs-style "move the caret back one character" that
    every macOS text field binds — was `preventDefault`ed and toggled the sidebar instead, including inside
    embedded editors like Monaco. The modifier is now resolved per platform and the two never substitute for
    each other, and the shortcut is ignored while focus is in an `<input>`, `<textarea>`, `<select>`, or any
    `contenteditable` host.

  **Additive:**

  - **`Sidebar.Tooltip`** labels a row while — and only while — the desktop panel is collapsed to the icon
    rail. The rail keeps labels in the accessibility tree but leaves a sighted pointer user with an unlabeled
    icon column. It gates its _content_ rather than its `Tooltip.Root`, so toggling the rail never drops focus
    off the row the user was on, and it composes with a menu trigger
    (`DropdownMenu.Root > Sidebar.Tooltip > DropdownMenu.Trigger asChild`). Requires a `TooltipProvider`
    ancestor, like any `Tooltip.Root` — it deliberately does not mount its own, so app-wide delay settings
    still apply.
  - **`extractSidebarStateCookie` / `serializeSidebarStateCookie` / `SIDEBAR_STATE_COOKIE_NAME`** from
    `@ngrok/mantle/sidebar` — the SSR-safe pair for persisting the collapsed state, mirroring
    `extractThemeCookie`. A cookie is the only storage the server can read, so it is the only way to render the
    collapsed state into the initial HTML with no first-frame correction; use it with `defaultOpen`, not
    controlled `open`. `extractSidebarStateCookie` returns `boolean | undefined` so a first-time visitor stays
    distinguishable from someone who deliberately collapsed the rail.

  Docs: https://mantle.ngrok.com/layouts/app-layout — new sections cover sizing a page to the card (with a live
  editor-page example), scroll restoration with an inner scrollport, and the desktop-only nature of the
  sidebar-header alignment. The Sidebar and Alert Center pages gain rail tooltips, cookie persistence, the
  one-level-deep navigation precondition, hoisting `AlertCenter.Root` above the shell for route-authored
  alerts, and testing guidance for the alert center's intentionally duplicated title text.

## 0.82.0

### Minor Changes

- [#1338](https://github.com/ngrok/mantle/pull/1338) [`3bd61ef`](https://github.com/ngrok/mantle/commit/3bd61efece1e98723649ed44d763678a580bf75e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `AlertCenter` compound component (`@ngrok/mantle/alert-center`): a single, top-level
  entry point for one-to-many account alerts and their upgrade CTAs, meant to replace a stack of independent
  window banners with one severity-colored bar. Alerts are **authored as JSX**: each `AlertCenter.Item`
  composes the normal `Alert` banner parts as children (real anchors, arbitrary content) and registers its
  coordination facts (`id`, `intent`) with the renderless `AlertCenter.Root` — mount an item to
  show it, unmount to dismiss. The children stay in the author's React tree and portal into a stable
  per-id host the chrome physically adopts (`Element.moveBefore` where supported), so context providers and
  error boundaries around an item work, the children's React events bubble to the author's tree, and content
  keeps its state as it moves between the bar and a row. Dismissing the last alert steers keyboard focus to
  the page's `main` landmark instead of dropping it on `<body>`. Ranking stays deterministic: a stable sort by severity (`danger` › `warning` ›
  `important` › `info` › `success`), then arrival order within an intent (sticky per id, so a returning alert
  resumes its position). `AlertCenter.Bar` is an always-visible, full-width strip that renders the top item's
  children inline as authored — icon, title, `Alert.Description`, and its call-to-action, so it is a single
  line for a title alone and a two-line banner once a description is composed (matching how the same alert
  renders as an expansion row; `in-data-[placement=bar]:hidden` keeps any element out of the bar) — plus a
  `+N more` trigger, collapses to nothing when
  empty (like `AppLayout.Notice`), redirects keyboard focus to the next control when a focused top alert is
  dismissed, and claims no ARIA `banner` landmark (arrivals and re-ranks are announced by a persistent,
  visually-hidden `role="status"` live region that `AlertCenter.Root` mounts). `AlertCenter.Content` expands
  the remaining items inline as ranked, full-width banner rows. `AlertCenter.DismissIconButton` is the
  per-item dismiss affordance — its presence in an item's children is what makes that alert dismissable. The
  chrome around each item is stamped with `data-placement="bar" | "list"` and `data-alert-id` as documented
  styling hooks. Also exports the `AlertCenterIntent`, `AlertCenterItemProps`, and `AlertCenterRootProps`
  types. Docs: https://mantle.ngrok.com/components/feedback/alert-center

- [#1338](https://github.com/ngrok/mantle/pull/1338) [`3bd61ef`](https://github.com/ngrok/mantle/commit/3bd61efece1e98723649ed44d763678a580bf75e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `AppLayout` compound component (`@ngrok/mantle/app-layout`): a viewport-locked application
  shell that never scrolls itself. `AppLayout.Root` fills its nearest sized ancestor (merge
  `className="fixed inset-0"` to pin a real app shell to the viewport); `AppLayout.Notice` is a full-window
  strip above everything for maintenance banners and environment warnings; `AppLayout.Body` is the flex row
  where a `Sidebar.Nav` composes beside `AppLayout.Inset`; `AppLayout.Content` is the rounded `bg-card` card
  that is the shell's only scroll container (`overflow-y-auto overscroll-none`) — compose the `Main` landmark
  into it via `asChild`; and `AppLayout.Header` is the sticky toolbar `<header>` rendered as `Content`'s first
  child (a `Sidebar.Trigger` and breadcrumbs live there; it is `h-14` standalone, and when the shell contains
  a `Sidebar.Header` it derives its height from the sidebar's `--sidebar-header-height` token so the two rows
  stay center-aligned by construction). The shell is otherwise deliberately unaware of any sidebar. All parts
  support `asChild` and accept a `ref` prop.
  Docs: https://mantle.ngrok.com/layouts/app-layout

- [#1338](https://github.com/ngrok/mantle/pull/1338) [`3bd61ef`](https://github.com/ngrok/mantle/commit/3bd61efece1e98723649ed44d763678a580bf75e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `Sidebar` compound component (`@ngrok/mantle/sidebar`): a composable, collapsible
  app-navigation sidebar. `Sidebar.Root` owns the state and renders no DOM (controlled/uncontrolled `open` +
  `onOpenChange`, controlled/uncontrolled `openMobile` + `onOpenMobileChange`, and a configurable
  `mobileBreakpoint`, default `lg`); `Sidebar.Nav` renders the panel — inline on desktop, collapsing to a
  skinny icon rail (rows become square chips around their leading icons, group labels fade in place with
  their rows retained so groupings and icon positions match the expanded state, switcher rows collapse to
  their leading visual — everything stays in the tab order and the accessibility tree) — and a left-side
  `Sheet` below the breakpoint; `Sidebar.Trigger` is an `IconButton` with `aria-expanded`/`aria-controls`
  that toggles whichever presentation is active from anywhere under the root; `⌘B`/`Ctrl+B` also toggles it
  (exact-modifier match; single-owner — with multiple mounted roots only the first claimant handles the
  keypress; opt out with `keyboardShortcut={false}`).
  Navigation composes `Sidebar.Header`/`Body`/`Footer`, `Sidebar.Group`/`GroupLabel`/`List`/`Item`/`ItemButton`
  (with `current` → `aria-current="page"`, group labels wired to lists via `aria-labelledby`; a row sizes its
  leading icon and leaves trailing visuals — a menu caret, a count, a status pip — to size themselves, and
  stays highlighted while a menu opened from it is open), plus
  `Sidebar.SwitcherTrigger`, `Sidebar.Separator`, `Sidebar.AccountAvatar` (deterministic, WCAG 4.5:1-contrast
  swatches), and `Sidebar.UserAvatar`. `Sidebar.Body` fades its
  overflowing edges with the `scroll-fade-y` mask (and hides its scrollbar inside the collapsed icon rail).
  Also exports the `useSidebar` hook and the `SidebarState` and
  `SidebarMobileBreakpoint` types. Public CSS variables: `--sidebar-width` (default `16rem`),
  `--sidebar-width-mobile` (default `18rem`), and `--sidebar-width-icon` (default `3.25rem`) — read with those
  defaults as fallbacks, so set them on `Sidebar.Nav` for one sidebar or on any ancestor (`:root`) to resize
  every sidebar in an app — plus `--sidebar-header-height` (default `4.5rem`), the header row
  height that `AppLayout.Header` also derives from so the two rows stay center-aligned — set it on a common
  ancestor of both, and `--sidebar-row-width`, which `mantle.css` derives at `:root` as
  `calc(var(--sidebar-width, 16rem) - 1rem)`: the width of one row in the expanded panel, for surfaces that
  render outside the panel and so inherit nothing from it. A menu opened from a switcher or item row keeps the
  expanded row's width in the collapsed icon rail with
  `<DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">`.
  Docs: https://mantle.ngrok.com/components/navigation/sidebar

### Patch Changes

- [#1365](https://github.com/ngrok/mantle/pull/1365) [`0a17568`](https://github.com/ngrok/mantle/commit/0a17568e49aedc0e26cb7c44f1304728aac1af94) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Correct JSDoc across Calendar, Progress Bar, Progress Donut, Radio Group, and Scatter Plot (component audit sweep). No API changes.

  - `ProgressBar` and `ProgressDonut`: the `@see` links on `Root`, `Indicator`, and both namespace members pointed at `#api-progress-bar*` / `#api-progress-donut*` anchors that no longer exist on their docs pages. They now resolve to the real `#progressbarroot`, `#progressbarindicator`, `#progressdonutroot`, and `#progressdonutindicator` API-reference anchors.
  - `Calendar`: dropped the stale `#api-calendar` fragment so the `@see` link points at the component's docs page.
  - `ScatterPlot`: the Composition tree omitted `ScatterPlot.CopyButton`, which the component has shipped as a namespace member — the tree now matches the docs page.
  - `RadioGroup`: added the missing "Rich option layout (Choice)" tree to the Composition example so the JSDoc matches the five layouts documented on the docs page.

- [#1361](https://github.com/ngrok/mantle/pull/1361) [`bf7fc75`](https://github.com/ngrok/mantle/commit/bf7fc75ab5a2cfc197ffd3841b391f2dbb7d5cb3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime Radix UI dependencies: `react-dialog` 1.1.21 → 1.1.23, `react-dropdown-menu` 2.1.22 → 2.1.24,
  `react-hover-card` 1.1.21 → 1.1.23, `react-popover` 1.1.21 → 1.1.23, `react-progress` 1.1.14 → 1.1.16,
  `react-select` 2.3.5 → 2.3.7, `react-slider` 1.4.5 → 1.4.7, `react-slot` 1.3.1 → 1.3.3,
  `react-switch` 1.3.5 → 1.3.7, `react-tabs` 1.1.19 → 1.1.21, and `react-tooltip` 1.2.14 → 1.2.16.

  Bump `@ariakit/react` 0.4.34 → 0.4.35, which fixes native form submission for `MultiSelect`. A `name` —
  passed to `MultiSelect.Input` directly or flowed from `Field.Control` — is no longer set on the combobox
  input, whose value is the typeahead filter text; it is applied to one hidden input per selected value
  instead. A native form submit now sends the selected values rather than whatever the user typed. Code that
  read the `name` attribute off the rendered combobox input (or queried it by name) must target the hidden
  inputs instead; consumers reading selection through `selectedValue` / `setSelectedValue` are unaffected.

- [#1338](https://github.com/ngrok/mantle/pull/1338) [`3bd61ef`](https://github.com/ngrok/mantle/commit/3bd61efece1e98723649ed44d763678a580bf75e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Main` now joins an incoming `data-slot` chain ahead of its own `"main"` slot name (previously the chain was
  clobbered), so it composes cleanly as an `asChild` child of layout parts
  (e.g. `<AppLayout.Content asChild><Main>…</Main></AppLayout.Content>`).

- [#1368](https://github.com/ngrok/mantle/pull/1368) [`f591fd0`](https://github.com/ngrok/mantle/commit/f591fd0bd18c385a3edddccc623253722cd0067e) Thanks [@forzalupo](https://github.com/forzalupo)! - Render `Breadcrumb.Page` with the same muted foreground color as the rest of the breadcrumb trail instead of emphasizing it with strong text.

## 0.81.1

### Patch Changes

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Accordion JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the React `displayName` assignments from Alert's sub-components; the displayName convention has been dropped.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Area Chart JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Bar Chart JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Replace a ternary used inside `cx()` for Calendar's day class names with convention-compliant class composition (no behavior change).

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Checkbox JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Code Block JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Command JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Description List JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Dropdown Menu JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Field JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Flag JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Icons JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Line Chart JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Media Object JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Pagination JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees.

  Also drop the `asChild` prop from `CursorPagination.PageSizeValue`. It never worked — `PageSizeValue` hard-codes its `{pageSize} per page` text as children, which overrode the composed child and made `Slot` throw `React.Children.only`. It now always renders a `span`.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Radio Group JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Sandboxed On Click JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Sheet JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Split Button JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Table JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Export the `TextAreaProps` type from `@ngrok/mantle/text-area` (its `index.ts` barrel previously dropped the type re-export).

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Theme JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1356](https://github.com/ngrok/mantle/pull/1356) [`672479a`](https://github.com/ngrok/mantle/commit/672479a2bde29cceb1c26561c2da6294611e9482) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine Toast JSDoc and documentation (component audit): correct `@see` links, complete examples, and align Composition trees. No API changes.

- [#1350](https://github.com/ngrok/mantle/pull/1350) [`635dbb3`](https://github.com/ngrok/mantle/commit/635dbb38ac7fdb3c782f4e0395613125022c66dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add composable trailing expand and dismiss controls to Alert.

- [#1353](https://github.com/ngrok/mantle/pull/1353) [`3d92c6d`](https://github.com/ngrok/mantle/commit/3d92c6d68f7c7ab9a617752fa55b9f5cc2cb78e1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `decorative` prop to every chart Root — `BarChart`, `LineChart`, `AreaChart`, and `ScatterPlot` — for placeholder and empty-state charts.

  A decorative chart keeps its visual rendering and animation but drops every layer that only makes sense for real data: it is hidden from assistive technology, removed from the tab order, and inert to pointer and keyboard, with no hover band, tooltip, sr-only data table, or live region. This replaces the previous workaround of native `inert` plus CSS targeting chart internals (`[&_[role=application]]:pointer-events-none`), which leaked the chart's interaction structure into consumer code and required a misleading accessible name for fake data.

  The accessible-name requirement and `decorative` are modeled as a discriminated union, so invalid combinations are unrepresentable: an interactive chart (the default) still requires exactly one of `aria-label` / `aria-labelledby` and may wire the interaction callbacks, while a decorative chart forbids the accessible-name props and the interaction props (`activeIndex`, `onActiveIndexChange`, `onDatumActivate`) — the chart won't compile with both. `decorative` communicates intent ("these values are not information") where a `disabled` flag would be ambiguous, since a chart is not a form control.

  ```tsx
  <BarChart.Root data={placeholderUsage} xKey="day" decorative className="opacity-40">
  	<BarChart.Bar dataKey="value" />
  </BarChart.Root>
  ```

- [#1355](https://github.com/ngrok/mantle/pull/1355) [`2684706`](https://github.com/ngrok/mantle/commit/26847066f85c3b28781bb9cc76065dc865698398) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Charts no longer render fractional axis ticks for integer-valued data (MNTL-56).

  When every value backing an axis is an integer — request counts, error totals — the tick step is clamped to whole numbers, so a small domain like `[0, 3]` ticks at `0, 1, 2, 3` instead of `0, 0.5, 1, …`. The clamp follows the data, not the axis part: it covers the value axis in both bar orientations (including the value ticks painted along the bottom of horizontal bars) and linear x axes on line, area, and scatter charts. Any fractional value in the data restores sub-integer stepping, and `tickCount` remains an approximate hint.

- [#1345](https://github.com/ngrok/mantle/pull/1345) [`685e5f5`](https://github.com/ngrok/mantle/commit/685e5f50770f68669bf4a39b0d883bc9e7e603fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `@tanstack/react-virtual` to 3.14.8 and the Radix UI primitives to their latest patch releases (`react-dialog` 1.1.21, `react-dropdown-menu` 2.1.22, `react-hover-card` 1.1.21, `react-popover` 1.1.21, `react-progress` 1.1.14, `react-select` 2.3.5, `react-slider` 1.4.5, `react-slot` 1.3.1, `react-switch` 1.3.5, `react-tabs` 1.1.19, `react-tooltip` 1.2.14).

## 0.81.0

### Minor Changes

- [#1340](https://github.com/ngrok/mantle/pull/1340) [`f5b991e`](https://github.com/ngrok/mantle/commit/f5b991e97aeba9489c72c4487d657a1aefec625c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the canvas chart family: `BarChart` (`@ngrok/mantle/bar-chart`), `LineChart` (`@ngrok/mantle/line-chart`), `AreaChart` (`@ngrok/mantle/area-chart`), and `ScatterPlot` (`@ngrok/mantle/scatter-plot`).

  Each is a compound component with a shadcn-style compositional shape (`Root`, `Grid`, `XAxis`, `YAxis`, series parts, `ReferenceLine`, `Tooltip`, `Legend`) rendered by a shared Canvas 2D engine built for scale: on-demand rAF commits (zero idle CPU), min/max-per-pixel-column decimation past 4 points per device pixel (O(plot-width) redraws at 100k+ points), DOM-overlay hover so pointer moves never repaint the canvas, and motion built for live data — x/y domains glide toward their targets with frame-rate-independent exponential chases (streaming appends read as continuous scrolling, never ease-stop-jump ticks), axis ticks/gridlines fade via per-label alpha instead of popping, and a liveline-style scroll mask dissolves exiting marks through a fade band at the plot's left edge while a sliding window streams (automatic; no prop). `prefers-reduced-motion` snaps everything.

  `ScatterPlot` correlates two continuous measures — or three: providing `zKey` renders a rotatable 3D point cloud on the same Canvas 2D engine (drag to orbit, depth-sorted with gentle perspective, z carried through the tooltip, announcements, and the sr-only table). Hover hits the nearest point within 24px, and rendering degrades gracefully to tens of thousands of points. A `dimensions` prop (`1 | 2 | 3`) morphs the 3D cloud onto the x-axis line, the xy plane, or the full cube with the same glide — the interaction behind "watch the clusters separate" explainers. Scatter is an all-pairs chart form: the validated palette caps it at four series.

  Highlights:

  - New design tokens `--color-chart-1`…`--color-chart-8` and `--color-chart-other`, derived from mantle ramps and validated for colorblind-safe adjacency, normal-vision separation, and ≥ 3:1 surface contrast in all four themes (with Tailwind utilities like `bg-chart-1`). Color slots are sticky per `dataKey`, so filtering series never recolors the survivors.
  - Interaction ships with `Root` unconditionally: snapped crosshair/hover band, an every-series tooltip, keyboard stepping (arrows, PageUp/PageDown, Home/End, Escape) with polite aria-live announcements, a bounded sr-only data-table twin, and datum activation via click or Enter/Space (`onDatumActivate`), plus controlled `activeIndex` for linked charts.
  - The data-table twin is machine-readable: date row headers carry exact ISO timestamps in `<time dateTime>` and value cells carry raw numbers in `data-value`, so agents scrape precise series data from the DOM. A composable `CopyButton` part on every family copies the current rows to the clipboard as a machine-stable markdown table (ISO 8601 dates, un-separated numbers, em dash gaps).
  - Configurable point glyphs: `shape` (`"circle" | "square" | "triangle" | "diamond"`) on `ScatterPlot.Point` (the marks themselves), `LineChart.Line` (canvas markers), and `AreaChart.Area` — a redundant encoding alongside color, sized for equal visual weight. Legend keys and hover dots wear each series' glyph on all three (line keys ride the glyph on a short stroke).
  - Horizontal bars: `orientation` (`"vertical" | "horizontal"`) on `BarChart.Root` names the direction the bars point, not an axis. `"horizontal"` grows bars rightward from a left baseline with categories banded down the y axis (better for long labels or many categories); the value axis, baseline, reference lines, hover band, and `"perpendicular"` texture all flip to match, and grouping/stacking/keyboard/data-table are unchanged. Defaults to `"vertical"`.
  - Configurable bar textures: `texture` (`"solid" | "hatch" | "hatch-reverse" | "crosshatch" | "perpendicular" | "dots"`) on `BarChart.Bar` — opt-in pattern fills (diagonal hatches, perpendicular rungs, offset dot grids), inked tone-on-tone from each series' own color at equal loudness, so grouped and stacked series stay distinguishable without color vision (grayscale print, forced colors). Legend keys wear the same pattern; tiles rasterize at the device pixel ratio so the ink stays crisp.
  - Charts require an accessible name at the type level (`aria-label` or `aria-labelledby`).
  - `pending` holds the previous render at reduced opacity during refetch — no skeleton flash.

### Patch Changes

- [#1347](https://github.com/ngrok/mantle/pull/1347) [`ec09b1d`](https://github.com/ngrok/mantle/commit/ec09b1d8420be706be72060f873cd859d5a04bc8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Decouple cross-component helper imports so importing one component no longer pulls another component's implementation into the bundle:

  - `preventCloseOnPromptInteraction` moved out of `toast.tsx` into its own module. The Dialog/Sheet primitive imported it from the Toast implementation, which dragged sonner (and its import-time CSS injection) into every dialog-only consumer bundle — a dialog-only Vite 8 build shrinks from 117.0 KB to 86.0 KB (−26.5%).
  - `iconButtonVariants` moved out of `icon-button.tsx` into its own module, so `Calendar` (which only needs the classes for its nav buttons) no longer imports the `IconButton` implementation.

  No public API changes — both helpers were internal.

- [#1346](https://github.com/ngrok/mantle/pull/1346) [`4dbed4e`](https://github.com/ngrok/mantle/commit/4dbed4edf8a60e08f34f36720d6e4c0e1f7412e6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove all `Component.displayName = "..."` assignments. Bundlers (verified with Vite 8 / Rolldown) treat these top-level property assignments as side effects, which pins otherwise-unused components — and their dependencies — into consumer bundles. Dropping them lets dead components tree-shake correctly; e.g. a dialog-only bundle no longer retains the unused Toast components. React DevTools falls back to inferring names from the component function names.

## 0.80.0

### Minor Changes

- [#1339](https://github.com/ngrok/mantle/pull/1339) [`959ee6d`](https://github.com/ngrok/mantle/commit/959ee6d357b35e31c3d1d69e62e11b3151cdeb70) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **BREAKING**: Drop React 18 support — `@ngrok/mantle` now requires `react@^19` and `react-dom@^19` peers (previously `^18 || ^19`).

  - All components use React 19's native ref-as-prop instead of `forwardRef`. Call sites are unchanged (`<Button ref={ref} />` keeps working); exported components are now plain function components, and every public `*Props` type includes `ref` via `ComponentProps`.
  - `composeRefs` and `useComposedRefs` now propagate React 19 ref cleanup functions: when a composed callback ref returns a cleanup, the composed ref returns a cleanup that invokes it (refs without cleanups still receive the legacy `null` write on detach).
  - Removed redundant `displayName` assignments — component names are inferred from their declarations; intentional DevTools names on compound parts are kept.

### Patch Changes

- [#1334](https://github.com/ngrok/mantle/pull/1334) [`57cfb4d`](https://github.com/ngrok/mantle/commit/57cfb4d3ecf5c1b57f91ad9bb308e0f8f6b0344d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `CenteredLayout.Notice`: a full-window-width strip pinned above everything else in the layout —
  including `CenteredLayout.Header` — for maintenance notices, environment warnings, and similar app-wide
  messaging. It renders an unstyled `<div>` (`w-full shrink-0`) that collapses to nothing when empty, the same
  slot contract as the app-layout shell's notice strip, so an app-wide banner composes identically
  across mantle's layouts. On
  flows that scroll, merge `sticky top-0 z-20` via `className` to keep it pinned to the window.

- [#1337](https://github.com/ngrok/mantle/pull/1337) [`758355f`](https://github.com/ngrok/mantle/commit/758355f116b53c7bff714ff0fe88fe0303ac28d2) Thanks [@forzalupo](https://github.com/forzalupo)! - Use a neutral action button for informational alert dialogs.

## 0.79.3

### Patch Changes

- [#1328](https://github.com/ngrok/mantle/pull/1328) [`f5c6bfd`](https://github.com/ngrok/mantle/commit/f5c6bfd07b9ab742d0251de86866dd62135da48a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump the `@ariakit/react` runtime dependency from 0.4.32 to 0.4.34 and move the `tailwindcss` peer range floor from `^4.3.2` to `^4.3.3`.

  The ariakit bump (0.4.34 is a republish of 0.4.33, whose npm artifact shipped without build output) changes how `MultiSelect.Content` locks page scroll when opened outside a mantle modal: in browsers with `scrollbar-gutter` support, ariakit now reserves the gutter on the `html` element instead of hiding `body` overflow with padding compensation, and its `--scrollbar-width` CSS variable is only set in the legacy fallback path (Safari < 18.2) — styles reading it should keep a length fallback (`var(--scrollbar-width, 0px)`). Pages that already set `scrollbar-gutter` or `overflow-y: scroll` on `html` no longer shift when the popover opens. The bump also picks up a Korean IME fix for `autoSelect` comboboxes and faster component mounts. Mantle's in-modal scroll-lock opt-out (`preventBodyScroll` defaulting to `false` inside mantle modals) is unchanged and still required.

  Tailwind 4.3.3 is a bug-fix-only patch (notably, achromatic `oklch` theme colors no longer shift hue under opacity modifiers); nothing in mantle requires it — the floor tracks the workspace toolchain. Consumers still on tailwindcss 4.3.2 will see an unmet-peer warning until they upgrade.

- [#1331](https://github.com/ngrok/mantle/pull/1331) [`d8f5690`](https://github.com/ngrok/mantle/commit/d8f5690c583ab334dfcf74ef803f9b024baf6b1c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Restore the classic `Tabs.List` border, drawn by default in the `separator` color token: horizontal tablists draw a 1px bottom border and vertical tablists draw the matching side border (also the `separator` token now, previously `gray-200`). The border is painted on the list's content box so the focus-ring breathing padding doesn't push it past the container edges, it sits just below the active trigger's decoration, and it stays solid to the container edges while scrolled triggers fade under the scroll-fade mask.

  Pass the new `hideBorder` prop on `Tabs.List` to remove the border; it is also rendered as a `data-hide-border` attribute on the tablist element. The pill appearance never draws a border, so `hideBorder` has no effect there. `Tabs.Root` now renders a `data-appearance` attribute for appearance-scoped styling.

  If you previously worked around the missing border by adding your own `border-b` to `Tabs.List`, remove it — otherwise you'll render a doubled, two-tone border.

## 0.79.2

### Patch Changes

- [#1324](https://github.com/ngrok/mantle/pull/1324) [`3a57903`](https://github.com/ngrok/mantle/commit/3a5790380dd5297df3db343fedc9f5ea8eeedd2b) Thanks [@forzalupo](https://github.com/forzalupo)! - Refine CodeBlock backgrounds, hover states, and header typography.

## 0.79.1

### Patch Changes

- [#1322](https://github.com/ngrok/mantle/pull/1322) [`33d6214`](https://github.com/ngrok/mantle/commit/33d6214043de3bd23b6f91fbf7e72b57c39fcfba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `ThemeSwitcher` is now a compound component — compose `ThemeSwitcher.Root`, `ThemeSwitcher.Trigger`, and `ThemeSwitcher.Content` instead of rendering a single `<ThemeSwitcher />`. The `contentProps` prop bag is gone: pass `DropdownMenu.Content` props (`align`, `side`, `collisionPadding`, `className`, …) directly to `ThemeSwitcher.Content`, and `IconButton` props (`appearance`, `label`, `className`, …) directly to `ThemeSwitcher.Trigger`. `ThemeSwitcher.Content` renders `ThemeDropdownMenuRadioGroup` when no children are given; pass children to own the menu contents. `ThemeSwitcherProps` is replaced by `ThemeSwitcherRootProps`, `ThemeSwitcherTriggerProps`, and `ThemeSwitcherContentProps`; `ThemeDropdownMenuRadioGroup` is unchanged. The trigger's `data-slot` is now `theme-switcher-trigger` (was `theme-switcher`) and the popover's is `theme-switcher-content dropdown-menu-content` — `DropdownMenu.Content` now joins an incoming `data-slot` chain ahead of its own slot name instead of being clobbered by it, so `[data-slot~="dropdown-menu-content"]` selectors keep matching wrapped menus.

  Migration:

  ```tsx
  // before
  <ThemeSwitcher contentProps={{ className: "shadow-2xl", collisionPadding: { right: 16 } }} />

  // after
  <ThemeSwitcher.Root>
  	<ThemeSwitcher.Trigger />
  	<ThemeSwitcher.Content className="shadow-2xl" collisionPadding={{ right: 16 }} />
  </ThemeSwitcher.Root>
  ```

## 0.79.0

### Minor Changes

- [#1316](https://github.com/ngrok/mantle/pull/1316) [`efbf621`](https://github.com/ngrok/mantle/commit/efbf621981fae5d875371daa7527733021f8d411) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `AlertDialog.Root`'s `priority` prop is renamed to `intent` (still required; the value union is unchanged: `info | danger`). `AlertDialog.Action` still derives its button tone from the dialog's intent — `danger` → a danger button, otherwise an accent button (the old "default") — and `AlertDialog.Action`/`AlertDialog.Cancel` keep `appearance` and `intent` optional (their wrapper defaults are the design; a consumer-passed value still wins). Call sites that passed `priority` to `Action` rename it to `intent`. See the migration guide at https://mantle.ngrok.com/migrations/priority-to-intent-migration.

- [#1316](https://github.com/ngrok/mantle/pull/1316) [`efbf621`](https://github.com/ngrok/mantle/commit/efbf621981fae5d875371daa7527733021f8d411) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `Alert.Root`'s `priority` prop is renamed to `intent` (still required; the value union is unchanged: `danger | important | info | success | warning`). The rename is mechanical: `<Alert.Root priority="warning">` becomes `<Alert.Root intent="warning">`. See the migration guide at https://mantle.ngrok.com/migrations/priority-to-intent-migration.

- [#1316](https://github.com/ngrok/mantle/pull/1316) [`efbf621`](https://github.com/ngrok/mantle/commit/efbf621981fae5d875371daa7527733021f8d411) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `Button` and `IconButton` replace `priority` with `intent`, and both `appearance` and `intent` are now **required** props with no defaults — every call site states its visual weight and tone explicitly. `Button`'s tone union is `accent | danger | neutral` (`accent` replaces the old `default` value; `danger` and `neutral` are unchanged). `IconButton` gains the `intent` axis (`accent | danger | neutral`) with ghost/outlined tone styling mirroring `Button`; its pre-intent rendering was neutral-toned, so `intent="neutral"` is the visual-parity value for existing icon buttons. Buttons emit `data-intent` instead of `data-priority`. New type exports from `@ngrok/mantle/button`: `ButtonIntent`, `ButtonAppearance`, and `IconButtonAppearance`. Migration is mechanical and pixel-preserving with one deliberate exception — follow the agent-ready guide at https://mantle.ngrok.com/migrations/priority-to-intent-migration (old implicit defaults resolve to `appearance="outlined"` + `intent="accent"` on Button and `appearance="outlined"` + `intent="neutral"` on IconButton; a filled Button that omitted `priority` becomes `intent="neutral"`, the system's default primary action, instead of the accent tone it used to inherit).

- [#1316](https://github.com/ngrok/mantle/pull/1316) [`efbf621`](https://github.com/ngrok/mantle/commit/efbf621981fae5d875371daa7527733021f8d411) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking (pass-through surfaces):** `SplitButton.PrimaryAction` now omits `intent` instead of `priority` from its forwarded Button props (it still renders outlined + neutral; it never accepted the tone prop). `DataTable.HeaderSortButton` and `DataTable.RowExpandButton` forward the renamed props: call sites that passed `priority` to `HeaderSortButton` rename it to `intent` (`appearance`/`intent` stay optional on both, defaulting to their current ghost + neutral rendering). See the migration guide at https://mantle.ngrok.com/migrations/priority-to-intent-migration.

- [#1316](https://github.com/ngrok/mantle/pull/1316) [`efbf621`](https://github.com/ngrok/mantle/commit/efbf621981fae5d875371daa7527733021f8d411) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `Toast.Root`'s `priority` prop is renamed to `intent` (still required; the value union is unchanged: `danger | info | success | warning`), and the public type exported from `@ngrok/mantle/toast` is renamed from `Priority` to `ToastIntent`. See the migration guide at https://mantle.ngrok.com/migrations/priority-to-intent-migration.

## 0.78.0

### Minor Changes

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Breadcrumb`, hierarchy-path navigation at `@ngrok/mantle/breadcrumb` following the WAI-ARIA APG breadcrumb pattern: six compound parts — `Breadcrumb.Root` (a `<nav>` landmark labeled `"Breadcrumb"` by default, overridable via `aria-label` for localization or multiple trails), `Breadcrumb.List` (an `<ol>` whose order conveys the hierarchy), `Breadcrumb.Item` (`<li>` crumbs), `Breadcrumb.Link` (a router-agnostic `<a>` that composes onto framework links like react-router's `Link` via `asChild`), `Breadcrumb.Page` (a `<span>` with `aria-current="page"` marking the current, non-link crumb), and `Breadcrumb.Separator` (a `role="presentation"` + `aria-hidden` divider defaulting to a caret icon, replaceable with custom children like a slash). Every part supports `asChild`. Documented at https://mantle.ngrok.com/components/navigation/breadcrumb. Purely additive — no changes to existing components.

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `CenteredLayout` — mantle's first published layout primitive, at `@ngrok/mantle/centered-layout` and documented at https://mantle.ngrok.com/layouts/centered-layout. It is a viewport-filling centered page flow for sign-in, sign-up, onboarding, 404, checkout, and other focused full-page states, consolidating the centered "auth shell" duplicated across ngrok's dashboard and login apps. Four parts: `CenteredLayout.Root` (the `min-h-full` flex frame), `CenteredLayout.Header` (an optional semantic `<header>` utility strip for account chips and close buttons — merge `sticky top-0 z-10` via `className` to pin it to the window while the page scrolls), `CenteredLayout.Body` (the growing centered region — by convention the fully-styled brand mark is its first child, and the primary content follows as composed JSX; there is deliberately no `Logo` or `Content` part because they would own nothing), and `CenteredLayout.Footer` (a pinned semantic `<footer>` utility strip outside the centered region). Landmark semantics stay compositional: when the layout owns the document, compose mantle's `Main` directly in `Body` and pair a `SkipToMainLink` as the first child of `Root`. It owns structure only — app state never enters it; links, brand marks, and landmarks arrive as composed JSX. New export, purely additive: no impact on existing consumers.

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `ThemeSwitcher` and `ThemeDropdownMenuRadioGroup` at `@ngrok/mantle/theme-switcher` — the canonical picker UI over mantle's theme system (`ThemeProvider` + `useTheme`). `ThemeSwitcher` is a compact standalone picker: a ghost `IconButton` trigger (overridable `appearance` and accessible `label` props) with an SSR-safe icon — a `Skeleton` until hydration, then `AutoThemeIcon` matching the applied theme — that opens a `DropdownMenu` of the five themes. `ThemeDropdownMenuRadioGroup` is the five-theme `DropdownMenu.RadioGroup` it hosts, embeddable in any existing menu (e.g. an account-menu `Theme` submenu) so long as it renders inside a `DropdownMenu.Content` or `DropdownMenu.SubContent`. Documented at https://mantle.ngrok.com/components/forms/theme-switcher. This consolidates the near-identical theme-switcher copies across ngrok's apps (dashboard, login, docs site) onto one shipped, tested component.

### Patch Changes

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Docs-only: correct `Breadcrumb.Separator`'s JSDoc to describe the actual default children — the size-3.5 `Icon`-wrapped caret — after the sizing rework.

- [#1315](https://github.com/ngrok/mantle/pull/1315) [`f9445f5`](https://github.com/ngrok/mantle/commit/f9445f58f3c84a5fc103a726776f35bb841a8d50) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a unified `size` prop to the button family: `Button` gains `size` (`xs | sm | md | lg | xl`, default `md`) and `IconButton`'s existing scale grows to match (`lg` and `xl` join `xs | sm | md`). The scale is shared — the same size name always renders the same box height on both components (`xs` 24px, `sm` 28px, `md` 36px, `lg` 40px, `xl` 48px) — and the new `ButtonSize` type is exported from `@ngrok/mantle/button`. `SplitButton.Root` also accepts `size` and drives both of its halves through context, so the primary action and menu trigger always share one height; `SplitButton.PrimaryAction` deliberately does not accept `size`. `Button` `size` has no effect when `appearance="link"` (link buttons inherit surrounding typography and have no box to size) and `data-size` is not emitted for link buttons. `IconButton` now always emits `data-size` (previously omitted when `size` was not passed); `Button` emits `data-size` too, and `SplitButton.Root`'s wrapper div gains a `data-size` attribute. Only the box scales — typography and icon glyph size are the same at every size. Purely additive: the default `md` renders exactly what `Button` rendered before. See `decisions/2026-07-13-button-size-and-intent-api.md`.

- [#1288](https://github.com/ngrok/mantle/pull/1288) [`9d988f2`](https://github.com/ngrok/mantle/commit/9d988f203ddd4a7a433871478adfa1fd4e21af34) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump runtime dependencies: `@ariakit/react` to 0.4.32, `@tanstack/react-virtual` to 3.14.6, and the Radix UI primitives to their latest patch releases (`react-dialog` 1.1.19, `react-dropdown-menu` 2.1.20, `react-hover-card` 1.1.19, `react-popover` 1.1.19, `react-progress` 1.1.12, `react-select` 2.3.3, `react-slider` 1.4.3, `react-switch` 1.3.3, `react-tabs` 1.1.17, `react-tooltip` 1.2.12). The `tailwindcss` peer range floor moves from ^4.3.1 to ^4.3.2.

- [#1310](https://github.com/ngrok/mantle/pull/1310) [`21c8e35`](https://github.com/ngrok/mantle/commit/21c8e355ec8aa6eb99facf611ab7a835356bfbb3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update every JSDoc `@see` link to the reorganized docs URLs. Component docs now live at `mantle.ngrok.com/components/<category>/<name>` (e.g. `/components/actions/button`); the old flat URLs permanently redirect, so previously published links keep working. Also fixes a handful of `@see` links that pointed at pages that never existed (`/components/progress`, `/components/theme-provider`, `/components/button-group`, `/components/calendar`). No runtime changes.

- [#1288](https://github.com/ngrok/mantle/pull/1288) [`9d988f2`](https://github.com/ngrok/mantle/commit/9d988f203ddd4a7a433871478adfa1fd4e21af34) Thanks [@dependabot](https://github.com/apps/dependabot)! - `MultiSelect.Content` no longer applies Ariakit's body scroll lock when its trigger lives inside a mantle modal (`Dialog`, `Sheet`, `AlertDialog`) — the modal already locks body scroll. Starting with `@ariakit/react` 0.4.30, the redundant lock snapshotted the body's inline style (including the modal's transient `pointer-events: none`) and re-applied that stale snapshot on the animation frame after unmount, permanently freezing the page after closing a modal that contained an opened multi-select. Consumers can still override via the `preventBodyScroll` prop.

- [#1310](https://github.com/ngrok/mantle/pull/1310) [`21c8e35`](https://github.com/ngrok/mantle/commit/21c8e355ec8aa6eb99facf611ab7a835356bfbb3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix incorrect RadioGroup JSDoc `@example` blocks: the change handler is `onChange` (Headless UI), not `onValueChange`; the namespace object is not renderable (`<RadioGroup.Root>`, not `<RadioGroup>`); and `RadioGroup.ButtonGroup` renders the radio group itself, so the examples no longer nest it inside `RadioGroup.Root` — that composition binds the buttons to an inner, uncontrolled group and silently ignores outer `value`/`onChange` props. Documentation only, no runtime changes.

- [#1313](https://github.com/ngrok/mantle/pull/1313) [`2f5ddc9`](https://github.com/ngrok/mantle/commit/2f5ddc9d44e5a48abaed6414f7dfb954e3b9fb18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Slot` now concatenates `data-slot` values in DOM order instead of letting the child clobber the composing parent's: the parent part's slot chain comes first, then the child's own (e.g. `data-slot="breadcrumb-item breadcrumb-page"`). Parts that join their incoming `data-slot` prop with their own slot name (Breadcrumb and CenteredLayout do, more to follow) accumulate the full chain through arbitrarily deep `asChild` composition.

## 0.77.0

### Minor Changes

- [#1305](https://github.com/ngrok/mantle/pull/1305) [`d9fe81f`](https://github.com/ngrok/mantle/commit/d9fe81f030dd8bccc73e8d33ea82152d791085e7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - feat(mantle): add `useDebounce`, `useLocalStorage`, and `useSessionStorage` hooks

  - `useDebounce(value, { waitMs })` returns a debounced copy of a value that only updates after the value stops changing for `waitMs` milliseconds. The sibling of `useDebouncedCallback` for values instead of functions.
  - `useLocalStorage(key, defaultValue)` is SSR-safe, `useSyncExternalStore`-backed localStorage string state. The setter keeps every same-key hook instance in the tab in sync, cross-tab changes arrive via the native `storage` event, and corrupt entries resolve to the default instead of throwing.
  - `useSessionStorage(key, defaultValue)` is the per-tab sibling of `useLocalStorage` with the same contract, backed by sessionStorage.

- [#1291](https://github.com/ngrok/mantle/pull/1291) [`aaa0247`](https://github.com/ngrok/mantle/commit/aaa02479cc25ae7693b1d95d2822c057df7fe46b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - feat(mantle): add `Choice` layout primitive

  `Choice` is a reusable indicator-left / content-right layout for a single
  choice — a control (checkbox, radio, switch) beside an emphasized title and an
  optional de-emphasized description. Use it to pair a `Checkbox` or `RadioGroup`
  option with a rich, titled label, or reach for it directly for your own rows.

  ```tsx
  import { Checkbox } from "@ngrok/mantle/checkbox";
  import { Choice } from "@ngrok/mantle/choice";

  <Choice.Root name="notify">
  	<Choice.Indicator>
  		<Checkbox />
  	</Choice.Indicator>
  	<Choice.Content>
  		<Choice.Label>Email</Choice.Label>
  		<Choice.Description>Get notified by email.</Choice.Description>
  	</Choice.Content>
  </Choice.Root>;
  ```

  - Pure layout + association: `Choice.Root` owns the control's `id` and the
    description's `id` and wires them (`htmlFor`, `aria-describedby`) without
    threading ids. Drop your own control into `Choice.Indicator` — it is cloned
    with the shared `id` / `name` / `aria-*` / `disabled`.
  - `Choice.Label` renders a real `<label htmlFor>` (use when the `Choice` owns the
    labeling); `Choice.Title` renders label-less text (use when an ancestor — a
    clickable row, a Headless radio item, or a `Field.Label` — owns it). Mirrors
    `Field.Label` / `Field.LabelText`.
  - **Field interop:** inside a `Field.Control`, the field's `id` / `name` /
    `aria-*` flow onto the control and the field's `aria-describedby` is merged
    (never duplicated) with the `Choice`'s own description. Outside a `Field` it
    uses its own generated ids — the two are decoupled; neither requires the other.

- [#1303](https://github.com/ngrok/mantle/pull/1303) [`65eb57b`](https://github.com/ngrok/mantle/commit/65eb57b4104d00f16dd62d4f92f626532d70ce0c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - feat(mantle): add `List` component

  `List` is a scrollable list of **clickable** items — the action / navigation
  counterpart to `SelectableList`. Compose `List.Item`s inside a `List.Root`;
  each is a `<button>` (`onClick`) by default or your own element via `asChild`
  (e.g. an `<a>` for navigation), with an optional `current` accent. Suits
  account switchers, SSO provider pickers.

  ```tsx
  import { List } from "@ngrok/mantle/list";

  <List.Root aria-label="Your accounts" className="max-h-80">
  	{accounts.map((account) => (
  		<List.Item key={account.id} onClick={() => switchTo(account.id)}>
  			<List.ItemTitle>{account.name}</List.ItemTitle>
  			<List.ItemDescription>
  				{account.plan} · {account.memberCount} members
  			</List.ItemDescription>
  		</List.Item>
  	))}
  </List.Root>;
  ```

  - A **non-selecting** semantic list: `role="list"` of `role="listitem"` items,
    styled like the `MultiSelect` popover (bordered, rounded `bg-popover`; items
    highlight on hover / selection with an inset, rounded pill).
  - **Non-virtualized by default.** Swap `Root` → `VirtualRoot` (same
    `Item` children) to window long lists. `@tanstack/react-virtual` ships with
    both list entrypoints; it is small — a few kB gzipped — and does no windowing
    work until a `VirtualRoot` renders.
  - `Item` supports `asChild` for link/navigation items, `current`, and
    `disabled`. `current` sets `aria-current`, so the current item is
    announced, not just tinted. A disabled `asChild` item carries `aria-disabled`,
    is removed from the tab order, and swallows clicks/activation — though
    consumers should prefer omitting the `href` for a genuinely disabled link.
  - Built on a shared internal list primitive (the scroll + item chrome and ARIA
    wiring behind both `List` and `SelectableList`); the primitive itself is
    deliberately not exported.
  - **Keyboard.** Items keep their native tab order, and `Arrow`↑/`Arrow`↓ /
    `Home` / `End` also move focus between items (skipping disabled ones, no
    wrap); the focused item lights up with the hover tint instead of a focus ring
    on the control. Arrow navigation spans a `VirtualRoot`'s full list — jump
    targets are scrolled into view and mounted before focus moves — though
    off-screen items still aren't Tab-reachable (the windowing trade-off).

- [#1303](https://github.com/ngrok/mantle/pull/1303) [`65eb57b`](https://github.com/ngrok/mantle/commit/65eb57b4104d00f16dd62d4f92f626532d70ce0c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - feat(mantle): add `SelectableList` component

  `SelectableList` is a filterable, multi-select **grid** of checkbox rows — the
  inline (non-popover) counterpart to `MultiSelect` / `Combobox`. Map your data
  into `options` once; the list owns filtering and selection. Each row is an APG
  grid `role="row"` (`aria-selected`) whose cells hold a real `Checkbox` and a
  `Choice`-laid-out title + description — the pattern that lets a selectable row
  carry a real control and its own interactive content.

  ```tsx
  import { SelectableList } from "@ngrok/mantle/selectable-list";

  const options = accessKeys.map((key) => ({
  	value: key.id,
  	label: key.name,
  	description: key.maskedToken,
  }));

  <SelectableList.Root options={options} value={selected} onValueChange={setSelected}>
  	<SelectableList.Filter placeholder="Filter access keys…" />
  	<SelectableList.SelectAll>Select all</SelectableList.SelectAll>
  	<SelectableList.Viewport aria-label="Access keys" className="max-h-80" />
  	<SelectableList.Empty>No access keys found.</SelectableList.Empty>
  </SelectableList.Root>;
  ```

  - **Grid, not a checkbox-group.** `role="grid"` / `role="row"` / `role="gridcell"`
    with `aria-selected`, a real `Checkbox` in the selection cell, and the title as
    a `Choice.Label` naming it — the WAI-ARIA grid pattern for selectable rows with
    interactive content. The whole row is click-to-toggle (deferring to the
    checkbox, the label, and any nested control — no double-toggle).
  - **Composable rows.** Default title + description row, or pass a render-prop
    child to a viewport and compose `SelectableList.Item` / `ItemTitle`
    (`Choice.Label`) / `ItemDescription` (`Choice.Description`).
  - **Filtering.** The query is uncontrolled by default (seed it with
    `defaultQuery`) or controlled via `query`/`onQueryChange` on `Root`; pass
    `filter` for a custom predicate (`(option, query) => boolean` — the default
    is a trimmed, case-insensitive substring match over each option's plain text:
    `labelText`, or a string `label`). A `label` may be any ReactNode; a rich
    label requires `labelText` (enforced by the option type) so the filter has
    text to match.
  - **Disabled rows.** `options[].disabled` is the single source of truth —
    `SelectableList.Item` has no `disabled` prop. Disabled rows render dimmed,
    carry `aria-disabled`, are excluded from toggling and "select all", and are
    skipped by keyboard navigation.
  - **Non-virtualized by default.** Swap `Viewport` → `VirtualViewport` (same props)
    to window long lists. `@tanstack/react-virtual` ships with every list
    entrypoint; it is small — a few kB gzipped — and does no windowing work until
    a `VirtualViewport` renders. Windowed rows carry `aria-rowindex` with
    `aria-rowcount` on the grid, keeping screen-reader counts true.
  - `SelectableList.Empty` is an always-mounted polite `role="status"` live region
    (visually hidden while options match), so an emptied filter is announced
    rather than the grid silently vanishing.
  - `SelectableList.SelectAll` reuses `selectAllChecked` to drive a tri-state header
    over the **filtered** options.
  - Pure helpers `filterSelectableOptions`, `optionLabelText`,
    `toggleSelectionValue`, and `summarizeSelection` are exported for custom
    filtering/selection logic.
  - Built on a shared internal `list` primitive (scroll + row chrome and ARIA behind
    both list components).
  - **Keyboard.** The grid is a single tab stop with `aria-activedescendant`
    navigation: `Arrow`/`Home`/`End` move the active row and `Space`/`Enter`
    toggles it. Because focus stays on the collection (never on a row), it works
    across the **full** set under `VirtualViewport` too — arrows scroll off-screen
    rows into view rather than stopping at the mounted window.

### Patch Changes

- [#1306](https://github.com/ngrok/mantle/pull/1306) [`2e589b4`](https://github.com/ngrok/mantle/commit/2e589b4220910d01a2406e3a4a40d97247e3b0f3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: publish a lean package.json — prune custom export conditions and slim the manifest

  The `@ngrok/src-live-types` custom export condition only exists so workspace apps can resolve live source files during local development, but it was shipping in the published `package.json#exports` and pointing npm consumers at `./src/...` paths that are excluded from the tarball. A new `prepack`/`postpack` lifecycle pair now rewrites the manifest while the tarball is created and restores the pristine `package.json` afterwards:

  - strips all custom (`@`-namespaced) export conditions
  - collapses `{ types, import }` export entries to plain string targets (TypeScript resolves the sibling `.d.ts` automatically)
  - drops `import` conditions that duplicate `default` (the CSS entries)
  - removes `devDependencies` and `scripts`, which consumers never install or run

  Published packages now expose only standard conditions pointing at `dist`, and each release permanently adds roughly half as much metadata to the npm packument.

- [#1304](https://github.com/ngrok/mantle/pull/1304) [`5bd39ed`](https://github.com/ngrok/mantle/commit/5bd39ed6f784e0bc7025ca1e60c41fea601602a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): scroll `CodeBlock.TabList` on overflow instead of wrapping

  `CodeBlock.TabList` now scrolls horizontally with an edge fade
  ([`scroll-fade-x`](https://mantle.ngrok.com/base/scroll-fade#horizontal--scroll-fade-x)
  plus `overflow-x-auto`) when its tabs exceed the header width, rather than
  wrapping the tab strip onto a second row. `CodeBlock.TabTrigger` gains
  `shrink-0 whitespace-nowrap` so each label keeps its intrinsic width under width
  pressure. The list reserves room (`-m-1 p-1`) for each trigger's focus ring so
  the scroll container never clips it. No API changes — consumers who hand-wired
  this on `className` can drop the workaround.

- [#1305](https://github.com/ngrok/mantle/pull/1305) [`d9fe81f`](https://github.com/ngrok/mantle/commit/d9fe81f030dd8bccc73e8d33ea82152d791085e7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): hooks bug fixes, JSDoc gaps, and `useRandomStableId` removal

  - `useUndoRedo`: calling `undo`/`redo`/`push` multiple times within a single event handler now works correctly. Previously the callbacks read the previous render's stacks, so back-to-back `undo` calls returned the same snapshot twice and corrupted the history.
  - Remove `useRandomStableId`. It had no consumers and React's built-in `useId` is the right tool; the hook also produced different ids on the server and client, making it a hydration-mismatch hazard.
  - `composeRefs`/`useComposedRefs`: drop the deprecated `MutableRefObject` type and internal type assertions; document both with proper JSDoc.
  - Add test coverage for `useCallbackRef`, `useIsomorphicLayoutEffect`, `useMatchesMediaQuery`, `usePrefersReducedMotion`/`getPrefersReducedMotion`, `useScrollBehavior`, `useUndoRedo`, and `useComposedRefs`.

- [#1305](https://github.com/ngrok/mantle/pull/1305) [`d9fe81f`](https://github.com/ngrok/mantle/commit/d9fe81f030dd8bccc73e8d33ea82152d791085e7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - refactor(mantle): hoist `useIsHydrated` snapshot functions to named module-level functions and clarify JSDoc; add unit tests covering client and server rendering

## 0.76.11

### Patch Changes

- [#1284](https://github.com/ngrok/mantle/pull/1284) [`e6c3737`](https://github.com/ngrok/mantle/commit/e6c37372810cce0f382a2eb99ad3d3a1b64a352d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): raise `Sheet` to `z-50` so it can stack over `Dialog`

  `Sheet`'s overlay and content were pinned at `z-40` while `Dialog` (and
  `AlertDialog`, and every popover-family primitive) live at `z-50`. That fixed
  ordering meant a `Dialog` always painted over a `Sheet` regardless of open
  order — opening a `Sheet` from inside a `Dialog` rendered the `Sheet` _behind_
  it.

  `Sheet` now matches `Dialog` at `z-50`. Both render into portals appended to
  `<body>`, so with equal z-index the visual stacking follows portal mount
  order — the most recently opened layer sits on top ("last opened wins"), the
  conventional modal-stacking behavior. This is the same mechanism that already
  lets `z-50` popovers/dropdowns/selects layer correctly over a `Dialog`.

  Note: stacking a `Sheet` over a `Dialog` now compounds both backdrops (each
  renders a full-screen `bg-overlay backdrop-blur-xs`), dimming the layer
  beneath.

  Component docs and source JSDoc now call out Mantle's shared `z-50` floating
  layer across `Dialog`, `Sheet`, `AlertDialog`, `Popover`, `Tooltip`,
  `HoverCard`, `DropdownMenu`, `Select`, `Combobox`, and `MultiSelect`. The
  JSDoc coverage includes each floating component's root export, compound
  component namespace export, and floating content export such as `.Content` or
  `DropdownMenu.SubContent`.

## 0.76.10

### Patch Changes

- [#1281](https://github.com/ngrok/mantle/pull/1281) [`618f59a`](https://github.com/ngrok/mantle/commit/618f59a4d05589c44cbc4ed1e36cb6d5d8b32e0e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): ease the Accordion trigger's padding in step with the open/close slide

  The open-state `pb-2` padding swap (which gives the focus ring its vertical
  clearance) was applied instantly, so the trigger's bottom padding — and the
  ring's bottom edge — snapped 16px→8px at the start of opening and back on close,
  jittering against the content's height animation. The padding now transitions on
  the same 200ms/ease-out curve as `Accordion.Content`'s height, so it eases in
  lockstep with the slide. `motion-reduce` disables the transition.

- [#1282](https://github.com/ngrok/mantle/pull/1282) [`b8acd99`](https://github.com/ngrok/mantle/commit/b8acd99f41a9948fe0323ee840f90d6493683055) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): add a `separator` color token and use it for all dividers

  Adds a semantic `separator` color token (`bg-separator` / `border-separator` /
  `text-separator`, …) that resolves per theme to what `Separator` already
  rendered: `gray-500/20` (light), `gray-600/20` (dark), and `black` (high
  contrast). Every divider now points at this single token instead of hard-coding
  the color:

  - `Separator` (and everything built on it — `DropdownMenu.Separator`,
    `Command.Separator`, `MultiSelect.Separator`, `Combobox.Separator`,
    `Select.Separator`, `Sheet`, pagination) — refactor only, no visual change.
  - `Accordion` — item dividers now come from `divide-y divide-separator` on
    `Accordion.Root` (previously a per-item `border-card-muted` border with
    `last:border-b-0`); they match the separator color and are drawn by the root.
  - `OtpInput.Separator` — previously `text-muted`, now `text-separator`.

  Consumers can use `border-separator` / `bg-separator` / `divide-separator` for
  their own dividers instead of replicating the color.

## 0.76.9

### Patch Changes

- [#1279](https://github.com/ngrok/mantle/pull/1279) [`6f0e022`](https://github.com/ngrok/mantle/commit/6f0e0222d66d4fdfeb1aa6cc2ed4a824b1a87815) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): keep the Accordion trigger's focus ring from overlapping the body

  When an open section's trigger was focused, the `ring-4` focus ring painted over
  the first line of the body because the body sat flush against the bottom of the
  trigger's box. The open-state trigger now trades 8px of its bottom padding for
  matching top padding on `Accordion.Body`, moving that space outside the button
  box to give the ring vertical clearance. The trigger→body gap stays a uniform
  16px and the collapsed trigger keeps its symmetric `py-4` rhythm.

## 0.76.8

### Patch Changes

- [#1276](https://github.com/ngrok/mantle/pull/1276) [`8e176e5`](https://github.com/ngrok/mantle/commit/8e176e5832e6a88a1dbe70a2c074f618063a7ae6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Accordion` updates — a new `Accordion.Body` part and an optional `type`.

  **`Accordion.Content` is split into a `Content` viewport plus a new `Accordion.Body`**, matching the `Content` + `Body` composition of `Dialog` and `Sheet`. `Accordion.Content` is now the zero-padding region that animates open and closed; the section's bottom padding moves to `Accordion.Body`. Keeping padding off the animating element is what lets a closed section collapse fully — a padded `h-0` border-box can't shrink below its own padding — and it gives you a dedicated element to restyle. The accordion no longer forces `text-sm` on its content or its trigger; both inherit the ambient text size now (set a text class on `Accordion.Body` or `Accordion.Trigger` where you need one).

  - `Accordion.Content` no longer applies its own `pb-4` / `text-sm`. Wrap a section's content in `Accordion.Body` to keep the default bottom padding:

    ```tsx
    // Before
    <Accordion.Content>Two to five business days.</Accordion.Content>

    // After
    <Accordion.Content>
      <Accordion.Body>Two to five business days.</Accordion.Body>
    </Accordion.Content>
    ```

    Override `Accordion.Body`'s `className` (for example `pb-0` or `px-6`) to retune the padding; `cx` resolves last-wins over the defaults.

  **`Accordion.Root`'s `type` prop is now optional and defaults to `"multiple"`.** Omitting `type` is the same as `type="multiple"`: sections open independently and opening one never closes another (and `value` / `defaultValue` / `onValueChange` are typed as string arrays). Set `type="single"` to opt into the accordion where opening a section auto-closes the previously open one. This is additive — existing call sites that pass `type` are unchanged — and mirrors the recent `Button` change where `type` became optional with a safe default.

## 0.76.7

### Patch Changes

- [#1274](https://github.com/ngrok/mantle/pull/1274) [`2788217`](https://github.com/ngrok/mantle/commit/27882174a73416241cdd16c6e7c5b16a65a4cddd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rebuild the `Accordion` and graduate it from preview to a stable, production-ready component. It was a thin `@radix-ui/react-accordion` wrapper; it is now a framework-free disclosure built on plain `<div>` and `<button>` elements whose collapsed content stays in the DOM with `hidden="until-found"`, so the browser's find-in-page (⌘F) can discover and auto-expand matches inside closed sections (synced via the `beforematch` event). Accessibility mirrors a native `<details>`/`<summary>`: the item is a `role="group"` and the trigger a `<button aria-expanded>`. Supports `"single"` and `"multiple"` modes with controlled (`value` + `onValueChange`) and uncontrolled (`defaultValue`) usage. `Accordion.TriggerIcon` accepts an `svg` prop to override the default caret.

  Breaking changes:

  - Removed `Accordion.Heading`. Compose a rich header as a plain flex row with `Accordion.Trigger` and any sibling controls (e.g. an "Add Rule" button) directly inside `Accordion.Item` — no heading wrapper and no absolute positioning.
  - `Accordion.Root` now requires `type` (`"single"` | `"multiple"`) and types `value` / `defaultValue` / `onValueChange` per mode (a `string` in single mode, a `string[]` in multiple mode). The `collapsible` prop is gone — single mode is always collapsible (use `""` for "nothing open").

## 0.76.6

### Patch Changes

- [#1270](https://github.com/ngrok/mantle/pull/1270) [`3145538`](https://github.com/ngrok/mantle/commit/3145538cc0da903805a9b751f3402e37a0d5da95) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove unused dependencies and config.

  - Drop the `browserslist` devDependency and config key — nothing in the current toolchain reads them. The build uses tsdown with an explicit `target`, and Tailwind 4 lowers CSS via its bundled lightningcss with its own defaults.
  - Drop the unused `date-fns` `devDependency` and `peerDependency`. Mantle's source never imports `date-fns`; the calendar's `react-day-picker` declares `date-fns` as its own dependency, so consumers no longer need to install it just for Mantle.

  Both packages remain available transitively where they are actually used.

- [#1272](https://github.com/ngrok/mantle/pull/1272) [`006ad3a`](https://github.com/ngrok/mantle/commit/006ad3a3d633d6eedc703e26a6773c52815d1800) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Vendor the `cx` class-merge engine and drop the `clsx` + `tailwind-merge` runtime dependencies.

  `cx` is now powered by a vendored, byte-for-byte port of `clsx` + `tailwind-merge` (adapted from [`cnfast`](https://github.com/aidenybai/cnfast)), living in `src/utils/cx/vendor`. Mantle's previous `extendTailwindMerge` overrides — the `em` spacing scale (`w-em`, `p-em`, …) and the `text-mono` / `text-size-inherit` font-size utilities — are now baked directly into the vendored default config, so no extend call is needed.

  - **Output is byte-identical** to the previous `clsx` + `extendTailwindMerge` implementation (guarded by a 3,200+ case parity fixture).
  - **Same public API:** `cx(...inputs)` is unchanged (`(...inputs: ClassValue[]) => string`).
  - **Faster**, with the largest gains on repeated re-render call sites (interned conflict keys, per-token descriptor caching, and a V8 arg cache).
  - **New, additive:** `cx` can also be called as a tagged template — `` cx`px-2 px-4 ${active && "bg-blue-500"}` `` — which caches by call-site identity.

  `clsx` and `tailwind-merge` are no longer dependencies of `@ngrok/mantle`. (`clsx` remains available transitively via `class-variance-authority`.)

  Export `clsx` from the `@ngrok/mantle/cx` subpath alongside `cx`.

## 0.76.5

### Patch Changes

- [#1263](https://github.com/ngrok/mantle/pull/1263) [`3703172`](https://github.com/ngrok/mantle/commit/37031720d86cc52710d02db5114c2bdd5eae7304) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add expandable-row support to `DataTable` for inline, per-row detail panels — restoring the click-to-expand record inspection pattern that the migration off `GenericTable` lost.

  New API, all driven by native [TanStack Table expansion state](https://tanstack.com/table/latest/docs/guide/expanding) (no invented state):

  - `DataTable.Row` gains an optional `renderExpanded` prop — the primary, ergonomic path. When the row is expanded it renders its data row plus a sibling detail row holding the returned content, so consumers no longer hand-write the `Fragment`, the `getIsExpanded()` conditional, or the extra `<tr>`. It is called lazily (only while open), so collapsed rows never build their panel. `DataTable.Row` also now sets `data-expanded` as a styling hook.
  - `DataTable.RowExpandButton` — an accessible `+`/`−` toggle (`@phosphor-icons/react` Plus/Minus) for a leading `columnHelper.display` column. Renders a real `<button>` that sets `aria-expanded` and (only while expanded) `aria-controls`, stops click propagation so it never fires a row-level `onClick`, lets a consumer `onClick` veto the toggle via `event.preventDefault()`, and renders nothing when `row.getCanExpand()` is `false`.
  - `DataTable.ExpandHeader` — a narrow `<th>` for the toggle column, mirroring `DataTable.ActionHeader`.
  - `DataTable.ExpandedRow` — the sibling `<tr>` `renderExpanded` wraps content in, also exported for full control (custom `colSpan`, multiple panels, bespoke markup). Spans every visible column, carries the `id` that `RowExpandButton` targets via `aria-controls`, suppresses its top divider so it reads as one block with its parent row, sits on an opaque surface so it coexists with a sticky action column, and exposes `data-expanded-content` for styling.
  - `expandedRowId(row)` — the exported helper that derives the shared, stable DOM id used by the toggle's `aria-controls` and the expanded row's `id`.

  Add `jsonCodeBlockValue` and `jsonToShikiHtml` to `@ngrok/mantle/code-block`: an ultralight (~1 KB) client-side JSON syntax highlighter whose output is byte-for-byte identical to Mantle's server/build-time Shiki highlighting — without shipping Shiki, any grammar, or WASM to the browser. Because Mantle highlights with a CSS-variables theme, only tokenization needs to happen client-side; the colors already live in CSS. Ideal for rendering a row's underlying object as highlighted JSON inside a `DataTable.ExpandedRow` with no build-time plugin and no server roundtrip. Multi-line objects and arrays are collapsible by default (`foldable`, on), reusing the same `computeJsonFoldRanges` + fold runtime as every other JSON `CodeBlock`, so the fold markup and behavior are identical.

## 0.76.4

### Patch Changes

- [#1257](https://github.com/ngrok/mantle/pull/1257) [`7a32ee9`](https://github.com/ngrok/mantle/commit/7a32ee90d58b597d19b9f990dbef0427b689388a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Simplify several costly CSS selectors to cheaper, equivalent forms. All changes are behavior-, theming-, and a11y-preserving — no public API changes.

  - **CodeBlock fold gutter** (`mantle.css` + `decorate-highlighted-html.ts`): the gutter-reservation rule no longer probes every line with a per-line relational `:not(:has(> .mantle-code-fold-toggle))` (whose style-recalc cost scaled with line count). A single per-`<pre>` `:has()` now scopes the rule, content gets the gutter margin by default, and the sparse opener lines are tagged `mantle-code-line-opener` so CSS can reset theirs. Measured in Chromium on a fold-enabled block, this removes ~0.5 ms of style-recalc at 5,000 lines and ~3.6 ms at 20,000 lines, while keeping HTML payload flat (only opener lines gain a class).
  - **Command group heading** (`command.tsx`): the five `**:[[cmdk-group-heading]]:*` deep-descendant scans are now direct-child `[&>[cmdk-group-heading]]:*` selectors (cmdk renders the heading as a direct child of the group). Identical specificity, smaller match scope.
  - **Command item icons** (`command.tsx`): the brittle `[&_svg:not([class*='size-'])]` / `[&_svg:not([class*='text-'])]` substring-attribute scans are replaced with `:where()`-wrapped defaults (`[:where(&_svg)]:size-5` / `[:where(&_svg)]:text-muted`), matching the `Label` precedent. Consumer icon size/color classes still override the defaults cleanly, without the substring scan or its false matches (e.g. `text-sm`).
  - **HorizontalSeparatorGroup** (`separator.tsx`): the universal-descendant `[&_*:not([data-separator])]:shrink-0` is now a direct-child `[&>*:not([data-separator])]:shrink-0`. `flex-shrink` only affects direct flex items, so this collapses an unbounded subtree walk to a single parent check with no rendered difference.

- [#1256](https://github.com/ngrok/mantle/pull/1256) [`1a48962`](https://github.com/ngrok/mantle/commit/1a489627fb8c4ac5374a38c5dd2a20f214f6dc7c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Button` and `IconButton` now default `type` to `"button"` instead of requiring it.

  The `type` prop is relaxed from required to optional on both components; when omitted it renders `type="button"`, matching the wider React ecosystem (Radix, shadcn, MUI, …) and neutralizing the native `<button>` accidental-form-submit footgun. This is backward compatible — every existing call site already passes `type`, so nothing changes for them; omitting `type` simply stops being a compile error.

  Forms note: because the default is now `"button"`, a `Button`/`IconButton` that relies on **native** form submission must opt in with `type="submit"`.

  When `asChild` is used, `type` continues to have no effect and is not forwarded to the child.

- [#1254](https://github.com/ngrok/mantle/pull/1254) [`b5b72bc`](https://github.com/ngrok/mantle/commit/b5b72bc30a63bf00ccd615a7278fe1f3a42e36f7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Stop publishing source maps. The `.js.map` files were ~58% of the package's unpacked size (and compressed tarball) and embedded the full original source via `sourcesContent`, despite `src/` not being shipped. Dropping them more than halves the published package.

  This affects nothing consumers import at runtime. The typed `.d.ts` surface (with its JSDoc and `@example` blocks) and the bundled agent-discovery artifacts (`dist/agent.json`, `dist/llms.txt`) are unchanged; only stepping into mantle's original source in a debugger is no longer possible.

## 0.76.3

### Patch Changes

- [#1241](https://github.com/ngrok/mantle/pull/1241) [`f7be346`](https://github.com/ngrok/mantle/commit/f7be3464e3d823d8d8e8c1c96ba15b615871ddb7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `react-day-picker` to `10.0.1` (from `9.14.0`) and bump the `tailwindcss` peer dependency to `^4.3.1`. The `Calendar` component already used the v9+ API surface — no removed navigation/focus/event props, formatter or label aliases, or renamed `classNames` keys — so this is a transparent dependency bump with no public API changes.

- [#1247](https://github.com/ngrok/mantle/pull/1247) [`846f5bd`](https://github.com/ngrok/mantle/commit/846f5bddbb0b4bfbf16aff66960b79f5afd3a8fe) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix two issues with `Checkbox`'s indeterminate handling:

  - A controlled checkbox toggling through `"indeterminate"` (e.g. a table "select all" header cycling unchecked → indeterminate → checked) logged React's "changing a controlled input to be uncontrolled" warning. The indeterminate frame now keeps `checked` a boolean, so the input stays controlled for its entire lifetime.
  - A controlled `checked="indeterminate"` set on mount did not render the indeterminate visual — two competing effects clobbered each other. The native `indeterminate` DOM property is now driven by a single effect keyed on the effective checked state, so it renders correctly on first paint and on every update.

  Add `selectAllChecked` to `@ngrok/mantle/checkbox` — a helper that resolves the tri-state `checked` value (`true` / `"indeterminate"` / `false`) for a "select all" checkbox from `{ allSelected, someSelected }` selection counts, ready to pass straight to `Checkbox`. Encapsulates the correctness-prone tri-state branch every multi-select list reinvents. Also exports the `CheckedState` type.

- [#1247](https://github.com/ngrok/mantle/pull/1247) [`846f5bd`](https://github.com/ngrok/mantle/commit/846f5bddbb0b4bfbf16aff66960b79f5afd3a8fe) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update the `DataTable` source JSDoc `@example` blocks so the regenerated `.d.ts`, `llms.txt`, and agent component manifest teach canonical patterns instead of throwaway ones: the two empty states (an `Empty` hosted in `DataTable.EmptyRow` — "no data yet" vs. "no results for the active filter", with a `Clear filters` reset) and pagination via `CursorPagination` with a page-size dropdown (replacing hand-rolled prev/next `Button`s). No runtime API changes.

- [#1249](https://github.com/ngrok/mantle/pull/1249) [`44ee551`](https://github.com/ngrok/mantle/commit/44ee5510ae9ac938b32862244fc2c80848709d18) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Drive the `scroll-fade-x` edge-fade utility with a CSS scroll-driven animation instead of JS-toggled `data-scroll-left` / `data-scroll-right` attributes, and add a matching `scroll-fade-y` utility for vertical scroll containers. Single-edge variants — `scroll-fade-t`, `scroll-fade-b`, `scroll-fade-l`, `scroll-fade-r` — are also available for containers that should fade only one edge (e.g. a sidebar that fades content scrolling under a sticky header but stays flush at the bottom). `Table` and `Tabs` now render their horizontal edge fades purely in CSS: the `Tabs.List` effect no longer runs a scroll listener, `ResizeObserver`, or `MutationObserver` for the fade (it only keeps a keyboard-focused trigger scrolled into view), and `Table` no longer writes the fade attributes. Consumers can still pin an edge opaque by overriding `--_fade-left` / `--_fade-right` (the animation drives the upstream `--_scroll-fade-*` vars). Where `animation-timeline: scroll()` is unsupported (Firefox stable as of mid-2026) the fade is simply absent — content is never clipped.

- [#1248](https://github.com/ngrok/mantle/pull/1248) [`3a234e0`](https://github.com/ngrok/mantle/commit/3a234e0ea88570d6c08ef3bf4264d138faf3edca) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update Radix UI dependencies to their latest patch/minor releases: `@radix-ui/react-accordion` to `1.2.14`, `@radix-ui/react-dialog` to `1.1.17`, `@radix-ui/react-dropdown-menu` to `2.1.18`, `@radix-ui/react-hover-card` to `1.1.17`, `@radix-ui/react-popover` to `1.1.17`, `@radix-ui/react-progress` to `1.1.10`, `@radix-ui/react-select` to `2.3.1`, `@radix-ui/react-slider` to `1.4.1`, `@radix-ui/react-slot` to `1.3.0`, `@radix-ui/react-switch` to `1.3.1`, `@radix-ui/react-tabs` to `1.1.15`, and `@radix-ui/react-tooltip` to `1.2.10`. No public API changes.

- [#1239](https://github.com/ngrok/mantle/pull/1239) [`9b00072`](https://github.com/ngrok/mantle/commit/9b000727a50b90e60c118652ab8bc04703c0839a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Surface each component's JSDoc `@example` blocks in the agent-facing component manifest (`/api/components.json`), giving agents copy-pasteable canonical usage without a network lookup. Fix two malformed examples caught in the process: `Sheet` examples used `opOpenChange` instead of `onOpenChange`, and `SandboxedOnClick`'s example was missing its closing code fence. Also documents the `Field` slot-order anti-pattern — help text (`Field.Description`) renders below `Field.Control`, not above it.

## 0.76.2

### Patch Changes

- [#1233](https://github.com/ngrok/mantle/pull/1233) [`fa978b0`](https://github.com/ngrok/mantle/commit/fa978b0c5990cdbcb0d61e748419acc36aeb134c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Refine `Empty` and `Well` styling: `Empty` uses tighter padding (`p-6`), `Empty.Icon` is smaller with a neutral color, `Empty.Title` and `Empty.Description` adopt smaller sans-serif text with a muted description, and `Well` uses the muted card border.

## 0.76.1

### Patch Changes

- [#1229](https://github.com/ngrok/mantle/pull/1229) [`a569ca3`](https://github.com/ngrok/mantle/commit/a569ca386a7c779328216c21e54de15500c89503) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove the unused `@uidotdev/usehooks` dependency. It was never imported by any mantle code; consumers no longer install it transitively.

## 0.76.0

### Minor Changes

- [#1227](https://github.com/ngrok/mantle/pull/1227) [`fbec001`](https://github.com/ngrok/mantle/commit/fbec0010f1ce6048e2468c27983bbeb4ad73e633) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(mantle): Dialog.Footer renders children in DOM order

  `Dialog.Footer` previously applied `flex-row-reverse`, laying its children out
  right-to-left so the DOM order was the visual mirror of the source. It now uses
  `flex justify-end` and renders children in DOM order, matching `Sheet.Footer`
  and `AlertDialog.Footer`. This also makes keyboard tab order follow visual
  order.

  **Breaking visually:** footers with two or more children that relied on the
  reversal will now render in the opposite order. Reverse the direct children of
  each affected `Dialog.Footer` (conventionally secondary/cancel first, primary
  last) to preserve the previous appearance. See the migration guide at
  https://mantle.ngrok.com/migrations/dialog-footer-dom-order-migration.

## 0.75.0

### Minor Changes

- [#1225](https://github.com/ngrok/mantle/pull/1225) [`6b22e51`](https://github.com/ngrok/mantle/commit/6b22e51c9829ba17e9c8b62a30f9d5101ec6b434) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - feat(mantle): add Well component

  A recessed, inset container that renders like `Card.Root` but with the base
  background and an inset shadow, for grouping and de-emphasizing content such as
  empty states, code samples, and read-only summaries. Supports `asChild` for
  polymorphic rendering.

## 0.74.0

### Minor Changes

- [#1221](https://github.com/ngrok/mantle/pull/1221) [`100debf`](https://github.com/ngrok/mantle/commit/100debfbb49f035f07f254aece2448ade6a774cd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add the `QrCode` component — a scannable QR code that encodes its `value` with the dependency-free `uqr` library. Compose `QrCode.Root` with a `QrCode.Frame` wrapping a `QrCode.Pattern`, plus an optional `QrCode.Overlay` for a centered brand logo. Always renders black modules on a white background for scannability in any theme. The quiet-zone margin around the code is configurable via the `quietZone` prop (defaults to the spec-recommended `4`).

### Patch Changes

- [#1223](https://github.com/ngrok/mantle/pull/1223) [`6dc792c`](https://github.com/ngrok/mantle/commit/6dc792c0f2f91f4f2b34f5ef5ccc4f5a06b2c1b5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies: `@ariakit/react` to 0.4.29, `@radix-ui/*` packages (accordion, dialog, dropdown-menu, hover-card, popover, progress, select, slider, slot, switch, tabs, tooltip), and `date-fns` to 4.4.0.

## 0.73.5

### Patch Changes

- [#1218](https://github.com/ngrok/mantle/pull/1218) [`61d638d`](https://github.com/ngrok/mantle/commit/61d638d19f71af96341bd7d128f684b2a4e2c7ba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `mantleCode` templates now support nested fragment interpolation: interpolating another top-level `mantleCode` value's `.code` (declared in the same module, or imported from another module) is highlighted inline at build time by the updated `@ngrok/mantle-vite-plugins`, with correct per-line rendering and no runtime substitution cost. There is no runtime API change — without the plugin, `${fragment.code}` continues to fall back to plain string interpolation.

## 0.73.4

### Patch Changes

- [#1207](https://github.com/ngrok/mantle/pull/1207) [`b9fadca`](https://github.com/ngrok/mantle/commit/b9fadca2c3e8ba923ece71578af197aca4220162) Thanks [@dependabot](https://github.com/apps/dependabot)! - Lint cleanup round across `@ngrok/mantle`. No public-API changes.
  - `Checkbox`: the underlying `<input>` no longer receives both `checked` and `defaultChecked` at once (React would warn about this). The component now passes exactly one based on whether it's in controlled mode (`checked !== undefined`). Indeterminate behavior is unchanged for both controlled and uncontrolled usage — the DOM `indeterminate` flag is still applied via a ref effect.
  - Context providers in `Input`, `CursorPagination`, `Dialog`, `Tabs`, `Select`, `Toast`, and the `www` navigation context now memoize their `value` prop via `useMemo`, and `HorizontalSeparatorGroup` lifts its constant value to module scope. This prevents unnecessary re-renders of context consumers when the providing component re-renders for unrelated reasons.
  - `ThemeProvider`: the cross-tab `BroadcastChannel` listener now uses `addEventListener("message", …)` instead of assigning to `onmessage`, matching the modern event API used elsewhere in the file. Cleanup still goes through `BroadcastChannel.close()`.
  - Internal: tightened `vi.fn` generics in tests, normalized JSDoc tag names (`@fileoverview` → `@file`), tightened a few helper JSDocs, and added inline lint-disables with justifications where rules were false-positives (notably `button-has-type` on `<button type={type}>` and `require-post-message-target-origin` on `BroadcastChannel.postMessage`).

- [#1213](https://github.com/ngrok/mantle/pull/1213) [`5a2c3f0`](https://github.com/ngrok/mantle/commit/5a2c3f0b2c9dec32f8dd1bfd6c858607bf29c30c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** flattened the `Command.Dialog.*` namespace into top-level members on `Command`.

  | Before                   | After                   |
  | ------------------------ | ----------------------- |
  | `Command.Dialog.Root`    | `Command.DialogRoot`    |
  | `Command.Dialog.Trigger` | `Command.DialogTrigger` |
  | `Command.Dialog.Content` | `Command.DialogContent` |

  The nested `Command.Dialog` namespace was a pass-through re-export of `Dialog.Root` / `Dialog.Trigger` plus the `Command`-specific `Content` slot. The extra namespace level didn't shorten call sites, was inconsistent with every other compound in mantle (which are single-level), and the inferred-literal-of-`as const`-of-Radix-re-exports shape was brittle against `@types/react` upgrades. Flat exports type-check cleanly and resolve through stable, nameable types in the generated `.d.ts`.

  Migration: replace `Command.Dialog.Root` → `Command.DialogRoot`, `Command.Dialog.Trigger` → `Command.DialogTrigger`, `Command.Dialog.Content` → `Command.DialogContent`.

  Other changes in this release (no API impact):
  - **Stable default prop references** in `Alert`, `Field`, and `MultiSelect`. The default `<XIcon />` for `Alert.DismissIconButton`, the default `<QuestionIcon />` for `Field.HelpTrigger`, and the default `[]` values for `MultiSelect.Root`'s `defaultSelectedValue` and `MultiSelect.TagValues`'s `lockedValues` are now hoisted to module scope so they keep referential equality across renders.
  - **Dependency bumps**: `@ariakit/react` 0.4.26 → 0.4.28, `@types/react` 19.2.14 → 19.2.15, `date-fns` 4.1.0 → 4.3.0 (peer also bumped to `^4.3.0`).

## 0.73.3

### Patch Changes

- [#1203](https://github.com/ngrok/mantle/pull/1203) [`f248067`](https://github.com/ngrok/mantle/commit/f248067bf0abbff57539710406a37a396aeb7d93) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Field.LabelText` — static, label-styled text for `Field.Item` rows that do **not** caption a focusable form control. Renders a `<p>` (not a `<label>`) with the same `text-strong text-sm font-medium` typography as `Field.Label`, so read-only rows (owner cards, derived values, system-managed metadata inside sheets and detail panels) compose cleanly alongside real form fields without misrepresenting themselves as control captions. Supports `asChild` for polymorphic rendering. For rows with a real focusable control, keep using `Field.Label` so the label-to-control association stays wired.

  ```tsx
  <Field.Item name="owner">
  	<Field.LabelText>Owner</Field.LabelText>
  	<CredentialOwnerCard owner={owner} />
  	<Field.Description>The user or service user that owns this API key.</Field.Description>
  </Field.Item>
  ```

## 0.73.2

### Patch Changes

- [#1200](https://github.com/ngrok/mantle/pull/1200) [`c4e968e`](https://github.com/ngrok/mantle/commit/c4e968e5f625b5e89be5f13bbc9426f5a68b9451) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Make `Field.Item` the single source of truth for the control's `name`, `id`, `aria-*`, and `validation`. When a control is wrapped in `Field.*`, all four are owned by the surrounding `Field.Item` and overwrite anything passed on the child or `Field.Control`. To override, set the prop on `Field.Item` itself; to opt out of the contract entirely, render the control without `Field.Control`. The pit of success is "use `Field.*` and let it wire everything up."

  **Required `name` on `Field.Item`, automatic id/htmlFor**
  - `Field.Item` now requires a `name: string` prop.
  - `Field.Control` splats the surrounding `Field.Item`'s `name` and a stable generated `id` onto its focusable child. Any `name` or `id` passed on the child is intentionally overwritten.
  - `Field.Label` defaults its `htmlFor` to that same generated id when rendered inside a `Field.Item`, so labels wire to their controls without a manual `htmlFor` / `id` pair (or a separate `useId()` call). Pass `htmlFor` on `Field.Label` to opt out (e.g. when the focusable element is rendered outside of `Field.Control`).

  This is a particularly tight fit with TanStack Form's `field.name`:

  ```tsx
  <form.Field name="email">
  	{(field) => (
  		<Field.Item name={field.name}>
  			<Field.Label>Email</Field.Label>
  			<Field.Control>
  				<Input
  					type="email"
  					value={field.state.value}
  					onBlur={field.handleBlur}
  					onChange={(event) => field.handleChange(event.target.value)}
  				/>
  			</Field.Control>
  		</Field.Item>
  	)}
  </form.Field>
  ```

  **One policy for overrides**

  `Field.Control` no longer accepts a `validation` prop, and no longer reads `aria-invalid` off the child element. Set `validation` on `Field.Item` to opt out of inferred error state from rendered `Field.Errors` / `Field.ErrorList`. This collapses the previous three policies (child wins for `aria-invalid`, context wins for `aria-describedby` / `aria-errormessage`, `Field.Control` wins for `validation`) into one: `Field.Item` owns it.

  **`Field.Control` around compound widgets (`Select`, etc.)**

  `Field.Control` now publishes the resolved ARIA props through a new internal `FieldControlContext`. `Select.Trigger` consumes it for `aria-describedby` / `aria-errormessage` (which `Select.Root` doesn't forward to its inner trigger), so the natural composition

  ```tsx
  <Field.Item name="fruits">
  	<Field.Label>Fruits</Field.Label>
  	<Field.Control>
  		<Select.Root>
  			<Select.Trigger>
  				<Select.Value placeholder="Select a fruit" />
  			</Select.Trigger>
  			<Select.Content>…</Select.Content>
  		</Select.Root>
  	</Field.Control>
  </Field.Item>
  ```

  works end-to-end — `name` lands on `Select.Root`'s hidden form input, and the field's helper / error IDs reach the focusable trigger button.

  `Slider` now forwards `aria-label` / `aria-labelledby` to its rendered thumb(s), and its Field examples pass an explicit `aria-label`. Slider thumbs are ARIA slider widgets rather than native labelable controls, so `Field.Label` provides the visible caption while the slider prop provides the accessible thumb name.

  **Duplicate error messages**

  `Field.Errors` and `toErrorMessages` now collapse duplicate validation messages after trimming. This keeps repeated validator output — for example the same Zod message present in multiple TanStack Form validation phases — from rendering the same error twice.

## 0.73.1

### Patch Changes

- [#1198](https://github.com/ngrok/mantle/pull/1198) [`2c00e7c`](https://github.com/ngrok/mantle/commit/2c00e7caad939048b2b02d19919211385566d031) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `toErrorMessages`, a first-class helper exported from `@ngrok/mantle/field` for normalizing TanStack React Form's mixed `field.state.meta.errors` array into a clean `string[]` for `Field.Errors`. Folds together the shapes TanStack Form yields across its built-in validators — plain strings, `{ message }` issue objects (Zod / Standard Schema), thrown `Error` instances, and the falsy slots Standard Schema can produce — into trimmed, non-empty strings without coupling Mantle to a specific form library.

  ```tsx
  import { Field, toErrorMessages } from "@ngrok/mantle/field";

  <Field.Errors messages={toErrorMessages(field.state.meta.errors)} />;
  ```

  Also exports the `FieldError` input type (`{ message?: string } | string | null | undefined | false`) for callers that want to type their own error arrays against the helper's contract.

## 0.73.0

### Minor Changes

- [#1191](https://github.com/ngrok/mantle/pull/1191) [`e09de2d`](https://github.com/ngrok/mantle/commit/e09de2da092c6f0ab91251ea4a00170593a985a5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `Field`, a compound layout primitive for a single form field. Pair with the existing mantle `<Label>` — the component intentionally does not invent a new label primitive. Layout parts plus `Field.Description`, `Field.Optional`, and `Field.ErrorList` support `asChild`; `Field.Set`, `Field.Legend`, and `Field.ErrorItem` always render `<fieldset>`, `<legend>`, and `<li>` respectively so their core semantics cannot be accidentally removed.

  The default tree is a `Field.Group` of `Field.Item`s — that's all most forms need. Reach for the semantic `Field.Set` + `Field.Legend` only when the grouping itself carries semantic weight (radios, related checkboxes); a `<fieldset>` around plain unrelated inputs reads as noise to assistive tech.

  Parts:
  - `Field.Item` — a single form field. Stacks `Label`, control (`Input`, `Select`, `Checkbox`, etc.), and any `Field.Description` / `Field.Errors` / `Field.ErrorList` siblings vertically with `gap-1.5`. Renders a plain `<div>` — no implicit ARIA role, since the `<label htmlFor>` ↔ control association already provides the right semantics for a single field.
  - `Field.Group` — the default primitive for stacking multiple `Field.Item`s vertically with `gap-4`. Pure layout, no semantics.
  - `Field.Set` / `Field.Legend` — a semantic `<fieldset>` + `<legend>` for grouping a set of related controls under a single accessible name. Use specifically with `RadioGroup` (one question, many answers) or related checkboxes (preference toggles, permission flags). Skip it for unrelated fields stacked together — `Field.Group` is the right call there. `Field.Legend` owns its own `mb-1.5` (instead of relying on the parent fieldset's flex `gap`, which `<legend>` ignores in browsers) so the legend sits 6px above the next sibling — override with any `mb-*` utility.
  - `Field.LabelRow` — horizontal flex container (`items-center`, `gap-1`) for pairing a `<Label>` with a sibling affordance like a help-icon trigger. Clicks on a `<label>` forward focus to the associated control, so an interactive button can't live inside it — `Field.LabelRow` is the way out.
  - `Field.Help` / `Field.HelpTrigger` / `Field.HelpContent` — thin wrappers over `Popover` + `IconButton` + a default Phosphor `QuestionIcon` so the help-affordance pattern stays concise while still requiring a contextual accessible label. `Popover` (not `Tooltip`) so the affordance is reachable on touch. `Field.HelpTrigger` carries a default `-my-0.5` so the 24px `xs` button keeps its full click target while contributing only 20px to the `Field.LabelRow` flex line — matching the label's text line-height so the label is not pushed off-center. Override with any `my-*` utility.
  - `Field.Optional` — inline muted "(Optional)" suffix for placement inside the `<Label>` so screen readers announce it as part of the accessible name.
  - `Field.Description` — muted body-color hint text. Sits below the control inside a `Field.Item`.
  - `Field.Errors` — convenience renderer for string validation messages. Trims messages, filters empty values, and renders a semantic `Field.ErrorList` / `Field.ErrorItem` tree without coupling Mantle to a specific form library.
  - `Field.ErrorList` / `Field.ErrorItem` — literal semantic `<ul role="list">` of `<li>` validation errors for custom error markup. Empty `Field.ErrorItem` children collapse so message-less validator results do not produce empty referenced list items.

  Field parts forward refs through React 18's `forwardRef` API so refs land on the rendered DOM element, including supported `asChild` substitutions.

  `Field.Item` auto-generates stable IDs for descendant `Field.Description` / non-empty `Field.Errors` / `Field.ErrorList` parts, then merges those IDs onto known form controls via `aria-describedby` / `aria-errormessage` without changing the control's own `id` or `name`, so `id={field.name}` remains the right TanStack Form pattern.

  When a `Field.Description` follows `Field.Errors` or `Field.ErrorList`, the parent's `gap-1.5` auto-collapses via `-mt-1.5` so the error list and the trailing helper read as a single tight block. Pass any margin utility on `Field.Description` to override — the rule's specificity is flattened to `(0,1,0)` so a user class wins.

  `Switch` now accepts `validation` and reads the ambient `Field.Item` / `Field.Control` state, matching the rest of the mantle form controls (`Checkbox`, `Input`, `Combobox`, `MultiSelect`, `OtpInput`, `Select`, `TextArea`). Validation-specific styles (`data-validation-{success,warning,error}`) drive the checked track color and focus ring.

  `Field.Control` now throws a descriptive error when its child is not a valid React element or a render-prop function, instead of crashing inside `Slot` with an opaque "expected a single child" message.

### Patch Changes

- [#1195](https://github.com/ngrok/mantle/pull/1195) [`fb7d6f3`](https://github.com/ngrok/mantle/commit/fb7d6f33d30aacd6be7b215e5466acd58c3925fa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump `tailwindcss` and `@tailwindcss/vite` to `4.3.0`, and `tailwind-merge` to `3.6.0`.

- [#1193](https://github.com/ngrok/mantle/pull/1193) [`985659f`](https://github.com/ngrok/mantle/commit/985659fd8f91b6bae7d971a0a59e7666f79f46ec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.CopyButton` now accepts an optional `label` prop for the accessible (screen-reader) label, defaulting to `"Copy code"`.

- [#1189](https://github.com/ngrok/mantle/pull/1189) [`e2c07e5`](https://github.com/ngrok/mantle/commit/e2c07e5507fb1819b6e5d8d2237ca9bc6bfc1a16) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `CodeBlock.Code` no longer paints a browser-default focus outline on its `<pre>`, and no longer hardcodes `tabIndex={-1}` on the element.

  The `tabIndex={-1}` default was a leftover workaround from when Prism.js auto-injected `tabIndex={0}` on every `<pre>` it touched. Prism was replaced with build-time Shiki, so nothing is forcing a tabindex anymore — the override is dead weight that also opted the scroll container out of Chrome's keyboard-focusable-scroller heuristic, hurting keyboard-only users on overflowing blocks. The prop is now passed through cleanly via `...props`, so consumers can still set `tabIndex={-1}` (or any other value) per instance if they want to exclude a block from the tab order.

  The `outline-hidden` is paired with the tabindex change so the now-optionally-focusable `<pre>` doesn't paint the browser-default focus ring when scripted focus or scroll-container heuristics put focus on it. Nested controls (fold toggles, copy buttons) keep their own `:focus-visible` styles.

- [#1185](https://github.com/ngrok/mantle/pull/1185) [`72b52b1`](https://github.com/ngrok/mantle/commit/72b52b1bd442a5561a741430193558de84c01c9b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Label` now defaults to `font-medium` when it doesn't wrap an interactive form control, and inherits weight when it does (e.g. `<Label><Input /></Label>`). The default is applied through a `:where()`-wrapped selector so the rule's total specificity is `(0,0,0)` — a user-supplied `font-bold` / `font-normal` / `font-semibold` overrides it cleanly without needing the `!` important modifier.

  Detection covers `<input>`, `<textarea>`, `<select>`, `<button>`, and `[contenteditable]` descendants, which transitively covers mantle's checkbox/radio (real `<input>`), select/multi-select/menu triggers (real `<button>`), and any third-party control built on those primitives. The `[contenteditable]` attribute selector would normally raise the rule's specificity to `(0,1,0)` and tie with a bare utility class — wrapping the whole selector in `:where()` flattens it back to `(0,0,0)` so user overrides still win.

- [#1194](https://github.com/ngrok/mantle/pull/1194) [`40cb820`](https://github.com/ngrok/mantle/commit/40cb82019e4eac86f0f47a42062954c11685d76b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `Dialog.Body` and `Sheet.Body` now reserve space for the scrollbar via `scrollbar-gutter: stable`, preventing horizontal content shift when the body grows past its container and a scrollbar appears.

## 0.72.0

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

- [#1176](https://github.com/ngrok/mantle/pull/1176) [`5174b31`](https://github.com/ngrok/mantle/commit/5174b313d128c1db89f93cf5d45601ba48d834e0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `OtpInput.Root` now accepts a `validation` prop (`"error" | "success" | "warning" | false`, or a function returning one). When set, each group's outer borders and the active focus ring are recolored with the matching validation hue, mirroring the styling contract of `Input`. `validation="error"` additionally sets `aria-invalid` on the underlying input so assistive tech announces the failure state.

  Internal: `ProgressDonut` now uses the `$cssProperties` helper for inline CSS-variable styles instead of an `as CSSProperties` cast — no behavior change.

## 0.71.1

### Patch Changes

- [#1170](https://github.com/ngrok/mantle/pull/1170) [`5c7ea22`](https://github.com/ngrok/mantle/commit/5c7ea22ad5871b05d8b3d1962435cdbe7cda9773) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Expand the machine-readable surface for AI agents.

  New endpoints on the docs site:
  - `/api/package.json` — version, peer/dev dependency ranges, and the sorted list of importable `@ngrok/mantle/*` subpaths.
  - `/api/changelog.json` — `CHANGELOG.md` parsed into one entry per version with PR/commit/author metadata broken out by semver bump.
  - `/api/search-index.json` — flat sorted array spanning components, hooks, and utilities, with keyword tokens derived from each name + summary.
  - `/api/schema.json` — JSON Schema (draft-07) definitions for every `/api/*.json` payload.

  Each entry in `/api/components.json` now also carries a `jsdoc` field with the first sentence of the source JSDoc on the component's primary export.

  The published package now ships `@ngrok/mantle/agent.json` and `@ngrok/mantle/llms.txt` — pointers to the live endpoints above plus the package's own subpath inventory — for agents working without network access.

- [#1168](https://github.com/ngrok/mantle/pull/1168) [`9da2cac`](https://github.com/ngrok/mantle/commit/9da2cac4f9b4078fd07cf24feee7ce4fada25303) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Reduce `OtpInput.Slot` transition duration from 300ms to 150ms for snappier focus feedback.

## 0.71.0

### Minor Changes

- [#1167](https://github.com/ngrok/mantle/pull/1167) [`acd0c55`](https://github.com/ngrok/mantle/commit/acd0c55527fefdf410e28858db2eaf90a9f5d2f5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `OtpInput`, a compound component for capturing one-time passcodes (OTP). Built on top of [`input-otp`](https://github.com/guilhermerodz/input-otp), it renders a single hidden input that handles paste, autofill, and IME correctly while displaying each character in its own styled slot. Composes as `OtpInput.Root` > `OtpInput.Group` > `OtpInput.Slot` with optional `OtpInput.Separator` between groups. Re-exports the `REGEXP_ONLY_DIGITS`, `REGEXP_ONLY_CHARS`, and `REGEXP_ONLY_DIGITS_AND_CHARS` pattern helpers for restricting accepted characters.

### Patch Changes

- [#1166](https://github.com/ngrok/mantle/pull/1166) [`4f35862`](https://github.com/ngrok/mantle/commit/4f35862874e471f871865aabd36a40aff494d523) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Significantly expand JSDoc coverage across the package to improve agentic and IntelliSense-driven discovery. Every `index.ts` barrel now ships a `@see` link to its docs page. All hooks (`useCallbackRef`, `useCopyToClipboard`, `useDebouncedCallback`, `useIsomorphicLayoutEffect`, `useMatchesMediaQuery`, `usePrefersReducedMotion`, `useRandomStableId`, `useScrollBehavior`, `useUndoRedo`) now document `@param`, `@returns`, and at least one `@example`. Compound components (`Dialog`, `Sheet`, `AlertDialog`, `Tooltip`, `Popover`, `HoverCard`, `Select`, `Combobox`, `MultiSelect`, `DataTable`) gained "when to use vs alternatives" guidance on their top-level namespace JSDoc, full-tree `@example` blocks across sub-components, and explicit notes on required setup (`TooltipProvider` mount, `useReactTable` instance for `DataTable.Root`, etc.). Also removes the empty `"./date-picker"` export from `package.json` (it had no implementation and was never importable). No runtime behavior changes.

- [#1161](https://github.com/ngrok/mantle/pull/1161) [`913acb6`](https://github.com/ngrok/mantle/commit/913acb63b7fd17d490aa64cb110e9d57542ed8a6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Expand JSDoc coverage on `Skeleton`, `Badge`, `Code`, `Kbd`, `MediaObject`, `Anchor`, `Flag`, `Label`, `PasswordInput`, and the top-level `DataTable` (full layout examples — sortable+filterable+paginated, sticky action column, and clickable-row-with-Link). All follow the same template as the flagship components: a one-line summary, a "When to use / When not to use" block, accessibility notes where relevant, and `@example`s with imports. No runtime behavior changes — IntelliSense surfaces more guidance for both human contributors and AI agents using the library.

- [#1155](https://github.com/ngrok/mantle/pull/1155) [`0f0b607`](https://github.com/ngrok/mantle/commit/0f0b607813fbe15c969aa1e3e3c0ac9a4d27c8fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update `tailwindcss` and `@tailwindcss/vite` to `4.2.4`.

## 0.70.2

### Patch Changes

- [#1152](https://github.com/ngrok/mantle/pull/1152) [`01b04f4`](https://github.com/ngrok/mantle/commit/01b04f4850a38d4f27b87b36eb393150a8098a30) Thanks [@forzalupo](https://github.com/forzalupo)! - Clean up `CodeBlock` copy button placement and wrapper sizing so it aligns consistently within the code block.

- [#1160](https://github.com/ngrok/mantle/pull/1160) [`60d8c53`](https://github.com/ngrok/mantle/commit/60d8c53b135181af15654a73588706bb27a57cb5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - `DataTable.Row` now auto-applies `cursor-pointer` when an `onClick` handler is provided, so consumers no longer need to add it manually. Pass a different `cursor-*` class via `className` (for example, `cursor-wait`) to override.

- [#1160](https://github.com/ngrok/mantle/pull/1160) [`60d8c53`](https://github.com/ngrok/mantle/commit/60d8c53b135181af15654a73588706bb27a57cb5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `useComposedRefs` returning a thunk (`() => (node) => void`) instead of a ref callback, which meant the composed ref never actually received the DOM node. The hook now returns a stable ref callback that reads the latest refs via an internal ref box, so passed refs stay up-to-date without causing ref thrashing on every render.

- [#1160](https://github.com/ngrok/mantle/pull/1160) [`60d8c53`](https://github.com/ngrok/mantle/commit/60d8c53b135181af15654a73588706bb27a57cb5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `useCopyToClipboard` now returns the async copy function directly instead of a `[state, copyFn]` tuple. The internal `useState` that tracked the last copied value has been removed, eliminating an extra render per successful copy.

  ```tsx
  // Before
  const [, copyToClipboard] = useCopyToClipboard();

  // After
  const copyToClipboard = useCopyToClipboard();
  ```

## 0.70.1

### Patch Changes

- [#1148](https://github.com/ngrok/mantle/pull/1148) [`6085190`](https://github.com/ngrok/mantle/commit/60851902cd6ed01ea7c45429817cf16145d84167) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add missing `data-slot` attributes across the component library so every exported component and compound sub-part exposes a stable `data-slot="<name>"` (or `data-slot="<name>-<part>"`) styling hook. Also adds `asChild` support (via `Slot`) to `Empty.Root`, `Empty.Actions`, `Code`, and `ButtonGroup`.

  Components updated include (non-exhaustive): `Main`, `SkipToMainLink`, `Empty`, `CodeBlock`, `Tabs`, `TextArea`, `Toast`/`Toaster`, `Separator`, `HorizontalSeparatorGroup`, `Sheet`, `Skeleton`, `Switch`, `Table`, `Label`, `MediaObject`, `Popover`, `RadioGroup`, `Select`, `Flag`, `HoverCard`, `Icon`, `SvgOnly`, `Input`/`PasswordInput`, `Kbd`, `DescriptionList`, `Dialog`, `DropdownMenu`, `DataTable`, `MetaKey`, `CursorPagination`, `ProgressBar`, and `ProgressDonut`. `HoverCard.Trigger`, `Dialog.Trigger`/`Dialog.Close`, and `DropdownMenu.Trigger` are now thin wrappers around their underlying Radix primitives so they can carry a `data-slot` attribute.

  Note: `ProgressBar`'s existing `data-slot` values were renamed to follow the compound-component naming convention — `data-slot="progress"` → `data-slot="progress-bar"` and `data-slot="progress-indicator"` → `data-slot="progress-bar-indicator"`. Consumers styling against those specific values will need to update their selectors.

- [#1150](https://github.com/ngrok/mantle/pull/1150) [`e623364`](https://github.com/ngrok/mantle/commit/e623364b21f9e5b8159e8995fdcaf82700195fa6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Anchors (`<a>` elements, including those rendered by the `Anchor` component) that are descendants of `Alert.Root` now inherit the alert's variant text color (e.g. `text-warning-700` inside a warning alert) and are underlined at all times — not just on hover. This keeps inline links visually coherent with the surrounding alert copy while still marking them as links.

  **Visual change**: consumers that currently render links inside `Alert.Root` will see those links shift from the default `text-accent-600` to the alert's priority color, and the underline will be persistent rather than hover-only.

- [#1150](https://github.com/ngrok/mantle/pull/1150) [`e623364`](https://github.com/ngrok/mantle/commit/e623364b21f9e5b8159e8995fdcaf82700195fa6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "when to use" guidance and WAI-ARIA cross-references to the `Tooltip`, `Popover`, and `HoverCard` compound-namespace JSDoc so editor hover tips surface the correct component for each use case.

## 0.70.0

### Minor Changes

- [#1147](https://github.com/ngrok/mantle/pull/1147) [`5e3aca7`](https://github.com/ngrok/mantle/commit/5e3aca7c859b54403c9845ce93538c8e0b46f929) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `SkipToMainLink` and `Main` components for accessible "skip to main content" navigation. `SkipToMainLink` is a visually-hidden-until-focused link that uses the browser History API directly, so it works in any framework (React Router, Next.js, plain HTML). `Main` renders a focusable `<main id="main" tabIndex={-1}>` landmark designed to pair with it.

  Also registers a new `z-max` utility (backed by `--z-index-max: 2147483647`, i.e. int32 max) so consumers can stack elements above any other z-index layer.

### Patch Changes

- [#1107](https://github.com/ngrok/mantle/pull/1107) [`4d35209`](https://github.com/ngrok/mantle/commit/4d35209cd3ec2b15215e51107aec3de007768aa6) Thanks [@forzalupo](https://github.com/forzalupo)! - Internal: switch `=== undefined` / `!== undefined` checks to `== null` / `!= null` for consistency with the project's nullish-equality style. No behavior change.

## 0.69.2

### Patch Changes

- [#1126](https://github.com/ngrok/mantle/pull/1126) [`545a09d`](https://github.com/ngrok/mantle/commit/545a09d77c0503f7dfdffe5eb1cde69d59aa65f4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @ariakit/react from 0.4.25 to 0.4.26

## 0.69.1

### Patch Changes

- [#1141](https://github.com/ngrok/mantle/pull/1141) [`f82feb8`](https://github.com/ngrok/mantle/commit/f82feb81f2da67d332962cd16e138bd0de9ae45b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add a `Composition` section to every compound component doc page showing the structural tree of its parts (ASCII art). Rename existing `asChild`-style `Composition` sections on `Badge`, `Button`, `IconButton`, `Separator`, and `SplitButton` to `Polymorphism`. Rename the `Input` children-composition section to `Child Elements` and the `Dialog` tooltip section to `Combining with a Tooltip` to avoid colliding with the new `Composition` name.

  Add the same ASCII composition tree as a `@example Composition` block to the top-level namespace JSDoc of every compound component (`Accordion`, `Alert`, `AlertDialog`, `Card`, `CodeBlock`, `Combobox`, `Command`, `CursorPagination`, `DataTable`, `DescriptionList`, `Dialog`, `DropdownMenu`, `Empty`, `HoverCard`, `MediaObject`, `MultiSelect`, `Popover`, `ProgressBar`, `ProgressDonut`, `RadioGroup`, `Select`, `Sheet`, `SplitButton`, `Table`, `Tabs`, `Toast`, `Tooltip`) so consumers and LLMs see the full structural shape at a glance in IDE IntelliSense.

- [#1141](https://github.com/ngrok/mantle/pull/1141) [`f82feb8`](https://github.com/ngrok/mantle/commit/f82feb81f2da67d332962cd16e138bd0de9ae45b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Expand JSDoc coverage across `CodeBlock`, `Command`, `Dialog`, `Empty`, `Popover`, `Select`, and `Sheet` compound components and their sub-parts for improved IntelliSense and documentation.

- [#1141](https://github.com/ngrok/mantle/pull/1141) [`f82feb8`](https://github.com/ngrok/mantle/commit/f82feb81f2da67d332962cd16e138bd0de9ae45b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix several code fence metastring parsing bugs in `mantleCodeRehypePlugin`:
  - `mantleShowLineNumbers`, `mantleCollapsible`, and `mantleDisableCopy` are now stringified on HAST `<pre>` properties. Previously, boolean `false` values were dropped during HAST→JSX compilation, causing `showLineNumbers=false` fence meta to be silently ignored (the rendered `<pre>` ended up with `data-mantle-line-numbers="true"` and no left padding).
  - `collapsible=true`, `collapsible=false`, and `collapsible="true"` in fence meta are no longer silently dropped. The `collapsible` key now accepts the same bare-flag, key-value, and quoted-value forms as `disableCopy`.
  - When a key appears multiple times in fence meta (e.g. `title="first" title="second"`), `getMetaValue` now returns the last value, matching `parseMetastring` semantics. Previously it returned the first.
  - `tokenizeMetastring` now splits on tabs, newlines, and carriage returns in addition to spaces. Previously only literal spaces were treated as token separators, so meta like `title="Foo"\tcollapsible` was lexed as a single token.

## 0.69.0

### Minor Changes

- [#1138](https://github.com/ngrok/mantle/pull/1138) [`3f06774`](https://github.com/ngrok/mantle/commit/3f06774967405751d4eec8be9d479a6b5516a6d7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add new `Empty` compound component for rendering empty states. Includes `Empty.Root`, `Empty.Icon`, `Empty.Title`, `Empty.Description`, and `Empty.Actions` sub-components.

## 0.68.7

### Patch Changes

- [#1134](https://github.com/ngrok/mantle/pull/1134) [`5bde2bb`](https://github.com/ngrok/mantle/commit/5bde2bb43fd24dff97db51d63a559650151d4ed3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix InputContainer focus ring flicker by preventing mousedown default on non-input children. Use `flushSync` in PasswordInput to animate the eye icon inline in the click handler after React commits the new icon to the DOM. Remove `pointer-events-none` from validation feedback icons.

## 0.68.6

### Patch Changes

- [#1132](https://github.com/ngrok/mantle/pull/1132) [`c0ea674`](https://github.com/ngrok/mantle/commit/c0ea67486b837fba066000226630f74896ce8dcf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix Input focus ring showing as black when clicking the PasswordInput visibility toggle by using `focus-within` for both ring size and color. Add a blink animation to the PasswordInput eye icon toggle that respects `prefers-reduced-motion`.

## 0.68.5

### Patch Changes

- [#1130](https://github.com/ngrok/mantle/pull/1130) [`8c7866b`](https://github.com/ngrok/mantle/commit/8c7866b085a3f508d29fd0eed8361f96f6977f62) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(table): switch to border-separate for continuous sticky column indicator

  Replaced `border-collapse` with `border-separate border-spacing-0` on `Table.Element` and moved row dividers from group-level borders (`divide-y` on `<thead>`/`<tbody>`/`<tfoot>`) to cell-level borders. This prevents table cells from clipping overflow content, allowing the `StickyColIndicator` shadow strip to extend across row boundaries and render as one continuous vertical line instead of per-row segments with visible gaps.

  Also changed `overscroll-none` to `overscroll-x-none` on the table scroll container so vertical page scrolling is no longer blocked when hovering over a table.

## 0.68.4

### Patch Changes

- [#1122](https://github.com/ngrok/mantle/pull/1122) [`327d46c`](https://github.com/ngrok/mantle/commit/327d46ca0e950871fbae0b17f4e587b55afa27d0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix table horizontal scroll masking, improve scroll perf, and add `DataTable.ActionHeader`.
  - **`Table.Root`**: Split into outer wrapper (border, rounded corners, background) and inner scroll container (`scroll-fade-x` mask, `overflow-x: auto`, `overflow-y: clip`, `overscroll-behavior: none`). Tables only scroll horizontally and no longer bounce.
  - **Scroll fade**: Left and right edge fades driven by scroll position. Right-side fade correctly suppressed when a sticky right column is present (`DataTable.ActionCell` / `DataTable.ActionHeader`).
  - **`DataTable.ActionCell`**: Replaced per-cell `box-shadow` with `bg-inherit` and a `StickyColIndicator` child span (1px divider + soft leftward gradient). Tracks the row's background including hover state.
  - **`DataTable.ActionHeader`** (new): Sticky `<th>` that pairs with `DataTable.ActionCell` so the pinned action column aligns across header and body rows during horizontal scroll.
  - **`useHorizontalOverflowObserver`**: Now tracks `scrolledToStart`, coalesces rapid-fire scroll/resize/mutation events via `requestAnimationFrame`, and uses `useLayoutEffect` so corrections apply before the browser paints.

  See `migrations/data-table-action-header-migration.md` for migration guidance.

## 0.68.3

### Patch Changes

- [#1119](https://github.com/ngrok/mantle/pull/1119) [`0c20cf7`](https://github.com/ngrok/mantle/commit/0c20cf736429dd6e0085d4f38affce86f7de8ee9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Default `showLineNumbers` to `true` in `mantleCode()` and `highlightWithMantleShiki()` so code blocks show line numbers by default. Single-line shell snippets (`bash`, `sh`, `shell`) default to `false` since line numbers add noise to one-liners like install commands.

## 0.68.2

### Patch Changes

- [#1116](https://github.com/ngrok/mantle/pull/1116) [`5b0be5a`](https://github.com/ngrok/mantle/commit/5b0be5a7ffb8372984477da21cbb85b139d04e3f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - no-op patch to verify publish CI

## 0.68.1

### Patch Changes

- [#1114](https://github.com/ngrok/mantle/pull/1114) [`d46e3b3`](https://github.com/ngrok/mantle/commit/d46e3b3fbdcdf561db1d90e89afc8cca8e374be3) Thanks [@forzalupo](https://github.com/forzalupo)! - Improve contrast in code block syntax highlighting

- [#1112](https://github.com/ngrok/mantle/pull/1112) [`ad24f11`](https://github.com/ngrok/mantle/commit/ad24f11155af28d4b3141c1fb77416577bc75ed2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add README documentation for npm packages, switch to ES2025 preset

## 0.68.0

### Minor Changes

- [#1067](https://github.com/ngrok/mantle/pull/1067) [`ab6da43`](https://github.com/ngrok/mantle/commit/ab6da43e32e3e2e2dadf29aa8d99fcb2738569f4) Thanks [@forzalupo](https://github.com/forzalupo)! - Mantle theme updates: updates the functional colors, and modifies the color treatments across various components. It also adds font smoothing globally, while retaining the "auto" setting for Family, for a perceived higher weight.

### Patch Changes

- [#1099](https://github.com/ngrok/mantle/pull/1099) [`4a81875`](https://github.com/ngrok/mantle/commit/4a81875621f00eb46887b2b83ab5e6021465d7d4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump dependencies: @ariakit/react to 0.4.24, browserslist to 4.28.2, tailwindcss peer to ^4.2.2

- [#1082](https://github.com/ngrok/mantle/pull/1082) [`383d538`](https://github.com/ngrok/mantle/commit/383d53821a264e59c4532f45e07818f541bfb686) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update ariakit and headlessui

- [#1104](https://github.com/ngrok/mantle/pull/1104) [`2be1db1`](https://github.com/ngrok/mantle/commit/2be1db1ffb23bb5719181f73090ef28d7e19a50f) Thanks [@forzalupo](https://github.com/forzalupo)! - Polish component styles: soften card/popover/dialog hover backgrounds with `color-mix()`, update SplitButton menu item icon placement and gap, use `bg-active-menu-item` in Command palette, reduce table header height, improve Combobox item icon sizing, and flatten DataTable ActionCell layout.

- [#1106](https://github.com/ngrok/mantle/pull/1106) [`41ce842`](https://github.com/ngrok/mantle/commit/41ce842787bcfb6386d94cba4e5e495a298c5a22) Thanks [@forzalupo](https://github.com/forzalupo)! - Themed code block with granular syntax highlighting: richer Shiki token color palette, semantic background tokens (`bg-card`/`bg-base`), redesigned copy button using `IconButton`, and subtler tab trigger styling. Server highlighter adds fine-grained token scope mappings for types, variables, operators, attributes, properties, and escape characters.

## 0.67.0

### Minor Changes

- [#1018](https://github.com/ngrok/mantle/pull/1018) [`f27c01f`](https://github.com/ngrok/mantle/commit/f27c01fc3291344380f32018d65cd6d21381fcaa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: replace PrismJS with Shiki for build-time syntax highlighting, removing Shiki/Prism from the browser bundle

### Patch Changes

- [#1089](https://github.com/ngrok/mantle/pull/1089) [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Tabs: use fade mask instead of shadow for horizontal overflow

- [#1089](https://github.com/ngrok/mantle/pull/1089) [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(tabs): correct border width and focus ring clipping in horizontal classic tabs

- [#1089](https://github.com/ngrok/mantle/pull/1089) [`36e5921`](https://github.com/ngrok/mantle/commit/36e59211a9b76f0542d2551bd28d858449d3a131) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(tabs): remove bottom border from horizontal classic tab list

- [#1088](https://github.com/ngrok/mantle/pull/1088) [`54743f1`](https://github.com/ngrok/mantle/commit/54743f1deee01709952fcf5222e0ea205c282e5d) Thanks [@forzalupo](https://github.com/forzalupo)! - MultiSelect: polish styling

## 0.66.17

### Patch Changes

- [#1071](https://github.com/ngrok/mantle/pull/1071) [`c32a7d2`](https://github.com/ngrok/mantle/commit/c32a7d23c2d55787042f702377bbdd1ddc923285) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bundle prismjs into the code-block dist output to fix `ReferenceError: Prism is not defined` with Vite 8 / Rollup 4. Previously, prismjs component files (plain IIFEs with no `module.exports`) were left as external imports, and Rollup had no visibility into their implicit dependency on the prismjs main module — causing it to evaluate a component before `window.Prism` was set. Bundling prismjs directly resolves the ordering issue transparently for all consuming apps.

- [#1086](https://github.com/ngrok/mantle/pull/1086) [`537de55`](https://github.com/ngrok/mantle/commit/537de55161043570699316e07162c6bf6d93282a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add horizontal overflow scrolling to `Tabs.List` with scroll-position-aware edge shadows. When the tab list overflows its container it scrolls horizontally; fade shadows appear on whichever sides have hidden content and disappear when you reach an edge or when there is no overflow. Keyboard arrow-key navigation smoothly scrolls the focused trigger into view. Scroll bounce is disabled on the list.

## 0.66.16

### Patch Changes

- [#1076](https://github.com/ngrok/mantle/pull/1076) [`582bec9`](https://github.com/ngrok/mantle/commit/582bec9c0cd558fe14ebc5d461b2ddd6debc9c33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `--spacing-em` (`1em`) theme token for font-relative sizing utilities like `size-em`, `w-em`, `h-em`

- [#1076](https://github.com/ngrok/mantle/pull/1076) [`582bec9`](https://github.com/ngrok/mantle/commit/582bec9c0cd558fe14ebc5d461b2ddd6debc9c33) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add default `width="2.61em" height="1em"` to `NgrokWordmarkIcon` and `width="1em" height="1em"` to `NgrokLettermarkIcon` so they render at font size without requiring explicit sizing classes

## 0.66.15

### Patch Changes

- [#1074](https://github.com/ngrok/mantle/pull/1074) [`284aaa9`](https://github.com/ngrok/mantle/commit/284aaa9e1e3ad894612ea27739a1ae40aa6b06e6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update NgrokLettermarkIcon dimensions

## 0.66.14

### Patch Changes

- [#1072](https://github.com/ngrok/mantle/pull/1072) [`5dcc9be`](https://github.com/ngrok/mantle/commit/5dcc9be89bf4b61216e7229e68b611bb64496082) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename `NgrokIcon` to `NgrokWordmarkIcon` and add new `NgrokLettermarkIcon`

## 0.66.13

### Patch Changes

- [#1061](https://github.com/ngrok/mantle/pull/1061) [`1b0e722`](https://github.com/ngrok/mantle/commit/1b0e7227c79396b48d4845b0ed5b534085aa91f7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `@ariakit/react` dependency.

## 0.66.12

### Patch Changes

- [#1064](https://github.com/ngrok/mantle/pull/1064) [`24ffd25`](https://github.com/ngrok/mantle/commit/24ffd2558567ec81c6576604be4848cdc8ceaa7e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Decompose `Command.Dialog` into a `Root`/`Trigger`/`Content` namespace.

  **Breaking change**: `Command.Dialog` is now a compound namespace instead of a monolithic component. Migrate existing usage:

  ```diff
  - <Command.Dialog open={open} onOpenChange={setOpen}>
  -   <Command.Input placeholder="..." />
  -   <Command.List>...</Command.List>
  - </Command.Dialog>
  + <Command.Dialog.Root open={open} onOpenChange={setOpen}>
  +   <Command.Dialog.Content>
  +     <Command.Input placeholder="..." />
  +     <Command.List>...</Command.List>
  +   </Command.Dialog.Content>
  + </Command.Dialog.Root>
  ```

  The new `Command.Dialog.Trigger` sub-component allows opening the dialog from a button without managing `open` state manually:

  ```tsx
  <Command.Dialog.Root>
  	<Command.Dialog.Trigger asChild>
  		<Button type="button">Open Command Palette</Button>
  	</Command.Dialog.Trigger>
  	<Command.Dialog.Content>
  		<Command.Input placeholder="Type a command or search..." />
  		<Command.List>...</Command.List>
  	</Command.Dialog.Content>
  </Command.Dialog.Root>
  ```

  Also fixes two bugs:
  - `Command.Dialog` now correctly closes on Escape key press.
  - `Command.Separator` now automatically hides when all adjacent groups are filtered out.

## 0.66.11

### Patch Changes

- [#1057](https://github.com/ngrok/mantle/pull/1057) [`930e5fb`](https://github.com/ngrok/mantle/commit/930e5fbb5883369ca31a6904d6adc369b7912a23) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Export `fixMediaScriptContent` from `@ngrok/mantle/theme`. This function returns the raw JavaScript string for the inline `<script>` that fixes theme stylesheet `media` attributes — useful for legacy Go services and other non-React servers that need to inline it directly into SSR HTML.

## 0.66.10

### Patch Changes

- [#1055](https://github.com/ngrok/mantle/pull/1055) [`714c79e`](https://github.com/ngrok/mantle/commit/714c79e0362b3c2a1f4762755b97471041fb2a73) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(use-copy-to-clipboard): remove unnecessary async wrapper, guarantee polyfill DOM cleanup

## 0.66.9

### Patch Changes

- [#1048](https://github.com/ngrok/mantle/pull/1048) [`ca1ce98`](https://github.com/ngrok/mantle/commit/ca1ce982cd68cae8e96181031a59673763c259d1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix(code-block): restore syntax highlight token styles to mantle.css

  The `.token.*` styles were moved out of `mantle.css` into a colocated
  `syntax-highlight.css` imported as a side-effect in `code-block.tsx`.
  However, tsdown extracts CSS imports into a sidecar file without emitting
  a corresponding `import` in the bundled JS, so consuming apps never loaded
  the styles. Moved the token styles back into `mantle.css` where they are
  reliably included.

## 0.66.8

### Patch Changes

- [#1038](https://github.com/ngrok/mantle/pull/1038) [`00fda43`](https://github.com/ngrok/mantle/commit/00fda438dd9818cc3f3a63ab2d4798b96e28ec8f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Breaking:** `MantleStylesheets` is renamed to `MantleStyleSheets` (and `MantleStylesheetsProps` → `MantleStyleSheetsProps`).

  The component no longer imports CSS `?url` paths internally. Instead, pass the browser-accessible CSS URLs as required props using the new `mantleStyleSheetUrls` helper, which collects the three Vite `?url` imports into a spreadable object:

  ```tsx
  // Before
  import { MantleStylesheets } from "@ngrok/mantle/theme";
  <MantleStylesheets nonce={nonce} ssrCookie={ssrCookie} />;

  // After
  import darkCssUrl from "@ngrok/mantle/mantle-dark.css?url";
  import darkHighContrastCssUrl from "@ngrok/mantle/mantle-dark-high-contrast.css?url";
  import lightHighContrastCssUrl from "@ngrok/mantle/mantle-light-high-contrast.css?url";
  import { mantleStyleSheetUrls, MantleStyleSheets } from "@ngrok/mantle/theme";

  const themeUrls = mantleStyleSheetUrls({
  	darkCssUrl,
  	lightHighContrastCssUrl,
  	darkHighContrastCssUrl,
  });

  <MantleStyleSheets {...themeUrls} nonce={nonce} ssrCookie={ssrCookie} />;
  ```

  This fixes a build error (`Unknown file extension ".css"`) in apps using React Router's SSR build, where `?url` imports inside node_modules are not transformed by Vite.

  When `forceTheme` is set to a non-light theme, only the link tag for that theme is rendered — the others are omitted to avoid unnecessary network requests. `forceTheme="light"` renders no link tags since light is the base theme with no dedicated lazy stylesheet.

## 0.66.7

### Patch Changes

- [#1036](https://github.com/ngrok/mantle/pull/1036) [`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Move syntax highlight token styles into the code-block component

  The `.token.*` CSS rules for syntax highlighting were previously included unconditionally in `mantle.css`, adding to the critical CSS payload for all pages even those with no code blocks.

  These styles are now colocated in `packages/mantle/src/components/code-block/syntax-highlight.css` and imported as a side-effect from `code-block.tsx`. Vite bundles them as a CSS chunk associated with the code-block module — apps that never import `@ngrok/mantle/code-block` no longer pay the cost, and apps that do get the styles automatically.

- [#1036](https://github.com/ngrok/mantle/pull/1036) [`1521814`](https://github.com/ngrok/mantle/commit/1521814c50e01d0111bd03696c9698dd718ff5f1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `MantleStylesheets` component and split dark/high-contrast themes into separate CSS files

  **New: `MantleStylesheets`**

  A new component exported from `@ngrok/mantle/theme` that renders `<link rel="stylesheet">` tags for the dark, light-high-contrast, and dark-high-contrast theme CSS files. Each stylesheet is gated behind a `media` attribute matching its OS preference, making it non-render-blocking for users whose OS does not match.

  Place it in `<head>`, immediately after `<PreventWrongThemeFlashScript>`:

  ```tsx
  <head>
  	<PreventWrongThemeFlashScript nonce={nonce} />
  	<MantleStylesheets nonce={nonce} ssrCookie={loaderData?.ssrCookie} />
  </head>
  ```

  Props:
  - `forceTheme?: ResolvedTheme` — force a specific theme's stylesheet to `media="all"` unconditionally (e.g. for a dark-only app)
  - `ssrCookie?: string` — pass the extracted theme cookie (via `extractThemeCookie`) so the server renders the correct `media` attribute directly in SSR HTML, eliminating FOUC for users with a manually-selected non-system theme
  - `nonce?: string` — CSP nonce for the inline fix script

  An inline `<script>` is rendered after the `<link>` tags. It runs synchronously before first paint and corrects any `media` attributes based on `html[data-applied-theme]` set by `PreventWrongThemeFlashScript`, covering cases where `ssrCookie` is not provided. On the client, a `MutationObserver` watches `html[data-applied-theme]` to keep media attributes in sync as the user changes their theme.

  **New CSS exports**

  Three new CSS files are now exported from `@ngrok/mantle`:
  - `@ngrok/mantle/mantle-dark.css` — dark theme custom properties
  - `@ngrok/mantle/mantle-light-high-contrast.css` — light high-contrast theme custom properties
  - `@ngrok/mantle/mantle-dark-high-contrast.css` — dark high-contrast theme custom properties

  These files contain only CSS custom property blocks and do not need to be added to your app's `@import` chain — `MantleStylesheets` handles loading them via `<link>` tags. `mantle.css` continues to hold the light theme and all Tailwind directives and must remain in your CSS `@import` chain as before.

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

## 0.66.6

### Patch Changes

- [#1034](https://github.com/ngrok/mantle/pull/1034) [`949ec0f`](https://github.com/ngrok/mantle/commit/949ec0fb0ca512143eb6f355efb88efbf9f1b518) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update `font-display` policy for core fonts: `roobert` and `jetbrains-mono` (normal) use `swap`, italic faces (`jetbrains-mono-italic`, `family-italic`) use `optional`, `family-regular` stays `fallback`.

## 0.66.5

### Patch Changes

- [#1032](https://github.com/ngrok/mantle/pull/1032) [`b9a04cc`](https://github.com/ngrok/mantle/commit/b9a04ccbea762504b2dddd450757729dcefe3aa5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - **Add** `preloadFontLink(name: CoreFontName): string` — returns an HTTP `Link` header value that preloads a single core font. Sending preload hints as response headers lets the browser start fetching fonts before it parses any HTML, improving LCP on mobile.

  **Remove** `MantleThemeHeadContent` and `PreloadCoreFonts`.

  **Migration:** use `PreventWrongThemeFlashScript` in `<head>` and `preloadFontLink` in your HTTP response headers. For apps without header control, use individual `PreloadFont` elements instead.

  ```ts
  // entry.server.tsx — send font preloads as HTTP Link headers
  import { assetsCdnOrigin, preloadFontLink } from "@ngrok/mantle/theme";

  responseHeaders.set(
  	"Link",
  	[
  		`<${assetsCdnOrigin}>; rel=preconnect; crossorigin`,
  		preloadFontLink("roobert"),
  		preloadFontLink("jetbrains-mono"),
  		preloadFontLink("family-regular"),
  	].join(", "),
  );
  ```

  ```tsx
  // root.tsx — only the FOUC script in <head>
  import { PreventWrongThemeFlashScript } from "@ngrok/mantle/theme";

  <head>
  	<PreventWrongThemeFlashScript nonce={nonce} />
  </head>;
  ```

  ```tsx
  // Non-SSR fallback — no header control
  import { PreloadFont, PreventWrongThemeFlashScript } from "@ngrok/mantle/theme";

  <head>
  	<PreventWrongThemeFlashScript nonce={nonce} />
  	<PreloadFont name="roobert" />
  	<PreloadFont name="jetbrains-mono" />
  	<PreloadFont name="family-regular" />
  </head>;
  ```

## 0.66.4

### Patch Changes

- [#1030](https://github.com/ngrok/mantle/pull/1030) [`2b740bb`](https://github.com/ngrok/mantle/commit/2b740bbf4e6dc42d6a674e2bd25ee04367ef47bf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - export PreventWrongThemeFlashScript

## 0.66.3

### Patch Changes

- [`0dac608`](https://github.com/ngrok/mantle/commit/0dac6083db43e746213fa4047ac03aaca3e9bce5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Improve code block utility performance by speeding up indentation normalization and `fmtCode`, adding LRU caching for repeated syntax highlighting, and replacing linear language/indentation lookups with set membership checks. Also normalize CRLF input correctly, rename the indentation normalizer to `normalize-indentation`, and guard line-number expansion against excessively large ranges.

- [#1028](https://github.com/ngrok/mantle/pull/1028) [`11f4575`](https://github.com/ngrok/mantle/commit/11f45750cf33affe31108f0e717e26e3ffbf1705) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - add individual PreloadFont component, preload a core font by name

## 0.66.2

### Patch Changes

- [#1023](https://github.com/ngrok/mantle/pull/1023) [`bc1bc6c`](https://github.com/ngrok/mantle/commit/bc1bc6cbb8ebbb34a6a771c4f60b60c2e0271757) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - multi-select.tsx
  - close the combobox popover on `Escape` at the multi-select trigger level

  dialog/primitive.tsx
  - centralize `onInteractOutside` / `onPointerDownOutside` prompt-protection
  - add `preventCloseOnNestedPopupEscape(...)`
  - detect focused nested popup owners via `aria-expanded="true"` + `aria-controls`
  - only prevent parent modal close while the controlled popup is still mounted/open
  - add JSDoc documenting the first-ESC / second-ESC flow

  dialog.tsx
  - remove duplicated `onInteractOutside` / `onPointerDownOutside` wrappers

  sheet.tsx
  - remove duplicated `onInteractOutside` / `onPointerDownOutside` wrappers

  alert-dialog.tsx
  - remove duplicated `onInteractOutside` / `onPointerDownOutside` wrappers

## 0.66.1

### Patch Changes

- [#1004](https://github.com/ngrok/mantle/pull/1004) [`b04e08f`](https://github.com/ngrok/mantle/commit/b04e08f14262c1dfad91384e9a6ebdeb7be4b5fe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies: tailwind, ariakit, react-day-picker

- [#1021](https://github.com/ngrok/mantle/pull/1021) [`aab7d30`](https://github.com/ngrok/mantle/commit/aab7d305ed2d5222b82dfe701377738c0e5f2c10) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Swap from tsup to tsdown (6.2x speedup)

- [#1022](https://github.com/ngrok/mantle/pull/1022) [`df6d158`](https://github.com/ngrok/mantle/commit/df6d158e4ff64406c5d84a71a3e9d0278ffc3c38) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `MultiSelect.Content` inside modal `Sheet`, `Dialog`, and `AlertDialog` containers so it works with the default modal behavior without requiring `modal={false}`.

## 0.66.0

### Minor Changes

- [#997](https://github.com/ngrok/mantle/pull/997) [`612171b`](https://github.com/ngrok/mantle/commit/612171b3afb4fb44e5695445d69418bd621a203e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add MultiSelect component

## 0.65.0

### Minor Changes

- [#1000](https://github.com/ngrok/mantle/pull/1000) [`56a5245`](https://github.com/ngrok/mantle/commit/56a5245e386fc0dde2688c25d95b52a1d7c1e871) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `@ngrok/mantle/utils` export and new `useInView` hook.

  **Breaking changes:**
  - `@ngrok/mantle/compose-refs` is removed. Import `composeRefs` from `@ngrok/mantle/utils` and `useComposedRefs` from `@ngrok/mantle/hooks` instead.
  - `@ngrok/mantle/utils/sorting` is removed. Import sorting utilities from `@ngrok/mantle/utils` instead.

  **New exports at `@ngrok/mantle/utils`:**
  - `inView(element, onStart, options)` — framework-agnostic `IntersectionObserver` helper that calls `onStart` when an element enters the viewport. If `onStart` returns a function, it is called when the element leaves. Returns a cleanup function that disconnects the observer.
  - `composeRefs` and `useComposedRefs` — moved from `@ngrok/mantle/compose-refs`.
  - All sorting utilities — moved from `@ngrok/mantle/utils/sorting`.

  **New hook at `@ngrok/mantle/hooks`:**
  - `useInView(ref, options)` — React hook that returns `true` when the referenced element is visible in the viewport. Supports `root`, `margin`, `amount`, `once`, and `initial` options.

### Patch Changes

- [#1001](https://github.com/ngrok/mantle/pull/1001) [`922a053`](https://github.com/ngrok/mantle/commit/922a053d84fb8ad8f51c42fe1058fb49da7be55d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Address review feedback from PR #1000.
  - `inView`: call `observer.unobserve(element)` before `observer.disconnect()` in the cleanup function for cleaner teardown.
  - `useInView`: restore intentional omission of `isInView` from `useEffect` deps (matching the upstream motion implementation); replace the bare eslint-disable comment with an explanation of why including `isInView` would cause the observer to restart on every visibility change.
  - `tsup.config.ts`: exclude `compose-refs` and `sorting` from individual build entries since they are now consolidated into the `./utils` export.
  - `hooks.mdx`: fix missing `forwardRef` import in the `useComposedRefs` code example.
  - `hooks.mdx`: remove `inView` from the hooks page; it now has a dedicated page under the new Utils section.
  - `hooks.mdx`: add a live interactive demo for `useInView`.
  - Changeset: correct version bump type to `major` (breaking changes) and clarify `useComposedRefs` migration path to `@ngrok/mantle/hooks`.
  - Add `use-in-view.test.tsx` test coverage for the `useInView` hook.
  - Add a Utils section to the docs site with dedicated pages for `cx`, `color`, `inView`, `composeRefs`, and `sorting`.

- [#1002](https://github.com/ngrok/mantle/pull/1002) [`f6e8271`](https://github.com/ngrok/mantle/commit/f6e8271c70f6932d657b552f8cb24bebe6094a2a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add optional `icon` prop to `Alert.DismissIconButton`.

  The dismiss button now accepts an `icon` prop (`ReactNode`) to render a custom icon in place of the default `X` icon.

- [#999](https://github.com/ngrok/mantle/pull/999) [`4ebf12b`](https://github.com/ngrok/mantle/commit/4ebf12bdc73f6c88f7968b2378b94b8ff1a3e0eb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump tsconfig target/lib to ES2023

- [#994](https://github.com/ngrok/mantle/pull/994) [`c4d9812`](https://github.com/ngrok/mantle/commit/c4d9812c9c14924418339d52aa06be61191cd224) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump up min version of tailwind

## 0.64.3

### Patch Changes

- [#990](https://github.com/ngrok/mantle/pull/990) [`16c731a`](https://github.com/ngrok/mantle/commit/16c731a10cc1bbfd6299ff0350171ffa48c261e5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - update to tailwind 4.2.0

- [#988](https://github.com/ngrok/mantle/pull/988) [`7e59d87`](https://github.com/ngrok/mantle/commit/7e59d8722fcf2585105b580e752bf9356e7dea9a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dropdown, select, and combobox menu item styling

## 0.64.2

### Patch Changes

- [#985](https://github.com/ngrok/mantle/pull/985) [`ce626cc`](https://github.com/ngrok/mantle/commit/ce626cc088b7fcf3dc0a36e9c2fa6a2098f5d569) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Slider: Add `color` prop to customize the range fill color (defaults to `"bg-accent-500"`), and `showTicks` prop to render tick marks at each `step` interval. Also adds `--color-card-border` and `--color-card-border-muted` semantic color tokens.

## 0.64.1

### Patch Changes

- [#980](https://github.com/ngrok/mantle/pull/980) [`c2735ed`](https://github.com/ngrok/mantle/commit/c2735ed94e9d7ab8b0e5faec42d19deeb4846cd7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Fix accessibility and linting issues in `Input` and `RadioGroup.InputSandbox`: replace `aria-disabled`/`aria-invalid` CSS hooks on wrapper divs with `data-disabled`, add `role="none"` to presentational wrapper divs

- [#984](https://github.com/ngrok/mantle/pull/984) [`b3a32ec`](https://github.com/ngrok/mantle/commit/b3a32ec036d9913cb2d8260902615d47f44e7968) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Change `font-display` from `swap` to `fallback` in all `@font-face` declarations to eliminate layout shift (font bounce) while still downloading and caching fonts for subsequent loads

- [#981](https://github.com/ngrok/mantle/pull/981) [`e43df1c`](https://github.com/ngrok/mantle/commit/e43df1c81fb5881376756e6918210ec7927cdc82) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Bump up Slider thumb shadow to shadow-md (from shadow-sm)

- [#980](https://github.com/ngrok/mantle/pull/980) [`c2735ed`](https://github.com/ngrok/mantle/commit/c2735ed94e9d7ab8b0e5faec42d19deeb4846cd7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update tailwind-merge

## 0.64.0

### Minor Changes

- [#974](https://github.com/ngrok/mantle/pull/974) [`623935c`](https://github.com/ngrok/mantle/commit/623935c925afad2675aab412ae8ee92e840b7b2f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove `AutoScrollToHash` component and `useAutoScrollToHash` hook. This also removes `react-router` as a peer dependency of `@ngrok/mantle`. If you were using `AutoScrollToHash`, move the implementation into your app directly.

- [#973](https://github.com/ngrok/mantle/pull/973) [`a8ff1c9`](https://github.com/ngrok/mantle/commit/a8ff1c9857c44abf4bc87c69cc85bb2e54a0a439) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add NgrokIcon to Icons

- [#979](https://github.com/ngrok/mantle/pull/979) [`68cc794`](https://github.com/ngrok/mantle/commit/68cc7946d887bbca790c36ca9580c454be99cadc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add new Slider component, supports single, range, and multiple use cases

### Patch Changes

- [#971](https://github.com/ngrok/mantle/pull/971) [`5781aae`](https://github.com/ngrok/mantle/commit/5781aae83604925bfb03cdbea1d3d85b8e9e47a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix doc block links

- [#978](https://github.com/ngrok/mantle/pull/978) [`286fab3`](https://github.com/ngrok/mantle/commit/286fab3721c6aabe27fddaf91e4a8dfb7ba8c5ea) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix jerky accordion close animation. Moved spacing from `padding-top` on the animated container to `margin-top` on the first child so it collapses smoothly with the height animation.

- [#974](https://github.com/ngrok/mantle/pull/974) [`623935c`](https://github.com/ngrok/mantle/commit/623935c925afad2675aab412ae8ee92e840b7b2f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add explicit generic type parameters to `isValidElement` calls in `Button` and `Slot` for React 19 type compatibility. React 19 changed `ReactElement.props` from `any` to `unknown`, requiring explicit type annotations to access props safely. This change is fully backwards compatible with React 18.

- [#978](https://github.com/ngrok/mantle/pull/978) [`286fab3`](https://github.com/ngrok/mantle/commit/286fab3721c6aabe27fddaf91e4a8dfb7ba8c5ea) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `CodeBlock.CopyButton` timeout lifecycle handling by clearing pending timers on unmount and before scheduling a new copy-state reset.

- [#975](https://github.com/ngrok/mantle/pull/975) [`d9a7206`](https://github.com/ngrok/mantle/commit/d9a72068b93aac1524334395fbe0fdc761c6e8cd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix theme flash on hydration by reading the theme cookie during SSR. `useInitialHtmlThemeProps` now accepts an optional `ssrCookie` string so the server can render the correct theme class, eliminating the mismatch between server HTML and the inline script.

## 0.63.2

### Patch Changes

- [#969](https://github.com/ngrok/mantle/pull/969) [`76e1afd`](https://github.com/ngrok/mantle/commit/76e1afd09e6011650e6b4f3ed14ea348143e1591) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix `useIsBelowBreakpoint` performance regression during window resize. The `subscribe` and `getSnapshot` functions passed to `useSyncExternalStore` were recreated on every render, causing listener teardown/re-attach churn on each frame. They are now cached per breakpoint for referential stability.

- [#969](https://github.com/ngrok/mantle/pull/969) [`76e1afd`](https://github.com/ngrok/mantle/commit/76e1afd09e6011650e6b4f3ed14ea348143e1591) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Restore all `@custom-variant` definitions in `mantle.css` that were accidentally removed. This includes theme variants (`light`, `dark`, `high-contrast`, `dark-high-contrast`), aria/data attribute variants, hover media query variants (`hover-hover`, `hover-none`), and the `where` variant.

## 0.63.1

### Patch Changes

- [#966](https://github.com/ngrok/mantle/pull/966) [`d26aee3`](https://github.com/ngrok/mantle/commit/d26aee3e3ba025847aef6473a96942a86a8c4875) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix mantle.css exports

## 0.63.0

### Minor Changes

- [#963](https://github.com/ngrok/mantle/pull/963) [`1a68417`](https://github.com/ngrok/mantle/commit/1a684177f8c07e321620910a9edbb771091d7d52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add "info" as a first-class semantic color (mirrors "accent")

- [#965](https://github.com/ngrok/mantle/pull/965) [`fd7e2eb`](https://github.com/ngrok/mantle/commit/fd7e2eb5119a69f1b505c07f7889ea57686c7258) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add new SplitButton component

### Patch Changes

- [#963](https://github.com/ngrok/mantle/pull/963) [`1a68417`](https://github.com/ngrok/mantle/commit/1a684177f8c07e321620910a9edbb771091d7d52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix Anchor component target types to delegate to React's built-in types

- [#963](https://github.com/ngrok/mantle/pull/963) [`1a68417`](https://github.com/ngrok/mantle/commit/1a684177f8c07e321620910a9edbb771091d7d52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix mantle.css theme syntax

- [#963](https://github.com/ngrok/mantle/pull/963) [`1a68417`](https://github.com/ngrok/mantle/commit/1a684177f8c07e321620910a9edbb771091d7d52) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Apply font-sans to components for consistent typography

- [#962](https://github.com/ngrok/mantle/pull/962) [`030099b`](https://github.com/ngrok/mantle/commit/030099b6645039f0aadde90324ee19feeeef94c5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update react-day-picker

## 0.62.2

### Patch Changes

- [#957](https://github.com/ngrok/mantle/pull/957) [`141490d`](https://github.com/ngrok/mantle/commit/141490dec9ef4b6b5776986a14cac190b65adc77) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix return type of $cssProperties

## 0.62.1

### Patch Changes

- [#955](https://github.com/ngrok/mantle/pull/955) [`bf79ae2`](https://github.com/ngrok/mantle/commit/bf79ae237df0f9350daf8e998e3b4252f398a2b7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DescriptionList styling fixes

## 0.62.0

### Minor Changes

- [#954](https://github.com/ngrok/mantle/pull/954) [`7235e48`](https://github.com/ngrok/mantle/commit/7235e4823cb9232ef0ed2853bf1b8ad9af48d368) Thanks [@randseay](https://github.com/randseay)! - Add DescriptionList component.

  This component is a semantic wrapper for `<dl>`, `<dt>`, and `<dd>` elements. It allows for a more accessible and semantic way to display label/value pairs.

### Patch Changes

- [#946](https://github.com/ngrok/mantle/pull/946) [`e095088`](https://github.com/ngrok/mantle/commit/e095088e084fa07b138715d74ea04ff7f554f969) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add CssProperties, $cssProperties type and helper for supporting typechecking of react CSSProperties AND custom css properties (--foo-bar)

## 0.61.3

### Patch Changes

- [#939](https://github.com/ngrok/mantle/pull/939) [`d2922d2`](https://github.com/ngrok/mantle/commit/d2922d2b0199aa1361e11e483fed129c3fcd2d15) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable.HeaderSortButton: remove scaling when active

## 0.61.2

### Patch Changes

- [#935](https://github.com/ngrok/mantle/pull/935) [`b03ef99`](https://github.com/ngrok/mantle/commit/b03ef99e5a61b81b2b544cce970cfd1b38fed087) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Add 2xs breakpoint (360px)

## 0.60.2

### Patch Changes

- [#912](https://github.com/ngrok/mantle/pull/912) [`d6c1f46`](https://github.com/ngrok/mantle/commit/d6c1f46e8d10c9783134ef49e1e159ad67a67cb3) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Create fluid typography. Kill references to Inter.

- [#902](https://github.com/ngrok/mantle/pull/902) [`da31911`](https://github.com/ngrok/mantle/commit/da31911f4c78f86181f43a34b682e49ad84dc5e8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update runtime dependencies: @ariakit/react, react-day-picker

- [#914](https://github.com/ngrok/mantle/pull/914) [`e704a7d`](https://github.com/ngrok/mantle/commit/e704a7d314f2341ccea49e6d50bd5f7aa0ae6e82) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies: react-day-picker and @ariakit/react

- [#914](https://github.com/ngrok/mantle/pull/914) [`e704a7d`](https://github.com/ngrok/mantle/commit/e704a7d314f2341ccea49e6d50bd5f7aa0ae6e82) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Toast: support keeping toasts open until manually dismissed by passing `duration_ms <= 0` or `Number.POSITIVE_INFINITY`

- [#902](https://github.com/ngrok/mantle/pull/902) [`da31911`](https://github.com/ngrok/mantle/commit/da31911f4c78f86181f43a34b682e49ad84dc5e8) Thanks [@dependabot](https://github.com/apps/dependabot)! - Switch to node-24 as LTS

## 0.60.1

### Patch Changes

- [#900](https://github.com/ngrok/mantle/pull/900) [`5174f39`](https://github.com/ngrok/mantle/commit/5174f3906faf163e575b9cb62f3970c4d426f0df) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Button, IconButton: scale w/ transition ease-out

## 0.60.0

### Minor Changes

- [#896](https://github.com/ngrok/mantle/pull/896) [`b58edd7`](https://github.com/ngrok/mantle/commit/b58edd7c1c97c06ce113a90717c947d6822342c3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add Slot component with automatic className merging

  Introduces a new `@ngrok/mantle/slot` component that wraps Radix UI's Slot with automatic Tailwind CSS className merging using `cx`. All internal components now use the Mantle Slot instead of importing directly from Radix UI, providing consistent className merge behavior across the design system where child classes take priority over parent classes.

### Patch Changes

- [#893](https://github.com/ngrok/mantle/pull/893) [`0507080`](https://github.com/ngrok/mantle/commit/05070800b4cf647c9abcf2565902d5b1a1deb976) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Button, IconButton: add data-appearance, data-priority to DOM

## 0.59.1

### Patch Changes

- [#887](https://github.com/ngrok/mantle/pull/887) [`eeca62d`](https://github.com/ngrok/mantle/commit/eeca62d79949a0932c1906bcabf079dbd5a3089c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix tooltip jsdoc urls

## 0.59.0

### Minor Changes

- [#885](https://github.com/ngrok/mantle/pull/885) [`918bdd9`](https://github.com/ngrok/mantle/commit/918bdd9078d1edffc7d670326f0600623a4406cc) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Promote Tooltip component out of preview

  The Tooltip component has been promoted from preview to stable. This includes:
  - Updated documentation route from `/components/preview/tooltip` to `/components/tooltip`
  - Updated all JSDoc URLs to reflect the new documentation path
  - Added comprehensive API reference for TooltipProvider, Tooltip.Root, Tooltip.Trigger, and Tooltip.Content
  - Improved tooltip arrow styling with proper positioning and background matching
  - Fixed Tailwind 4 dev mode class scanning by adding `@source "../src"` to mantle.css

## 0.58.4

### Patch Changes

- [#878](https://github.com/ngrok/mantle/pull/878) [`9ecfcd4`](https://github.com/ngrok/mantle/commit/9ecfcd47242496ad382451183a241cd76fd843b5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies; bump min version of tailwind

- [#883](https://github.com/ngrok/mantle/pull/883) [`e3d39ef`](https://github.com/ngrok/mantle/commit/e3d39ef80e1ead067b2a27f3e960d45a432be732) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - move mantle.css to src/ and improve HMR
  - Moved `mantle.css` from `packages/mantle/assets/` to `packages/mantle/src/` to enable proper hot module reload during development
  - Updated `mantle.css` package export to use source conditions (`@ngrok/mantle/source` → `src/mantle.css`, `default` → `dist/mantle.css`), matching the pattern used for component exports
  - Added build step to copy `mantle.css` to `dist/` directory for production builds

## 0.58.3

### Patch Changes

- [#879](https://github.com/ngrok/mantle/pull/879) [`8a66858`](https://github.com/ngrok/mantle/commit/8a6685805fa2dc540a5e03a550ebf66e13cae644) Thanks [@acrobat130](https://github.com/acrobat130)! - enable an appearance prop on the tabs root component that allows the user to specify pill-style tabs

## 0.58.2

### Patch Changes

- [#873](https://github.com/ngrok/mantle/pull/873) [`f8170b9`](https://github.com/ngrok/mantle/commit/f8170b9f2a73cde6aa5dfc44b10f64f3c2eb8180) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies; add static white, static black, and ff00ff as colors

## 0.58.1

### Patch Changes

- [#871](https://github.com/ngrok/mantle/pull/871) [`61b3eee`](https://github.com/ngrok/mantle/commit/61b3eee335b17bcb12a5df170f070b60d82a1c42) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update Kbd bg color

## 0.58.0

### Minor Changes

- [#869](https://github.com/ngrok/mantle/pull/869) [`e38e79a`](https://github.com/ngrok/mantle/commit/e38e79a664f26a1793c74f2d4056c2194bb72507) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add Kbd component and documentation page for keyboard shortcuts

## 0.57.5

### Patch Changes

- [#864](https://github.com/ngrok/mantle/pull/864) [`aa7f600`](https://github.com/ngrok/mantle/commit/aa7f600d4abcc7d063da1911e2f2e0acc2d82bb3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add `filter` and `shouldFilter` props to `Command.Dialog` for custom filtering behavior

## 0.57.4

### Patch Changes

- [#858](https://github.com/ngrok/mantle/pull/858) [`df04845`](https://github.com/ngrok/mantle/commit/df048454e61c20712309ac375547b1154e350a3d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: restore text-size-inherit utility

  Re-added `text-size-inherit` font-size utility that was accidentally removed in v0.57.3. This utility allows components to inherit font-size from their parent element.

  **Note:** This utility is named `text-size-inherit` (not `text-inherit`) to avoid conflicts with Tailwind's standard `text-inherit` utility which controls color inheritance.

  **Changes:**
  - Added `--text-size-inherit: inherit;` to `@theme inline` block
  - Added `text-size-inherit` to font-size class group in cx helper's tailwind-merge config
  - Added tests for proper class merging with text-size-inherit

## 0.57.3

### Patch Changes

- [#856](https://github.com/ngrok/mantle/pull/856) [`20c2da9`](https://github.com/ngrok/mantle/commit/20c2da97779a267ad4232f83167f357a07fe5a0f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: enable text-mono font-size overrides with cx helper

  Extended the `cx` helper's tailwind-merge configuration to recognize `text-mono` as a font-size class. This allows users to properly override the monospace font size in Table.Cell and CodeBlock components using standard Tailwind font-size utilities like `text-base`, `text-xl`, etc.

  **Before:**

  ```tsx
  <Table.Cell className="text-base">INV001</Table.Cell>
  // Both text-mono and text-base were present in className
  // text-mono took precedence → 13px font-size
  ```

  **After:**

  ```tsx
  <Table.Cell className="text-base">INV001</Table.Cell>
  // tailwind-merge properly removes text-mono
  // text-base takes effect → 16px font-size
  ```

  **Technical Details:**
  - Added `text-mono` to the `font-size` class group in `extendTailwindMerge` config
  - Added tests verifying proper class merging behavior
  - Updated table docs example to demonstrate font-size override

## 0.57.2

### Patch Changes

- [#854](https://github.com/ngrok/mantle/pull/854) [`8819cb0`](https://github.com/ngrok/mantle/commit/8819cb05a05a7db9415db439f0100104391bb41b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - fix: convert text-size-mono to text-mono for proper tailwind-merge support

  Changed the custom `@utility text-size-mono` to a proper Tailwind theme fontSize extension `--font-size-mono`, which generates the `text-mono` utility class. This allows `text-mono` to be properly overridden by other font-size utilities like `text-base` or `text-xl` when using the `cx` helper.

  **Breaking Change:** Users need to replace `text-size-mono` with `text-mono` in their code.

  **Before:**

  ```tsx
  <Table.Cell className="text-size-mono">...</Table.Cell>
  ```

  **After:**

  ```tsx
  <Table.Cell className="text-base">...</Table.Cell> // text-base now properly overrides the default text-mono
  ```

## 0.57.1

### Patch Changes

- [#852](https://github.com/ngrok/mantle/pull/852) [`d5cbefb`](https://github.com/ngrok/mantle/commit/d5cbefbbb04d507380c90f1e1a5d6642a6a3790c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Command: export MetaKey component for platform-aware keyboard shortcuts

  Extract MetaKey as a reusable SSR-safe component that displays the appropriate modifier key (⌘ for macOS/iOS, Ctrl for others) in keyboard shortcut hints.

## 0.57.0

### Minor Changes

- [#849](https://github.com/ngrok/mantle/pull/849) [`a83221a`](https://github.com/ngrok/mantle/commit/a83221adbe84a309c77b19378ad5ed973584dee7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Remove EuclidSquare bold/semibold; export new theme font helper components

## 0.56.0

### Minor Changes

- [#839](https://github.com/ngrok/mantle/pull/839) [`7dc6877`](https://github.com/ngrok/mantle/commit/7dc68778486e90dd92867c7ecd15450610bd6b8a) Thanks [@randseay](https://github.com/randseay)! - Implement Command component

## 0.55.5

### Patch Changes

- [#842](https://github.com/ngrok/mantle/pull/842) [`0bdcaba`](https://github.com/ngrok/mantle/commit/0bdcaba1b72080d4b90545ca3d3d559b6aed9b22) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - IconButton: add in sr-only label as inner children when using asChild

## 0.55.4

### Patch Changes

- [#840](https://github.com/ngrok/mantle/pull/840) [`6d60f2e`](https://github.com/ngrok/mantle/commit/6d60f2ec304241a3a5d98f78c0349eabae78826b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Table: set overscroll-x-none on Table.Root

## 0.55.3

### Patch Changes

- [#834](https://github.com/ngrok/mantle/pull/834) [`235593b`](https://github.com/ngrok/mantle/commit/235593be593f2d510ce1917792118c8fa0861ff9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update ariakit and react-day-picker

- [#837](https://github.com/ngrok/mantle/pull/837) [`ba79d27`](https://github.com/ngrok/mantle/commit/ba79d27dd3d04039c81d86cf41abe23d192e13d3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Theme: improve cookie parsing and reduce risk of FOUC, hydration issues

## 0.55.2

### Patch Changes

- [#828](https://github.com/ngrok/mantle/pull/828) [`5cdda38`](https://github.com/ngrok/mantle/commit/5cdda38c1278e0fa24f84816ecfc5065db2b6591) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - AutoScrollToHash + useAutoScrollToHash: switch to context provider, allow for programmatic scrollToHash()

## 0.55.1

### Patch Changes

- [#826](https://github.com/ngrok/mantle/pull/826) [`48ce32d`](https://github.com/ngrok/mantle/commit/48ce32d29cb6102620c3658fc5f435608e202248) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add react-router to peer dependencies of mantle, document AutoScrollToHash peerDep on react-router

## 0.55.0

### Minor Changes

- [#825](https://github.com/ngrok/mantle/pull/825) [`d9dfa70`](https://github.com/ngrok/mantle/commit/d9dfa703c8f3029a00f8fbd8b4f066fdfc0d3f92) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Export AutoScrollToHash, useAutoScrollToHash, and useScrollBehavior

### Patch Changes

- [#823](https://github.com/ngrok/mantle/pull/823) [`05ca536`](https://github.com/ngrok/mantle/commit/05ca536b24ca024d44c31bb53d6d6388a02887a4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 0.54.3

### Patch Changes

- [#813](https://github.com/ngrok/mantle/pull/813) [`30580b7`](https://github.com/ngrok/mantle/commit/30580b7c30b07421d2226143a3b0f5e2b46568c5) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump tw-animate-css

- [#815](https://github.com/ngrok/mantle/pull/815) [`dd1eb1f`](https://github.com/ngrok/mantle/commit/dd1eb1f5efeff8e044c808ea0f57267abc47ee55) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add visibilitychange handler for ThemeProvider

## 0.54.2

### Patch Changes

- [#810](https://github.com/ngrok/mantle/pull/810) [`8005c93`](https://github.com/ngrok/mantle/commit/8005c937d5780c45c2a3573023df5967851e08d2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Theme: fix cross-tab theme sync when the cookie changes

## 0.54.1

### Patch Changes

- [#808](https://github.com/ngrok/mantle/pull/808) [`1f943b7`](https://github.com/ngrok/mantle/commit/1f943b7266c9bf3464d4271b8fdc93a421f59eab) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - remove microtask in FOUC script

## 0.54.0

### Minor Changes

- [#806](https://github.com/ngrok/mantle/pull/806) [`c1162a4`](https://github.com/ngrok/mantle/commit/c1162a40080c574acb76fba83f24b0c4d756a18b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Switch from localStorage to cookie for theme preference storage primitive

## 0.53.0

### Minor Changes

- [#804](https://github.com/ngrok/mantle/pull/804) [`9286f3a`](https://github.com/ngrok/mantle/commit/9286f3afb365ae4a7f8881905e8890a0ef7740ef) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename theme-provider export to theme

### Patch Changes

- [#803](https://github.com/ngrok/mantle/pull/803) [`165981f`](https://github.com/ngrok/mantle/commit/165981f4334a389da899787530cf8b80c2ff52a9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update react day picker dependency

- [#801](https://github.com/ngrok/mantle/pull/801) [`47ecff2`](https://github.com/ngrok/mantle/commit/47ecff27f9bea00f5d4b4fc72fb9d281fb331174) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Add the xs breakpoint to the breakpoint component

## 0.52.9

### Patch Changes

- [#797](https://github.com/ngrok/mantle/pull/797) [`a5a1b91`](https://github.com/ngrok/mantle/commit/a5a1b91428b682c32657540c84ff1912368bf734) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Dialog Overlay Primitive: add data-overlay attribute to Overlay primitive

## 0.52.8

### Patch Changes

- [#790](https://github.com/ngrok/mantle/pull/790) [`2806bb4`](https://github.com/ngrok/mantle/commit/2806bb4efd2cedaf5e6b1a4a3e40a79ed7a31f8d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Combobox: fix scrolling presentation in content

- [#790](https://github.com/ngrok/mantle/pull/790) [`2806bb4`](https://github.com/ngrok/mantle/commit/2806bb4efd2cedaf5e6b1a4a3e40a79ed7a31f8d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Combobox: bump up spacing between input and content

- [#789](https://github.com/ngrok/mantle/pull/789) [`df7b954`](https://github.com/ngrok/mantle/commit/df7b9546cfb478605528450346560f9fd8d70582) Thanks [@dependabot](https://github.com/apps/dependabot)! - bump headlessui version

## 0.52.7

### Patch Changes

- [#777](https://github.com/ngrok/mantle/pull/777) [`a484cab`](https://github.com/ngrok/mantle/commit/a484cab854475ccc0e4288d2a6046e896bbe553a) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Button: remove the need for inner span

- [#779](https://github.com/ngrok/mantle/pull/779) [`37f40bd`](https://github.com/ngrok/mantle/commit/37f40bd43c97665e412600ce991cb70a83524ae6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Button, IconButton: add active:scale-[0.97]

## 0.52.6

### Patch Changes

- [#775](https://github.com/ngrok/mantle/pull/775) [`3519c45`](https://github.com/ngrok/mantle/commit/3519c45582baf2d2c74daeaddece917062c392db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - anchor: fix ring class on focus-visible

- [#773](https://github.com/ngrok/mantle/pull/773) [`17dcb26`](https://github.com/ngrok/mantle/commit/17dcb264e1dd504c5cb78bd20ec0a32acfb7a503) Thanks [@dependabot](https://github.com/apps/dependabot)! - update tailwindcss min peer dep

## 0.52.5

### Patch Changes

- [#770](https://github.com/ngrok/mantle/pull/770) [`9f55e0e`](https://github.com/ngrok/mantle/commit/9f55e0ecebbb3dcaa0644a973038a758d1681acf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Alert: when appearance="banner", also remove the top border

## 0.52.4

### Patch Changes

- [#767](https://github.com/ngrok/mantle/pull/767) [`10899b2`](https://github.com/ngrok/mantle/commit/10899b27d6b3dcc49222a558af86210cf99b82dc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update tw-animate-css

- [#768](https://github.com/ngrok/mantle/pull/768) [`b8cd5d3`](https://github.com/ngrok/mantle/commit/b8cd5d35dcbe349c4d88d22786a4ec6dd1faeb35) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Alert: add appearance prop to support "banner" alerts

## 0.52.3

### Patch Changes

- [#763](https://github.com/ngrok/mantle/pull/763) [`fe24bbb`](https://github.com/ngrok/mantle/commit/fe24bbbfb36d9b325b7b92d1a29d53c7ab73cb5b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Card: fix how we render borders between Card.Header, Card.Body, and Card.Footer

## 0.52.2

### Patch Changes

- [#760](https://github.com/ngrok/mantle/pull/760) [`9b8ea0b`](https://github.com/ngrok/mantle/commit/9b8ea0b409420effb979f4f9a752fc3ed5d962b5) Thanks [@melanieseltzer](https://github.com/melanieseltzer)! - ProgressDonut: add `indeterminateRotationSpeed` prop to control spin speed. Fix default `animation-duration-[15s]` so it no longer overrides consumer-provided `animation-duration-*` classes.

## 0.52.1

### Patch Changes

- [#752](https://github.com/ngrok/mantle/pull/752) [`be2c37a`](https://github.com/ngrok/mantle/commit/be2c37a5df3b9908dd2ed48df0c58acb23ac5b19) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Combobox: fix ItemValue data-user-value bolding

## 0.52.0

### Minor Changes

- [#748](https://github.com/ngrok/mantle/pull/748) [`2e7509c`](https://github.com/ngrok/mantle/commit/2e7509c937086d51bd7c8dfa00d57cf2dc105212) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - add useIsBelowBreakpoint hook, improve performance of breakpoint hooks

- [#745](https://github.com/ngrok/mantle/pull/745) [`9611901`](https://github.com/ngrok/mantle/commit/9611901fc1db0daec0691044dcf95535bdf75218) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Rename InlineCode to Code

- [#746](https://github.com/ngrok/mantle/pull/746) [`639eed2`](https://github.com/ngrok/mantle/commit/639eed24e29b23856fec43b99ea11a20fe9da0eb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add useIsHydrated hook

- [#746](https://github.com/ngrok/mantle/pull/746) [`639eed2`](https://github.com/ngrok/mantle/commit/639eed24e29b23856fec43b99ea11a20fe9da0eb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add useBreakpoint hook

- [#746](https://github.com/ngrok/mantle/pull/746) [`639eed2`](https://github.com/ngrok/mantle/commit/639eed24e29b23856fec43b99ea11a20fe9da0eb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add BrowserOnly component

### Patch Changes

- [#743](https://github.com/ngrok/mantle/pull/743) [`9e2621c`](https://github.com/ngrok/mantle/commit/9e2621c83d289ff71f864c1405dccd8367a139a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Switch Alert, Dialog, and AlertDialog Description components to render a div instead of a p by default

- [#746](https://github.com/ngrok/mantle/pull/746) [`639eed2`](https://github.com/ngrok/mantle/commit/639eed24e29b23856fec43b99ea11a20fe9da0eb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update hooks documentation for useMatchesMediaQuery and useCopyToClipboard

## 0.51.3

### Patch Changes

- [#740](https://github.com/ngrok/mantle/pull/740) [`bbfd6d4`](https://github.com/ngrok/mantle/commit/bbfd6d418d51e8780c108fb905c42fbdb44e95ec) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Accordion: fix export object for compound component definition

## 0.51.2

### Patch Changes

- [#733](https://github.com/ngrok/mantle/pull/733) [`55565dc`](https://github.com/ngrok/mantle/commit/55565dcbb954f938f4f08ec2171959532a595813) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update react-day-picker and tw-animate-css

## 0.51.1

### Patch Changes

- [#731](https://github.com/ngrok/mantle/pull/731) [`cd19eb1`](https://github.com/ngrok/mantle/commit/cd19eb172a1bcad11137eecb9a0bd5f32e192088) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DropdownMenu: support tooltips on disabled dropdown menu items

## 0.51.0

### Minor Changes

- [#730](https://github.com/ngrok/mantle/pull/730) [`e61565f`](https://github.com/ngrok/mantle/commit/e61565f9dc66197c65f377afed37642a99822856) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: remove DataTable.Rows convenience component; instead prefer to map over rows directly

### Patch Changes

- [#728](https://github.com/ngrok/mantle/pull/728) [`521d59f`](https://github.com/ngrok/mantle/commit/521d59ffe88f8af4aae54d49b365593eeef0621f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 0.50.4

### Patch Changes

- [#722](https://github.com/ngrok/mantle/pull/722) [`961e157`](https://github.com/ngrok/mantle/commit/961e15757e9147818a9527126b77c002975d58c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: support passing fn as child to DataTable.Rows

## 0.50.3

### Patch Changes

- [#719](https://github.com/ngrok/mantle/pull/719) [`7cab99c`](https://github.com/ngrok/mantle/commit/7cab99cb6fa934beae615be4e90391ec0727482b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Toast: for toast message, use font-body instead of font-sans

- [#721](https://github.com/ngrok/mantle/pull/721) [`31c6ec0`](https://github.com/ngrok/mantle/commit/31c6ec03a466da457e875eb61c7fee07ba56b3a3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: export cell component too

## 0.50.2

### Patch Changes

- [#717](https://github.com/ngrok/mantle/pull/717) [`024cf70`](https://github.com/ngrok/mantle/commit/024cf70f82bd0aed57992ecaa4002868861ecce2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Colors: fix dark mode swap of white and black as semantic colors

- [#717](https://github.com/ngrok/mantle/pull/717) [`024cf70`](https://github.com/ngrok/mantle/commit/024cf70f82bd0aed57992ecaa4002868861ecce2) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - replace remaining hsl() usages with oklch() and --color-\* css vars

## 0.50.1

### Patch Changes

- [#714](https://github.com/ngrok/mantle/pull/714) [`6507acf`](https://github.com/ngrok/mantle/commit/6507acf7248389e94a6c841802241e14621df324) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix missing production dependency for tw-animate-css

## 0.50.0

### Minor Changes (0.x breaking)

- [#656](https://github.com/ngrok/mantle/pull/656) [`e0846f8`](https://github.com/ngrok/mantle/commit/e0846f8f5dc22ef63efc2fcb776b9161f4eace20) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Migrate mantle to Tailwind v4

## 0.40.1

### Patch Changes

- [#711](https://github.com/ngrok/mantle/pull/711) [`3f531c5`](https://github.com/ngrok/mantle/commit/3f531c587caa33a532fb0cc2434cb15d321a302d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update ariakit (combobox improvements)

## 0.40.0

### Minor Changes (0.x breaking)

- [#687](https://github.com/ngrok/mantle/pull/687) [`a3b49ab`](https://github.com/ngrok/mantle/commit/a3b49ab9a832c6636416792b73d648dc782265c3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Implement composite named exports

## 0.32.3

### Patch Changes

- [#699](https://github.com/ngrok/mantle/pull/699) [`82f26dc`](https://github.com/ngrok/mantle/commit/82f26dccb2605cf9a1dab9e4d8d91d45f929e24d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add nonce prop to MantleThemeHeadContent, update doc blocks

## 0.32.2

### Patch Changes

- [#695](https://github.com/ngrok/mantle/pull/695) [`0b342d7`](https://github.com/ngrok/mantle/commit/0b342d7675e53317324636309be01d76dfd7b63a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update headlessui and sonner dependencies

## 0.32.1

### Patch Changes

- [#678](https://github.com/ngrok/mantle/pull/678) [`c303597`](https://github.com/ngrok/mantle/commit/c30359783e449583ac522bddb36ef92225e5ba84) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add explicit displayNames to all mantle components

- [#680](https://github.com/ngrok/mantle/pull/680) [`7b6b15a`](https://github.com/ngrok/mantle/commit/7b6b15afdcc42104dbefb9a1213d694c2c7d39dd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - add missing intellisense jsdocs to all mantle components

## 0.32.0

### Minor Changes

- [#675](https://github.com/ngrok/mantle/pull/675) [`4a65a5a`](https://github.com/ngrok/mantle/commit/4a65a5ac00c0d656f0771503fbe1f8ffeada8057) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add ProgressBar component

## 0.31.6

### Patch Changes

- [#670](https://github.com/ngrok/mantle/pull/670) [`bc3e6ac`](https://github.com/ngrok/mantle/commit/bc3e6ac87bd453b7af82dddad013cd9fd7de0671) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - remove zod as a peerDependency of mantle

## 0.31.5

### Patch Changes

- [#662](https://github.com/ngrok/mantle/pull/662) [`1cfccd6`](https://github.com/ngrok/mantle/commit/1cfccd66c5e4091c34553436e422e2e1cda356a4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Sprinkle use client everywhere

## 0.31.4

### Patch Changes

- [#660](https://github.com/ngrok/mantle/pull/660) [`2fddd06`](https://github.com/ngrok/mantle/commit/2fddd06a2d7ac056f022a96d64888230bb261dcf) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Change peerDependencies for react and react-dom

## 0.31.3

### Patch Changes

- [#642](https://github.com/ngrok/mantle/pull/642) [`1bb8fdd`](https://github.com/ngrok/mantle/commit/1bb8fdd7769f39dfc5fd2556cee5a8d08e3d006d) Thanks [@dependabot](https://github.com/apps/dependabot)! - update dependencies

- [#651](https://github.com/ngrok/mantle/pull/651) [`57d5b60`](https://github.com/ngrok/mantle/commit/57d5b6054b96c5e68ecafa35099aabcb1adbdce7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- [#659](https://github.com/ngrok/mantle/pull/659) [`1d43071`](https://github.com/ngrok/mantle/commit/1d43071a93f4d5d618dd503ddf9dfbd2a89adf6b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fix mantle react, react-dom peer dependencies range

- [#658](https://github.com/ngrok/mantle/pull/658) [`ad402db`](https://github.com/ngrok/mantle/commit/ad402dbf34c05825538f89ddb4ee03cf778a0bce) Thanks [@melanieseltzer](https://github.com/melanieseltzer)! - Fix bug where `setValueOnClick` prop was destructured (to set a default) but then never passed along and used (so the consumer could never override it).

## 0.31.2

### Patch Changes

- [#643](https://github.com/ngrok/mantle/pull/643) [`148dd76`](https://github.com/ngrok/mantle/commit/148dd764cbcbd4025503e0cbcfb2a5ea24a40b76) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Fix breakpoint configuration to allow for arbitrary breakpoint

## 0.31.1

### Patch Changes

- [#635](https://github.com/ngrok/mantle/pull/635) [`baa2d7f`](https://github.com/ngrok/mantle/commit/baa2d7fe2008c1e14baeec8618209e48c2ce835b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - RadioIndicator: add shrink-0 so the indicator does not shrink in flex contexts

## 0.31.0

### Minor Changes

- [#633](https://github.com/ngrok/mantle/pull/633) [`0632cca`](https://github.com/ngrok/mantle/commit/0632cca37f5376072f086256dfc25c69c973e53c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - SelectItem: allow for icon slot

- [#633](https://github.com/ngrok/mantle/pull/633) [`0632cca`](https://github.com/ngrok/mantle/commit/0632cca37f5376072f086256dfc25c69c973e53c) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Icons: export AutoThemeIcon and ThemeIcon

### Patch Changes

- [#631](https://github.com/ngrok/mantle/pull/631) [`2d18988`](https://github.com/ngrok/mantle/commit/2d18988384fee665f88aa316e2bec112434cb35c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- [#609](https://github.com/ngrok/mantle/pull/609) [`fc8b793`](https://github.com/ngrok/mantle/commit/fc8b793e1c7ea43b7575cff89f15ed645f3c9ce7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 0.30.0

### Minor Changes

- [#620](https://github.com/ngrok/mantle/pull/620) [`c76d1bd`](https://github.com/ngrok/mantle/commit/c76d1bd1c32fbc84ccbe69a176e8ea06326cfd28) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Add `AlertDismissIconButton` to `Alert` component

### Patch Changes

- [#617](https://github.com/ngrok/mantle/pull/617) [`c72c6e1`](https://github.com/ngrok/mantle/commit/c72c6e1228f5b62a0fa7ec39957ac71081df2667) Thanks [@aaronshekey](https://github.com/aaronshekey)! - Table edge case refinements and a sans serif font on tooltips by default

## 0.29.0

### Minor Changes

- [#603](https://github.com/ngrok/mantle/pull/603) [`264dc1b`](https://github.com/ngrok/mantle/commit/264dc1b8947b9c44fac3eef97e22446c249e0f17) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies; use named \*Icon imports from phosphor

## 0.28.1

### Patch Changes

- [#595](https://github.com/ngrok/mantle/pull/595) [`26cdffa`](https://github.com/ngrok/mantle/commit/26cdffa6a10da1a6eb7b868db892f3c60e15bef6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Revert phosphor update

## 0.28.0

### Minor Changes

- [#591](https://github.com/ngrok/mantle/pull/591) [`2cf4f4c`](https://github.com/ngrok/mantle/commit/2cf4f4c6cd219172f6d8131a4a6b2270152b53d4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update phosphor icons to new suffix Icon imports

## 0.27.4

### Patch Changes

- [#589](https://github.com/ngrok/mantle/pull/589) [`2eb2764`](https://github.com/ngrok/mantle/commit/2eb2764c12bcb0cab0e9d99801dc1b8e0ed60dc4) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - RadioButton: don't highlight border on hover when checked AND disabled

## 0.27.3

### Patch Changes

- [#559](https://github.com/ngrok/mantle/pull/559) [`9da7027`](https://github.com/ngrok/mantle/commit/9da7027f0009b0f57df385377c73da262177efee) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - tsconfig: improve tsconfigs and remove unused imports/vars

- [#551](https://github.com/ngrok/mantle/pull/551) [`fceb2ef`](https://github.com/ngrok/mantle/commit/fceb2effdc828719a340110e5e3fd216d88ae564) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Table: improve component design and styling

- [#576](https://github.com/ngrok/mantle/pull/576) [`ce359c0`](https://github.com/ngrok/mantle/commit/ce359c0e5046d00af54814693dddad7b95099d66) Thanks [@dependabot](https://github.com/apps/dependabot)! - update dependencies

- [#568](https://github.com/ngrok/mantle/pull/568) [`3d9c378`](https://github.com/ngrok/mantle/commit/3d9c378c01d278e6376e8a668d465d93666b281a) Thanks [@dependabot](https://github.com/apps/dependabot)! - update dependencies

## 0.27.2

### Patch Changes

- [#544](https://github.com/ngrok/mantle/pull/544) [`cc043a7`](https://github.com/ngrok/mantle/commit/cc043a74bd909c4c1c4d77027fee10c8ae5653db) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: fix react key errors in DataTableHead and DataTableRow

- [#546](https://github.com/ngrok/mantle/pull/546) [`44cc9b9`](https://github.com/ngrok/mantle/commit/44cc9b9d3eef4f09a87579350e12d12fcf7d78aa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: fix hover styles, add DataTableActionCell

- [#546](https://github.com/ngrok/mantle/pull/546) [`44cc9b9`](https://github.com/ngrok/mantle/commit/44cc9b9d3eef4f09a87579350e12d12fcf7d78aa) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Tailwind Preset: fix content glob, should point to dist folder now

## 0.27.1

### Patch Changes

- [#538](https://github.com/ngrok/mantle/pull/538) [`1c2f1af`](https://github.com/ngrok/mantle/commit/1c2f1af3d26841671fd53f2334d722790bd03454) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: add most of the remaining core components

- [#536](https://github.com/ngrok/mantle/pull/536) [`585624a`](https://github.com/ngrok/mantle/commit/585624a29920d6c92d5e2bf81ea682a56cd89f47) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: export both DataTableHeaderSortButton and DataTableHeader, decouple behavior to make it fully customizable

## 0.27.0

### Minor Changes

- [#533](https://github.com/ngrok/mantle/pull/533) [`8211d3b`](https://github.com/ngrok/mantle/commit/8211d3b636a5197b305ed4774d7316cf8cf09ca6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Tailwind Preset: replace 'text-mono' with 'text-size-mono' (so it doesn't clash with tw-merge text-\* color classes)

### Patch Changes

- [#533](https://github.com/ngrok/mantle/pull/533) [`8211d3b`](https://github.com/ngrok/mantle/commit/8211d3b636a5197b305ed4774d7316cf8cf09ca6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: add tests to helper methods, render example on docs site

- [#533](https://github.com/ngrok/mantle/pull/533) [`8211d3b`](https://github.com/ngrok/mantle/commit/8211d3b636a5197b305ed4774d7316cf8cf09ca6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Toast: change class from .mantle-prompt to .overlay-prompt, improve compat w/ legacy ui components

- [#533](https://github.com/ngrok/mantle/pull/533) [`8211d3b`](https://github.com/ngrok/mantle/commit/8211d3b636a5197b305ed4774d7316cf8cf09ca6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Table: fix/improve styling

- [#533](https://github.com/ngrok/mantle/pull/533) [`8211d3b`](https://github.com/ngrok/mantle/commit/8211d3b636a5197b305ed4774d7316cf8cf09ca6) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies

## 0.26.0

### Minor Changes

- [#525](https://github.com/ngrok/mantle/pull/525) [`bf41174`](https://github.com/ngrok/mantle/commit/bf41174756a5fe1b563e5fe43ea6f80ec3df09d3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add custom mantle icons exports (Sort, TrafficPolicyFile) and sorting helper functions, types

- [#527](https://github.com/ngrok/mantle/pull/527) [`f702d8a`](https://github.com/ngrok/mantle/commit/f702d8a8a228eb568f3273c650b0ad00d0b35adb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DataTable: add DataTableHeader component, which supports column sorting by default (if enabled on the column)

- [#527](https://github.com/ngrok/mantle/pull/527) [`f702d8a`](https://github.com/ngrok/mantle/commit/f702d8a8a228eb568f3273c650b0ad00d0b35adb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Table: improve documentation and fix markup, exports to match html spec 1:1; improve styling and include horizontal overflow detection

### Patch Changes

- [#524](https://github.com/ngrok/mantle/pull/524) [`38ac3db`](https://github.com/ngrok/mantle/commit/38ac3dbadfa45dfa283bc4a8853966b190839776) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- [#527](https://github.com/ngrok/mantle/pull/527) [`f702d8a`](https://github.com/ngrok/mantle/commit/f702d8a8a228eb568f3273c650b0ad00d0b35adb) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Table: Improve Table component docs

## 0.25.2

### Patch Changes

- [#515](https://github.com/ngrok/mantle/pull/515) [`eb03234`](https://github.com/ngrok/mantle/commit/eb03234c6ef14d63d4e7d15320a6a8123ef16237) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - PopoverContent: add preferredWidth prop, use that instead of explicit width

- [#515](https://github.com/ngrok/mantle/pull/515) [`eb03234`](https://github.com/ngrok/mantle/commit/eb03234c6ef14d63d4e7d15320a6a8123ef16237) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Calendar: add min-w-min to months container (prevent overflow in nav)

## 0.25.1

### Patch Changes

- [#513](https://github.com/ngrok/mantle/pull/513) [`052f571`](https://github.com/ngrok/mantle/commit/052f57113ae811c6dbefbb293c0cb22fbcfaf950) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - AlertDialogContent, DialogContent: add preferredWidth prop

- [#510](https://github.com/ngrok/mantle/pull/510) [`7dcc1e0`](https://github.com/ngrok/mantle/commit/7dcc1e050bc181d2f193257d51a1df3092a016ef) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 0.25.0

### Minor Changes

- [#501](https://github.com/ngrok/mantle/pull/501) [`a669615`](https://github.com/ngrok/mantle/commit/a6696155e7fab6651d331af6bfe6459b7b8ecac1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: add support for setting the indentation used (tabs vs spaces), fallback to detecting what the given language prefers or spaces if none

### Patch Changes

- [#500](https://github.com/ngrok/mantle/pull/500) [`275f8d1`](https://github.com/ngrok/mantle/commit/275f8d1b40bbc9e87d7271ddcab4b94748fc8744) Thanks [@dependabot](https://github.com/apps/dependabot)! - update dependencies

- [#501](https://github.com/ngrok/mantle/pull/501) [`a669615`](https://github.com/ngrok/mantle/commit/a6696155e7fab6651d331af6bfe6459b7b8ecac1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: improve documentation and intellisense

## 0.24.1

### Patch Changes

- [#497](https://github.com/ngrok/mantle/pull/497) [`b5526a0`](https://github.com/ngrok/mantle/commit/b5526a01de147d8ca7f74e0ceca3b0a0b6f5868d) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - AlertDialog: improve intellisense and docs, support asChild

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Flag: improve intellisense

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Icon: update docs and intellisense

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Label: update docs and intellisense

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - MediaObject: update docs and intellisense, add asChild support

- [#494](https://github.com/ngrok/mantle/pull/494) [`c4961ac`](https://github.com/ngrok/mantle/commit/c4961ac846a3d5dddac9d0c9cf371b14c63240a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Card: improve docs and intellisense, support asChild on all sub-components

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Badge: improve intellisense

- [#493](https://github.com/ngrok/mantle/pull/493) [`410bc33`](https://github.com/ngrok/mantle/commit/410bc330fd2715ca47e1858a1c5949e02d3a7b7e) Thanks [@melanieseltzer](https://github.com/melanieseltzer)! - Combobox: fix intellisense on `ComboboxItemValue`

- [#496](https://github.com/ngrok/mantle/pull/496) [`8d88570`](https://github.com/ngrok/mantle/commit/8d885708597d45decf0addf40dd5c0179f6b73c0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Skeleton: update docs and intellisense, add asChild support

## 0.24.0

### Minor Changes

- [#491](https://github.com/ngrok/mantle/pull/491) [`97538d9`](https://github.com/ngrok/mantle/commit/97538d9986c5b38098729b10acd3274ce28cc98b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Anchor: add support for icons and their placement, improve docs and intellisense

## 0.23.2

### Patch Changes

- [#489](https://github.com/ngrok/mantle/pull/489) [`1c47edc`](https://github.com/ngrok/mantle/commit/1c47edc8c4ac9a352befc154e11be5610f523870) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: fix unescaped inner html on initial render

## 0.23.1

### Patch Changes

- [#486](https://github.com/ngrok/mantle/pull/486) [`671867c`](https://github.com/ngrok/mantle/commit/671867cb3a23797a28a0434b86e1be1f6df28955) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Switch: improve intellisense and docs, fix readOnly prop

- [#483](https://github.com/ngrok/mantle/pull/483) [`247bbc4`](https://github.com/ngrok/mantle/commit/247bbc45dde598f90862ebd051be8fad695f9312) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Separator, ProgressDonut: improve docs and intellisense

- [#485](https://github.com/ngrok/mantle/pull/485) [`13d21f3`](https://github.com/ngrok/mantle/commit/13d21f3d01ae93300fc379c8439834c03fbe1d5b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Checkbox: improve intellisense and docs

## 0.23.0

### Minor Changes

- [#478](https://github.com/ngrok/mantle/pull/478) [`1b8857b`](https://github.com/ngrok/mantle/commit/1b8857b0bfc23b027ffadf29f3bb8eb9a7535181) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add SandboxedOnClick component

- [#477](https://github.com/ngrok/mantle/pull/477) [`de42d20`](https://github.com/ngrok/mantle/commit/de42d2073df5d23609df63606e2ebbd9c4565e5b) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - SheetContent: add preferredWidth prop, remove side: "top" and "bottom" options

### Patch Changes

- [#469](https://github.com/ngrok/mantle/pull/469) [`d879af8`](https://github.com/ngrok/mantle/commit/d879af88e3aff48523b94cd618dee720813ba878) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies, add dependabot config, clean up scripts

- [#479](https://github.com/ngrok/mantle/pull/479) [`e775e11`](https://github.com/ngrok/mantle/commit/e775e1115626eb7b38480e36507e44d74ac45b5f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - PopoverContent: prevent click events from bubbling out of the PopoverContent container

- [#480](https://github.com/ngrok/mantle/pull/480) [`c87c906`](https://github.com/ngrok/mantle/commit/c87c906f5d91c6d5988097eb8ca8f461038355a0) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - TextArea: improve docs and intellisense

## 0.22.2

### Patch Changes

- [#467](https://github.com/ngrok/mantle/pull/467) [`1556c80`](https://github.com/ngrok/mantle/commit/1556c80892e453eb0ce76ba4638a3c2ab79b03a6) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 0.22.1

### Patch Changes

- [#464](https://github.com/ngrok/mantle/pull/464) [`b55338e`](https://github.com/ngrok/mantle/commit/b55338ea37f0f1a074713990bdcb96b998ef8c09) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- [#466](https://github.com/ngrok/mantle/pull/466) [`a708b7f`](https://github.com/ngrok/mantle/commit/a708b7f298dcd75c5607f4a226f1fede0d593921) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Sheet: improve inline intellisense and docsite documentation

## 0.22.0

### Minor Changes

- [#462](https://github.com/ngrok/mantle/pull/462) [`2e9f116`](https://github.com/ngrok/mantle/commit/2e9f11667f8f2f895ac81883efc386e7df8131d1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Checkbox: remove zodCheckbox export

### Patch Changes

- [#460](https://github.com/ngrok/mantle/pull/460) [`e62f0ef`](https://github.com/ngrok/mantle/commit/e62f0ef753984366b4c3f3bc53e656abfc0f4b98) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Select: improve component docs, add inline intellisense examples w/ links, make content width default to "trigger"

## 0.21.5

### Patch Changes

- [#458](https://github.com/ngrok/mantle/pull/458) [`494430c`](https://github.com/ngrok/mantle/commit/494430cfa5e08958de9fc8eb7710644362dee18b) Thanks [@dependabot](https://github.com/apps/dependabot)! - update prism to fix security vulnerability

## 0.21.4

### Patch Changes

- [#456](https://github.com/ngrok/mantle/pull/456) [`2ed9953`](https://github.com/ngrok/mantle/commit/2ed9953b76c231445a67a63b3f4be31158968306) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Alert: improve doc site entry and intellisense for each component; remove unused default priority and make priority required; add AlertIcon component

## 0.21.3

### Patch Changes

- [#454](https://github.com/ngrok/mantle/pull/454) [`2ddbdab`](https://github.com/ngrok/mantle/commit/2ddbdab61f0a875854452c11a3b7dba1913b4737) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - ProgressDonut: properly fix the render AND hydration issue

## 0.21.2

### Patch Changes

- [#452](https://github.com/ngrok/mantle/pull/452) [`f76dc0e`](https://github.com/ngrok/mantle/commit/f76dc0e7f3e862f4f50e0270fe29709facd88803) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - ProgressDonut: fix hydration error, add examples in intellisense

## 0.21.1

### Patch Changes

- [#450](https://github.com/ngrok/mantle/pull/450) [`00de431`](https://github.com/ngrok/mantle/commit/00de431a6f3f95d877a62a89a6d305d82b56b639) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: fix alignment of absolutely positioned copy button

## 0.21.0

### Minor Changes

- [#428](https://github.com/ngrok/mantle/pull/428) [`944e9a6`](https://github.com/ngrok/mantle/commit/944e9a69b0e295d2794e6dbcbc3bdc6fc922e990) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add combobox component

### Patch Changes

- [#447](https://github.com/ngrok/mantle/pull/447) [`8d47922`](https://github.com/ngrok/mantle/commit/8d47922ad3d3cba9305eaab75552c9910f6af7e9) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Flags: add GB alias for UK flag

## 0.20.2

### Patch Changes

- [#444](https://github.com/ngrok/mantle/pull/444) [`63ce798`](https://github.com/ngrok/mantle/commit/63ce7986ea424774168209218d4562cbda5906d1) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Flags: rename Flags type to CountryCode, export countryCodes list and isCountryCode type predicate fn

## 0.20.1

### Patch Changes

- [#443](https://github.com/ngrok/mantle/pull/443) [`46087c5`](https://github.com/ngrok/mantle/commit/46087c5e763c2c0d034f5d9d1e1b48191dfe1ccd) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Flag: add border radius and inset transparent black border

- [#441](https://github.com/ngrok/mantle/pull/441) [`2867bdf`](https://github.com/ngrok/mantle/commit/2867bdfb23df6d35da1e50bd9ad95b65c70cc3e3) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Prep for react 19: swap react-19-deprecated ElementRef type for ComponentRef type

## 0.20.0

### Minor Changes

- [#439](https://github.com/ngrok/mantle/pull/439) [`1523118`](https://github.com/ngrok/mantle/commit/15231189ac7f5818fd963d4dc4162c5ca1cfebba) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Add Flag component

## 0.19.17

### Patch Changes

- [#435](https://github.com/ngrok/mantle/pull/435) [`0aac02a`](https://github.com/ngrok/mantle/commit/0aac02a732b0c32c21c2183282a1c9fd0b7e5dc5) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - AlertDialog: actually export AlertDialogClose

## 0.19.16

### Patch Changes

- [#433](https://github.com/ngrok/mantle/pull/433) [`4744706`](https://github.com/ngrok/mantle/commit/474470667d728a02615fb68b9fc5612635c96882) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - AlertDialog: export AlertDialogClose

## 0.19.15

### Patch Changes

- [#431](https://github.com/ngrok/mantle/pull/431) [`7358307`](https://github.com/ngrok/mantle/commit/7358307706b78eb459803632df08547e588b5cca) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - DropdownMenuRadioItem: only take up space for the checkmark when an item is checked

## 0.19.14

### Patch Changes

- [#430](https://github.com/ngrok/mantle/pull/430) [`ec4e2e4`](https://github.com/ngrok/mantle/commit/ec4e2e4867e7eecfd8571abc4092e83ad1e3c2fe) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - button: fix underline on group-hover bug of <Button appearance="link"> bug

- [#427](https://github.com/ngrok/mantle/pull/427) [`7b9ef0b`](https://github.com/ngrok/mantle/commit/7b9ef0b44b0f16ff36bd2c9dcfc2d3a74915f1f7) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update dependencies

- [#425](https://github.com/ngrok/mantle/pull/425) [`0dad7df`](https://github.com/ngrok/mantle/commit/0dad7df13a14b59be0c53605bc3fec471ead73e1) Thanks [@dependabot](https://github.com/apps/dependabot)! - update dependencies

## 0.19.13

### Patch Changes

- [#422](https://github.com/ngrok/mantle/pull/422) [`e87acd6`](https://github.com/ngrok/mantle/commit/e87acd639bf7c5ad0826b0014733491400daa71f) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - types: export parseBooleanish

## 0.19.12

### Patch Changes

- [#419](https://github.com/ngrok/mantle/pull/419) [`d78b2ce`](https://github.com/ngrok/mantle/commit/d78b2ceb6bea4beca93358d7732117d7e97fb1bb) Thanks [@melanieseltzer](https://github.com/melanieseltzer)! - Make the `className` arg on `anchorClassNames` optional

## 0.19.11

### Patch Changes

- [#417](https://github.com/ngrok/mantle/pull/417) [`298b175`](https://github.com/ngrok/mantle/commit/298b1753231f89c8102d469d5d79b6492364a9d8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: adjust styles, add defensive css (for docs)

## 0.19.10

### Patch Changes

- [#415](https://github.com/ngrok/mantle/pull/415) [`4275988`](https://github.com/ngrok/mantle/commit/427598893d974cdbd27fea55bfe322ab437d7a48) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - mantle.css: improve matching for css vars on root

## 0.19.9

### Patch Changes

- [#413](https://github.com/ngrok/mantle/pull/413) [`d42bb6f`](https://github.com/ngrok/mantle/commit/d42bb6f7843060a84a363e5162b7d1cbedd59946) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - SelectItem: improve styling to fix hover bg color on selected items in docs use case

## 0.19.8

### Patch Changes

- [#411](https://github.com/ngrok/mantle/pull/411) [`88727bd`](https://github.com/ngrok/mantle/commit/88727bd71171ef05ca83dbd43bad1b2449464c2e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - CodeBlock: add CodeBlockIcon component and fix some styling

## 0.19.7

### Patch Changes

- [#408](https://github.com/ngrok/mantle/pull/408) [`0868adb`](https://github.com/ngrok/mantle/commit/0868adbcf65936e0377236d353610e063a6279f7) Thanks [@melanieseltzer](https://github.com/melanieseltzer)! - Revamp the readme and contributing guide

- [#410](https://github.com/ngrok/mantle/pull/410) [`de54a95`](https://github.com/ngrok/mantle/commit/de54a953fcaf64344c652c5cc573515197e68555) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - add fade-in keyframes to tailwind preset

## 0.19.6

### Patch Changes

- [`1d83e1d`](https://github.com/ngrok/mantle/commit/1d83e1df14d7848a7eb14de13699aac7d846dcc8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Slack post will work this time for real i promise u 🦐

## 0.19.5

### Patch Changes

- [`595e6c1`](https://github.com/ngrok/mantle/commit/595e6c1dc9758a68602492e270452891d3482f60) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Fixing the post to slack webhook on mantle release

## 0.19.4

### Patch Changes

- [`cf2d8c2`](https://github.com/ngrok/mantle/commit/cf2d8c25e1f3525165e0510ae51dc9162a6439c8) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Debugging changesets release

## 0.19.3

### Patch Changes

- [#399](https://github.com/ngrok/mantle/pull/399) [`cbeec74`](https://github.com/ngrok/mantle/commit/cbeec7482e7b19fba9202d80e842a6785018728e) Thanks [@cody-dot-js](https://github.com/cody-dot-js)! - Update patch dependencies of radix component packages https://github.com/ngrok/mantle/pull/396
  Improve code quality (suggestions from trialing biomejs) https://github.com/ngrok/mantle/pull/398

  For historical release notes prior to `v0.19.3`, please consult https://github.com/ngrok/mantle/releases
