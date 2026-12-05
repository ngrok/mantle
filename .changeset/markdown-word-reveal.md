---
"@ngrok/mantle": patch
---

`Markdown` shows text that arrives in a burst a word at a time. Some models send a whole answer at the end of a turn, and it rendered as one block. Text that arrives faster than a steady pace now shows at a steady 350 characters a second, or faster so that a backlog shows within 2.5 s, and the text shows a phrase at a time, and the words of each phrase fade in together over 550 ms, as one animation for each phrase. The answer keeps `data-streaming` and `aria-busy` after `streaming` turns `false`, until all of its text shows, at most 3 s later, and `onStreamEnd` fires then. An answer that mounts while `streaming` reveals from the start, so a whole answer in the first chunk also shows a word at a time. Text that streams word by word, text that the server rendered, a `truncated` answer, text in a hidden tab, and text for a reader who prefers reduced motion show as before. No props change. The block caret at the end of a streaming answer is gone: the word fade shows where the text grows. The fade is a Web Animations API animation that the browser runs on its compositor, and a burst wakes the main thread for each phrase, not for each frame.

`Reasoning.Content` paces and fades its plain text the same way. `useReveal` from `@ngrok/mantle/markdown` paces other streamed text.
