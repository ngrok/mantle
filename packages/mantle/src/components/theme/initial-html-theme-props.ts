// Why no "use client": a server layout, such as a React Router RSC `ServerLayout`,
// calls this function. A client module would turn it into a client reference that throws there.
import { cx } from "../../utils/cx/cx.js";
import { canUseDOM } from "../browser-only/can-use-dom.js";
import { getStoredTheme, readDocumentCookie } from "./theme-storage.js";
import {
	type ResolvedTheme,
	type Theme,
	prefersDarkModeMediaQuery,
	resolveTheme,
} from "./themes.js";

/**
 * The theme props for the `<html>` element.
 */
type InitialHtmlThemeProps = {
	className: string;
	"data-applied-theme": ResolvedTheme;
	"data-theme": Theme;
};

type GetInitialHtmlThemePropsOptions = {
	/**
	 * Classes to merge with the theme class.
	 */
	className?: string;
	/**
	 * Pin the resolved theme in the returned props, bypassing the cookie and the
	 * OS. Mirror the same value you pass `PreventWrongThemeFlashScript` and
	 * `ThemeProvider`.
	 */
	forceTheme?: ResolvedTheme;
	/**
	 * The theme cookie of the request. Pass the pair that `extractThemeCookie`
	 * returns, or the raw `Cookie` header in server-only code. Loader data goes
	 * to the client, so a loader returns only the theme pair, never the whole
	 * header with its session cookies.
	 */
	ssrCookie?: string;
};

/**
 * Returns the theme props for the `<html>` element, so the server HTML carries
 * the stored theme and hydration does not mismatch.
 *
 * On the server, it reads only `ssrCookie`. A `"system"` theme renders as
 * light there, because the server cannot read the OS preference;
 * `PreventWrongThemeFlashScript` corrects it before first paint. In the
 * browser, it reads `document.cookie` (`ssrCookie` where cookies are blocked)
 * and the OS preference, so a layout that also renders on the client agrees
 * with what the script wrote.
 *
 * It is a plain function, not a hook: call it from a server component, a
 * client component, or a React Router `Layout`.
 *
 * @see https://mantle.ngrok.com/components/primitives/theme#getinitialhtmlthemeprops
 *
 * @example
 * ```tsx
 * // app/root.tsx
 * export function loader({ request }: Route.LoaderArgs) {
 *   return { ssrCookie: extractThemeCookie(request.headers.get("Cookie")) };
 * }
 *
 * export function Layout({ children }: PropsWithChildren) {
 *   const loaderData = useRouteLoaderData<typeof loader>("root");
 *   return (
 *     <html lang="en" {...getInitialHtmlThemeProps({ className: "h-full", ssrCookie: loaderData?.ssrCookie })}>
 *       <head>
 *         <PreventWrongThemeFlashScript />
 *       </head>
 *       <body>
 *         <ThemeProvider ssrCookie={loaderData?.ssrCookie}>{children}</ThemeProvider>
 *       </body>
 *     </html>
 *   );
 * }
 * ```
 */
function getInitialHtmlThemeProps({
	className = "",
	forceTheme,
	ssrCookie,
}: GetInitialHtmlThemePropsOptions = {}): InitialHtmlThemeProps {
	const browser = canUseDOM();
	const theme = getStoredTheme({
		cookie: browser ? (readDocumentCookie() ?? ssrCookie) : ssrCookie,
	});
	const prefersDarkMode = browser
		? (window.matchMedia?.(prefersDarkModeMediaQuery).matches ?? false)
		: false;
	const appliedTheme = forceTheme ?? resolveTheme(theme, { prefersDarkMode });

	return {
		className: cx(className, appliedTheme),
		"data-applied-theme": appliedTheme,
		"data-theme": theme,
	};
}

export {
	//,
	getInitialHtmlThemeProps,
};
