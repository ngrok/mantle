---
"@ngrok/mantle": patch
---

`SearchInput` draws its own clear button in each browser. It has the muted look of the `PasswordInput` toggle and shows only while the field has text. A click on it or Escape clears the field, fires `onChange` with `""`, and keeps focus in the field. Escape now clears in Safari too. `mantle.css` hides the browser's own clear button on every `input[type="search"]`. `SearchInput` is now a client component.
