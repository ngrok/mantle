import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import type { DateRange } from "../../behaviors/calendar-dates.js";
import * as Calendar from "./calendar-parts.js";
import * as HeadlessCalendar from "./headless-calendar-parts.js";

const may = (day: number) => new Date(2024, 4, day);

function renderCalendar(
	props: ComponentProps<typeof Calendar.Root>,
	grid: ComponentProps<typeof Calendar.Grid> = {},
) {
	return render(
		<Calendar.Root today={may(15)} {...props}>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid {...grid} />
		</Calendar.Root>,
	);
}

const day = (name: RegExp) => screen.getByRole("button", { name });

describe("Calendar", () => {
	test("renders the shown month as a grid with one button for each day of the month", () => {
		const { container } = renderCalendar({ mode: "single", defaultMonth: may(1) });
		const grid = screen.getByRole("grid", { name: "May 2024" });
		expect(container.querySelector('[data-slot="calendar"]')).toContainElement(grid);
		// Why 31: days of April and June fill the first and last rows as empty cells.
		expect(within(grid).getAllByRole("button")).toHaveLength(31);
		expect(
			within(grid)
				.getAllByRole("columnheader")
				.map((header) => header.textContent),
		).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
	});

	test("selects a day on a press, and a second press clears it", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date | undefined) => void>();
		renderCalendar({ mode: "single", defaultMonth: may(1), onValueChange });

		await user.click(day(/May 9, 2024/));
		expect(onValueChange).toHaveBeenLastCalledWith(may(9));
		expect(day(/May 9, 2024/)).toHaveAttribute("data-selected");
		expect(day(/May 9, 2024/).closest("td")).toHaveAttribute("aria-selected", "true");

		await user.click(day(/May 9, 2024/));
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith(undefined);
		expect(day(/May 9, 2024/)).not.toHaveAttribute("data-selected");
	});

	test("a required single selection keeps the day on a second press", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", required: true, defaultValue: may(9) });

		await user.click(day(/May 9, 2024/));

		expect(day(/May 9, 2024/)).toHaveAttribute("data-selected");
	});

	test("a controlled undefined value keeps the selection empty", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", value: undefined, defaultMonth: may(1) });

		await user.click(day(/May 9, 2024/));

		expect(day(/May 9, 2024/)).not.toHaveAttribute("data-selected");
	});

	test("selects a range with two presses, earlier day first", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: DateRange | undefined) => void>();
		renderCalendar({ mode: "range", defaultMonth: may(1), onValueChange });

		await user.click(day(/May 6, 2024/));
		expect(onValueChange).toHaveBeenLastCalledWith({ from: may(6), to: may(6) });
		await user.click(day(/May 3, 2024/));

		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith({ from: may(3), to: may(6) });
		expect(day(/May 3, 2024/)).toHaveAttribute("data-range-start");
		expect(day(/May 6, 2024/)).toHaveAttribute("data-range-end");
		expect(day(/May 4, 2024/)).toHaveAttribute("data-range-middle");
		expect(day(/May 4, 2024/).closest("td")).toHaveAttribute("aria-selected", "true");
		expect(day(/May 7, 2024/).closest("td")).toHaveAttribute("aria-selected", "false");
		expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
	});

	test("multiple mode adds and removes days", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date[]) => void>();
		renderCalendar({ mode: "multiple", defaultMonth: may(1), onValueChange });

		await user.click(day(/May 2, 2024/));
		await user.click(day(/May 8, 2024/));
		await user.click(day(/May 2, 2024/));

		expect(onValueChange).toHaveBeenCalledTimes(3);
		expect(onValueChange).toHaveBeenLastCalledWith([may(8)]);
		expect(day(/May 8, 2024/)).toHaveAttribute("data-selected");
		expect(day(/May 2, 2024/)).not.toHaveAttribute("data-selected");
	});

	test("a disabled day takes focus but no press", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date | undefined) => void>();
		renderCalendar({
			mode: "single",
			defaultMonth: may(1),
			onValueChange,
			isDateDisabled: (date) => date.getDate() === 9,
		});

		await user.click(day(/May 9, 2024/));

		expect(day(/May 9, 2024/)).toHaveAttribute("aria-disabled", "true");
		expect(day(/May 9, 2024/)).toHaveFocus();
		expect(onValueChange).toHaveBeenCalledTimes(0);
	});

	test("a hidden day leaves an empty cell, and the arrow keys skip it", async () => {
		const user = userEvent.setup();
		renderCalendar({
			mode: "single",
			defaultValue: may(8),
			isDateHidden: (date) => date.getDate() === 9,
		});
		expect(screen.queryByRole("button", { name: /May 9, 2024/ })).not.toBeInTheDocument();
		day(/May 8, 2024/).focus();

		await user.keyboard("{ArrowRight}");

		expect(day(/May 10, 2024/)).toHaveFocus();
	});

	test("showOutsideDays fills the first and last weeks with days that take no Tab stop", () => {
		renderCalendar({ mode: "single", defaultMonth: may(1) }, { showOutsideDays: true });

		const outside = day(/April 28, 2024/);
		expect(outside).toHaveAttribute("data-outside");
		expect(outside).toHaveAttribute("tabindex", "-1");
		expect(within(screen.getByRole("grid")).getAllByRole("button")).toHaveLength(35);
	});

	test("the month buttons show the previous and next months", async () => {
		const user = userEvent.setup();
		const onMonthChange = vi.fn<(month: Date) => void>();
		renderCalendar({ mode: "single", defaultMonth: may(1), onMonthChange });

		await user.click(screen.getByRole("button", { name: "Next month" }));
		expect(screen.getByRole("grid", { name: "June 2024" })).toBeInTheDocument();
		expect(onMonthChange).toHaveBeenLastCalledWith(new Date(2024, 5, 1));

		await user.click(screen.getByRole("button", { name: "Previous month" }));
		await user.click(screen.getByRole("button", { name: "Previous month" }));
		expect(screen.getByRole("grid", { name: "April 2024" })).toBeInTheDocument();
	});

	test("startMonth and endMonth stop the month buttons and the keys", async () => {
		const user = userEvent.setup();
		renderCalendar({
			mode: "single",
			defaultValue: may(30),
			startMonth: may(1),
			endMonth: may(1),
		});
		const next = screen.getByRole("button", { name: "Next month" });
		expect(next).toHaveAttribute("aria-disabled", "true");
		expect(screen.getByRole("button", { name: "Previous month" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);

		await user.click(next);
		day(/May 30, 2024/).focus();
		await user.keyboard("{ArrowDown}");

		expect(screen.getByRole("grid", { name: "May 2024" })).toBeInTheDocument();
		expect(day(/May 31, 2024/)).toHaveFocus();
	});

	test("numberOfMonths shows a grid for each offset, and the keys cross between them", async () => {
		const user = userEvent.setup();
		render(
			<Calendar.Root mode="single" today={may(15)} defaultValue={may(31)} numberOfMonths={2}>
				<Calendar.Prev />
				<Calendar.Next />
				<Calendar.Grid offset={0} />
				<Calendar.Grid offset={1} />
			</Calendar.Root>,
		);
		expect(screen.getByRole("grid", { name: "May 2024" })).toBeInTheDocument();
		expect(screen.getByRole("grid", { name: "June 2024" })).toBeInTheDocument();
		day(/May 31, 2024/).focus();

		await user.keyboard("{ArrowRight}");
		expect(day(/June 1, 2024/)).toHaveFocus();
		expect(screen.getByRole("grid", { name: "May 2024" })).toBeInTheDocument();

		await user.keyboard("{PageDown}");
		expect(day(/July 1, 2024/)).toHaveFocus();
		expect(screen.getByRole("grid", { name: "June 2024" })).toBeInTheDocument();
		expect(screen.getByRole("grid", { name: "July 2024" })).toBeInTheDocument();
	});

	test("a locale sets the labels and the first day of the week", () => {
		renderCalendar({ mode: "single", locale: "de-DE" });

		const grid = screen.getByRole("grid", { name: "Mai 2024" });
		expect(within(grid).getAllByRole("columnheader")[0]).toHaveTextContent("Mo");
		expect(day(/Mittwoch, 15\. Mai 2024/)).toHaveAccessibleName(/^Heute, /);
	});

	test("a locale with another default calendar names the Gregorian month", () => {
		renderCalendar({ mode: "single", defaultMonth: may(1), locale: "fa-IR" });

		expect(screen.getByRole("grid", { name: "مهٔ ۲۰۲۴" })).toBeInTheDocument();
	});

	test("a timeZone reads and returns the days in that zone", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date | undefined) => void>();
		renderCalendar({
			mode: "single",
			timeZone: "Asia/Tokyo",
			// 20:00 UTC on May 14 is already May 15 in Tokyo.
			defaultValue: new Date("2024-05-14T20:00:00Z"),
			onValueChange,
		});
		expect(day(/May 15, 2024/)).toHaveAttribute("data-selected");

		await user.click(day(/May 20, 2024/));

		expect(onValueChange.mock.lastCall?.[0]?.toISOString()).toBe("2024-05-19T15:00:00.000Z");
	});

	test("days past the month bounds are hidden, and a controlled month stays inside them", () => {
		render(
			<Calendar.Root
				mode="single"
				today={may(15)}
				month={may(1)}
				endMonth={may(1)}
				numberOfMonths={2}
			>
				<Calendar.Grid showOutsideDays />
				<Calendar.Grid offset={1} showOutsideDays />
			</Calendar.Root>,
		);

		// Why April and May: the last of the two months stops at endMonth.
		expect(screen.getByRole("grid", { name: "April 2024" })).toBeInTheDocument();
		const lastGrid = screen.getByRole("grid", { name: "May 2024" });
		expect(within(lastGrid).getByRole("button", { name: /May 31, 2024/ })).toBeInTheDocument();
		expect(
			within(lastGrid).queryByRole("button", { name: /June 1, 2024/ }),
		).not.toBeInTheDocument();
	});

	test("the default locale sets lang", () => {
		renderCalendar({ mode: "single" });

		expect(screen.getByRole("grid").closest("[lang]")).toHaveAttribute("lang", "en-US");
	});

	test("a month past endMonth renders no grid or title, and locale sets lang", () => {
		render(
			<Calendar.Root
				mode="single"
				today={may(15)}
				locale="de-DE"
				startMonth={may(1)}
				endMonth={may(1)}
				numberOfMonths={2}
			>
				<Calendar.Title offset={1} />
				<Calendar.Grid />
				<Calendar.Grid offset={1} />
			</Calendar.Root>,
		);

		expect(screen.getAllByRole("grid")).toHaveLength(1);
		expect(screen.queryByText("Juni 2024")).not.toBeInTheDocument();
		expect(screen.getByRole("grid").closest("[lang]")).toHaveAttribute("lang", "de-DE");
	});

	test("a predicate reads the shown day under a timeZone", () => {
		// Why Tokyo: tests run in UTC, where midnight in Tokyo is the day before.
		renderCalendar({
			mode: "single",
			timeZone: "Asia/Tokyo",
			isDateDisabled: (date) => date.getDay() === 6,
		});

		expect(day(/Saturday, May 18, 2024/)).toHaveAttribute("aria-disabled", "true");
		expect(day(/Friday, May 17, 2024/)).not.toHaveAttribute("aria-disabled");
	});

	test("today follows a new timeZone", () => {
		vi.useFakeTimers({ now: new Date("2024-05-14T20:00:00Z"), toFake: ["Date"] });
		const calendar = (timeZone: string) => (
			<Calendar.Root mode="single" timeZone={timeZone}>
				<Calendar.Grid />
			</Calendar.Root>
		);
		const { rerender } = render(calendar("UTC"));
		rerender(calendar("Asia/Tokyo"));
		vi.useRealTimers();

		expect(day(/May 15, 2024/)).toHaveAttribute("aria-current", "date");
	});

	test("a click on a disabled day or a bound month button reaches no consumer handler", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		render(
			<Calendar.Root
				mode="single"
				today={may(15)}
				startMonth={may(1)}
				isDateDisabled={(date) => date.getDate() === 9}
			>
				<Calendar.Prev onClick={onClick} />
				<Calendar.Grid>{(date) => <Calendar.Day date={date} onClick={onClick} />}</Calendar.Grid>
			</Calendar.Root>,
		);

		await user.click(screen.getByRole("button", { name: "Previous month" }));
		await user.click(day(/May 9, 2024/));
		expect(onClick).not.toHaveBeenCalled();

		await user.click(day(/May 10, 2024/));
		expect(onClick).toHaveBeenCalledOnce();
	});
});

