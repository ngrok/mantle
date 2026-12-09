/**
 * Re-exports for the Progress component family.
 *
 * @see https://mantle.ngrok.com/components/feedback/progress-bar
 * @see https://mantle.ngrok.com/components/feedback/progress-donut
 */

import * as ProgressBarParts from "./progress-bar-parts.js";
import * as ProgressDonutParts from "./progress-donut-parts.js";

/**
 * A simple circular progress bar which shows the completion progress of a task.
 *
 * The indicator color is inherited via `currentColor`. Override the default
 * (`accent-600`) by setting the `ProgressDonut.Indicator`'s text color.
 *
 * @useWhen Show how much of a task or a quota is complete, as a small circle.
 *
 * @siblings
 * - `ProgressBar`: the indicator is a horizontal bar.
 *
 * @do Name the donut with `aria-label`, or with `aria-labelledby` that points at a visible label.
 * Its `role="progressbar"` needs a name.
 * @do Pass `value="indeterminate"` when the amount of work is unknown. The donut then spins.
 * @do Set the color with a text color class on `ProgressDonut.Indicator`, such as
 * `className="text-danger-600"`. The default is `text-accent-600`.
 * @dont Look for a `variant="indeterminate"` prop, as MUI's `CircularProgress` teaches, or pass
 * `value={null}`, as Radix teaches. Pass `value="indeterminate"`. With no `value`, the donut shows 0.
 * @dont Look for a `color`, `colorScheme`, or `intent` prop, as MUI and Chakra teach. Put a text
 * color class on `ProgressDonut.Indicator`.
 *
 * @see https://mantle.ngrok.com/components/feedback/progress-donut
 *
 * @example
 * Composition:
 * ```
 * ProgressDonut.Root
 * └── ProgressDonut.Indicator
 * ```
 *
 * @example
 * ```tsx
 * <ProgressDonut.Root aria-label="Data transfer out" value={60}>
 *   <ProgressDonut.Indicator />
 * </ProgressDonut.Root>
 *
 * <ProgressDonut.Root aria-label="Data transfer out" value={60}>
 *   <ProgressDonut.Indicator className="text-danger-600" />
 * </ProgressDonut.Root>
 * ```
 */
const ProgressDonut = ProgressDonutParts;

export {
	//,
	ProgressDonut,
};

/**
 * Displays an indicator showing the completion progress of a task, typically displayed as a progress bar.
 *
 * A horizontal progress bar that shows the completion progress of a task.
 * Use this component for linear progress indication.
 *
 * @useWhen Show how much of a task or a quota is complete, as a horizontal bar.
 *
 * @siblings
 * - `ProgressDonut`: the indicator must be a small circle.
 * - `Skeleton`: the content still loads, and its progress is unknown.
 *
 * @do Name the bar with `aria-label`, or with `aria-labelledby` that points at a visible label.
 * Its `role="progressbar"` needs a name.
 * @do Pass `value` as a number from 0 to `max`, which is 100 by default.
 * @do Set the color with a background class on `ProgressBar.Indicator`, such as
 * `className="bg-success-600"`. The default is `bg-accent-600`.
 * @dont Expect `value="indeterminate"` to animate, as MUI's `LinearProgress` does with its default
 * `variant="indeterminate"`. The bar draws as empty and only tells assistive technology that the
 * amount is unknown. Use a `ProgressDonut` or a `Skeleton` for work with no known amount.
 * @dont Leave out `value` to show indeterminate progress, as MUI's `LinearProgress` teaches. With no
 * `value`, the bar shows 0.
 * @dont Look for a `color`, `colorPalette`, `colorScheme`, or `intent` prop, as MUI and Chakra teach.
 * Put a background class on `ProgressBar.Indicator`.
 *
 * @see https://mantle.ngrok.com/components/feedback/progress-bar
 *
 * @example
 * Composition:
 * ```
 * ProgressBar.Root
 * └── ProgressBar.Indicator
 * ```
 *
 * @example
 * ```tsx
 * <ProgressBar.Root aria-label="Upload progress" value={60}>
 *   <ProgressBar.Indicator />
 * </ProgressBar.Root>
 *
 * <ProgressBar.Root aria-label="Upload progress" value={75} max={100}>
 *   <ProgressBar.Indicator />
 * </ProgressBar.Root>
 *
 * // Indeterminate progress
 * <ProgressBar.Root aria-label="Upload progress" value="indeterminate">
 *   <ProgressBar.Indicator />
 * </ProgressBar.Root>
 * ```
 */
const ProgressBar = ProgressBarParts;

export {
	//,
	ProgressBar,
};
