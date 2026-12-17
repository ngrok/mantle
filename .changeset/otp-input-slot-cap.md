---
"@ngrok/mantle": minor
---

`OtpInput.Root` `maxLength` now takes `1` to `8`, and `OtpInput.Slot` `index` takes `0` to `7`. Eight slots in two groups, with one separator, is the most that fits a card on a 320px screen, so a ninth slot is now a type error.

- A literal from 1 to 8, such as `maxLength={6}` or `index={3}`, compiles as before.
- A `number` no longer compiles. Slots from `[0, 1, 2, 3].map(…)` need `as const` on the array: `([0, 1, 2, 3] as const).map(…)`. A `maxLength` from a constant needs a literal type: `const CODE_LENGTH = 8`, not `const CODE_LENGTH: number = 8`.

Migration guide: https://mantle.ngrok.com/migrations/otp-input-slot-cap-migration
