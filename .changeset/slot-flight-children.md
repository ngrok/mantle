---
"@ngrok/mantle": patch
---

Fix a crash when a server component passes a child to a client `asChild` part, such as `<Popover.Trigger asChild><Button /></Popover.Trigger>` in a server page. React Flight can send that child as a lazy node, when it streams in its own row (as an async component does), or in a one-item array, when it has a key. `Slot` threw `React.Children.only expected to receive a single React element child`. It now unwraps both and merges onto the element.
