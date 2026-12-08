/**
 * Re-exports for Time Zone: server-rendered dates in the visitor's time zone.
 * An inline script stores the zone in a cookie, a root loader reads it, and
 * `LocalTime` renders each instant in that zone on the server, so the text
 * hydrates without a mismatch.
 *
 * @useWhen Show a timestamp in the visitor's time zone on a server-rendered page, with no hydration
 * mismatch and no text that pops in after hydration.
 *
 * @siblings
 * - `BrowserOnly`: the text depends on other browser state, such as the clock for a "5m ago" label.
 * - `Calendar`: the user picks a date from a month grid.
 *
 * @do Render `TimeZoneScript` in `<head>`, read the zone with `readTimeZoneCookie` in the root loader,
 * and pass it to `TimeZoneProvider` as `timeZone`.
 * @do Render each timestamp with `LocalTime`, such as `<LocalTime date={endpoint.createdAt} />`, and
 * set `format` with `Intl.DateTimeFormat` options.
 * @do Call `formatDateTime` with the zone from `readTimeZoneCookie` and a fallback, such as
 * `readTimeZoneCookie(cookie) ?? "UTC"`, to format a date in a loader or an action, such as for a CSV
 * export. The cookie is missing on a first visit.
 * @dont Call `toLocaleString()` or a date library such as date-fns or Day.js in render. The server
 * formats in its own zone, usually UTC, and React reports a hydration mismatch.
 * @dont Hide the mismatch with `suppressHydrationWarning`, or render the date only in the browser with
 * `BrowserOnly`. The text then changes after the first paint on every visit. `LocalTime` renders the
 * cookie's zone on the server, so its text changes only on a visit with no current cookie.
 * @dont Read the cookie on a page that a CDN caches for every visitor. Pass `timeZone={undefined}`
 * there, or render a fixed zone with a label.
 *
 * @see https://mantle.ngrok.com/components/preview/time-zone
 */

export {
	//,
	formatDateTime,
	readTimeZoneCookie,
} from "./time-zone.js";

export type {
	//,
	FormatDateTimeOptions,
} from "./time-zone.js";

export {
	//,
	LocalTime,
	TimeZoneProvider,
	TimeZoneScript,
	useTimeZone,
} from "./time-zone-provider.js";
