"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import {
	addDays,
	addMonths,
	addToRange,
	differenceInMonths,
	fromCalendarDay,
	getLocaleWeekStart,
	getMonthWeeks,
	isInRange,
	isSameDay,
	startOfMonth,
	toCalendarDay,
	toggleDay,
	toISODate,
} from "./calendar-dates.js";
import type { DateRange, Weekday } from "./calendar-dates.js";

/**
 * What the calendar selects. A `value` key in the options, even `undefined`,
 * makes the parent own the selection.
 */
type CalendarSelection = (
	| {
			/** One day. A second press on the selected day clears it, unless `required`. */
			mode: "single";
			/** The selected day. `undefined` selects nothing. */
			value?: Date | undefined;
			/** The selected day on first render, for an uncontrolled calendar. */
			defaultValue?: Date;
			/** Called with the selected day after a press, or `undefined` when the press clears it. */
			onValueChange?: (value: Date | undefined) => void;
			// Why: `Root` takes the options out of its DOM props, so each mode names every option.
			min?: never;
			max?: never;
	  }
	| {
			/** Any number of days. A press adds or removes a day. */
			mode: "multiple";
			/** The selected days. */
			value?: Date[];
			/** The selected days on first render, for an uncontrolled calendar. */
			defaultValue?: Date[];
			/** Called with the selected days after a press. */
			onValueChange?: (value: Date[]) => void;
			/** The fewest days the user can leave selected. */
			min?: number;
			/** The most days the user can select. A press past it starts a new selection. */
			max?: number;
	  }
	| {
			/** A span of days. The first press selects one day, and later presses move the ends. */
			mode: "range";
			/** The selected range. `undefined` selects nothing. */
			value?: DateRange | undefined;
			/** The selected range on first render, for an uncontrolled calendar. */
			defaultValue?: DateRange;
			/** Called with the range after a press, or `undefined` when the press clears it. */
			onValueChange?: (value: DateRange | undefined) => void;
			/** The fewest nights a range can span. A shorter range starts again. */
			min?: number;
			/** The most nights a range can span. A longer range starts again. */
			max?: number;
	  }
) & {
	/** Whether a press never clears the last selected day. */
	required?: boolean;
};

type UseCalendarOptions = CalendarSelection & {
	/** The first shown month. Pass it with `onMonthChange` to control the month. */
	month?: Date;
	/** The first shown month on first render. Defaults to the month of `today`. */
	defaultMonth?: Date;
	/** Called with the first day of the month that the user goes to. */
	onMonthChange?: (month: Date) => void;
	/**
	 * How many months the calendar shows. Render one `Grid` for each, with its `offset`.
	 * @default 1
	 */
	numberOfMonths?: number;
	/** The first month the user can go to. */
	startMonth?: Date;
	/** The last month the user can go to. */
	endMonth?: Date;
	/**
	 * The day to mark as today. When omitted, the calendar reads the clock once
	 * on mount. Under SSR, pass one request-scoped date so the server and the
	 * browser mark the same day.
	 */
	today?: Date;
	/** The first day of each week row: `0` is Sunday. Defaults to the first day of the week in `locale`. */
	weekStartsOn?: Weekday;
	/**
	 * Whether the user can select `date`. A disabled day still takes focus, so
	 * the arrow keys never skip it. `date` is the shown day at local midnight,
	 * so `getDay()` and `getDate()` read that day for any `timeZone`.
	 */
	isDateDisabled?: (date: Date) => boolean;
	/**
	 * Whether `date` is left out of the grid. The arrow keys skip a hidden day.
	 * `date` is the shown day at local midnight, as for `isDateDisabled`.
	 */
	isDateHidden?: (date: Date) => boolean;
	/**
	 * The BCP 47 locale of the labels and the week start. A fixed default keeps
	 * the server and the browser markup the same.
	 * @default "en-US"
	 */
	locale?: string;
	/**
	 * The IANA time zone of the calendar days, such as `"America/New_York"`.
	 * The calendar reads each date in this zone, and returns midnight in it.
	 * When omitted, the calendar uses the local time zone.
	 */
	timeZone?: string;
};

