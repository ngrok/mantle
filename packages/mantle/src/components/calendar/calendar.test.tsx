import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import type { DateRange } from "../../behaviors/calendar-dates.js";
import * as Calendar from "./calendar-parts.js";
import * as HeadlessCalendar from "./headless-calendar-parts.js";

const may = (day: number) => new Date(2024, 4, day);

function renderCalendar(props: ComponentProps<typeof Calendar.Root>) {
	return render(
		<Calendar.Root today={may(15)} {...props}>
			<Calendar.Header>
				<Calendar.Prev />
				<Calendar.Title />
				<Calendar.Next />
			</Calendar.Header>
			<Calendar.Grid />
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
		expect(within(grid).getAllByRole("columnheader", { name: /Sunday|Sun/ })).toHaveLength(1);
	});

	test("selects a day on a press and reports it", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date) => void>();
		renderCalendar({ mode: "single", defaultMonth: may(1), onValueChange });

		await user.click(day(/May 9, 2024/));

		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith(may(9));
		expect(day(/May 9, 2024/)).toHaveAttribute("data-selected");
		expect(day(/May 9, 2024/).closest("td")).toHaveAttribute("aria-selected", "true");
	});

	test("a controlled undefined value keeps the selection empty", async () => {
		const user = userEvent.setup();
		renderCalendar({ mode: "single", value: undefined, defaultMonth: may(1) });

		await user.click(day(/May 9, 2024/));

		expect(day(/May 9, 2024/)).not.toHaveAttribute("data-selected");
	});

	test("selects a range with two presses, earlier day first", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: DateRange) => void>();
		renderCalendar({ mode: "range", defaultMonth: may(1), onValueChange });

		await user.click(day(/May 6, 2024/));
		await user.click(day(/May 3, 2024/));

		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith({ from: may(3), to: may(6) });
		expect(day(/May 3, 2024/)).toHaveAttribute("data-range-start");
		expect(day(/May 6, 2024/)).toHaveAttribute("data-range-end");
		expect(day(/May 4, 2024/)).toHaveAttribute("data-range-middle");
		expect(day(/May 4, 2024/).closest("td")).toHaveAttribute("aria-selected", "true");
		expect(day(/May 7, 2024/).closest("td")).toHaveAttribute("aria-selected", "false");
	});

	test("a disabled day takes focus but no press", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: Date) => void>();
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
		const onValueChange = vi.fn<(value: Date) => void>();
		renderCalendar({ mode: "single", defaultValue: may(15), onValueChange });
		day(/May 15, 2024/).focus();

		await user.keyboard("{ArrowRight}{ArrowDown}{ArrowLeft}{ArrowLeft}{ArrowUp}");
		expect(day(/May 14, 2024/)).toHaveFocus();

		await user.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith(may(14));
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
