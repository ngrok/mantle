---
"@ngrok/mantle": minor
---

`Input` and `InputCapture` now take only `type="text"`, `"email"`, `"url"`, and `"tel"`, and `InputType` is that union. Two new parts in `@ngrok/mantle/input` own the types that change how a field behaves:

- `SearchInput`: a native `<input type="search">` with a leading magnifying glass icon. The browser's clear button clears the value, as Escape does in Chromium and Firefox, and `onChange` reports the empty value. It sets `autoComplete="off"` and `passwordManagerIgnoreProps`. Children render after the `<input>`, such as a `FocusShortcut.Hint`. It is server code, with no JavaScript of its own. The chrome carries `data-slot="search-input input"`. See https://mantle.ngrok.com/components/forms/search-input.
- `NumberInput`: a native `<input type="number">` whose `value` and `defaultValue` are a `number`, or `null` for an empty field. `onValueChange` gets the parsed value, or `null` when the field becomes empty or holds text that is not a number yet. The native `onChange` still fires. The chrome carries `data-slot="number-input input"`. See https://mantle.ngrok.com/components/forms/number-input.

To migrate, replace `<Input type="search">` with `<SearchInput>`, `<Input type="number">` with `<NumberInput>`, and `<Input type="password">` with `<PasswordInput>`. Move each number field from a string to `number | null` with `onValueChange`. A codemod renames the search and number fields it can prove safe. Password fields and the number values need a review by hand. See https://mantle.ngrok.com/migrations/input-type-parts-migration.
