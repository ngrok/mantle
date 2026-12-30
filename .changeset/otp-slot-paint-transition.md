---
"@ngrok/mantle": patch
---

`OtpInput.Slot`: transition only the colors and the shadow, not every property. A highlight move ran a transition of the slot's start border width, which laid out on each frame for 150 ms. The look is the same; the start border now shows at once.
