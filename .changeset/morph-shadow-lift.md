---
"@ngrok/mantle": patch
---

Stop the `AppLayout` side panel home morph from flashing a shadow. The moving card wore the floating panel's large shadow from the first frame to the last, but the page and a docked panel have a small one. In a light theme, the large shadow appeared at once and went at once, so the card seemed to jump as it landed. The shadow now fades from the shadow of the home the card leaves up to the large one, and back down to the shadow of the home it lands in, on the morph's 200ms clock. A floating panel keeps its large shadow at its end. Reduced motion is still a cut.
