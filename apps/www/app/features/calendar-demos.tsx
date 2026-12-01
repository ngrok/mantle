import { IconButton } from "@ngrok/mantle/button";
import { Calendar, type DateRange, HeadlessCalendar } from "@ngrok/mantle/calendar";
import { Popover } from "@ngrok/mantle/popover";
import { CalendarIcon } from "@phosphor-icons/react/Calendar";
import { useState } from "react";

/**
 * Calendar in a popover demo.
 */
export function PopoverCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Popover.Root>
			<Popover.Trigger asChild>
				<IconButton
					type="button"
					appearance="outlined"
					intent="neutral"
					icon={<CalendarIcon />}
					label="Open calendar popover"
				/>
			</Popover.Trigger>
			<Popover.Content>
				<Calendar.Root mode="single" value={date} onValueChange={setDate}>
					<Calendar.Header>
						<Calendar.Prev />
						<Calendar.Title />
						<Calendar.Next />
					</Calendar.Header>
					<Calendar.Grid />
				</Calendar.Root>
			</Popover.Content>
		</Popover.Root>
	);
}

/**
 * Single date selection calendar demo.
 */
export function SingleCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

// Why a fixed date: the demo stands in for a loader value, so the server and
// the browser render the same grid.
const today = new Date(2024, 4, 15);

/**
 * Server-rendered calendar demo. One date seeds `today`, and the shown month follows it.
 */
export function ServerRenderedCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			today={today}
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * Range date selection calendar demo.
 */
export function RangeCalendarExample() {
	const [range, setRange] = useState<DateRange | undefined>(undefined);

	return (
		<Calendar.Root
			mode="range"
			value={range}
			onValueChange={setRange}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

const disabledDays = [new Date(2024, 4, 3), new Date(2024, 4, 13), new Date(2024, 4, 14)];

/**
 * Calendar demo with disabled days.
 */
export function DisabledDaysCalendarExample() {
	const [range, setRange] = useState<DateRange | undefined>(undefined);

	return (
		<Calendar.Root
			mode="range"
			defaultMonth={disabledDays[0]}
			value={range}
			onValueChange={setRange}
			isDateDisabled={(date) =>
				disabledDays.some((day) => day.toDateString() === date.toDateString())
			}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * Headless calendar demo: the calendar behavior in a look of its own.
 */
export function HeadlessCalendarExample() {
	return (
		<HeadlessCalendar.Root
			mode="single"
			weekStartsOn={1}
			className="bg-card border-card w-fit rounded-xl border p-4"
		>
			<HeadlessCalendar.Header className="flex items-center justify-between pb-3">
				<HeadlessCalendar.Title className="font-mono text-sm uppercase tracking-wider" />
				<div className="flex gap-1">
					<HeadlessCalendar.Prev className="hover:bg-card-hover rounded-full px-2 text-sm">
						Prev
					</HeadlessCalendar.Prev>
					<HeadlessCalendar.Next className="hover:bg-card-hover rounded-full px-2 text-sm">
						Next
					</HeadlessCalendar.Next>
				</div>
			</HeadlessCalendar.Header>
			<HeadlessCalendar.Grid className="text-muted text-xs">
				{(date) => (
					<HeadlessCalendar.Day
						date={date}
						className="text-strong hover:bg-card-hover data-selected:bg-filled-accent data-selected:text-on-filled aria-[current=date]:border-accent-600 m-0.5 size-9 rounded-full border border-transparent text-sm"
					/>
				)}
			</HeadlessCalendar.Grid>
		</HeadlessCalendar.Root>
	);
}

/**
 * Multiple date selection calendar demo, with at most five days.
 */
export function MultipleCalendarExample() {
	const [days, setDays] = useState<Date[]>([]);

	return (
		<Calendar.Root
			mode="multiple"
			max={5}
			value={days}
			onValueChange={setDays}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * Range calendar demo that shows two months side by side.
 */
export function MultipleMonthsCalendarExample() {
	const [range, setRange] = useState<DateRange | undefined>(undefined);

	return (
		<Calendar.Root
			mode="range"
			numberOfMonths={2}
			value={range}
			onValueChange={setRange}
			className="border-card flex flex-wrap gap-6 rounded-md border p-2 shadow-md"
		>
			<div>
				<Calendar.Header>
					<Calendar.Prev />
					<Calendar.Title />
					<div className="size-7" />
				</Calendar.Header>
				<Calendar.Grid />
			</div>
			<div>
				<Calendar.Header>
					<div className="size-7" />
					<Calendar.Title offset={1} />
					<Calendar.Next />
				</Calendar.Header>
				<Calendar.Grid offset={1} />
			</div>
		</Calendar.Root>
	);
}

/**
 * Calendar demo that shows the days of the next and previous months.
 */
export function OutsideDaysCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid showOutsideDays />
		</Calendar.Root>
	);
}

const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;

/**
 * Calendar demo that hides the weekends.
 */
export function HiddenDaysCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			value={date}
			onValueChange={setDate}
			isDateHidden={isWeekend}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

const firstBookableMonth = new Date(2024, 4, 1);
const lastBookableMonth = new Date(2024, 7, 1);

/**
 * Calendar demo that limits the month navigation to May through August 2024.
 */
export function MonthBoundsCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			startMonth={firstBookableMonth}
			endMonth={lastBookableMonth}
			defaultMonth={firstBookableMonth}
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * German calendar demo: German labels, and weeks that start on Monday.
 */
export function LocaleCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			locale="de-DE"
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev aria-label="Vorheriger Monat" />
				<Calendar.Title />
				<Calendar.Next aria-label="Nächster Monat" />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * Right-to-left Hebrew calendar demo.
 */
export function RightToLeftCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<Calendar.Root
			mode="single"
			dir="rtl"
			locale="he-IL"
			value={date}
			onValueChange={setDate}
			className="border-card rounded-md border p-2 shadow-md"
		>
			<Calendar.Header>
				<Calendar.Prev aria-label="החודש הקודם" />
				<Calendar.Title />
				<Calendar.Next aria-label="החודש הבא" />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

/**
 * Calendar demo in the Tokyo time zone. The selected day comes back as midnight in Tokyo.
 */
export function TimeZoneCalendarExample() {
	const [date, setDate] = useState<Date | undefined>(undefined);

	return (
		<div className="flex flex-col items-center gap-3">
			<Calendar.Root
				mode="single"
				timeZone="Asia/Tokyo"
				value={date}
				onValueChange={setDate}
				className="border-card rounded-md border p-2 shadow-md"
			>
				<Calendar.Header>
					<Calendar.Prev />
					<Calendar.Title />
					<Calendar.Next />
				</Calendar.Header>
				<Calendar.Grid />
			</Calendar.Root>
			<p className="text-muted font-mono text-sm">
				{date == null ? "No day selected" : date.toISOString()}
			</p>
		</div>
	);
}
