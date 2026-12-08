/**
 * Re-exports for the DisclosureNav component.
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav
 */

import * as DisclosureNavParts from "./disclosure-nav-parts.js";

/**
 * Site and app navigation that follows the WAI-ARIA disclosure navigation
 * pattern: a labeled `<nav>` with a list of links and disclosure buttons, and
 * a panel of links under each button. It is not a `role="menu"`: the links
 * stay in the Tab order, and the arrow keys only add shortcuts. Each link is
 * in the server HTML, also in a closed panel. One delegated listener set on
 * the `<nav>` runs the behavior, and a panel opens with no React render. Add
 * `DisclosureNav.Viewport` for a mega menu that morphs one surface between
 * panels.
 *
 * @useWhen Show a site or app header with links and panels of more links, such as a marketing mega menu.
 *
 * @siblings
 * - `Sidebar`: the app needs persistent vertical navigation to its top-level pages.
 * - `DropdownMenu`: the user picks an action from a menu, not a page to go to.
 * - `Tabs`: the user switches between peer views of one page.
 *
 * @do Pass `current` to the `DisclosureNav.Link` of the current page, or compose React Router's
 * `NavLink` with `asChild`, which sets `aria-current="page"` itself.
 * @do Put `DisclosureNav.ListTrigger` right before the top-level `DisclosureNav.List` for a header
 * that must fit a phone. Without it, the list stays in one row at each width.
 * @dont Build site navigation from a `DropdownMenu`, as Bootstrap navbar dropdowns and MUI `Menu`
 * do. A `role="menu"` moves focus between its items with the arrow keys only. `DisclosureNav` keeps
 * each link in the Tab order.
 * @dont Put a `DisclosureNav.Content` anywhere but right after its `DisclosureNav.Trigger`, in the
 * same `DisclosureNav.Item`. That order puts the links of the panel after the trigger in the Tab
 * order.
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav
 *
 * @example
 * Composition:
 * ```
 * DisclosureNav.Root
 * ├── DisclosureNav.ListTrigger
 * ├── DisclosureNav.List
 * │   └── DisclosureNav.Item
 * │       ├── DisclosureNav.Link
 * │       ├── DisclosureNav.Trigger
 * │       └── DisclosureNav.Content
 * │           └── DisclosureNav.List
 * │               └── DisclosureNav.Item
 * │                   └── DisclosureNav.Link
 * └── DisclosureNav.Viewport
 * ```
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
 * 			<DisclosureNav.Content>
 * 				<DisclosureNav.List>
 * 					<DisclosureNav.Item>
 * 						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
 * 					</DisclosureNav.Item>
 * 				</DisclosureNav.List>
 * 			</DisclosureNav.Content>
 * 		</DisclosureNav.Item>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing" current>
 * 				Pricing
 * 			</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * 	<DisclosureNav.Viewport />
 * </DisclosureNav.Root>
 * ```
 */
const DisclosureNav = DisclosureNavParts;

export {
	//,
	DisclosureNav,
};
