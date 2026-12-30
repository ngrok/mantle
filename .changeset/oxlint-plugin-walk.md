---
"@ngrok/oxlint-plugin": patch
---

`mantle-no-important-override`, `mantle-prefer-icon-button`, and `mantle-require-control-label` no longer read or walk the tokens of a file, and the import rules read the names a file declares once. Measured with `oxlint --threads 1` over the 1,628 files of the mantle repo: the two import rules went from 10.0 s to 1.8 s, and `mantle-require-control-label` from 2.8 s to 1.4 s. `tailwind-no-empty-class` now reads a stylesheet with a long data URL in linear time: a 50 KB data URL took 2.4 s and now takes under 1 ms.
