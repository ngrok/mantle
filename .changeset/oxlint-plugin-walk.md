---
"@ngrok/oxlint-plugin": patch
---

`mantle-no-important-override`, `mantle-prefer-icon-button`, and `mantle-require-control-label` no longer walk each token of a file, and the import rules read the names a file declares once. Over the 1,628 files of the mantle repo, the two import rules went from 10.0 s to 2.9 s, and `mantle-require-control-label` from 2.8 s to 2.1 s. `tailwind-no-empty-class` now reads a stylesheet with a long data URL in linear time: a 50 KB data URL took 2.4 s and now takes under 1 ms.