/** The state of one day, which a day part renders. */
type CalendarDayState = {
	/** Whether the day is selected: the selected day, one of the selected days, or a day of the range. */
	selected: boolean;
	/** Whether the day is the first day of a complete selected range. */
	rangeStart: boolean;
	/** Whether the day is the last day of a complete selected range. */
	rangeEnd: boolean;
	/** Whether the day falls strictly inside a complete selected range. */
	rangeMiddle: boolean;
	today: boolean;
	disabled: boolean;
	/** Whether the day is the one Tab stop of the calendar. */
	focusable: boolean;
};

type Selected = Date | Date[] | DateRange | undefined;

/** How a key moves focus from a day: by days, by months, or to the ends of the week. */
const moveFor = ({
	key,
	shiftKey,
	rtl,
	weekStartsOn,
}: {
	key: string;
	shiftKey: boolean;
	rtl: boolean;
	weekStartsOn: Weekday;
}): ((date: Date) => Date) | undefined => {
	const weekIndex = (date: Date) => (date.getDay() - weekStartsOn + 7) % 7;
	switch (key) {
		// Why Shift: like react-day-picker, Shift with a left or right arrow
		// moves one month, and with an up or down arrow one year.
		case "ArrowLeft":
			return (date) => (shiftKey ? addMonths : addDays)(date, rtl ? 1 : -1);
		case "ArrowRight":
			return (date) => (shiftKey ? addMonths : addDays)(date, rtl ? -1 : 1);
		case "ArrowUp":
			return (date) => (shiftKey ? addMonths(date, -12) : addDays(date, -7));
		case "ArrowDown":
			return (date) => (shiftKey ? addMonths(date, 12) : addDays(date, 7));
		case "Home":
			return (date) => addDays(date, -weekIndex(date));
		case "End":
			return (date) => addDays(date, 6 - weekIndex(date));
		case "PageUp":
			return (date) => addMonths(date, shiftKey ? -12 : -1);
		case "PageDown":
			return (date) => addMonths(date, shiftKey ? 12 : 1);
		default:
			return undefined;
	}
};

