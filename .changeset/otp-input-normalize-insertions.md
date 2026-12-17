---
"@ngrok/mantle": patch
---

`OtpInput` now cleans each insertion the way it cleaned a transformed paste: typing, paste, drop, autofill, an IME commit, and a phone keyboard suggestion. It drops spaces, dashes, and each character that `pattern` rejects, then fills the slots from the active slot. Before, a keyboard suggestion of `BCDF-GHJK` filled eight slots with `BCDF-GHJ`.

- A paste with characters that `pattern` rejects keeps the allowed characters. Before, the input ignored the whole paste.
- A typed space or dash changes nothing.
- The `<input>` no longer has a `maxlength` attribute. The browser cut an insertion to it before the separators were removed. `OtpInput.Root` still limits the value to `maxLength`.
