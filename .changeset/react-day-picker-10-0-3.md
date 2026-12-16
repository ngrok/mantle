---
"@ngrok/mantle": patch
---

Bump `react-day-picker` from 10.0.2 to 10.0.3. In a `Calendar` with `broadcastCalendar`, End and Home now move focus to the ends of the focused week. Before, they jumped to the first or last week of the month. One case is still open upstream: with `fixedWeeks` too, End does not move focus from a day in the extra last row.
