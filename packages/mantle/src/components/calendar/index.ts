/**
 * Re-exports for the Calendar component.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar
 */

import * as CalendarParts from "./calendar-parts.js";
import * as HeadlessCalendarParts from "./headless-calendar-parts.js";

/**
 * A month grid that selects a date or a range of dates, with previous and
 * next month buttons and no text entry.
 *
 * @preview The API is not stable and may change. There may also be bugs.
 * Please file an issue at https://github.com/ngrok/mantle/issues if you find any.
 *
 * @useWhen Pick one date or a range of dates from a month grid. Use `HeadlessCalendar` to keep
 * the calendar behavior under your own markup and styling.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar
 *
 * @example
 * Composition:
 * ```
 * Calendar.Root
 * ├── Calendar.Header
 * │   ├── Calendar.Prev
 * │   ├── Calendar.Title
 * │   └── Calendar.Next
 * └── Calendar.Grid
 *     └── Calendar.Day
 * ```
 *
 * @example
 * ```tsx
 * <Calendar.Root mode="single" value={date} onValueChange={setDate}>
 *   <Calendar.Header>
 *     <Calendar.Prev />
 *     <Calendar.Title />
 *     <Calendar.Next />
 *   </Calendar.Header>
 *   <Calendar.Grid />
 * </Calendar.Root>
 * ```
 */
const Calendar = CalendarParts;

/**
 * A calendar with mantle's behavior and no look of its own: the selection,
 * the month navigation, and the keyboard of the WAI-ARIA date picker grid,
 * with only the focus ring for keyboard focus. Style each part with your own classes.
 *
 * @preview The API is not stable and may change. There may also be bugs.
 * Please file an issue at https://github.com/ngrok/mantle/issues if you find any.
 *
 * @useWhen A page needs a calendar in its own visual language and must keep
 * mantle's calendar behavior.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * Composition:
 * ```
 * HeadlessCalendar.Root
 * ├── HeadlessCalendar.Header
 * │   ├── HeadlessCalendar.Prev
 * │   ├── HeadlessCalendar.Title
 * │   └── HeadlessCalendar.Next
 * └── HeadlessCalendar.Grid
 *     └── HeadlessCalendar.Day
 * ```
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Root mode="range" defaultValue={{ from: new Date(2024, 4, 3) }}>
 *   <HeadlessCalendar.Header className="flex justify-between">
 *     <HeadlessCalendar.Prev>‹</HeadlessCalendar.Prev>
 *     <HeadlessCalendar.Title />
 *     <HeadlessCalendar.Next>›</HeadlessCalendar.Next>
 *   </HeadlessCalendar.Header>
 *   <HeadlessCalendar.Grid>
 *     {(date) => <HeadlessCalendar.Day date={date} className="size-9 data-selected:bg-black" />}
 *   </HeadlessCalendar.Grid>
 * </HeadlessCalendar.Root>
 * ```
 */
const HeadlessCalendar = HeadlessCalendarParts;

export {
	//,
	Calendar,
	HeadlessCalendar,
};

export type {
	//,
	DateRange,
	Weekday,
} from "../../behaviors/calendar-dates.js";
