---
"@ngrok/mantle": patch
---

A forwarded `type: undefined` no longer drops the default `type="button"` from a part's button. Before, a caller that spread its own props into `Accordion.Trigger` without a `type` removed the attribute, so the trigger became a submit button and a click on it inside a `<form>` submitted the form. The same fix applies to `CodeBlock.TabTrigger`, `Dialog.Trigger`, `Dialog.Close`, `DisclosureNav.Trigger`, `DisclosureNav.ListTrigger`, `DropdownMenu.Trigger`, `List.Item`, `Popover.Trigger`, `Popover.Close`, `Select.Trigger`, `Switch`, `Tabs.Trigger`, `HeadlessTabs.Trigger`, and `Tooltip.Trigger`, and to the parts built on them. An explicit `type`, such as `type="submit"`, still wins where the part accepts one.
