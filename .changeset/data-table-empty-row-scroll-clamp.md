---
"@ngrok/mantle": patch
---

`DataTable.EmptyRow` no longer moves the scroll position of a vertically scrolled ancestor when it measures its content again, such as after a resize or a change to the empty content. Before, each measurement could make the row shorter for a moment, and the ancestor then lowered its scroll position and kept it lowered.
