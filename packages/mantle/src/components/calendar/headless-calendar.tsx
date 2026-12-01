"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, useContext } from "react";
import invariant from "tiny-invariant";
import {
	formatWeekdayName,
	getFormatter,
	isSameMonth,
	toISODate,
} from "../../behaviors/calendar-dates.js";
import { composeHandlers, disabledItemGuard } from "../../behaviors/compose-handlers.js";
import { useCalendar } from "../../behaviors/use-calendar.js";
import type { CalendarBehavior, UseCalendarOptions } from "../../behaviors/use-calendar.js";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

const CalendarContext = createContext<CalendarBehavior | null>(null);

/** The first day of the month that the nearest `Grid` shows, which each `Day` compares against. */
const GridMonthContext = createContext<Date | null>(null);

/**
 * Reads the state of the nearest `Calendar.Root` or `HeadlessCalendar.Root`.
 * Throws when the part renders outside both.
 */
function useCalendarBehavior(part: string): CalendarBehavior {
	const context = useContext(CalendarContext);
	invariant(
		context != null,
		`HeadlessCalendar.${part} must be rendered inside HeadlessCalendar.Root or Calendar.Root.`,
	);
	return context;
}

const monthTitle = { month: "long", year: "numeric" } as const;
const dayLabel = { weekday: "long", month: "long", day: "numeric", year: "numeric" } as const;

/**
 * The word for today in `locale`, with a capital first letter, such as
 * `Today` or `Heute`.
 */
const todayWord = (locale: string): string => {
	const word = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "day");
	return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
};

type RootProps = Omit<ComponentProps<"div">, "defaultValue" | "onChange"> &
	WithAsChild &
	WithDataSlot &
	UseCalendarOptions;

/**
 * The unstyled outermost part of a calendar. It owns the selection, the shown
 * months, and the focused day, and renders a `<div>` with no class.
 *
 * `mode="single"` selects one day, `mode="multiple"` any number of days, and
 * `mode="range"` a span of days. A `value` prop, even `undefined`, makes the
 * parent own the selection. Set `dir="rtl"` to swap the left and right arrow keys.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value                                   | Description          |
 * | -------------- | --------------------------------------- | -------------------- |
 * | `data-slot`    | `"calendar"`                            | On the root element. |
 * | `data-mode`    | `"single"` \| `"multiple"` \| `"range"` | The `mode` prop.     |
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Root mode="single" defaultValue={new Date(2024, 4, 15)}>
 *   <HeadlessCalendar.Header className="flex justify-between">
 *     <HeadlessCalendar.Prev>‹</HeadlessCalendar.Prev>
 *     <HeadlessCalendar.Title />
 *     <HeadlessCalendar.Next>›</HeadlessCalendar.Next>
 *   </HeadlessCalendar.Header>
 *   <HeadlessCalendar.Grid />
 * </HeadlessCalendar.Root>
 * ```
 */
/** The parts that carry `aria-disabled` and still take focus. */
const calendarItems =
	':is([data-slot~="calendar-day"], [data-slot~="calendar-prev"], [data-slot~="calendar-next"])';

const Root = (props: RootProps) => {
	const {
		asChild = false,
		children,
		"data-slot": dataSlot,
		mode,
		// Why the `_` names: the options stay whole in `props` for the hook,
		// which keeps the union of `mode` and `value` narrowed.
		value: _value,
		defaultValue: _defaultValue,
		onValueChange: _onValueChange,
		required: _required,
		min: _min,
		max: _max,
		month: _month,
		defaultMonth: _defaultMonth,
		onMonthChange: _onMonthChange,
		numberOfMonths: _numberOfMonths,
		startMonth: _startMonth,
		endMonth: _endMonth,
		today: _today,
		weekStartsOn: _weekStartsOn,
		isDateDisabled: _isDateDisabled,
		isDateHidden: _isDateHidden,
		locale: _locale,
		timeZone: _timeZone,
		...domProps
	} = props;
	const calendar = useCalendar(props);
	const Component = asChild ? Slot : "div";
	return (
		<CalendarContext.Provider value={calendar}>
			<Component
				data-slot={joinDataSlot(dataSlot, "calendar")}
				data-mode={mode}
				// Why: the labels are in `locale`, so assistive technology reads them in its language.
				lang={calendar.locale}
				{...domProps}
				// Why: a disabled day or a month button at a bound keeps its focus, so a
				// click must not reach a consumer handler or an `asChild` link.
				{...disabledItemGuard(domProps, calendarItems)}
			>
				{children}
			</Component>
		</CalendarContext.Provider>
	);
};

type HeaderProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The unstyled row above the grid that holds the month title and the month
 * buttons. A layout part with no behavior.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Header className="flex justify-between">
 *   <HeadlessCalendar.Prev>‹</HeadlessCalendar.Prev>
 *   <HeadlessCalendar.Title />
 *   <HeadlessCalendar.Next>›</HeadlessCalendar.Next>
 * </HeadlessCalendar.Header>
 * ```
 */
const Header = ({ asChild = false, "data-slot": dataSlot, ...props }: HeaderProps) => {
	const Component = asChild ? Slot : "div";
	return <Component data-slot={joinDataSlot(dataSlot, "calendar-header")} {...props} />;
};

type TitleProps = ComponentProps<"div"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Which shown month to name, counted from the first.
		 * @default 0
		 */
		offset?: number;
	};

/**
 * The shown month and year, such as `May 2024`, in the root's `locale`. A
 * polite live region, so a screen reader reads the new month after a month
 * button or a page key. Children replace the text.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Title className="font-medium" />
 * ```
 */
const Title = ({
	asChild = false,
	children,
	"data-slot": dataSlot,
	offset = 0,
	...props
}: TitleProps) => {
	const calendar = useCalendarBehavior("Title");
	if (!calendar.isMonthShown(offset)) {
		return null;
	}
	const Component = asChild ? Slot : "div";
	return (
		<Component data-slot={joinDataSlot(dataSlot, "calendar-title")} aria-live="polite" {...props}>
			{children ?? getFormatter(calendar.locale, monthTitle).format(calendar.monthAt(offset))}
		</Component>
	);
};

type MonthButtonProps = Omit<ComponentProps<"button">, "type"> & WithAsChild & WithDataSlot;

/**
 * A button that shows the month before or after the shown months. At a
 * `startMonth` or `endMonth` bound it is `aria-disabled` and does nothing.
 */
const MonthButton = ({
	asChild = false,
	className,
	"data-slot": dataSlot,
	label,
	offset,
	onClick,
	direction,
	...props
}: MonthButtonProps & { label: string; offset: -1 | 1; direction: "Prev" | "Next" }) => {
	const calendar = useCalendarBehavior(direction);
	const enabled = direction === "Prev" ? calendar.canGoPrevious : calendar.canGoNext;
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type="button"
			aria-label={label}
			aria-disabled={enabled ? undefined : true}
			data-slot={joinDataSlot(dataSlot, `calendar-${direction.toLowerCase()}`)}
			className={cx("outline-hidden focus-visible:focus-ring", className)}
			{...props}
			onClick={composeHandlers(onClick, () => {
				if (enabled) {
					calendar.goToMonth(calendar.monthAt(offset));
				}
			})}
		/>
	);
};

/**
 * The button that shows the previous month. Its accessible name defaults to
 * `Previous month`; pass `aria-label` to change it.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Prev>‹</HeadlessCalendar.Prev>
 * ```
 */
const Prev = (props: MonthButtonProps) => (
	<MonthButton label="Previous month" {...props} offset={-1} direction="Prev" />
);

/**
 * The button that shows the next month. Its accessible name defaults to
 * `Next month`; pass `aria-label` to change it.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Next>›</HeadlessCalendar.Next>
 * ```
 */
const Next = (props: MonthButtonProps) => (
	<MonthButton label="Next month" {...props} offset={1} direction="Next" />
);

type GridProps = Omit<ComponentProps<"table">, "children"> &
	WithDataSlot & {
		/**
		 * Renders the content of each shown day cell. Defaults to `HeadlessCalendar.Day`.
		 * `date` is the shown day at local midnight, as for `isDateDisabled`.
		 */
		children?: (date: Date) => ReactNode;
		/**
		 * Which shown month the grid draws, counted from the first. With
		 * `numberOfMonths={2}` on the root, render a grid with `offset={0}` and one with `offset={1}`.
		 * @default 0
		 */
		offset?: number;
		/**
		 * Whether the first and last weeks show the days of the next and previous
		 * months. When `false`, those cells are empty.
		 * @default false
		 */
		showOutsideDays?: boolean;
	};

/**
 * The month grid: a `role="grid"` table with a weekday header row and one row
 * for each week. It owns the keyboard of the WAI-ARIA date picker grid:
 *
 * - the arrow keys move one day or one week, with left and right swapped under `dir="rtl"`
 * - Home and End move to the ends of the week
 * - Page Up and Page Down move one month, and with Shift one year
 * - Shift with a left or right arrow moves one month, and with an up or down arrow one year
 *
 * A move past the shown months shows the next month. Only one day is a Tab
 * stop, and the keys skip hidden days. Each cell of a shown day carries `aria-selected`.
 *
 * Why no `asChild`: the grid renders its own rows and cells, so a swapped
 * element would have to rebuild them.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Grid>
 *   {(date) => <HeadlessCalendar.Day date={date} className="size-8" />}
 * </HeadlessCalendar.Grid>
 * ```
 */
