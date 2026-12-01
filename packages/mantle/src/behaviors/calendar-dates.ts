/**
 * Pure date math for a month grid, on `Date` and `Intl` only. A calendar day
 * is a local `Date` at midnight, built from its year, month, and day, so a
 * daylight saving change never shifts a day. `toCalendarDay` and
 * `fromCalendarDay` move a date into and out of that form for a time zone.
 */

/** A day of the week: `0` is Sunday and `6` is Saturday, as `Date.getDay()` returns. */
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A selected span of days. `to` is `undefined` until the user picks the second end. */
type DateRange = {
	from: Date | undefined;
	to?: Date | undefined;
};

const DAY_MS = 86_400_000;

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
 * The number of calendar months from `right` to `left`.
 *
 * @example
 * ```ts
 * differenceInMonths(new Date(2025, 1, 1), new Date(2024, 10, 30)); // 3
 * ```
 */
const differenceInMonths = (left: Date, right: Date): number =>
	(left.getFullYear() - right.getFullYear()) * 12 + left.getMonth() - right.getMonth();

/**
 * The number of calendar days from `right` to `left`.
 *
 * @example
 * ```ts
 * differenceInDays(new Date(2024, 2, 11), new Date(2024, 2, 9)); // 2
 * ```
 */
const differenceInDays = (left: Date, right: Date): number =>
	Math.round((startOfDay(left).getTime() - startOfDay(right).getTime()) / DAY_MS);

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
 * months. A month takes four to six rows.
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
	const ends = [range?.from, range?.to]
		.filter((end) => end != null)
		.map((end) => startOfDay(end).getTime());
	if (ends.length === 0) {
		return false;
	}
	// Why both orders: like react-day-picker, a range with its ends swapped or with only `to` still counts.
	const day = startOfDay(date).getTime();
	return day >= Math.min(...ends) && day <= Math.max(...ends);
};

/**
 * The range after a press on `date`, with the rules of react-day-picker's
 * `addToRange`. With no range, the press selects one day. A press before the
 * start moves the start, and a later press moves the end. A press on a
 * one-day range clears it unless `required`. `min` and `max` count nights:
 * a range outside them starts again at `date`.
 *
 * @example
 * ```ts
 * addToRange({ date: may1, range: undefined }); // { from: may1, to: may1 }
 * addToRange({ date: may1, range: { from: may5, to: may5 } }); // { from: may1, to: may5 }
 * ```
 */
const addToRange = ({
	date,
	range,
	min = 0,
	max = 0,
	required = false,
}: {
	date: Date;
	range: DateRange | undefined;
	min?: number;
	max?: number;
	required?: boolean;
}): DateRange | undefined => {
	const { from, to } = range ?? {};
	const next = ((): DateRange | undefined => {
		if (from == null) {
			return { from: date, to: min > 0 ? undefined : date };
		}
		if (to == null) {
			if (isSameDay(from, date)) {
				if (min === 0) {
					return { from, to: date };
				}
				return required ? { from, to: undefined } : undefined;
			}
			return date < from ? { from: date, to: from } : { from, to: date };
		}
		if (isSameDay(from, date) && isSameDay(to, date)) {
			return required ? { from, to } : undefined;
		}
		if (isSameDay(from, date)) {
			return { from, to: min > 0 ? undefined : date };
		}
		if (isSameDay(to, date)) {
			return { from: date, to: min > 0 ? undefined : date };
		}
		return date < from ? { from: date, to } : { from, to: date };
	})();
	if (next?.from != null && next.to != null) {
		const nights = differenceInDays(next.to, next.from);
		if ((max > 0 && nights > max) || (min > 1 && nights < min)) {
			return { from: date, to: undefined };
		}
	}
	return next;
};

/**
 * The days after a press on `date` in a multiple selection, with the rules
 * of react-day-picker. A press on a selected day removes it, unless that
 * leaves fewer than `min` days or none when `required`. A press on another
 * day adds it, or starts again with it when `max` days are already selected.
 *
 * @example
 * ```ts
 * toggleDay({ date: may2, days: [may1] }); // [may1, may2]
 * toggleDay({ date: may3, days: [may1, may2], max: 2 }); // [may3]
 * ```
 */
const toggleDay = ({
	date,
	days,
	min,
	max,
	required = false,
}: {
	date: Date;
	days: readonly Date[];
	min?: number;
	max?: number;
	required?: boolean;
}): Date[] | undefined => {
	if (days.some((day) => isSameDay(day, date))) {
		if (days.length === min || (required && days.length === 1)) {
			return undefined;
		}
		return days.filter((day) => !isSameDay(day, date));
	}
	return days.length === max ? [date] : [...days, date];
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
	// Why Gregorian: the grid counts Gregorian months, and a locale such as
	// `fa-IR` would otherwise name the days of another calendar.
	const formatter = new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options });
	formatters.set(key, formatter);
	return formatter;
};

/** The weekday name widths of each locale, from the narrowest that names each weekday once. */
const weekdayWidths = new Map<string, (date: Date) => string>();