describe("Calendar keyboard", () => {
	test("only the selected day is a Tab stop", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", defaultValue: may(20) });

		await user.tab();
		await user.tab();
		await user.tab();

		expect(day(/May 20, 2024/)).toHaveFocus();
		expect(day(/May 21, 2024/)).toHaveAttribute("tabindex", "-1");
	});

	test("the arrow keys move one day and one week, and Enter selects", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date | undefined) => void>();
		renderCalendar({ mode: "single", defaultValue: may(15), onValueChange });
		day(/May 15, 2024/).focus();

		await user.keyboard("{ArrowRight}{ArrowDown}{ArrowLeft}{ArrowLeft}{ArrowUp}");
		expect(day(/May 14, 2024/)).toHaveFocus();

		await user.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith(may(14));
	});

	test("a key moves from the focused day, also a disabled or outside day", async () => {
		const user = userEvent.setup();
		renderCalendar(
			{ mode: "single", defaultMonth: may(1), isDateDisabled: (date) => date.getDate() === 9 },
			{ showOutsideDays: true },
		);

		await user.click(day(/May 9, 2024/));
		await user.keyboard("{ArrowRight}");
		expect(day(/May 10, 2024/)).toHaveFocus();

		await user.click(day(/April 30, 2024/));
		await user.keyboard("{ArrowRight}");
		expect(day(/May 1, 2024/)).toHaveFocus();
	});

	test("Shift with an arrow moves one month or one year", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", defaultValue: may(15) });
		day(/May 15, 2024/).focus();

		await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
		expect(day(/June 15, 2024/)).toHaveFocus();

		await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
		expect(day(/June 15, 2023/)).toHaveFocus();
	});

	test("Home stays in the row when the start of the week is hidden", async () => {
		const user = userEvent.setup();
		renderCalendar({
			mode: "single",
			defaultValue: may(15),
			isDateHidden: (date) => date.getDay() === 0 || date.getDay() === 6,
		});
		day(/May 15, 2024/).focus();

		await user.keyboard("{Home}");
		expect(day(/Monday, May 13, 2024/)).toHaveFocus();

		await user.keyboard("{End}");
		expect(day(/Friday, May 17, 2024/)).toHaveFocus();
	});

	test("ArrowDown past a hidden day keeps its column", async () => {
		const user = userEvent.setup();
		renderCalendar({
			mode: "single",
			defaultValue: may(8),
			isDateHidden: (date) => date.getDate() === 15,
		});
		day(/May 8, 2024/).focus();

		await user.keyboard("{ArrowDown}");

		expect(day(/Wednesday, May 22, 2024/)).toHaveFocus();
	});

	test("a key on a custom control with its own data-date moves nothing", async () => {
		const user = userEvent.setup();
		renderCalendar(
			{ mode: "single", defaultMonth: may(1) },
			{
				children: (date) => (
					<>
						<Calendar.Day date={date} />
						<button type="button" data-date={date.toISOString()}>
							Details {date.getDate()}
						</button>
					</>
				),
			},
		);
		const details = screen.getByRole("button", { name: "Details 9" });
		details.focus();

		await user.keyboard("{ArrowRight}");

		expect(details).toHaveFocus();
	});

	test("Tab leaves the grid after a press on a disabled day", async () => {
		const user = userEvent.setup();
		renderCalendar({
			mode: "single",
			defaultMonth: may(1),
			isDateDisabled: (date) => date.getDate() === 9,
		});

		await user.click(day(/May 9, 2024/));

		expect(day(/May 9, 2024/)).toHaveAttribute("tabindex", "0");
		expect(day(/May 15, 2024/)).toHaveAttribute("tabindex", "-1");
	});

	test("a shown day of a range whose start is hidden is the Tab stop", () => {
		renderCalendar({
			mode: "range",
			defaultMonth: may(1),
			defaultValue: { from: may(13), to: may(17) },
			isDateHidden: (date) => date.getDate() === 13,
			today: may(25),
		});

		expect(day(/May 14, 2024/)).toHaveAttribute("tabindex", "0");
	});

	test("an arrow key never focuses a day of another calendar", async () => {
		const user = userEvent.setup();
		render(
			<>
				<Calendar.Root mode="single" today={may(15)} month={may(1)}>
					<Calendar.Grid />
				</Calendar.Root>
				<Calendar.Root mode="single" today={may(15)} month={new Date(2024, 5, 1)}>
					<Calendar.Grid />
				</Calendar.Root>
			</>,
		);
		day(/May 31, 2024/).focus();

		await user.keyboard("{ArrowRight}");

		expect(day(/June 1, 2024/)).not.toHaveFocus();
	});

	test("a visible day of a range that starts earlier is the Tab stop", () => {
		renderCalendar({
			mode: "range",
			defaultMonth: may(1),
			defaultValue: { from: new Date(2024, 3, 30), to: may(5) },
		});

		expect(day(/May 1, 2024/)).toHaveAttribute("tabindex", "0");
	});

	test("focus follows a parent that keys the grid by month", async () => {
		const user = userEvent.setup();
		function Keyed() {
			const [month, setMonth] = useState(may(1));
			return (
				<Calendar.Root mode="single" today={may(15)} month={month} onMonthChange={setMonth}>
					<Calendar.Grid key={month.getMonth()} />
				</Calendar.Root>
			);
		}
		render(<Keyed />);
		day(/May 31, 2024/).focus();

		await user.keyboard("{ArrowRight}");

		expect(day(/June 1, 2024/)).toHaveFocus();
	});

	test("dir=rtl swaps the left and right arrow keys", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", defaultValue: may(15), dir: "rtl" });
		day(/May 15, 2024/).focus();

		await user.keyboard("{ArrowLeft}");

		expect(day(/May 16, 2024/)).toHaveFocus();
	});

	test("Home and End move to the ends of the week that weekStartsOn sets", async () => {
		const user = userEvent.setup();
		// May 15, 2024 is a Wednesday.
		renderCalendar({ mode: "single", defaultValue: may(15), weekStartsOn: 1 });
		day(/May 15, 2024/).focus();

		await user.keyboard("{Home}");
		expect(day(/Monday, May 13, 2024/)).toHaveFocus();

		await user.keyboard("{End}");
		expect(day(/Sunday, May 19, 2024/)).toHaveFocus();
	});

	test("a move past the month shows the next month and focuses the day", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", defaultValue: may(31) });
		day(/May 31, 2024/).focus();

		await user.keyboard("{ArrowRight}");

		expect(screen.getByRole("grid", { name: "June 2024" })).toBeInTheDocument();
		expect(day(/June 1, 2024/)).toHaveFocus();
	});

	test("Page Down moves one month and Shift+Page Up moves one year", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", defaultValue: may(31) });
		day(/May 31, 2024/).focus();

		await user.keyboard("{PageDown}");
		expect(day(/June 30, 2024/)).toHaveFocus();

		await user.keyboard("{Shift>}{PageUp}{/Shift}");
		expect(day(/June 30, 2023/)).toHaveFocus();
	});
});

