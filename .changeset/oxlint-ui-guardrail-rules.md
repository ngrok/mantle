---
"@ngrok/oxlint-plugin": patch
---

Add three rules that steer UI code to the mantle part. Each message names the part, its import path, and its docs page.

- `ngrok/mantle-no-hand-rolled-disclosure` reports a hand-written `aria-expanded`. A toggle built that way usually has no `aria-controls`, unmounts closed content so find-in-page misses it, and snaps open. Use `Accordion` or `Details`. An element that opens a popup, through `aria-haspopup` or `role="combobox"`, passes.
- `ngrok/mantle-prefer-part` reports a raw `<hr>`, `<details>`, `<summary>`, or `<kbd>`. Use `Separator` (with `semantic` for a real boundary), `Details`, `Summary`, or `Kbd`.
- `ngrok/mantle-require-control-label` reports a mantle text field or `Select.Trigger` that nothing names. A placeholder is not a name. Wrap the control in `Field.Control` inside `Field.Item` with a `Field.Label`, or set `aria-label`. Text inside a `Select.Trigger` is its value, not its name.

The rules are off until your config turns them on.