/**
 * The state and keyboard of a month grid date picker, on `Date` and `Intl`
 * only. It owns the selection, the shown months, and the one focusable day,
 * and returns what the parts read. It has no effects: a key press moves DOM
 * focus in the same event, after a synchronous render.
 *
 * Inside the hook, each date is a calendar day: a local midnight. The hook
 * moves dates into that form in `timeZone` as they come in, and back out as
 * they leave through a callback.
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
	const { locale = "en-US", timeZone, numberOfMonths = 1, isDateDisabled, isDateHidden } = options;
	const weekStartsOn = options.weekStartsOn ?? getLocaleWeekStart(locale);
	const inZone = (date: Date) => toCalendarDay(date, timeZone);
	const outZone = (day: Date) => fromCalendarDay(day, timeZone);

	// Why the instant, not the day: a later `timeZone` must read the clock in that zone.
	const [clock] = useState(() => new Date());
	const today = inZone(options.today ?? clock);

	const controlled = "value" in options;
	const [uncontrolledValue, setUncontrolledValue] = useState<Selected>(options.defaultValue);
	const raw: Selected = controlled ? options.value : uncontrolledValue;
	// Why by mode: an uncontrolled selection outlives a change of `mode`, and
	// a value of another shape selects nothing.
	const selected = ((): Selected => {
		if (raw == null) {
			return undefined;
		}
		if (raw instanceof Date) {
			return options.mode === "single" ? inZone(raw) : undefined;
		}
		if (Array.isArray(raw)) {
			return options.mode === "multiple" ? raw.map(inZone) : undefined;
		}
		if (options.mode !== "range") {
			return undefined;
		}
		return {
			from: raw.from == null ? undefined : inZone(raw.from),
			to: raw.to == null ? undefined : inZone(raw.to),
		};
	})();
	const range =
		selected == null || selected instanceof Date || Array.isArray(selected) ? undefined : selected;

	const startBound =
		options.startMonth == null ? undefined : startOfMonth(inZone(options.startMonth));
	const endBound = options.endMonth == null ? undefined : startOfMonth(inZone(options.endMonth));
	// Why this order: like react-day-picker, the start bound wins when the bounds hold fewer months than show.
	const clampMonth = (date: Date) => {
		const first = startOfMonth(date);
		const beforeEnd =
			endBound != null && differenceInMonths(endBound, first) < numberOfMonths - 1
				? addMonths(endBound, 1 - numberOfMonths)
				: first;
		return startBound != null && beforeEnd < startBound ? startBound : beforeEnd;
	};

	const [uncontrolledMonth, setUncontrolledMonth] = useState(() =>
		clampMonth(options.defaultMonth == null ? today : inZone(options.defaultMonth)),
	);
	// Why clamp at render: a controlled month, or bounds that change later, can put a grid past a bound.
	const month = clampMonth(options.month == null ? uncontrolledMonth : inZone(options.month));
	const goToMonth = (date: Date) => {
		const first = clampMonth(date);
		if (isSameDay(first, month)) {
			return;
		}
		setUncontrolledMonth(first);
		options.onMonthChange?.(outZone(first));
	};
	const canGoPrevious = startBound == null || month > startBound;
	const canGoNext = endBound == null || differenceInMonths(endBound, month) >= numberOfMonths;

	const isVisible = (date: Date) => {
		const offset = differenceInMonths(date, month);
		return offset >= 0 && offset < numberOfMonths;
	};
	// Why the calendar day, not midnight in `timeZone`: its local getters read the shown day.
	const lastDay = endBound == null ? undefined : addDays(addMonths(endBound, 1), -1);
	// Why the bounds: like react-day-picker, a day before `startMonth` or after `endMonth` is hidden.
	const isHidden = (date: Date) =>
		(startBound != null && date < startBound) ||
		(lastDay != null && date > lastDay) ||
		isDateHidden?.(date) === true;
	const isDisabled = (date: Date) => isDateDisabled?.(date) === true;

	const [focused, setFocused] = useState<Date | undefined>(undefined);
	// Why derived: the Tab stop follows the shown months with no state to sync.
	// The last focused day wins, then a selected day, then today, then the first shown day.
	const focusDate = (() => {
		const selectedDays = Array.isArray(selected)
			? selected
			: [selected instanceof Date ? selected : range?.from];
		// Why a search: the start of a range can be hidden or before the shown months.
		let rangeStart: Date | undefined;
		if (range != null) {
			for (let day = month; rangeStart == null && isVisible(day); day = addDays(day, 1)) {
				rangeStart = isInRange(day, range) && !isHidden(day) ? day : undefined;
			}
		}
		const candidate = [focused, ...selectedDays, rangeStart, today].find(
			(date) => date != null && isVisible(date) && !isHidden(date),
		);
		if (candidate != null) {
			return candidate;
		}
		for (let day = month; isVisible(day); day = addDays(day, 1)) {
			if (!isHidden(day)) {
				return day;
			}
		}
		return month;
	})();

	const select = (date: Date) => {
		if (isDisabled(date)) {
			return;
		}
		setFocused(date);
		const { required = false } = options;
		switch (options.mode) {
			case "single": {
				const current = selected instanceof Date ? selected : undefined;
				const next = !required && isSameDay(current, date) ? undefined : date;
				const value = next == null ? undefined : outZone(next);
				if (!controlled) {
					setUncontrolledValue(value);
				}
				options.onValueChange?.(value);
				return;
			}
			case "multiple": {
				const next = toggleDay({
					date,
					days: Array.isArray(selected) ? selected : [],
					min: options.min,
					max: options.max,
					required,
				});
				if (next == null) {
					return;
				}
				const value = next.map(outZone);
				if (!controlled) {
					setUncontrolledValue(value);
				}
				options.onValueChange?.(value);
				return;
			}
			case "range": {
				const next = addToRange({ date, range, min: options.min, max: options.max, required });
				const value =
					next == null
						? undefined
						: {
								from: next.from == null ? undefined : outZone(next.from),
								to: next.to == null ? undefined : outZone(next.to),
							};
				if (!controlled) {
					setUncontrolledValue(value);
				}
				options.onValueChange?.(value);
				return;
			}
		}
	};

	const getDayState = (
		date: Date,
		{ outside = false }: { outside?: boolean } = {},
	): CalendarDayState => {
		const complete = range?.from != null && range.to != null;
		const rangeStart = complete && isSameDay(date, range.from);
		const rangeEnd = complete && isSameDay(date, range.to);
		const isSelected = (() => {
			if (selected instanceof Date) {
				return isSameDay(date, selected);
			}
			if (Array.isArray(selected)) {
				return selected.some((day) => isSameDay(day, date));
			}
			return isInRange(date, range);
		})();
		return {
			selected: isSelected,
			rangeStart,
			rangeEnd,
			rangeMiddle: complete && !rangeStart && !rangeEnd && isSelected,
			today: isSameDay(date, today),
			disabled: isDisabled(date),
			focusable: !outside && isSameDay(date, focusDate),
		};
	};

	/** `date`, moved inside `startMonth` and `endMonth`. */
	const clamp = (date: Date) => {
		if (startBound != null && date < startBound) {
			return startBound;
		}
		return lastDay != null && date > lastDay ? lastDay : date;
	};

	const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		const grid = event.currentTarget;
		// Why the slot: a custom control in a cell can carry its own `data-date`.
		const target =
			event.target instanceof HTMLElement && event.target.matches('[data-slot~="calendar-day"]')
				? event.target.dataset.date
				: undefined;
		// Why the target's date: a press on a disabled or outside day focuses it
		// but does not make it the Tab stop, and the move starts where focus is.
		const [year = 0, monthIndex = 1, date = 1] = target?.split("-").map(Number) ?? [];
		const start = target == null ? focusDate : new Date(year, monthIndex - 1, date);
		const move = moveFor({
			key: event.key,
			shiftKey: event.shiftKey,
			rtl: grid.closest("[dir]")?.getAttribute("dir") === "rtl",
			weekStartsOn,
		});
		if (move == null || target == null || event.altKey || event.ctrlKey || event.metaKey) {
			return;
		}
		event.preventDefault();
		let next = clamp(move(start));
		// Why two ways past a hidden day: like react-day-picker, a key repeats
		// its move, so ArrowDown keeps its column. Home and End would land on the
		// same day again, so they step back into the row by days, and a step that
		// a bound stops turns around.
		const intoRow = event.key === "Home" || event.key === "End";
		let step = next < start !== intoRow ? -1 : 1;
		for (let attempt = 0; isHidden(next) && attempt < 365; attempt += 1) {
			if (!intoRow) {
				const repeated = clamp(move(next));
				if (isSameDay(repeated, next)) {
					return;
				}
				next = repeated;
				continue;
			}
			const stepped = clamp(addDays(next, step));
			if (isSameDay(stepped, next)) {
				step = -step;
			}
			next = isSameDay(stepped, next) ? clamp(addDays(next, step)) : stepped;
		}
		if (isHidden(next)) {
			return;
		}
		// Why before the render: a parent that keys the grid by month replaces this table.
		const root = grid.closest('[data-slot~="calendar"]');
		// Why flushSync: the next day may sit in a month that is not rendered yet,
		// and focus moves in this event, not in an effect after the commit.
		flushSync(() => {
			setFocused(next);
			if (!isVisible(next)) {
				goToMonth(next < month ? next : addMonths(next, 1 - numberOfMonths));
			}
		});
		const selector = `[data-slot~="calendar-day"][data-date="${toISODate(next)}"]:not([data-outside])`;
		// Why no document search: it could focus the same date in another calendar.
		(root ?? grid).querySelector<HTMLElement>(selector)?.focus();
	};

	return {
		mode: options.mode,
		locale,
		month,
		weekStartsOn,
		canGoPrevious,
		canGoNext,
		/** Whether the month at `offset` is inside `endMonth`. A grid or title past it renders nothing. */
		isMonthShown: (offset: number) => lastDay == null || addMonths(month, offset) <= lastDay,
		/** The first day of the shown month at `offset`. */
		monthAt: (offset: number) => addMonths(month, offset),
		/** The weeks of the shown month at `offset`. */
		weeksAt: (offset: number) => getMonthWeeks({ month: addMonths(month, offset), weekStartsOn }),
		/** Shows the months from `date`, inside `startMonth` and `endMonth`. A controlled month only calls `onMonthChange`. */
		goToMonth,
		isHidden,
		/** Makes a focused shown day the Tab stop, such as a disabled day that a press focused. */
		focusDay: (date: Date) => {
			if (isVisible(date) && !isSameDay(focused, date)) {
				setFocused(date);
			}
		},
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
