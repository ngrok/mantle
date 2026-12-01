import { describe, expect, test } from "vitest";
import {
	addMonths,
	addToRange,
	formatWeekdayName,
	fromCalendarDay,
	getLocaleWeekStart,
	getMonthWeeks,
	isInRange,
	toCalendarDay,
	toggleDay,
	toISODate,
} from "./calendar-dates.js";

const isoWeeks = (weeks: Date[][]) => weeks.map((week) => week.map(toISODate));
const may = (day: number) => new Date(2024, 4, day);

describe("getMonthWeeks", () => {
	// June 2024 starts on a Saturday and ends on a Sunday, so the week start
	// changes both the first cell and the row count.
	test("starts each row on a Sunday and pads the month to full weeks", () => {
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

// The expected ranges follow react-day-picker 10's `addToRange`, which the old Calendar ran.
describe("addToRange", () => {
	test("the first press selects one day as a complete range", () => {
		expect(addToRange({ date: may(5), range: undefined })).toEqual({ from: may(5), to: may(5) });
	});

	test("a press before the start moves the start, and a press after it moves the end", () => {
		const range = { from: may(5), to: may(9) };
		expect(addToRange({ date: may(1), range })).toEqual({ from: may(1), to: may(9) });
		expect(addToRange({ date: may(12), range })).toEqual({ from: may(5), to: may(12) });
	});

	test("a press inside a range moves its end", () => {
		expect(addToRange({ date: may(7), range: { from: may(5), to: may(9) } })).toEqual({
			from: may(5),
			to: may(7),
		});
	});

	test("a press on a one-day range clears it unless required", () => {
		const range = { from: may(5), to: may(5) };
		expect(addToRange({ date: may(5), range })).toBeUndefined();
		expect(addToRange({ date: may(5), range, required: true })).toEqual(range);
	});

	test("a range longer than max nights starts again at the pressed day", () => {
		const range = { from: may(1), to: may(1) };
		expect(addToRange({ date: may(4), range, max: 3 })).toEqual({ from: may(1), to: may(4) });
		expect(addToRange({ date: may(5), range, max: 3 })).toEqual({ from: may(5), to: undefined });
	});

	test("with min, the first press leaves the end open", () => {
		expect(addToRange({ date: may(5), range: undefined, min: 2 })).toEqual({
			from: may(5),
			to: undefined,
		});
		expect(addToRange({ date: may(6), range: { from: may(5) }, min: 2 })).toEqual({
			from: may(6),
			to: undefined,
		});
	});
});

describe("toggleDay", () => {
	test("adds an unselected day and removes a selected one", () => {
		expect(toggleDay({ date: may(2), days: [may(1)] })).toEqual([may(1), may(2)]);
		expect(toggleDay({ date: may(1), days: [may(1), may(2)] })).toEqual([may(2)]);
	});

	test("starts again past max, and keeps min or the required last day", () => {
		expect(toggleDay({ date: may(3), days: [may(1), may(2)], max: 2 })).toEqual([may(3)]);
		expect(toggleDay({ date: may(1), days: [may(1), may(2)], min: 2 })).toBeUndefined();
		expect(toggleDay({ date: may(1), days: [may(1)], required: true })).toBeUndefined();
	});
});

test("isInRange reads a range with swapped ends or with only `to`", () => {
	expect(isInRange(may(7), { from: may(9), to: may(5) })).toBe(true);
	expect(isInRange(may(5), { from: undefined, to: may(5) })).toBe(true);
	expect(isInRange(may(6), { from: undefined, to: may(5) })).toBe(false);
});

test("isInRange includes both ends and ignores the time of day", () => {
	const range = { from: new Date(2024, 4, 1, 18), to: new Date(2024, 4, 5, 6) };
	expect(isInRange(new Date(2024, 4, 1, 9), range)).toBe(true);
	expect(isInRange(new Date(2024, 4, 5, 23), range)).toBe(true);
	expect(isInRange(new Date(2024, 4, 6), range)).toBe(false);
});

test("formatWeekdayName writes the two-letter name of the locale", () => {
	expect(formatWeekdayName(may(5), "en-US")).toBe("Su");
	expect(formatWeekdayName(may(6), "de-DE")).toBe("Mo");
});

test("formatWeekdayName gives each weekday its own name where two letters do not", () => {
	const hebrew = [5, 6, 7, 8, 9, 10, 11].map((day) => formatWeekdayName(may(day), "he-IL"));
	expect(hebrew[0]).toBe("א׳");
	expect(new Set(hebrew).size).toBe(7);
});

test("getLocaleWeekStart reads the first day of the week of the locale", () => {
	expect(getLocaleWeekStart("en-US")).toBe(0);
	expect(getLocaleWeekStart("de-DE")).toBe(1);
	expect(getLocaleWeekStart("ar-EG")).toBe(6);
	expect(getLocaleWeekStart("en")).toBe(0);
});

describe("time zones", () => {
	test("toCalendarDay reads the day in the zone, not the local day", () => {
		// 02:00 UTC on May 15 is 22:00 on May 14 in New York.
		expect(toISODate(toCalendarDay(new Date("2024-05-15T02:00:00Z"), "America/New_York"))).toBe(
			"2024-05-14",
		);
		expect(toISODate(toCalendarDay(new Date("2024-05-15T02:00:00Z"), "Asia/Tokyo"))).toBe(
			"2024-05-15",
		);
	});

	test("fromCalendarDay returns the first instant of a day whose midnight a change skips", () => {
		// Santiago moves its clocks from 24:00 to 01:00 on September 8, 2024.
		const day = fromCalendarDay(new Date(2024, 8, 8), "America/Santiago");
		expect(day.toISOString()).toBe("2024-09-08T04:00:00.000Z");
		expect(toISODate(toCalendarDay(day, "America/Santiago"))).toBe("2024-09-08");
	});

	test("fromCalendarDay returns midnight in the zone, across a daylight saving change", () => {
		expect(fromCalendarDay(may(14), "America/New_York").toISOString()).toBe(
			"2024-05-14T04:00:00.000Z",
		);
		// New York moves its clocks on March 10, 2024, at 02:00.
		expect(fromCalendarDay(new Date(2024, 2, 10), "America/New_York").toISOString()).toBe(
			"2024-03-10T05:00:00.000Z",
		);
		expect(fromCalendarDay(new Date(2024, 2, 11), "America/New_York").toISOString()).toBe(
			"2024-03-11T04:00:00.000Z",
		);
	});
});
