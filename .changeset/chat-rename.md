---
"@ngrok/mantle": minor
---

Rename `Conversation` to `Chat` and `ConversationOutline` to `ChatOutline`. The entry points move from `@ngrok/mantle/conversation` and `@ngrok/mantle/conversation-outline` to `@ngrok/mantle/chat` and `@ngrok/mantle/chat-outline`, and the old entry points are gone. The parts and their props do not change. Run the codemod in the [Chat Rename Migration](https://mantle.ngrok.com/migrations/chat-rename-migration) guide.

- Each props type changes its prefix: `ConversationRootProps` is now `ChatRootProps`, and `ConversationOutlineItemProps` is now `ChatOutlineItemProps`.
- Each `data-slot` value changes its prefix: `conversation-viewport` is now `chat-viewport`, and `conversation-outline-item` is now `chat-outline-item`.
- The default label of `ChatOutline.Trigger` is now "Chat outline".
- The docs pages move to `/components/ai/chat` and `/components/ai/chat-outline`. The old URLs redirect.
