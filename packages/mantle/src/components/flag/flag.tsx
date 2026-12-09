import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { CountryCode } from "./country-code.js";

const cdnOrigin = "https://assets.ngrok.com";

const sizes = ["s", "m", "l"] as const;
type Size = (typeof sizes)[number];

type Props = Omit<ComponentProps<"div">, "children"> & {
	/**
	 * The country code for the flag to display. Codes are upper case: narrow a
	 * runtime string with `isCountryCode`, not a cast.
	 * @example "US"
	 */
	code: CountryCode;
	/**
	 * The size of flag to render, "s", "m", or "l". The default `"l"` is
	 * 32×24: pick `"s"` beside a line of text.
	 * @default "l"
	 */
	size?: Size;
	/**
	 * A string providing a hint to the user agent as to how to best schedule the loading of the image to optimize page performance.
	 * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/loading
	 * @default "lazy"
	 */
	loading?: ComponentProps<"img">["loading"];
} & WithDataSlot;

const borderRadiusClasses = {
	s: "rounded-[0.0625rem]",
	m: "rounded-[0.09375rem]",
	l: "rounded-xs",
} as const satisfies Record<Size, string>;

const sizingClasses = {
	s: "w-4 h-3",
	m: "w-5 h-3.75",
	l: "w-8 h-6",
} as const satisfies Record<Size, string>;

/**
 * Renders a country flag from an [ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2)
 * country code, served as an SVG from ngrok's CDN. Inspired by
 * [react-flagpack](https://flagpack.xyz/docs/development/react).
 *
 * **When to use**
 * - Showing the country associated with a region, IP, billing address, or locale.
 * - Inside a select option, list row, or status pill that needs a quick visual cue.
 *
 * **When not to use**
 * - As a stand-in for language. Flags are not languages: Brazilian Portuguese is
 *   not "Portugal", and Spanish is not just "Spain". Use a language label instead.
 * - As decoration where the country isn't meaningful to the user.
 *
 * **Sizing.** `"s"` (16×12), `"m"` (20×15), and `"l"` (32×24, default) match
 * common inline, list, and table contexts. Pick the size that matches its
 * neighbors so the flag doesn't dominate or disappear.
 *
 * **Accessibility.** The underlying `<img>` is given `alt="flag for {code}"`.
 * If the country is decorative or already labeled in adjacent text, consider
 * passing `aria-hidden` via the wrapper `<div>` to avoid duplicate
 * announcements.
 *
 * **Loading.** Defaults to `loading="lazy"`. Use `loading="eager"` for flags
 * above the fold or in critical content.
 *
 * @useWhen Show the country of a region, an IP address, or a billing address as a flag, from its
 * two-letter country code.
 *
 * @do Narrow a country code from an API with `isCountryCode` before you pass it to `code`. Codes
 * are upper case, such as `"US"`, so `"us"` fails the check.
 * @do Pick `size="s"` beside a line of text and `size="m"` in a list row or a select option.
 * @do Pass `aria-hidden` when text beside the flag names the country.
 * @dont Cast a runtime string to `CountryCode`. A code that is not in the list, or a lower-case
 * code, loads no image. Narrow the string with `isCountryCode`.
 * @dont Keep the default `size` everywhere. The default `"l"` is 32×24 and is too large for a line
 * of text.
 * @dont Show a flag for a language, such as in a locale picker. A language is not a country: show
 * a language label.
 * @dont Use a flag emoji, such as a pair of regional indicator letters. Many Windows browsers show
 * them as two letters, not a flag. `Flag` shows the same image in each browser.
 *
 * @see https://mantle.ngrok.com/components/data-display/flag
 *
 * @example
 * ```tsx
 * import { Flag } from "@ngrok/mantle/flag";
 *
 * <Flag code="US" />
 * <Flag code="JP" size="m" loading="eager" />
 * <Flag code="CA" size="s" />
 *
 * // Inline next to a country label.
 * <span className="inline-flex items-center gap-2">
 *   <Flag code="GB" size="s" aria-hidden />
 *   <span>United Kingdom</span>
 * </span>
 * ```
 */
function Flag({
	"data-slot": dataSlot,
	//,
	className,
	code,
	size = "l",
	loading = "lazy",
	...props
}: Props) {
	const borderRadius = borderRadiusClasses[size];
	const sizing = sizingClasses[size];

	return (
		<div
			key="flag"
			data-slot={joinDataSlot(dataSlot, "flag")}
			className={cx("flag relative overflow-hidden", borderRadius, sizing, className)}
			{...props}
		>
			<div aria-hidden className={cx("absolute inset-0 border border-[#000]/10", borderRadius)} />
			{/* oxlint-disable-next-line mantle/img-dimensions -- Why: the sized wrapper reserves the box, and the image fills it. */}
			<img
				className="h-full w-full block object-cover"
				src={`${cdnOrigin}/flags/${size}/${code}.svg`}
				alt={`flag for ${code}`}
				loading={loading}
			/>
		</div>
	);
}

export {
	//,
	Flag,
};

export type {
	//,
	Props as FlagProps,
};
