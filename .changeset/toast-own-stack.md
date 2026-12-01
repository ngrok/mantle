---
"@ngrok/mantle": patch
---

`Toast`: mantle now draws the toast stack itself, and no longer depends on `sonner`. `makeToast`, `Toaster`, and the `Toast` parts keep their API and behavior: the stack, auto-dismiss that pauses on hover, focus, a press, and a hidden page, swipe to dismiss, `Toast.Action`, the `alt+T` hotkey, the polite live region, reduced motion, and all six positions.

- The lazy chunk that loads before the first toast drops from 9.1 KB to 3.3 KB gzip. The eager code grows by 0.2 KB.
- In Chromium at 4× CPU throttle, each toast after the first takes about 18 ms to paint, down from about 40 ms, and 21 toasts use 33% less heap.
- New: `dismissToast(id?)` closes one toast, or every toast when you omit the ID. A test setup that imported `sonner` to call `toast.dismiss()` after each test must call `dismissToast()` instead.
- The toast list is now `[data-slot="toaster"]`. A test or stylesheet that matched `[data-sonner-toaster]` or `[data-sonner-toast]` must match the new slot.
- `Toaster` accepts `dir="auto"`. With `"auto"` or no `dir`, the toasts follow the `dir` of `<html>`.
