import {
	DisabledDaysCalendarExample,
	HeadlessCalendarExample,
	HiddenDaysCalendarExample,
	LocaleCalendarExample,
	MonthBoundsCalendarExample,
	MultipleCalendarExample,
	MultipleMonthsCalendarExample,
	OutsideDaysCalendarExample,
	PopoverCalendarExample,
	RangeCalendarExample,
	ServerRenderedCalendarExample,
	RightToLeftCalendarExample,
	SingleCalendarExample,
	TimeZoneCalendarExample,
} from "~/features/calendar-demos";
import { PreviewCanvas } from "~/components/preview-canvas";

/** The first example on the Calendar docs page. */
export function OverviewExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<SingleCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Popover" example on the Calendar docs page. */
export function PopoverExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<PopoverCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Range" example on the Calendar docs page. */
export function RangeExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<RangeCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Disabled days" example on the Calendar docs page. */
export function DisabledDaysExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<DisabledDaysCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Server rendering" example on the Calendar docs page. */
export function ServerRenderingExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<ServerRenderedCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Headless" example on the Calendar docs page. */
export function HeadlessExample() {
	return (
		<PreviewCanvas className="min-h-120">
			<HeadlessCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Multiple" example on the Calendar docs page. */
export function MultipleExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<MultipleCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Multiple months" example on the Calendar docs page. */
export function MultipleMonthsExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<MultipleMonthsCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Outside days" example on the Calendar docs page. */
export function OutsideDaysExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<OutsideDaysCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Hidden days" example on the Calendar docs page. */
export function HiddenDaysExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<HiddenDaysCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Month bounds" example on the Calendar docs page. */
export function MonthBoundsExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<MonthBoundsCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Locale" example on the Calendar docs page. */
export function LocaleExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<LocaleCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Right to left" example on the Calendar docs page. */
export function RightToLeftExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<RightToLeftCalendarExample />
		</PreviewCanvas>
	);
}

/** The "Time zone" example on the Calendar docs page. */
export function TimeZoneExample() {
	return (
		<PreviewCanvas className="min-h-160">
			<TimeZoneCalendarExample />
		</PreviewCanvas>
	);
}
