"use client";

import { DesktopIcon } from "@ngrok/mantle-icons/Desktop";
import { MoonIcon } from "@ngrok/mantle-icons/Moon";
import { SunIcon } from "@ngrok/mantle-icons/Sun";
import type { SvgAttributes } from "../icon/types.js";
import { useAppliedTheme } from "../theme/theme-provider.js";
import type { Theme } from "../theme/themes.js";

/**
 * An icon that automatically adapts to the current applied theme.
 * - `light`: SunIcon
 * - `dark`: MoonIcon
 *
 * @see https://mantle.ngrok.com/components/data-display/icons
 *
 * @example
 * ```tsx
 * <AutoThemeIcon className="size-5" />
 * ```
 */
function AutoThemeIcon(props: SvgAttributes) {
	const appliedTheme = useAppliedTheme();

	return <ThemeIcon theme={appliedTheme} {...props} />;
}
type ThemeIconProps = SvgAttributes & {
	/** The theme whose icon to show. */
	theme: Theme;
};

/**
 * An icon that adapts to a specific theme.
 * It renders a different icon for each `theme`:
 * - `system`: DesktopIcon
 * - `light`: SunIcon
 * - `dark`: MoonIcon
 *
 * @see https://mantle.ngrok.com/components/data-display/icons
 *
 * @example
 * ```tsx
 * <ThemeIcon theme="system" />
 * ```
 */
function ThemeIcon({ theme, ...props }: ThemeIconProps) {
	switch (theme) {
		case "system":
			return <DesktopIcon {...props} />;
		case "light":
			return <SunIcon {...props} />;
		case "dark":
			return <MoonIcon {...props} />;
	}
}
export {
	//,
	AutoThemeIcon,
	ThemeIcon,
};
