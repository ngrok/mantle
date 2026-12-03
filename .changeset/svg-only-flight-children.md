---
"@ngrok/mantle": patch
---

`SvgOnly`, and each part that renders an `icon` through it, such as `Button`, `IconButton`, and `Icon`, now takes an icon that React Flight sends as a lazy node. A server component sends one when the icon streams in its own row: an async icon component, or a late row in `vite dev`. Before, the render threw `SvgOnly must be passed a single SVG icon as a JSX tag.`
