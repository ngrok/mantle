---
"@ngrok/mantle": patch
---

Round each `DescriptionList.Item` to 7px, so the tinted first and last rows follow the 12px corner of `DescriptionList.Root`. Before, the rows kept a 4px corner after the list corner grew from 8px to 12px. See https://mantle.ngrok.com/components/data-display/description-list.
