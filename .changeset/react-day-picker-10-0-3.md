---
"@ngrok/mantle": patch
---

Bump `react-day-picker` from 10.0.2 to 10.0.3. In a `Calendar` with `broadcastCalendar`, End and Home now move focus to the ends of the focused week. Before, they could move focus to another week. One case stays open upstream: with `broadcastCalendar`, `fixedWeeks`, and hidden outside days, End on a day in the extra last row does not move focus, and the next arrow key can jump to the wrong day.
