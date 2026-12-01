import { getInitialHtmlThemeProps as useHtmlThemeProps } from "@ngrok/mantle/theme";
import { getInitialHtmlThemeProps } from "@ngrok/mantle/theme";

export function useRootProps(ssrCookie?: string) {
	return getInitialHtmlThemeProps({ ssrCookie });
}

// an aliased import keeps its alias, so its call stays
export function useAliasedRootProps() {
	return useHtmlThemeProps();
}

// negative: a local binding shadows the import
export function useBuild() {
	const useInitialHtmlThemeProps = () => ({ className: "light" });
	return useInitialHtmlThemeProps();
}
