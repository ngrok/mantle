---
"@ngrok/mantle": patch
---

`Markdown` shows text that arrives in a burst a word at a time. Some models send a whole answer at the end of a turn, and it rendered as one block. Text that arrives faster than a steady pace now shows at a minimum of 400 characters a second, faster for a larger backlog, so a 1,600-character answer that arrives at once shows in about 1.5 s. The answer keeps its caret, `data-streaming`, and `aria-busy` after `streaming` turns `false`, until all of its text shows, at most 2 s later, and `onStreamEnd` fires then. An answer that mounts while `streaming` reveals from the start, so a whole answer in the first chunk also shows a word at a time. Text that streams word by word, text that the server rendered, a `truncated` answer, text in a hidden tab, and text for a reader who prefers reduced motion show as before. No props change.
