---
"@ngrok/mantle": patch
---

`Button`: a button with no `icon` now shows its `isLoading` spinner over its hidden label, so the button keeps its width and the controls beside it stay still. The label stays the accessible name. Before, the spinner mounted beside the label and widened the button by the spinner and the gap.
