---
"@ngrok/mantle": patch
---

`markdownMath`: parse unclosed `\[`, `\(`, and `$` delimiters, and `$$` or `\[` blocks with text after the closer, in linear time, while the answer streams too. A 224 KB answer of `$$x$$y` lines took 9 s to parse with `createMarkdownParser` in Node 26 and now takes 31 ms. A backslash in math now escapes the character after it, as in the Markdown: `\\[4pt]` is a line break, not a `\[`, and `\\$` does not escape the `$`. While the answer streams, an open `\(` closes by the same rule.
