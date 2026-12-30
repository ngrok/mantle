---
"@ngrok/mantle": patch
---

`markdownMath`: parse unclosed `\[` and `\(` delimiters, and `$$` or `\[` blocks with text after the closer, in linear time. A 224 KB answer of such lines took 9 s to parse and now takes 31 ms. A display formula no longer holds a delimiter of its own kind, such as `$$` in a `$$` block, which TeX does not allow.
