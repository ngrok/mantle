---
"@ngrok/mantle": minor
---

`Calendar` is now a compound component on mantle's own date picker behavior, and `@ngrok/mantle/calendar` adds `HeadlessCalendar`, the same parts with no look. `react-day-picker` and `date-fns` are no longer dependencies. The calendar entry costs about 11 KB gzip in place of 27.5 KB.

The parts keep the `DayPicker` behavior: `single`, `multiple`, and `range` modes with `required`, `min`, and `max`; a second press that clears the selection; `numberOfMonths`, `startMonth`, and `endMonth`; `isDateDisabled` and `isDateHidden`; `showOutsideDays` on `Grid`; `timeZone`; the week start and the labels of `locale`; and the swapped arrow keys under `dir="rtl"`.

To migrate, replace the single `Calendar` element with its parts, rename `selected` to `value` and `onSelect` to `onValueChange`, and change the `disabled` and `hidden` matchers to functions. A codemod does the syntactic steps. See https://mantle.ngrok.com/migrations/calendar-parts-migration.
