---
"@ngrok/mantle": patch
---

`Chat.Viewport`: streamed text that only grows no longer forces a layout on each commit. A child that grows reaches the follow after layout, through the resize observer. Measured in Chromium over 1,000 streamed commits, four for each frame: a commit went from 1.20 ms to 0.78 ms, and the layout reads in the mutation callback from about 3 per commit to 0. After a wheel, a key, a press, or a scroll up, the next commit follows at once, as before.
