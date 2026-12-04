---
"@ngrok/mantle": patch
---

Fix `Label` in a React Server Component. `Label` set its own `onMouseDown`, so a server page that rendered `<Label>` failed with "Event handlers cannot be passed to Client Component props". The double-click selection guard now lives in a small client module, and `Label` passes it to the `<label>` by reference. `Label` stays server code. The API, the DOM, and the guard do not change.
