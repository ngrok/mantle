/**
 * Re-exports for the Icons component: the ngrok-specific icons that
 * `@ngrok/mantle-icons` does not ship.
 *
 * @useWhen Show an ngrok glyph that `@ngrok/mantle-icons` does not ship, such as the ngrok
 * wordmark or the icon for a traffic policy file.
 *
 * @siblings
 * - `Icon`: the glyph comes from `@ngrok/mantle-icons`.
 *
 * @do Import these glyphs from `@ngrok/mantle/icons`. Import each other icon from its own module of
 * `@ngrok/mantle-icons`, such as `@ngrok/mantle-icons/Check`.
 * @do Color the ngrok marks with a text color class. They fill with `currentColor` and take no
 * `color` or `fill` prop.
 * @do Tint an icon only when the color carries a status, with `text-success-600`,
 * `text-warning-600`, `text-danger-600`, or `text-info-600`. Add a second cue: a text label beside
 * it, or a shape that states the status, such as a check, with `role="img"` and an `aria-label`.
 * @dont Draw the ngrok logo from an `<img>` or a copied SVG file. Use `NgrokWordmarkIcon` or
 * `NgrokLettermarkIcon`.
 * @dont Build a sort indicator from arrow icons, as MUI `TableSortLabel` does. Use `SortIcon` with
 * `mode` and `direction`. In a `DataTable`, `DataTable.HeaderSortButton` draws it for you.
 * @dont Tint a status icon with a raw hue, such as `text-green-600`. The status tokens keep their
 * meaning in light and dark mode.
 *
 * @see https://mantle.ngrok.com/components/data-display/icons
 */

export { SortIcon } from "./sort.js";
export { TrafficPolicyFileIcon } from "./traffic-policy-file.js";
export {
	//,
	AutoThemeIcon,
	ThemeIcon,
} from "./theme.js";
export {
	//,
	NgrokWordmarkIcon,
	NgrokLettermarkIcon,
} from "./ngrok.js";
export type { InlineIconProps } from "./types.js";
