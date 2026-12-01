/**
 * Pure date math for a month grid, on `Date` and `Intl` only. Every function
 * works in local time and builds each date from its year, month, and day, so a
 * daylight saving change never shifts a day.
 */

/** A day of the week: `0` is Sunday and `6` is Saturday, as `Date.getDay()` returns. */
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A selected span of days. `to` is `undefined` until the user picks the second end. */
type DateRange = {
	from: Date | undefined;
	to?: Date | undefined;
};

/**
 * The local date at midnight, with no time of day.
 *
 * @example
 * ```ts
 * startOfDay(new Date(2024, 4, 15, 13, 30)); // 2024-05-15 00:00 local
 * ```
 */
const startOfDay = (date: Date): Date =>
	new Date(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * The first day of the month of `date`.
 *
 * @example
 * ```ts
 * startOfMonth(new Date(2024, 4, 15)); // 2024-05-01
 * ```
 */
const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);

/**
 * The date `amount` days after `date`. A negative `amount` goes back.
 *
 * @example
 * ```ts
 * addDays(new Date(2024, 4, 31), 1); // 2024-06-01
 * ```
 */
const addDays = (date: Date, amount: number): Date =>
	new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);

/**
 * The date `amount` months after `date`. The day clamps to the last day of the
 * target month, so January 31 plus one month is the last day of February.
 *
 * @example
 * ```ts
 * addMonths(new Date(2024, 0, 31), 1); // 2024-02-29
 * ```
 */
const addMonths = (date: Date, amount: number): Date => {
	const first = new Date(date.getFullYear(), date.getMonth() + amount, 1);
	const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
	return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay));
};

/**
 * Whether two dates fall on the same local day. `undefined` never matches.
 *
 * @example
 * ```ts
 * isSameDay(new Date(2024, 4, 15, 9), new Date(2024, 4, 15, 18)); // true
 * ```
 */
const isSameDay = (left: Date | undefined, right: Date | undefined): boolean =>
	left != null &&
	right != null &&
	left.getFullYear() === right.getFullYear() &&
	left.getMonth() === right.getMonth() &&
	left.getDate() === right.getDate();

/**
 * Whether two dates fall in the same month of the same year.
 *
 * @example
 * ```ts
 * isSameMonth(new Date(2024, 4, 1), new Date(2024, 4, 31)); // true
 * ```
 */
const isSameMonth = (left: Date, right: Date): boolean =>
	left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth();

/**
 * The local date as `YYYY-MM-DD`. A part writes it to `data-date`, so it
 * never goes through UTC.
 *
 * @example
 * ```ts
 * toISODate(new Date(2024, 4, 5)); // "2024-05-05"
 * ```
 */
const toISODate = (date: Date): string =>
	[
		String(date.getFullYear()).padStart(4, "0"),
		String(date.getMonth() + 1).padStart(2, "0"),
		String(date.getDate()).padStart(2, "0"),
	].join("-");

/**
 * The weeks that show `month`, each a row of seven local dates that starts on
 * `weekStartsOn`. The first and last rows hold days of the next and previous
 * months; a grid shows them as empty cells. A month takes four to six rows.
 *
 * @example
 * ```ts
 * // May 2024 starts on a Wednesday.
 * getMonthWeeks({ month: new Date(2024, 4, 1), weekStartsOn: 0 })[0][0]; // 2024-04-28
 * ```
 */
const getMonthWeeks = ({
	month,
	weekStartsOn,
}: {
	month: Date;
	weekStartsOn: Weekday;
}): Date[][] => {
	const first = startOfMonth(month);
	const start = addDays(first, -((first.getDay() - weekStartsOn + 7) % 7));
	const weeks: Date[][] = [];
	for (let day = start; isSameMonth(day, first) || day < first; day = addDays(day, 7)) {
		weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)));
	}
	return weeks;
};

/**
 * Whether `date` falls inside `range`, its ends included. A range with one end
 * holds only that day.
 *
 * @example
 * ```ts
 * isInRange(new Date(2024, 4, 3), { from: new Date(2024, 4, 1), to: new Date(2024, 4, 5) }); // true
 * ```
 */
const isInRange = (date: Date, range: DateRange | undefined): boolean => {
	if (range?.from == null) {
		return false;
	}
	if (range.to == null) {
		return isSameDay(date, range.from);
	}
	const day = startOfDay(date).getTime();
	return day >= startOfDay(range.from).getTime() && day <= startOfDay(range.to).getTime();
};

/**
 * The range after a press on `date`. The first press starts a new range. The
 * second press sets the other end, and an earlier day becomes `from`. A press
 * on a complete range starts a new one.
 *
 * @example
 * ```ts
 * nextRange(undefined, may1); // { from: may1, to: undefined }
 * nextRange({ from: may5 }, may1); // { from: may1, to: may5 }
 * ```
 */
const nextRange = (range: DateRange | undefined, date: Date): DateRange => {
	if (range?.from == null || range.to != null) {
		return { from: date, to: undefined };
	}
	return date < range.from ? { from: date, to: range.from } : { from: range.from, to: date };
};

/** One cache entry for each locale and options pair, so each render reuses its formatters. */
const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * A cached `Intl.DateTimeFormat`. Building a formatter costs far more than one
 * `format` call, and a grid formats about 40 labels in each render.
 *
 * @example
 * ```ts
 * getFormatter("en-US", { month: "long", year: "numeric" }).format(may); // "May 2024"
 * ```
 */
const getFormatter = (locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
	const key = `${locale}|${JSON.stringify(options)}`;
	const cached = formatters.get(key);
	if (cached != null) {
		return cached;
	}
	const formatter = new Intl.DateTimeFormat(locale, options);
	formatters.set(key, formatter);
	return formatter;
};

export {
	//,
	addDays,
	addMonths,
	getFormatter,
	getMonthWeeks,
	isInRange,
	isSameDay,
	isSameMonth,
	nextRange,
	startOfDay,
	startOfMonth,
	toISODate,
};

export type {
	//,
	DateRange,
	Weekday,
};
