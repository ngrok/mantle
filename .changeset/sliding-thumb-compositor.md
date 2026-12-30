---
"@ngrok/mantle": patch
---

`Tabs` and `SegmentedControl`: the indicator slides with a `translate` animation of its own, and animates its width and height only when they change. With the size in the same animation, the browser ran the slide on the main thread, where a heavy render of the new panel stalls it.
