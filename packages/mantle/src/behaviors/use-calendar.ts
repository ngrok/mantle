"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import {
	addDays,
	addMonths,
	getMonthWeeks,
	isInRange,
	isSameDay,
	isSameMonth,
	nextRange,
	startOfMonth,
	toISODate,
} from "./calendar-dates.js";
import type { DateRange, Weekday } from "./calendar-dates.js";

/**
 * What the calendar selects. A `value` key in the options, even `undefined`,
 * makes the parent own the selection.
 */
type CalendarSelection =
	| {
			/** One day. */
			mode: "single";
			/** The selected day. `undefined` selects nothing. */
			value?: Date | undefined;
			/** The selected day on first render, for an uncontrolled calendar. */
			defaultValue?: Date;
			/** Called with the day that the user selects. */
			onValueChange?: (value: Date) => void;
	  }
	| {
			/** A span of days, picked as two ends. */
			mode: "range";
			/** The selected range. `undefined` selects nothing. */
			value?: DateRange | undefined;
			/** The selected range on first render, for an uncontrolled calendar. */
			defaultValue?: DateRange;
			/** Called with the range after each press on a day. */
			onValueChange?: (value: DateRange) => void;
	  };

type UseCalendarOptions = CalendarSelection & {
	/** The shown month. Pass it with `onMonthChange` to control the month. */
	month?: Date;
	/** The shown month on first render. Defaults to the month of the selection, else of `today`. */
	defaultMonth?: Date;
	/** Called with the first day of the month that the user goes to. */
	onMonthChange?: (month: Date) => void;
	/**
	 * The day to mark as today. When omitted, the calendar reads the clock once
	 * on mount. Under SSR, pass one request-scoped date so the server and the
	 * browser mark the same day.
	 */
	today?: Date;
	/**
	 * The first day of each week row: `0` is Sunday.
	 * @default 0
	 */
	weekStartsOn?: Weekday;
	/** Whether the user can select `date`. A disabled day still takes focus, so the arrow keys never skip it. */
	isDateDisabled?: (date: Date) => boolean;
	/**
	 * The BCP 47 locale of the month, weekday, and day labels. A fixed default
	 * keeps the server and the browser markup the same.
	 * @default "en-US"
	 */
	locale?: string;
};

/** The state of one day in the shown month, which a day part renders. */
type CalendarDayState = {
	/** Whether the day is the selected day, or one end of the selected range. */
	selected: boolean;
	/** Whether the day is the first day of a complete selected range. */
	rangeStart: boolean;
	/** Whether the day is the last day of a complete selected range. */
	rangeEnd: boolean;
	/** Whether the day falls strictly inside a complete selected range. */
	rangeMiddle: boolean;
	today: boolean;
	disabled: boolean;
	/** Whether the day is the one Tab stop of the grid. */
	focusable: boolean;
};

/** The keys that move focus in the grid, and the day each one goes to. */
const keyMoves: Record<
	string,
	(args: { date: Date; shiftKey: boolean; weekStartsOn: Weekday }) => Date
> = {
	ArrowLeft: ({ date }) => addDays(date, -1),
	ArrowRight: ({ date }) => addDays(date, 1),
	ArrowUp: ({ date }) => addDays(date, -7),
	ArrowDown: ({ date }) => addDays(date, 7),
	Home: ({ date, weekStartsOn }) => addDays(date, -((date.getDay() - weekStartsOn + 7) % 7)),
	End: ({ date, weekStartsOn }) => addDays(date, 6 - ((date.getDay() - weekStartsOn + 7) % 7)),
	PageUp: ({ date, shiftKey }) => addMonths(date, shiftKey ? -12 : -1),
	PageDown: ({ date, shiftKey }) => addMonths(date, shiftKey ? 12 : 1),
};

