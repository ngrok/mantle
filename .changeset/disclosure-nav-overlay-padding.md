---
"@ngrok/mantle": patch
---

A padding class on `DisclosureNav.Content`, such as `py-4`, now applies in the mobile overlay too. Before, the overlay forced the panel's padding to `py-0 ps-3 pe-0`, and a consumer's padding showed only at `lg` and up. The default padding does not change.
