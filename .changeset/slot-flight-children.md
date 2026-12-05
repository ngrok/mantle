---
"@ngrok/mantle": patch
---

Fix a crash when a server component passes a child to a client `asChild` part, such as `<Popover.Trigger asChild><Button /></Popover.Trigger>` in a server page. React Flight can send that child as a lazy node (when it streams in its own row, as an async component does), in a one-item array, or in a keyed fragment (when it has a key). `Slot`, `Tabs.Trigger`, `Chip`, `FocusShortcut.Field`, `TruncatedText`, and `RadioGroup.InputSandbox` threw `React.Children.only expected to receive a single React element child`. They now unwrap the child, and parts that add their own content, such as `Select.Trigger`, add it inside the resolved element. `Breadcrumb.Page` and `Breadcrumb.Separator` with `asChild` now set their required ARIA (`aria-current="page"`, and `role="presentation"` with `aria-hidden="true"`) on such a child too. Under another `asChild` part, such as `Sidebar.ItemButton`, this holds for a keyed child.
