---
"@ngrok/mantle": patch
---

`Dialog`, `AlertDialog`, `Sheet`, `Drawer`, and the mobile `Sidebar.Nav` sheet: in Safari and other WebKit browsers, a dialog that plays an exit animation now closes when its exit ends. Before, WebKit could skip the rendering update that starts the exit, and the dialog then stayed open and modal, with `data-closing` set, until the next pointer or key input. The close now requests animation frames until the exit ends.
