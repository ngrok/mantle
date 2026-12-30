// Why: docs pages use the `MdxProvider` components without an import, so the MDX content mapper reads
// their types from this file (`providerImportSource` in tsconfig.json). At runtime, `@mdx-js/react` supplies them.
import type { ComponentProps, ReactNode } from "react";

import type { MdxComponents } from "./components/mdx-provider";

export declare function useMDXComponents(): Omit<MdxComponents, "DosAndDonts"> & {
	/**
	 * A page writes `<DosAndDonts />` as a marker with no children:
	 * `vite-plugins/mdx-dos-and-donts.ts` fills in the rules before MDX compiles the page.
	 */
	DosAndDonts: (props: Omit<ComponentProps<MdxComponents["DosAndDonts"]>, "children">) => ReactNode;
};
