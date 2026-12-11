---
"@ngrok/mantle": patch
---

A popup anchored inside a parent that animates, such as a dropdown menu inside an open `SplitButton` menu, now matches its trigger's final size and position when the animation ends. Before, it could keep the size from partway through the parent's scale-in, off by a fraction of a pixel.
