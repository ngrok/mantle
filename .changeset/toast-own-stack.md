---
"@ngrok/mantle": patch
---

`Toast`: mantle now draws the toast stack itself, and no longer depends on `sonner`. `makeToast`, `Toaster`, and the `Toast` parts keep their API and behavior: the stack, auto-dismiss that pauses on hover, focus, a press, and a hidden page, swipe to dismiss, `Toast.Action`, the `alt+T` hotkey, the polite live region, reduced motion, and all six positions.

- The lazy chunk that loads before the first toast drops from 9.1 KB to 3.6 KB gzip. The eager code grows by 0.3 KB.
- In Chromium at 4× CPU throttle, each toast after the first takes about 21 ms to paint, down from about 41 ms, and 21 toasts use 32% less heap.
- New: `dismissToast(id?)` closes one toast, or every toast when you omit the ID. A test setup that imported `sonner` to call `toast.dismiss()` after each test must call `dismissToast()` instead.
- The toast list is now `[data-slot="toaster"]`. A test or stylesheet that matched `[data-sonner-toaster]` or `[data-sonner-toast]` must match the new slot.
- `Toaster` accepts `dir="auto"`. With `"auto"` or no `dir`, the toasts follow the direction of the page.
- An app that bundles more than one copy of mantle must update every copy together. A `makeToast` from an older copy goes to `sonner`, and this `Toaster` does not show it.
- `useSwipeToDismiss`: a gesture that travels as far across the direction as along it no longer starts a drag. Before, only a gesture that traveled further across stopped it.
