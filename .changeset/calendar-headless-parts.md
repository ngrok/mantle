---
"@ngrok/mantle": minor
---

`Calendar` is now a compound component on mantle's own date picker behavior, and `@ngrok/mantle/calendar` adds `HeadlessCalendar`, the same parts with no look. `react-day-picker` and `date-fns` are no longer dependencies. The calendar entry costs 10.7 KB gzip in place of 27.5 KB.

To migrate, replace the single `Calendar` element with its parts and rename the selection props:

```tsx
// Before
<Calendar mode="single" selected={date} onSelect={setDate} />

// After
<Calendar.Root mode="single" value={date} onValueChange={setDate}>
  <Calendar.Header>
    <Calendar.Prev />
    <Calendar.Title />
    <Calendar.Next />
  </Calendar.Header>
  <Calendar.Grid />
</Calendar.Root>
```

- `selected` is `value`, and `onSelect` is `onValueChange`. `onValueChange` gets the selected day or range, not the `DayPicker` event arguments.
- `disabled` is `isDateDisabled`, a function of the date. Pass `(date) => days.some((day) => day.toDateString() === date.toDateString())` for an array of days.
- `weekStartsOn`, `month`, `defaultMonth`, `onMonthChange`, and `today` keep their names. `locale` is a BCP 47 string, such as `"de-DE"`.
- `mode="multiple"`, `numberOfMonths`, `hidden`, `showOutsideDays`, `classNames`, and the other `DayPicker` props are gone. Pass `className` to each part instead of `classNames`.
- The `CalendarProps` type is gone. `DateRange` stays, and `Weekday` is new.
