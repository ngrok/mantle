import { timeZoneScript } from "./time-zone.js";

/**
 * The inline script that writes the time zone cookie before hydration. Place
 * it in `<head>`, next to `PreventWrongThemeFlashScript`. On an `ngrok.com` or
 * `ngrok.ai` host, the cookie covers every subdomain of that site.
 *
 * @see https://mantle.ngrok.com/components/preview/time-zone#timezonescript
 *
 * @example
 * ```tsx
 * import { TimeZoneScript } from "@ngrok/mantle/time-zone";
 *
 * <head>
 * 	<TimeZoneScript nonce={nonce} />
 * </head>
 * ```
 */
function TimeZoneScript({ nonce }: { nonce?: string }) {
	return (
		<script
			dangerouslySetInnerHTML={{ __html: timeZoneScript }}
			nonce={nonce}
			suppressHydrationWarning
		/>
	);
}

export {
	//,
	TimeZoneScript,
};
