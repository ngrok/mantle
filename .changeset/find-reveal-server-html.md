---
"@ngrok/mantle": patch
---

`Accordion.Content`, `Sidebar.DisclosureList`, `DisclosureNav.Content`, and `Tabs.Content` with `hiddenUntilFound` now share one find-in-page reveal.

- Closed content carries `hidden="until-found"` in the server HTML, so find in page and a fragment link reach it before hydration. `Accordion.Content` and `Sidebar.DisclosureList` no longer render `inert` on the server.
- A match opens the content at its full size at once, before the browser scrolls to it, so the highlight paints in view. This now also holds in Tailwind's important mode.
- A controlled root that keeps the content closed hides it again. A match before hydration opens the content when the page hydrates.
- `Tabs.Content` no longer keeps a `MutationObserver` on each panel.

In development only, React logs two warnings. A server with no DOM logs ``Invalid DOM property `HIDDEN` `` once for each process, because React 19.3 renders `hidden` only as a boolean, so these parts write `HIDDEN="until-found"`. A find before hydration makes React report one attribute mismatch. A production build logs neither, and a browser-side test logs neither.
