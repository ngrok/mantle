---
"@ngrok/mantle": patch
---

`DataTable.Row` now logs a console warning in development when a row has `onClick` but holds no focusable control. A `<tr>` takes no focus, so a keyboard or screen reader cannot open such a row. The warning shows once for each page and names the fix: a `<Link>` in the primary cell, wrapped in `<SandboxedOnClick asChild allowClickEventDefault>`. Production builds drop the check.
