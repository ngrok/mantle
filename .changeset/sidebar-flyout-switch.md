---
"@ngrok/mantle": patch
---

When a hover moves from one `Sidebar.Disclosure` icon to another on the collapsed rail, the old flyout now closes in the same render that opens the new one. Before, both groups could show as open for one frame.
