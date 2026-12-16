---
"@ngrok/mantle": patch
---

Update `tw-animate-css` to 1.5.0. It fixes the sign of negative zoom and spin values, makes start and end slides follow the nearest direction, and drops the default `blur(0)` from the enter and exit keyframes.

tw-animate-css 1.5 types its rotate, scale, and translate variables, so WebKit can transition them. `Dialog.Content`, `AlertDialog.Content`, `Sheet.Content`, and the `Select` list now set `transition-none` beside their `duration-*`, so WebKit transitions no property while their keyframes play. Without it, a `Command` palette, which has no motion, closed 150ms late in WebKit. A `duration-*` class that you pass still sets the length of the enter, and a `data-closing:duration-*` class sets the length of the exit. The `Select` list animates only its enter.

Your own elements get the same typed variables from `@ngrok/mantle/mantle.css`. If an element sets `duration-*` beside `animate-in` or `animate-out` and swaps its enter or exit classes with a state variant, add `transition-none` (or a `transition-[…]` list) to it. Otherwise WebKit transitions the variables, and code that waits on `getAnimations()` waits for those transitions too.
