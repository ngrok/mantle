---
"@ngrok/mantle": patch
---

In the `DisclosureNav` mobile overlay, a switch to a panel now scrolls its trigger to the top of the list when the panel that closes is above it. Before, the list kept its scroll offset, so the closed panel lifted the trigger and the first links of the new panel above the view. A switch to a trigger above the open panel does not move the list. See https://mantle.ngrok.com/components/navigation/disclosure-nav.
