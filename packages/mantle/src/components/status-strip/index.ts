/**
 * Re-exports for the StatusStrip component.
 *
 * @see https://mantle.ngrok.com/components/data-display/status-strip
 */

import * as StatusStripParts from "./status-strip-parts.js";

/**
 * A row of equal segments over time, such as one segment for each hour or day. Each
 * segment is shaded by its share of the time in one state, from 0 to 1, or shows
 * that it has no data, which is not the same as 0. Each segment can take its own
 * `title`.
 *
 * The strip is `role="img"` and needs a summary in `aria-label` or
 * `aria-labelledby`. When nearby text already says the same thing, pass
 * `aria-hidden` in place of a name.
 *
 * @useWhen Show when something was in one state over time, such as in stock or up, as a row of equal
 * segments for each hour or day.
 *
 * @siblings
 * - `ProgressBar`: show one value, such as how much of a task is complete.
 * - `BarChart`: read exact values over time from axes and a tooltip.
 *
 * @do Give `StatusStrip.Root` an `aria-label` that summarizes the strip, such as
 * `"In stock 82% of the last 30 days"`. Pass `aria-hidden` instead when text beside it says the
 * same thing.
 * @do Pass `value={null}` for a segment with no reading, and a short `title`, such as
 * `"10:00 UTC: no reading"`, as a pointer hint.
 * @do Change the colors with `--status-strip-fill` and `--status-strip-track` on the root, or on
 * one segment for a threshold color.
 * @dont Pass a `data` array with a `color` and a `tooltip` for each bar, as the Tremor `Tracker`
 * does. Map your readings to `StatusStrip.Segment` children.
 * @dont Pass a percent, such as `82`, or a boolean as `value`. It is a share from 0 to 1, or `null`
 * for no reading, and any other value throws.
 * @dont Pass `0` for a segment with no data. A reader then sees a down or sold-out hour that nobody
 * measured.
 * @dont Put a link, a button, or a `Tooltip` in a segment. The strip is `role="img"`, so a screen
 * reader cannot reach them: put detail links outside the strip.
 *
 * @see https://mantle.ngrok.com/components/data-display/status-strip
 *
 * @example
 * Composition:
 * ```
 * StatusStrip.Root
 * └── StatusStrip.Segment
 * ```
 *
 * @example
 * ```tsx
 * <StatusStrip.Root aria-label="In stock 50% of the 3 hours with a reading">
 *   <StatusStrip.Segment value={1} title="09:00 UTC: in stock" />
 *   <StatusStrip.Segment value={0.5} title="10:00 UTC: in stock in 1 of 2 readings" />
 *   <StatusStrip.Segment value={0} title="11:00 UTC: sold out" />
 *   <StatusStrip.Segment value={null} title="12:00 UTC: no reading" />
 * </StatusStrip.Root>
 * ```
 */
const StatusStrip = StatusStripParts;

export {
	//,
	StatusStrip,
};
export type {
	//,
	StatusStripRootProps,
	StatusStripSegmentProps,
} from "./status-strip.js";