test("the server render marks the passed today and renders the whole month", () => {
	const html = renderToString(
		<Calendar.Root mode="single" today={may(15)}>
			<Calendar.Title />
			<Calendar.Grid />
		</Calendar.Root>,
	);
	const container = document.createElement("div");
	container.innerHTML = html;

	const today = container.querySelector('[data-date="2024-05-15"]');
	expect(today).toHaveAttribute("aria-current", "date");
	expect(today).toHaveAttribute("aria-label", "Today, Wednesday, May 15, 2024");
	expect(today).toHaveAttribute("tabindex", "0");
	expect(container.querySelectorAll('[data-slot~="calendar-day"]')).toHaveLength(31);
	expect(container.querySelector('[data-slot~="calendar-title"]')).toHaveTextContent("May 2024");
});

test("a headless part outside a root throws with the roots it needs", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	expect(() => render(<HeadlessCalendar.Grid />)).toThrow(
		"HeadlessCalendar.Grid must be rendered inside HeadlessCalendar.Root or Calendar.Root.",
	);
});

test("a Grid render function renders custom content in each cell of the month", () => {
	render(
		<HeadlessCalendar.Root mode="single" today={may(15)}>
			<HeadlessCalendar.Grid>
				{(date) => (
					<HeadlessCalendar.Day date={date} data-slot="booking">
						{date.getDate() === 15 ? "Busy" : undefined}
					</HeadlessCalendar.Day>
				)}
			</HeadlessCalendar.Grid>
		</HeadlessCalendar.Root>,
	);

	expect(day(/May 15, 2024/)).toHaveTextContent("Busy");
	expect(day(/May 15, 2024/)).toHaveAttribute("data-slot", "booking calendar-day");
});
