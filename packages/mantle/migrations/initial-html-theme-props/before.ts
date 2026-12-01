import { useInitialHtmlThemeProps as useHtmlThemeProps } from "@ngrok/mantle/theme";
import { useInitialHtmlThemeProps } from "@ngrok/mantle/theme";

export function useRootProps(ssrCookie?: string) {
	return useInitialHtmlThemeProps({ ssrCookie });
}

// a reference that is not a call reads the import too
export const rootPropsGetter = useInitialHtmlThemeProps;

// an aliased import keeps its alias, so its call stays
export function useAliasedRootProps() {
	return useHtmlThemeProps();
}

// negative: a local binding shadows the import
export function useBuild() {
	const useInitialHtmlThemeProps = () => ({ className: "light" });
	return useInitialHtmlThemeProps();
}
