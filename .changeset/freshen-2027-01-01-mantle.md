---
"@ngrok/mantle": patch
---

Update `@tanstack/react-table` from 9.3.1 to 9.3.8 and Shiki from 4.6.1 to 4.8.3. `@ngrok/mantle/data-table` re-exports TanStack Table, so its filter functions change: `greaterThanOrEqualTo`, `lessThan`, `between`, and `betweenInclusive` now treat `30` and `"30"` as equal, as `greaterThan` does. The range filters (`between`, `betweenInclusive`, `inNumberRange`, and `inDateRange`) now leave the range open for a filter value that is not an array. Before, a string split into characters and a number threw.
