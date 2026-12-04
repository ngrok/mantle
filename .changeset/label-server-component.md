---
"@ngrok/mantle": patch
---

Fix `Label` in a React Server Component. `Label` set its own `onMouseDown`, so a server page that rendered `<Label>` failed with "Event handlers cannot be passed to Client Component props". The double-click selection guard now lives in a small client module, and `Label` passes it to the `<label>` by reference. With a consumer `onMouseDown`, a small client leaf composes the two, so a server page can also pass a handler from a `"use client"` file. `Label` stays server code. The API, the DOM, and the guard do not change.