/**
 * The weekday name of `date` for a column header, such as `Su`, as date-fns
 * writes it. `Intl` has no two-letter width, so the name is the short name
 * with no final period, cut to two characters. When two weekdays share that
 * cut, as in Hebrew, the name is the narrow name, else the short name.
 *
 * @example
 * ```ts
 * formatWeekdayName(new Date(2024, 4, 5), "en-US"); // "Su"
 * formatWeekdayName(new Date(2024, 4, 5), "de-DE"); // "So"
 * formatWeekdayName(new Date(2024, 4, 5), "he-IL"); // "א׳"
 * ```
 */
const formatWeekdayName = (date: Date, locale: string): string => {
	let format = weekdayWidths.get(locale);
	if (format == null) {
		const short = getFormatter(locale, { weekday: "short" });
		const narrow = getFormatter(locale, { weekday: "narrow" });
		const twoLetter = (day: Date) =>
			Array.from(short.format(day).replace(/\.$/, "")).slice(0, 2).join("");
		// Why a fixed week: 2024-05-05 is a Sunday, so the seven days are the seven weekdays.
		const week = Array.from({ length: 7 }, (_, index) => new Date(2024, 4, 5 + index));
		const unique = (name: (day: Date) => string) => new Set(week.map(name)).size === 7;
		format =
			[twoLetter, (day: Date) => narrow.format(day)].find(unique) ?? ((day) => short.format(day));
		weekdayWidths.set(locale, format);
	}
	return format(date);
};

/**
 * The regions whose weeks do not start on Monday, from the CLDR week data.
 * Why a table and not `Intl.Locale` week info: a browser without that API
 * would draw another week than the server and break hydration.
 */
const weekStarts: Record<string, Weekday> = {
	...Object.fromEntries(
		"AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW"
			.split(" ")
			.map((region) => [region, 0]),
	),
	...Object.fromEntries(
		"AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" ").map((region) => [region, 6]),
	),
	MV: 5,
};

/**
 * The first day of the week in the region of `locale`, from a fixed table,
 * so each runtime gives the same day. A locale with no region uses its
 * likely region: `"en"` is the United States.
 *
 * @example
 * ```ts
 * getLocaleWeekStart("en-US"); // 0
 * getLocaleWeekStart("de-DE"); // 1
 * ```
 */
const getLocaleWeekStart = (locale: string): Weekday =>
	weekStarts[new Intl.Locale(locale).maximize().region ?? ""] ?? 1;

/**
 * The calendar day of `date`: its year, month, and day in `timeZone`, as a
 * local midnight. Without `timeZone`, the local day.
 *
 * @example
 * ```ts
 * // 2024-05-15T02:00Z is still May 14 in New York.
 * toCalendarDay(new Date("2024-05-15T02:00Z"), "America/New_York"); // 2024-05-14 local
 * ```
 */
const toCalendarDay = (date: Date, timeZone: string | undefined): Date => {
	if (timeZone == null) {
		return startOfDay(date);
	}
	const parts = getFormatter("en-US", {
		timeZone,
		year: "numeric",
		month: "numeric",
		day: "numeric",
	}).formatToParts(date);
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((entry) => entry.type === type)?.value);
	return new Date(part("year"), part("month") - 1, part("day"));
};

/** The offset of `timeZone` from UTC at `time`, in milliseconds. */
const zoneOffset = (time: number, timeZone: string): number => {
	const parts = getFormatter("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(time);
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((entry) => entry.type === type)?.value);
	const asUTC = Date.UTC(
		part("year"),
		part("month") - 1,
		part("day"),
		part("hour"),
		part("minute"),
		part("second"),
	);
	return asUTC - Math.floor(time / 1000) * 1000;
};

/**
 * The instant of midnight in `timeZone` on the calendar day `day`. Without
 * `timeZone`, `day` itself.
 *
 * @example
 * ```ts
 * fromCalendarDay(new Date(2024, 4, 14), "America/New_York"); // 2024-05-14T04:00:00Z
 * ```
 */
const fromCalendarDay = (day: Date, timeZone: string | undefined): Date => {
	if (timeZone == null) {
		return day;
	}
	const utcMidnight = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
	const guess = utcMidnight - zoneOffset(utcMidnight, timeZone);
	// Why a second pass: the offset at the guess differs from the offset at
	// UTC midnight when a daylight saving change falls between them.
	const midnight = new Date(utcMidnight - zoneOffset(guess, timeZone));
	// Why the guess as a fallback: when a change skips midnight, as in
	// America/Santiago, the second pass lands on the day before, and the
	// guess is the first instant of the day.
	return isSameDay(toCalendarDay(midnight, timeZone), day) ? midnight : new Date(guess);
};

export {
	//,
	addDays,
	addMonths,
	addToRange,
	differenceInMonths,
	formatWeekdayName,
	fromCalendarDay,
	getFormatter,
	getLocaleWeekStart,
	getMonthWeeks,
	isInRange,
	isSameDay,
	isSameMonth,
	startOfDay,
	startOfMonth,
	toCalendarDay,
	toggleDay,
	toISODate,
};

export type {
	//,
	DateRange,
	Weekday,
};
