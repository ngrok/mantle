---
"@ngrok/mantle": patch
---

`OtpInput` now cleans each insertion the way it cleaned a transformed paste: typing, paste, drop, autofill, an IME commit, and a phone keyboard suggestion. It drops spaces, dashes, and characters that `pattern` rejects, then fills the slots from the active slot. Before, a keyboard suggestion of `BCDF-GHJK` filled eight slots with `BCDF-GHJ`. See [Pasted and suggested codes](https://mantle.ngrok.com/components/forms/otp-input#pasted-and-suggested-codes).

- A paste with characters that `pattern` rejects keeps the allowed characters. Before, the input ignored the whole paste. A `pattern` for the whole code, such as `^[0-9]{6}$`, still accepts the code.
- A typed space or dash changes nothing.
- After hydration, the `<input>` has no `maxlength` attribute, because the browser cut an insertion to it before the separators dropped out. `OtpInput.Root` still limits the value to `maxLength`, and the server markup keeps the attribute for a page with no JavaScript.
