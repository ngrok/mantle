import type { PropsWithChildren } from "react";
import {
	PreventWrongThemeFlashScript,
	ThemeProvider,
	getInitialHtmlThemeProps,
} from "@ngrok/mantle/theme";
import { useInitialHtmlThemeProps as otherHtmlProps } from "./other";

export function Layout({ children, ssrCookie }: PropsWithChildren<{ ssrCookie?: string }>) {
	const initialHtmlThemeProps = getInitialHtmlThemeProps({ className: "h-full", ssrCookie });
	return (
		<html lang="en" {...initialHtmlThemeProps}>
			<head>
				<PreventWrongThemeFlashScript />
			</head>
			<body>
				<ThemeProvider ssrCookie={ssrCookie}>{children}</ThemeProvider>
			</body>
		</html>
	);
}

export function Inline({ children }: PropsWithChildren) {
	return (
		<html lang="en" {...getInitialHtmlThemeProps({ forceTheme: "dark" })}>
			{children}
		</html>
	);
}

// negative: a local binding shadows the import
export function Shadowed() {
	const useInitialHtmlThemeProps = () => ({ className: "light" });
	return <html lang="en" {...useInitialHtmlThemeProps()} />;
}

// negative: another library's function keeps its call
export function Other() {
	return <html lang="en" {...otherHtmlProps()} />;
}