/**
 * The state and keyboard of a month grid date picker, on `Date` and `Intl`
 * only. It owns the selection, the shown month, and the one focusable day,
 * and returns what the parts read. It has no effects: a key press moves DOM
 * focus in the same event, after a synchronous render.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
 *
 * @example
 * ```tsx
 * const calendar = useCalendar({ mode: "single", defaultValue: new Date(2024, 4, 15) });
 * <table role="grid" onKeyDown={calendar.onGridKeyDown}>…</table>
 * ```
 */
function useCalendar(options: UseCalendarOptions) {
	const { weekStartsOn = 0, locale = "en-US", isDateDisabled } = options;
	const [clock] = useState(() => new Date());
	const today = options.today ?? clock;

	const controlled = "value" in options;
	const [uncontrolledValue, setUncontrolledValue] = useState(options.defaultValue);
	const value = controlled ? options.value : uncontrolledValue;
	const selectedDay = value instanceof Date ? value : value?.from;

	const [uncontrolledMonth, setUncontrolledMonth] = useState(() =>
		startOfMonth(options.defaultMonth ?? selectedDay ?? today),
	);
	const month = options.month == null ? uncontrolledMonth : startOfMonth(options.month);
	const setMonth = (next: Date) => {
		const first = startOfMonth(next);
		if (isSameMonth(first, month)) {
			return;
		}
		setUncontrolledMonth(first);
		options.onMonthChange?.(first);
	};

	const [focused, setFocused] = useState<Date | undefined>(undefined);
	// Why derived: the Tab stop follows the shown month with no state to sync.
	// The last focused day wins, then the selection, then today, then the first day.
	const focusDate =
		[focused, selectedDay, today].find((date) => date != null && isSameMonth(date, month)) ?? month;

	const select = (date: Date) => {
		if (isDateDisabled?.(date) === true) {
			return;
		}
		setFocused(date);
		if (options.mode === "single") {
			if (!controlled) {
				setUncontrolledValue(date);
			}
			options.onValueChange?.(date);
			return;
		}
		const next = nextRange(value instanceof Date ? undefined : value, date);
		if (!controlled) {
			setUncontrolledValue(next);
		}
		options.onValueChange?.(next);
	};

	const getDayState = (date: Date): CalendarDayState => {
		const range = value instanceof Date ? undefined : value;
		const complete = range?.from != null && range.to != null;
		const rangeStart = complete && isSameDay(date, range.from);
		const rangeEnd = complete && isSameDay(date, range.to);
		return {
			selected:
				value instanceof Date ? isSameDay(date, value) : isSameDay(date, range?.from) || rangeEnd,
			rangeStart,
			rangeEnd,
			rangeMiddle: complete && !rangeStart && !rangeEnd && isInRange(date, range),
			today: isSameDay(date, today),
			disabled: isDateDisabled?.(date) === true,
			focusable: isSameDay(date, focusDate),
		};
	};

	const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		const move = keyMoves[event.key];
		const current = event.target instanceof HTMLElement ? event.target.dataset.date : undefined;
		if (move == null || current == null || event.altKey || event.ctrlKey || event.metaKey) {
			return;
		}
		event.preventDefault();
		const next = move({ date: focusDate, shiftKey: event.shiftKey, weekStartsOn });
		const grid = event.currentTarget;
		// Why flushSync: the next day may sit in a month that is not rendered yet,
		// and focus moves in this event, not in an effect after the commit.
		flushSync(() => {
			setFocused(next);
			setMonth(next);
		});
		grid.querySelector<HTMLElement>(`[data-date="${toISODate(next)}"]`)?.focus();
	};

	return {
		mode: options.mode,
		locale,
		month,
		weekStartsOn,
		weeks: getMonthWeeks({ month, weekStartsOn }),
		/** Shows `month`. A controlled month only calls `onMonthChange`. */
		goToMonth: setMonth,
		select,
		getDayState,
		onGridKeyDown,
	};
}

/** What `useCalendar` returns, which the calendar parts read from context. */
type CalendarBehavior = ReturnType<typeof useCalendar>;

export {
	//,
	useCalendar,
};

export type {
	//,
	CalendarBehavior,
	CalendarDayState,
	CalendarSelection,
	UseCalendarOptions,
};
