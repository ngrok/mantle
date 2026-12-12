---
"@ngrok/mantle": patch
---

In the `DisclosureNav` mobile overlay, a newly opened panel now starts at the top of the list. Before, a switch kept the list's scroll offset, so a panel that closed above the new trigger lifted the trigger and the first links of its panel above the view. A trigger that stays in view does not move the list. See https://mantle.ngrok.com/components/navigation/disclosure-nav.
