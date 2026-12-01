import { Calendar as OtherCalendar } from "other-calendar";
import { Calendar } from "@ngrok/mantle/calendar";
import { Calendar as MantleCalendar } from "@ngrok/mantle/calendar";
import { useState } from "react";

// Migrates: single mode, with the selection props renamed.
export function Single() {
	const [date, setDate] = useState<Date | undefined>(undefined);
	return (
		<Calendar.Root mode="single" value={date} onValueChange={setDate} className="rounded-md border">
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

// Migrates: range mode across lines, with a callback.
export function Range({ onPick }: { onPick: (range: unknown) => void }) {
	return (
		<Calendar.Root
			mode="range"
			value={undefined}
			onValueChange={(next) => onPick(next)}
			weekStartsOn={1}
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

// Migrates: the aliased import.
export function Aliased() {
	return (
		<MantleCalendar.Root mode="single" defaultMonth={new Date(2024, 4, 1)}>
			<MantleCalendar.Header>
				<MantleCalendar.Prev />
				<MantleCalendar.Title />
				<MantleCalendar.Next />
			</MantleCalendar.Header>
			<MantleCalendar.Grid />
		</MantleCalendar.Root>
	);
}

// Migrates the outer element only: a `selected` prop inside a value stays.
export function NestedSelected() {
	return (
		<Calendar.Root mode="single" today={pick(<Marker selected />)}>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

// Migrates: `selected` with no `onSelect` is the initial selection.
export function Initial() {
	return (
		<Calendar.Root mode="single" defaultValue={new Date(2024, 4, 9)} aria-label="Start date">
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
		</Calendar.Root>
	);
}

// Stays: no mode, so the calendar only showed a month.
export function DisplayOnly() {
	return <Calendar defaultMonth={new Date(2024, 4, 1)} />;
}

// Stays: locale was a date-fns object.
export function Localized({ de }: { de: object }) {
	return <Calendar mode="single" locale={de} />;
}

// Stays: the handler reads the extra DayPicker arguments.
export function ExtraArguments() {
	return <Calendar mode="single" onSelect={(day, triggerDate) => log(day, triggerDate)} />;
}

// Stays: a `var` in a block shadows the import in the whole function.
/* oxlint-disable no-var, block-scoped-var -- pins a function-scoped shadow */
export function renderVarShadow() {
	{
		var Calendar = OtherCalendar;
	}
	return <Calendar mode="single" />;
}
/* oxlint-enable no-var, block-scoped-var */

// Stays: onSelect with no selected kept the selection empty.
export function NotifyOnly({ notify }: { notify: (day: unknown) => void }) {
	return <Calendar mode="single" onSelect={notify} />;
}

// Stays: onSelect read its date in the zone of timeZone.
export function Zoned() {
	return <Calendar mode="single" timeZone="Asia/Tokyo" selected={undefined} onSelect={log} />;
}

// Stays: a rest parameter reads every DayPicker argument.
export function Forward() {
	return <Calendar mode="single" selected={undefined} onSelect={(...args) => log(...args)} />;
}

// Migrates: a line comment before the end of the tag.
export function Commented() {
	return (
		<Calendar.Root
			mode="single" // editable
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

// Stays: another library's calendar.
export function Other() {
	return <OtherCalendar mode="single" selected={undefined} onSelect={() => {}} />;
}

// Stays: a spread can carry any prop.
export function Spread(props: Record<string, unknown>) {
	return <Calendar mode="single" {...props} />;
}

// Stays: numberOfMonths needs one grid for each month.
export function TwoMonths() {
	return <Calendar mode="range" numberOfMonths={2} />;
}

// Stays: disabled takes a function now.
export function Disabled() {
	return <Calendar mode="single" disabled={[new Date(2024, 4, 3)]} />;
}

// Stays: a parameter shadows the import.
export function Shadowed({ Calendar }: { Calendar: (props: object) => null }) {
	return <Calendar mode="single" selected={undefined} />;
}

declare function pick(node: unknown): Date;
declare function log(...values: unknown[]): void;
declare function Marker(props: { selected?: boolean }): null;
