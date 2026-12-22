---
"@ngrok/mantle": minor
---

`Combobox` and `MultiSelect` now filter their items as the user types. An item shows while each word of the typed text appears anywhere in its text or its new `keywords`, with no regard to case or accents. Items keep their order, and a group with no match hides. A list that reopens after a pick shows each item. Pass `filter` on the root for a custom match, or `shouldFilter={false}` to render only the items you want, such as the results of a server search. Add `Combobox.Empty`, and `MultiSelect.Empty` now shows by itself while no item shows. `Command`, `Combobox`, and `MultiSelect` share one filter.

`Select`, `Combobox`, and `MultiSelect` now put their options in the server HTML, as a native `<select>` does. The closed list renders in place with `hidden`, so search engines and the first paint see each option, and a closed picker still holds no DOM listener or observer. The open list stays in the top layer.

Add `SearchSelect`, a single select with a search input. The user types to filter the list, but only a listed item can become the value, so free text never submits. `SearchSelect.Clear` removes the pick, and `value=""` means no pick. A `Select.Item` with `value=""` now works as a "no selection" item that clears the pick.

**Breaking:** a `Combobox.Root` or `MultiSelect.Root` that filters its own items needs `shouldFilter={false}`. Run the codemod and follow the migration guide: https://mantle.ngrok.com/migrations/picker-built-in-filter-migration