const Grid = ({
	children,
	"data-slot": dataSlot,
	offset = 0,
	onKeyDown,
	showOutsideDays = false,
	...props
}: GridProps) => {
	const calendar = useCalendarBehavior("Grid");
	if (!calendar.isMonthShown(offset)) {
		return null;
	}
	const month = calendar.monthAt(offset);
	const weeks = calendar.weeksAt(offset);
	const longWeekday = getFormatter(calendar.locale, { weekday: "long" });
	const renderDay = children ?? ((date: Date) => <Day date={date} />);
	return (
		<GridMonthContext.Provider value={month}>
			<table
				// oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- Why: the WAI-ARIA date picker pattern makes the month table a grid.
				role="grid"
				aria-label={getFormatter(calendar.locale, monthTitle).format(month)}
				aria-multiselectable={calendar.mode === "single" ? undefined : true}
				data-slot={joinDataSlot(dataSlot, "calendar-grid")}
				{...props}
				onKeyDown={composeHandlers(onKeyDown, calendar.onGridKeyDown)}
			>
				<thead>
					<tr>
						{weeks[0]?.map((date) => (
							<th
								key={date.getDay()}
								scope="col"
								abbr={longWeekday.format(date)}
								data-slot="calendar-weekday"
							>
								{formatWeekdayName(date, calendar.locale)}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{weeks.map((week) => (
						<tr key={toISODate(week[0] ?? month)} data-slot="calendar-week">
							{week.map((date) => {
								const outside = !isSameMonth(date, month);
								const shown = (showOutsideDays || !outside) && !calendar.isHidden(date);
								const state = shown ? calendar.getDayState(date, { outside }) : undefined;
								return (
									<td
										key={toISODate(date)}
										aria-selected={state == null ? undefined : state.selected}
										data-slot="calendar-cell"
									>
										{shown && renderDay(date)}
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
		</GridMonthContext.Provider>
	);
};

type DayProps = Omit<ComponentProps<"button">, "type"> &
	WithAsChild &
	WithDataSlot & {
		/** The day the button selects. */
		date: Date;
	};

/**
 * The button of one day. A press selects the day. Its accessible name is the
 * full date in the root's `locale`, with the word for today in front on
 * today and `, selected` after it on a selected day. A disabled day keeps
 * its focus and takes no press. Children replace the day number.
 *
 * **Data attributes:**
 *
 * | Data Attribute      | Value                    | Description                                              |
 * | ------------------- | ------------------------ | -------------------------------------------------------- |
 * | `data-slot`         | `"calendar-day"`         | On the button.                                           |
 * | `data-date`         | `"YYYY-MM-DD"`           | The calendar date of the day.                            |
 * | `data-selected`     | present when selected    | A selected day, or a day of the selected range.          |
 * | `data-range-start`  | present on the first day | The first day of a complete selected range.              |
 * | `data-range-end`    | present on the last day  | The last day of a complete selected range.               |
 * | `data-range-middle` | present inside the range | A day strictly inside a complete range.                  |
 * | `data-outside`      | present outside          | A day of the next or previous month (`showOutsideDays`). |
 *
 * Today carries `aria-current="date"` and a disabled day `aria-disabled="true"`.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#headlesscalendar
 *
 * @example
 * ```tsx
 * <HeadlessCalendar.Grid>
 *   {(date) => <HeadlessCalendar.Day date={date} className="data-selected:bg-black" />}
 * </HeadlessCalendar.Grid>
 * ```
 */
const Day = ({
	asChild = false,
	children,
	className,
	"data-slot": dataSlot,
	date,
	onClick,
	onFocus,
	...props
}: DayProps) => {
	const calendar = useCalendarBehavior("Day");
	const gridMonth = useContext(GridMonthContext);
	const outside = gridMonth != null && !isSameMonth(date, gridMonth);
	const state = calendar.getDayState(date, { outside });
	const dateText = getFormatter(calendar.locale, dayLabel).format(date);
	// Why the suffix: a reader names the focused button, not its cell, so the
	// selection must be in the name, as react-day-picker writes it.
	const label = state.selected ? `${dateText}, selected` : dateText;
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type="button"
			tabIndex={state.focusable ? 0 : -1}
			aria-label={state.today ? `${todayWord(calendar.locale)}, ${label}` : label}
			aria-current={state.today ? "date" : undefined}
			aria-disabled={state.disabled || undefined}
			data-slot={joinDataSlot(dataSlot, "calendar-day")}
			data-date={toISODate(date)}
			data-selected={state.selected ? "" : undefined}
			data-range-start={state.rangeStart ? "" : undefined}
			data-range-end={state.rangeEnd ? "" : undefined}
			data-range-middle={state.rangeMiddle ? "" : undefined}
			data-outside={outside ? "" : undefined}
			className={cx("outline-hidden focus-visible:focus-ring", className)}
			{...props}
			onClick={composeHandlers(onClick, () => calendar.select(date))}
			onFocus={composeHandlers(onFocus, () => {
				if (!outside) {
					calendar.focusDay(date);
				}
			})}
		>
			{children ?? getFormatter(calendar.locale, { day: "numeric" }).format(date)}
		</Component>
	);
};

export {
	//,
	Day,
	Grid,
	Header,
	Next,
	Prev,
	Root,
	Title,
};

export type {
	//,
	DayProps,
	GridProps,
	HeaderProps,
	MonthButtonProps,
	RootProps,
	TitleProps,
};
