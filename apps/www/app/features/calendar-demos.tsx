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
