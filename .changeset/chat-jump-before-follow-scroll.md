---
"@ngrok/mantle": patch
---

Fix a `ChatOutline.Item` jump that `Chat.Viewport` undid. A press in the same frame as a follow scroll, such as a streamed chunk, now stays at the message. Before, the late scroll event of the follow started the follow again, and the next content change scrolled the view back to the end.
