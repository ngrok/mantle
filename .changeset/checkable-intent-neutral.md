---
"@ngrok/mantle": patch
---

`Checkbox`, `Switch`, and `RadioGroup.Root` take an `intent` prop: `"accent"` (the default, and the look they had before) or `"neutral"`. The words match `Button`'s `intent`. Use `"neutral"` when the control sits in neutral chrome, such as a bulk-action bar or a selectable table row. It paints the checked state with the filled-neutral fill of a filled neutral `Button`, in the light and dark themes. The prop adds no JavaScript:

- `Checkbox`: the checked and indeterminate box.
- `Switch`: the track while the switch is on. The thumb turns dark on the light dark-theme track, so it stays visible.
- `RadioGroup.Root`: the default `RadioGroup.Indicator` circle of each checked radio. The checked tint of `RadioGroup.ListItem` and `RadioGroup.Card` does not change.

A `validation` color still wins over either tone. Each control stamps the value as `data-intent`: on the `<input>` for `Checkbox`, on the `<button role="switch">` for `Switch`, and on the `role="radiogroup"` element for `RadioGroup.Root`. To make a checked `Checkbox` neutral, replace a `checked:bg-*!` class override with `intent="neutral"`. See https://mantle.ngrok.com/components/forms/checkbox#intent, https://mantle.ngrok.com/components/forms/switch#intent, and https://mantle.ngrok.com/components/forms/radio-group#intent.
