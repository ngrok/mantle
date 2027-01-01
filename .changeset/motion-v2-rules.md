---
"@ngrok/mantle": patch
---

Motion now follows the updated motion rules in a few more places:

- `Tooltip`: a tooltip that opens with no delay, as the next one across a toolbar or one that opens on a keyboard focus, now shows at once. The first tooltip still fades and scales in. Motion on each tooltip in a row reads as lag.
- `Button` and `IconButton`: the press feedback now eases on `ease-out-strong`, as the other parts do, and it does not animate under reduced motion.
- `AlertCenter`: the banner and the list heights now ease on `ease-out-strong`, as `Accordion` does.
- `OtpInput`: the slot highlight now changes color on the default curve.
