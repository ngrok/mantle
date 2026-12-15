---
"@ngrok/mantle": patch
---

The clear button of a search field now shows a pointer cursor in Chromium and Safari. Before, the browser drew it with the arrow cursor, unlike every other button. `mantle.css` sets the cursor for each `input[type="search"]`, so a field that you build without mantle's parts gets it too. Remove your own `::-webkit-search-cancel-button` cursor rule.
