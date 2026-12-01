import { describe, expect, test } from "vitest";
import { addMonths, getMonthWeeks, isInRange, nextRange, toISODate } from "./calendar-dates.js";

const isoWeeks = (weeks: Date[][]) => weeks.map((week) => week.map(toISODate));

describe("getMonthWeeks", () => {
	// June 2024 starts on a Saturday and ends on a Sunday, so the week start
	// changes both the first cell and the row count.
	test("starts each row on a Sunday by default and pads the month to full weeks", () => {
		const weeks = isoWeeks(getMonthWeeks({ month: new Date(2024, 5, 15), weekStartsOn: 0 }));
		expect(weeks).toHaveLength(6);
		expect(weeks[0]?.[0]).toBe("2024-05-26");
		expect(weeks.at(-1)?.at(-1)).toBe("2024-07-06");
	});

	test("starts each row on the weekStartsOn day", () => {
		const weeks = isoWeeks(getMonthWeeks({ month: new Date(2024, 5, 1), weekStartsOn: 1 }));
		expect(weeks).toHaveLength(5);
		expect(weeks[0]?.[0]).toBe("2024-05-27");
		expect(weeks.at(-1)?.at(-1)).toBe("2024-06-30");
	});

	test("a month that starts on the week start has no leading days", () => {
		// September 2024 starts on a Sunday.
		const weeks = isoWeeks(getMonthWeeks({ month: new Date(2024, 8, 1), weekStartsOn: 0 }));
		expect(weeks[0]?.[0]).toBe("2024-09-01");
	});
});

test("addMonths clamps the day to the end of a shorter month", () => {
	expect(toISODate(addMonths(new Date(2024, 0, 31), 1))).toBe("2024-02-29");
	expect(toISODate(addMonths(new Date(2024, 2, 31), -13))).toBe("2023-02-28");
});

describe("nextRange", () => {
	const may = (day: number) => new Date(2024, 4, day);

	test("a press before the start swaps the ends", () => {
		expect(nextRange({ from: may(5) }, may(1))).toEqual({ from: may(1), to: may(5) });
	});

	test("a press after the start sets the end", () => {
		expect(nextRange({ from: may(5) }, may(9))).toEqual({ from: may(5), to: may(9) });
	});

	test("a press on a complete range starts a new range", () => {
		expect(nextRange({ from: may(1), to: may(5) }, may(3))).toEqual({
			from: may(3),
			to: undefined,
		});
	});
});

test("isInRange includes both ends and ignores the time of day", () => {
	const range = { from: new Date(2024, 4, 1, 18), to: new Date(2024, 4, 5, 6) };
	expect(isInRange(new Date(2024, 4, 1, 9), range)).toBe(true);
	expect(isInRange(new Date(2024, 4, 5, 23), range)).toBe(true);
	expect(isInRange(new Date(2024, 4, 6), range)).toBe(false);
});
