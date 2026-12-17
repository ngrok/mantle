---
"@ngrok/mantle": patch
---

`OtpInput` slots now shrink to fit their container. Each slot stays 40px square when the code fits, and in a narrow container it shrinks down to 24px wide and 32px tall. Eight slots in two groups, with one separator, now fit a `Card` on a 320px screen with no class on the parts. See [Width](https://mantle.ngrok.com/components/forms/otp-input#width).

- Remove the classes that made the slots fit, such as `w-auto flex-1` on `OtpInput.Slot`, `flex-1` on `OtpInput.Group`, and `w-full` in `containerClassName`. They still work, but the slots then grow to fill the row, and each slot is as tall as it is wide. Add `h-10` to keep them 40px tall.
- The box of `OtpInput.Root` has `max-width: 100%` and `min-width: 0`, and `OtpInput.Group` has `min-width: 0`, so a parent that sizes the code to its content, such as a centered flex column or a grid, no longer makes it overflow. In a grid, an element between the grid and `OtpInput.Root`, such as a `<form>`, needs `min-w-0` too.
