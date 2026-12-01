"use client";

import { CaretLeftIcon } from "@phosphor-icons/react/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/CaretRight";
import { cx } from "../../utils/cx/cx.js";
import { iconButtonVariants } from "../button/icon-button-variants.js";
import { Icon } from "../icon/icon.js";
import * as HeadlessCalendar from "./headless-calendar-parts.js";
import type {
	DayProps,
	GridProps,
	HeaderProps,
	MonthButtonProps,
	RootProps,
	TitleProps,
} from "./headless-calendar.js";

/**
 * The outermost part of a calendar. It owns the selection, the shown months,
 * and the focused day. `mode="single"` selects one day, `mode="multiple"` any
 * number of days, and `mode="range"` a span of days.
 *
 * **Server rendering.** If you omit `today`, the calendar reads the clock on
 * the server and again in the browser. If the two clocks or time zones
 * disagree on the date, the `today` cell lands on different days and React
 * reports a hydration mismatch. Under SSR, pass `today` and `defaultMonth` (or
 * `month`) from one request-scoped date.
 *
 * | Data Attribute | Value                                   | Description          |
 * | -------------- | --------------------------------------- | -------------------- |
 * | `data-slot`    | `"calendar"`                            | On the root element. |
 * | `data-mode`    | `"single"` \| `"multiple"` \| `"range"` | The `mode` prop.     |
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendarroot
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
const Root = ({ className, ...props }: RootProps) => (
	<HeadlessCalendar.Root className={cx("isolate w-fit", className)} {...props} />
);

/**
 * The row above the grid: the previous month button, the title, and the next
 * month button, spread to the edges.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendarheader
 *
 * @example
 * ```tsx
 * <Calendar.Header>
 *   <Calendar.Prev />
 *   <Calendar.Title />
 *   <Calendar.Next />
 * </Calendar.Header>
 * ```
 */
const Header = ({ className, ...props }: HeaderProps) => (
	<HeadlessCalendar.Header
		className={cx("flex h-7 items-center justify-between", className)}
		{...props}
	/>
);

/**
 * The shown month and year, such as `May 2024`.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendartitle
 *
 * @example
 * ```tsx
 * <Calendar.Title />
 * ```
 */
const Title = ({ className, ...props }: TitleProps) => (
	<HeadlessCalendar.Title className={cx("text-sm font-medium", className)} {...props} />
);

const monthButtonClassName = cx(
	iconButtonVariants({ appearance: "ghost", intent: "neutral", size: "sm" }),
	"aria-disabled:cursor-default aria-disabled:opacity-50",
);

/**
 * The ghost icon button that shows the previous month, with a left caret.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendarprev
 *
 * @example
 * ```tsx
 * <Calendar.Prev />
 * ```
 */
const Prev = ({ children, className, ...props }: MonthButtonProps) => (
	<HeadlessCalendar.Prev className={cx(monthButtonClassName, className)} {...props}>
		{children ?? <Icon svg={<CaretLeftIcon />} className="size-4 rtl:-scale-x-100" />}
	</HeadlessCalendar.Prev>
);

/**
 * The ghost icon button that shows the next month, with a right caret.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendarnext
 *
 * @example
 * ```tsx
 * <Calendar.Next />
 * ```
 */
const Next = ({ children, className, ...props }: MonthButtonProps) => (
	<HeadlessCalendar.Next className={cx(monthButtonClassName, className)} {...props}>
		{children ?? <Icon svg={<CaretRightIcon />} className="size-4 rtl:-scale-x-100" />}
	</HeadlessCalendar.Next>
);

/**
 * The month grid, with a weekday header row and a 28 pixel cell for each day.
 * The keyboard of the WAI-ARIA date picker grid moves focus between the days.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendargrid
 *
 * @example
 * ```tsx
 * <Calendar.Grid />
 * ```
 */
const Grid = ({ children, className, ...props }: GridProps) => (
	<HeadlessCalendar.Grid
		className={cx(
			"mt-3 border-separate border-spacing-x-0 border-spacing-y-1",
			"[&_th]:w-7 [&_th]:text-[0.8rem] [&_th]:font-normal [&_th]:text-body",
			"[&_td]:size-7 [&_td]:p-0",
			className,
		)}
		{...props}
	>
		{children ?? ((date) => <Day date={date} />)}
	</HeadlessCalendar.Grid>
);

/**
 * The button of one day, with the selected, range, today, disabled, and
 * outside looks.
 *
 * @see https://mantle.ngrok.com/components/preview/calendar#calendarday
 *
 * @example
 * ```tsx
 * <Calendar.Grid>{(date) => <Calendar.Day date={date} />}</Calendar.Grid>
 * ```
 */
const Day = ({ className, ...props }: DayProps) => (
	<HeadlessCalendar.Day
		className={cx(
			"size-7 cursor-pointer rounded-md text-center text-sm",
			"not-data-selected:not-data-range-middle:not-aria-disabled:hover:bg-filled-accent/15",
			"aria-[current=date]:font-medium aria-[current=date]:not-data-selected:not-data-range-middle:bg-filled-accent/10 aria-[current=date]:not-data-selected:text-accent-600",
			"data-selected:not-data-range-middle:bg-filled-accent data-selected:not-data-range-middle:text-on-filled",
			"data-range-middle:rounded-none data-range-middle:bg-filled-accent/15 data-range-middle:text-strong data-range-middle:hover:bg-filled-accent/25",
			"data-range-start:not-data-range-end:rounded-e-none data-range-end:not-data-range-start:rounded-s-none",
			"aria-disabled:cursor-default aria-disabled:text-muted aria-disabled:opacity-50",
			"data-outside:text-muted data-outside:opacity-50",
			className,
		)}
		{...props}
	/>
);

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
