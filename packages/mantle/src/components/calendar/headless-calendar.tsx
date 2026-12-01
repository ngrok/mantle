"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, useContext } from "react";
import invariant from "tiny-invariant";
import { addMonths, getFormatter, toISODate } from "../../behaviors/calendar-dates.js";
import { composeHandlers } from "../../behaviors/compose-handlers.js";
import { useCalendar } from "../../behaviors/use-calendar.js";
import type { CalendarBehavior, UseCalendarOptions } from "../../behaviors/use-calendar.js";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

const CalendarContext = createContext<CalendarBehavior | null>(null);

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

type RootProps = Omit<ComponentProps<"div">, "defaultValue" | "onChange"> &
	WithAsChild &
	WithDataSlot &
	UseCalendarOptions;

/**
 * The unstyled outermost part of a calendar. It owns the selection, the shown
 * month, and the focused day, and renders a `<div>` with no class.
 *
 * `mode="single"` selects one day; `mode="range"` selects a span as two
 * presses. A `value` prop, even `undefined`, makes the parent own the
 * selection.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value                     | Description          |
 * | -------------- | ------------------------- | -------------------- |
 * | `data-slot`    | `"calendar"`              | On the root element. |
 * | `data-mode`    | `"single"` \| `"range"`   | The `mode` prop.     |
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
const Root = (props: RootProps) => {
	const {
		asChild = false,
		children,
		"data-slot": dataSlot,
		mode,
		// Why the `_` names: the selection stays whole in `props` for the hook,
		// which keeps the union of `mode` and `value` narrowed.
		value: _value,
		defaultValue: _defaultValue,
		onValueChange: _onValueChange,
		month: _month,
		defaultMonth: _defaultMonth,
		onMonthChange: _onMonthChange,
		today: _today,
		weekStartsOn: _weekStartsOn,
		isDateDisabled: _isDateDisabled,
		locale: _locale,
		...domProps
	} = props;
	const calendar = useCalendar(props);
	const Component = asChild ? Slot : "div";
	return (
		<CalendarContext.Provider value={calendar}>
			<Component data-slot={joinDataSlot(dataSlot, "calendar")} data-mode={mode} {...domProps}>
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

type TitleProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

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
const Title = ({ asChild = false, children, "data-slot": dataSlot, ...props }: TitleProps) => {
	const calendar = useCalendarBehavior("Title");
	const Component = asChild ? Slot : "div";
	return (
		<Component data-slot={joinDataSlot(dataSlot, "calendar-title")} aria-live="polite" {...props}>
			{children ?? getFormatter(calendar.locale, monthTitle).format(calendar.month)}
		</Component>
	);
};

type MonthButtonProps = Omit<ComponentProps<"button">, "type"> & WithAsChild & WithDataSlot;

/**
 * A button that shows the month before or after the shown month.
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
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type="button"
			aria-label={label}
			data-slot={joinDataSlot(dataSlot, `calendar-${direction.toLowerCase()}`)}
			className={cx("outline-hidden focus-visible:focus-ring", className)}
			{...props}
			onClick={composeHandlers(onClick, () =>
				calendar.goToMonth(addMonths(calendar.month, offset)),
			)}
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
	<MonthButton {...props} label="Previous month" offset={-1} direction="Prev" />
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
	<MonthButton {...props} label="Next month" offset={1} direction="Next" />
);

type GridProps = Omit<ComponentProps<"table">, "children"> &
	WithDataSlot & {
		/**
		 * Renders the content of each cell of the shown month. Defaults to
		 * `HeadlessCalendar.Day`. Days of the next and previous months render as empty cells.
		 */
		children?: (date: Date) => ReactNode;
	};

/**
 * The month grid: a `role="grid"` table with a weekday header row and one row
 * for each week. It owns the keyboard of the WAI-ARIA date picker grid:
 *
 * - the arrow keys move one day or one week
 * - Home and End move to the ends of the week
 * - Page Up and Page Down move one month, and with Shift one year
 *
 * A move past the shown month shows the next month. Only one day is a Tab stop.
 * Each cell of the shown month carries `aria-selected`.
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
const Grid = ({ children, "data-slot": dataSlot, onKeyDown, ...props }: GridProps) => {
	const calendar = useCalendarBehavior("Grid");
	const shortWeekday = getFormatter(calendar.locale, { weekday: "short" });
	const longWeekday = getFormatter(calendar.locale, { weekday: "long" });
	const renderDay = children ?? ((date: Date) => <Day date={date} />);
	return (
		<table
			// oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- Why: the WAI-ARIA date picker pattern makes the month table a grid.
			role="grid"
			aria-label={getFormatter(calendar.locale, monthTitle).format(calendar.month)}
			data-slot={joinDataSlot(dataSlot, "calendar-grid")}
			{...props}
			onKeyDown={composeHandlers(onKeyDown, calendar.onGridKeyDown)}
		>
			<thead>
				<tr>
					{calendar.weeks[0]?.map((date) => (
						<th
							key={date.getDay()}
							scope="col"
							abbr={longWeekday.format(date)}
							data-slot="calendar-weekday"
						>
							{shortWeekday.format(date)}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{calendar.weeks.map((week) => (
					<tr key={toISODate(week[0] ?? calendar.month)} data-slot="calendar-week">
						{week.map((date) => {
							const shown = date.getMonth() === calendar.month.getMonth();
							const state = shown ? calendar.getDayState(date) : undefined;
							return (
								<td
									key={date.getDate()}
									aria-selected={state == null ? undefined : state.selected || state.rangeMiddle}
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
	);
};

type DayProps = Omit<ComponentProps<"button">, "type"> &
	WithAsChild &
	WithDataSlot & {
		/** The day the button selects. It must fall in the shown month. */
		date: Date;
	};

/**
 * The button of one day. A press selects the day. Its accessible name is the
 * full date, with a `Today, ` prefix on today. A disabled day keeps its focus
 * and takes no press. Children replace the day number.
 *
 * **Data attributes:**
 *
 * | Data Attribute       | Value                    | Description                                   |
 * | -------------------- | ------------------------ | --------------------------------------------- |
 * | `data-slot`          | `"calendar-day"`         | On the button.                                |
 * | `data-date`          | `"YYYY-MM-DD"`           | The local date of the day.                    |
 * | `data-selected`      | present when selected    | The selected day, or an end of the range.     |
 * | `data-range-start`   | present on the first day | The first day of the selected range.          |
 * | `data-range-end`     | present on the last day  | The last day of a complete selected range.    |
 * | `data-range-middle`  | present inside the range | A day strictly inside a complete range.       |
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
	...props
}: DayProps) => {
	const calendar = useCalendarBehavior("Day");
	const state = calendar.getDayState(date);
	const label = getFormatter(calendar.locale, dayLabel).format(date);
	const Component = asChild ? Slot : "button";
	return (
		<Component
			type="button"
			tabIndex={state.focusable ? 0 : -1}
			aria-label={state.today ? `Today, ${label}` : label}
			aria-current={state.today ? "date" : undefined}
			aria-disabled={state.disabled || undefined}
			data-slot={joinDataSlot(dataSlot, "calendar-day")}
			data-date={toISODate(date)}
			data-selected={state.selected ? "" : undefined}
			data-range-start={state.rangeStart ? "" : undefined}
			data-range-end={state.rangeEnd ? "" : undefined}
			data-range-middle={state.rangeMiddle ? "" : undefined}
			className={cx("outline-hidden focus-visible:focus-ring", className)}
			{...props}
			onClick={composeHandlers(onClick, () => calendar.select(date))}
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
