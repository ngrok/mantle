import { joinDataSlot } from "../../utils/data-slot.js";
import { cx } from "../../utils/cx/cx.js";
import { Separator } from "../separator/separator.js";
import { Slot } from "../slot/index.js";
import { collapseTransitionClassName, rowClassName } from "./classes.js";
import type {
	SidebarBodyProps,
	SidebarFooterProps,
	SidebarHeaderProps,
	SidebarItemProps,
	SidebarSearchTriggerProps,
	SidebarSeparatorProps,
	SidebarSwitcherTriggerProps,
} from "./sidebar.js";

/**
 * The top container of a `Sidebar.Nav`, pinned above the scrollable
 * `Sidebar.Body`. Typically holds an app/product switcher built from
 * `Sidebar.SwitcherTrigger` composed with a `DropdownMenu` or `Dialog`.
 *
 * Its **first child** owns a band exactly `--sidebar-header-height` tall
 * (default `4.5rem`) and centers inside it. When a sidebar header is composed
 * inside an `AppLayout`, the toolbar derives its own height from the same
 * variable, so overriding it at a shared ancestor (e.g. `AppLayout.Root`) moves
 * the switcher row and the toolbar together and the alignment holds by
 * construction.
 *
 * Every child after the first stacks flush below the band in its own row, the
 * way rows stack in `Sidebar.Footer`: the band's own lower half is the space
 * between them. The header grows to fit them. The band, and with it the toolbar,
 * stays the height of the switcher row alone, so a search row pinned under the
 * switcher (`Sidebar.SearchTrigger`) needs no override and no hand-copied
 * padding.
 *
 * The alignment is positional: keep the aligned row as the header's first direct
 * child. A wrapper around both rows takes the band itself. A first row taller
 * than the band overflows it. Raise the variable instead.
 *
 * **CSS variables (public API):**
 *
 * | CSS Variable | Default | Description |
 * | --- | --- | --- |
 * | `--sidebar-header-height` | `4.5rem` | The first child's band (72px): the height an `AppLayout.Header` toolbar matches, not a cap on the header, which grows for every row after the first. Set it on a common ancestor of the sidebar and `AppLayout.Header`, not on `Sidebar.Nav`, so both rows read one value. |
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarheader
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const Header = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	...props
}: SidebarHeaderProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-header")}
			className={cx(
				// Why grid: the first track is exactly --sidebar-header-height, so the
				// first child owns the band an AppLayout.Header toolbar sizes itself
				// against (see AppLayout.Header) while every later child gets its own
				// auto track below it. A search row stacks under the switcher without
				// moving it off that band, and neither row needs a token override. The
				// single minmax(0,1fr) column keeps a long switcher label truncating
				// instead of widening the track.
				// No gap: the band's own lower half already separates the first row from
				// the next, the way Sidebar.Footer stacks its rows flush.
				"grid grid-cols-1 grid-rows-(--sidebar-header-height,4.5rem) shrink-0 items-center px-3",
				// When expanded, the adjacent AppLayout.Content contributes the
				// trailing card gutter with its own margin, so trim the sidebar's
				// own trailing inset to keep dividers and rows optically centered
				// between the viewport edge and content card.
				"group-data-expanded/sidebar-nav:pr-1",
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * The scrollable middle region of a `Sidebar.Nav`, growing to fill the space
 * between `Sidebar.Header` and `Sidebar.Footer`. Holds the navigation
 * `Sidebar.Group` children. Overflowing edges fade out via the
 * `scroll-fade-y` mask; inside the collapsed sidebar it hides the scrollbar
 * and its reserved gutter, so the fade is the only overflow signal.
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarbody
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const Body = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	...props
}: SidebarBodyProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-body")}
			className={cx(
				// pt-1.5 (not pt-0) keeps the first row's focus ring inside the
				// scrollport instead of clipping it at scrollTop=0; scroll-py-6
				// makes focus-triggered scrolling land rows clear of the
				// scroll-fade-y mask's 1.5rem fade zones, so a keyboard user's
				// focus ring is never faded out mid-list.
				"scrollbar scrollbar-gutter-stable scroll-fade-y flex-1 scroll-py-6 between:mbe-2 overflow-y-auto overflow-x-hidden px-3 pt-1.5 pb-4",
				// Match Header/Footer trailing geometry when expanded. The padding moves
				// on the sidebar's clock, so the rows' available width never jumps.
				"group-data-expanded/sidebar-nav:pr-1",
				"transition-[padding]",
				collapseTransitionClassName,
				// The collapsed sidebar is too narrow for a scrollbar: hide it (and drop
				// the reserved gutter, which would off-center the icons) and let
				// the scroll fade signal the overflow instead.
				"group-not-data-expanded/sidebar-nav:scrollbar-none",
				"group-not-data-expanded/sidebar-nav:scrollbar-gutter-auto",
				"group-not-data-expanded/sidebar-nav:[&::-webkit-scrollbar]:hidden",
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * The bottom container of a `Sidebar.Nav`, pinned below the scrollable
 * `Sidebar.Body`. Typically holds cross-product items and the account/user
 * switcher row (`Sidebar.SwitcherTrigger` with an
 * [Avatar](https://mantle.ngrok.com/components/data-display/avatar)).
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarfooter
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const Footer = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	...props
}: SidebarFooterProps) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-footer")}
			className={cx(
				"shrink-0 px-3 pt-3 pb-3.5",
				// Match Header/Body trailing geometry when expanded.
				"group-data-expanded/sidebar-nav:pr-1",
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * A single `<li>` row of a `Sidebar.List`. A plain wrapper: the interactive
 * element is the `Sidebar.ItemButton` child, so props, `ref`, and `className`
 * all target the list item itself.
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebaritem
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const Item = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	...props
}: SidebarItemProps) => {
	const Comp = asChild ? Slot : "li";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-item")}
			className={cx("list-none", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * The search row: the row that opens a search or command palette.
 *
 * Put it at the top of `Sidebar.Body`, above the first `Sidebar.Group`: it lands
 * in the same `px-3` gutter as the navigation rows, so it shares their column in
 * both panel states, and it scrolls with them.
 *
 * `Sidebar.Header`, under the switcher, also works, and pins the row above the
 * scrolling body instead. The switcher stays the header's first child, so it
 * keeps the `--sidebar-header-height` band an `AppLayout.Header` toolbar
 * matches, and this row takes the next row down. The header grows for it, so
 * nothing needs a token override. The header reserves no scrollbar gutter, so on
 * a platform whose scrollbars take space the row runs wider than the navigation
 * rows below it, which sit inside `Sidebar.Body`'s reserved gutter.
 *
 * It is deliberately a navigation row and not a text field. The row is the same
 * chrome as a `Sidebar.ItemButton` (same height, padding, radius, hover, and
 * the same 28px chip in the collapsed sidebar), because a search entry point
 * in a sidebar is one of the rows, not a form control wedged among them. The
 * `shortcut` hint appears on hover or focus and is otherwise invisible, which
 * keeps the resting panel quiet.
 *
 * A styled button only. It is not wired to any state. Compose it with
 * [`Command.SearchTrigger`](https://mantle.ngrok.com/components/navigation/command#commandsearchtrigger),
 * which supplies the dialog wiring, `aria-keyshortcuts`, and the behavior that
 * makes typing or pasting into the row open the palette with that text already
 * in the query. Wrap the pair in `Sidebar.Tooltip` so the row keeps a visible
 * label once the panel collapses.
 *
 * Like every row, the collapsed sidebar clips everything after the leading icon rather than
 * removing it, so the button keeps its accessible name as a chip.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"sidebar-search-trigger"` | On the row element. |
 * | `data-slot` | `"sidebar-search-trigger-label"` | On the `<span>` wrapping `children` on the default `button` path. Absent under `asChild`, which renders no sibling. Always `display: contents`, so your icon and label stay flex items of the row. |
 * | `data-slot` | `"sidebar-search-trigger-shortcut"` | On the chord chips. Always present on the default `button` path, and `display: none` while it is empty. Absent under `asChild`, where the props union forbids `shortcut`. Carries `translate="no"`: a chord is a key name, not prose. |
 * | `aria-expanded` | `"true"` \| `"false"` | **Read, not stamped**: supplied by the composing `Command.SearchTrigger` / `Dialog.Trigger`. The row stays highlighted while its palette is open. |
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarsearchtrigger
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Command.DialogRoot>
 *     <Sidebar.Nav aria-label="Main">
 *       <Sidebar.Header>
 *         <Sidebar.SwitcherTrigger>
 *           <GlobeIcon />
 *           <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *         </Sidebar.SwitcherTrigger>
 *       </Sidebar.Header>
 *       <Sidebar.Body>
 *         <Sidebar.Tooltip label="Search">
 *           <Command.SearchTrigger>
 *             <Sidebar.SearchTrigger
 *               shortcut={
 *                 <>
 *                   <MetaKey />
 *                   <Kbd>K</Kbd>
 *                 </>
 *               }
 *             >
 *               <MagnifyingGlassIcon />
 *               <span className="min-w-0 flex-1 truncate">Search</span>
 *             </Sidebar.SearchTrigger>
 *           </Command.SearchTrigger>
 *         </Sidebar.Tooltip>
 *         <Sidebar.Group>
 *           <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *           <Sidebar.List>
 *             <Sidebar.Item>
 *               <Sidebar.ItemButton asChild current>
 *                 <a href="/endpoints">
 *                   <GraphIcon />
 *                   Endpoints
 *                 </a>
 *               </Sidebar.ItemButton>
 *             </Sidebar.Item>
 *           </Sidebar.List>
 *         </Sidebar.Group>
 *       </Sidebar.Body>
 *     </Sidebar.Nav>
 *     <Command.DialogContent>
 *       <Command.Input placeholder="Search endpoints, agents, and settings..." />
 *       <Command.List>
 *         <Command.Empty>No results found.</Command.Empty>
 *       </Command.List>
 *     </Command.DialogContent>
 *   </Command.DialogRoot>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const SearchTrigger = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	shortcut,
	type,
	...props
}: SidebarSearchTriggerProps) => {
	const Comp = asChild ? Slot : "button";

	// Why branch on `asChild` and not on `shortcut`: the `asChild` case hands
	// `Slot` exactly one child, and `Children.only` rejects a second. Branching
	// on `shortcut` instead flipped the child list between `children` and a
	// Fragment, so React deleted every child when a chord arrived. A
	// translated label is reparented by then, so that removal throws.
	// decisions/2026-08-04-translation-safe-label-wrappers.md
	const content = asChild ? (
		children
	) : (
		<>
			{/* Why the label span: the chord span below never unmounts, so without
			    this one a bare text label is not a lone child and a consumer's own
			    swap throws on a translated page.
			    decisions/2026-08-04-translation-safe-label-wrappers.md */}
			<span data-slot="sidebar-search-trigger-label" className="contents">
				{children}
			</span>
			<span
				aria-hidden
				data-slot="sidebar-search-trigger-shortcut"
				// Why translate="no": a chord is a key name, not prose.
				translate="no"
				// -mr-1 pulls the chips to the row's optical edge past the row
				// padding; the reveal is CSS-only so nothing re-renders on hover.
				className={cx(
					"pointer-events-none -mr-1 ml-auto inline-flex shrink-0 items-center gap-0.5 opacity-0 select-none",
					"group-hover:opacity-100 group-focus-visible:opacity-100",
					// The collapsed sidebar has room for the icon and nothing else, and the chord is
					// already announced via aria-keyshortcuts, so drop the hint outright
					// instead of letting it fight the 28px chip.
					"group-not-data-expanded/sidebar-nav:hidden",
					// Quiet inline keys here rather than the standalone chips `Kbd`
					// renders elsewhere.
					"[&_kbd]:text-body [&_kbd]:h-5 [&_kbd]:min-w-5 [&_kbd]:bg-neutral-500/20 [&_kbd]:px-1 [&_kbd]:text-xs [&_kbd]:font-normal",
					// With no chord the span is empty, and `display: none` keeps it out
					// of the row's flex formatting context so it costs no gap.
					"empty:hidden",
				)}
			>
				{shortcut}
			</span>
		</>
	);

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-search-trigger")}
			type={asChild ? type : (type ?? "button")}
			className={cx(
				// `group` scopes the shortcut hint's reveal to this row.
				"group",
				rowClassName,
				// The leading magnifier matches a nav row's leading icon, hover
				// brightening included. Without it the row's label lifts to
				// `text-strong` while its icon stays muted, which no nav row does.
				// Why both forms: the label span makes a consumer's icon a grandchild
				// on the `button` path, and `asChild` renders no label span at all, so
				// each path needs the selector that reaches its own leading icon.
				"[&>svg:first-child]:text-muted hover:[&>svg:first-child]:text-strong",
				"[&>svg:first-child]:size-5",
				"[&>[data-slot=sidebar-search-trigger-label]>svg:first-child]:text-muted",
				"hover:[&>[data-slot=sidebar-search-trigger-label]>svg:first-child]:text-strong",
				"[&>[data-slot=sidebar-search-trigger-label]>svg:first-child]:size-5",
				"[&_svg]:shrink-0",
				className,
			)}
			{...props}
		>
			{content}
		</Comp>
	);
};

/**
 * The styled row for the sidebar's switchers: the app/product switcher in
 * `Sidebar.Header` and the account/user row in `Sidebar.Footer`. A styled
 * button only: it is not wired to any state. Compose it with
 * `DropdownMenu.Trigger asChild` or `Dialog.Trigger asChild`, which supply
 * the open state (`aria-expanded` styling comes for free from those
 * primitives).
 *
 * Inside the collapsed sidebar, the row collapses to its **first child
 * element**, the leading visual (product icon, account avatar), and the
 * remaining children become visually hidden while staying in the
 * accessibility tree, so the button's accessible name is unchanged. Wrap
 * loose text in an element (e.g. a `<span>`) so it participates.
 *
 * A menu opened from the row should be as wide as the row. `width="trigger"`
 * does that while the panel is expanded, but the row shrinks to a 36px chip in
 * the collapsed sidebar and would drag the menu down to it. Floor the menu at the
 * expanded row width with `className="min-w-(--sidebar-row-width)"`, the
 * token `mantle.css` declares at `:root` for exactly this, since the menu
 * renders in a portal and inherits nothing from the panel.
 *
 * - The floor is a no-op while the panel is expanded: the row already measures that wide.
 * - In the mobile sheet the floor is inert as long as the sheet's row is the wider of the two: `--sidebar-width-mobile` minus `1.5rem` and the sheet's 1px border, vs `--sidebar-width` minus `1rem` (263px vs 192px at the defaults).
 * - Widen `--sidebar-width-mobile` whenever you widen `--sidebar-width`, or the floor overhangs the sheet.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `aria-expanded` | `"true"` \| `"false"` | **Read, not stamped**: supplied by the composing `DropdownMenu.Trigger` / `Dialog.Trigger`. The row styles against it so it stays highlighted while its menu is open. |
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarswitchertrigger
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const SwitcherTrigger = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	type,
	...props
}: SidebarSwitcherTriggerProps) => {
	const Comp = asChild ? Slot : "button";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "sidebar-switcher-trigger")}
			type={asChild ? type : (type ?? "button")}
			className={cx(
				"text-body hover:text-strong hover:bg-neutral-500/10 flex w-full min-w-0 items-center gap-2 rounded-[0.625rem] py-1 pr-1.5 pl-1 text-left font-medium",
				"aria-expanded:bg-neutral-500/15 aria-expanded:text-strong",
				"focus-visible:focus-ring",
				// The leading account/product tile uses rounded-md (6px) and
				// sits 4px from the edge, so the outer switcher radius is 10px.
				// Product/account indicators are a little larger than their
				// source components by default; the tighter padding keeps the
				// switcher row at the same net 36px height while preserving
				// prototype spacing on the trailing action icon.
				"[&>:first-child]:size-7",
				// In the collapsed sidebar only the leading visual (product
				// icon, account avatar) stays visible; the rest goes sr-only:
				// visually gone but still part of the button's accessible name.
				// w-9 keeps the leading visual centered in the same 36px chip as
				// the switcher row.
				"group-not-data-expanded/sidebar-nav:w-9",
				"group-not-data-expanded/sidebar-nav:p-1",
				"group-not-data-expanded/sidebar-nav:[&>:not(:first-child)]:sr-only",
				// The chip and the row trade width and padding on the sidebar's clock, so
				// the switcher grows with the sidebar instead of snapping to the row shape.
				"transition-[width,padding]",
				collapseTransitionClassName,
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * An inset hairline between sidebar regions. Composes the mantle `Separator`,
 * staying aligned with the `px-3` content padding of `Sidebar.Body` and
 * `Sidebar.Footer` (it deliberately does not run edge to edge) with `my-3`
 * breathing room above and below. In the collapsed sidebar it narrows to the 36px chip
 * width of `Sidebar.SwitcherTrigger`, 8px wider than the collapsed sidebar's 28px row chips,
 * so it stays optically centered between the viewport edge and the content
 * card.
 *
 * **Data attributes:**
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-orientation` | `"horizontal"` \| `"vertical"` | Read, not stamped: `Separator` reflects its `orientation` prop, `"horizontal"` by default, after a `HorizontalSeparatorGroup` ancestor wins. |
 * | `data-separator` | present | Read, not stamped: presence-only, from `Separator`. Lets a `HorizontalSeparatorGroup` exempt it from `shrink-0`. |
 *
 * @see https://mantle.ngrok.com/components/navigation/sidebar#sidebarseparator
 *
 * @example
 * ```tsx
 * <Sidebar.Root>
 *   <Sidebar.Nav aria-label="Main">
 *     <Sidebar.Header>
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <GlobeIcon />
 *             <span className="text-strong min-w-0 flex-1 truncate text-base">Universal Gateway</span>
 *             <CaretDownIcon className="text-muted size-4 shrink-0" />
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Header>
 *     <Sidebar.Body>
 *       <Sidebar.Group>
 *         <Sidebar.GroupLabel>Traffic</Sidebar.GroupLabel>
 *         <Sidebar.List>
 *           <Sidebar.Item>
 *             <Sidebar.ItemButton asChild current>
 *               <a href="/endpoints">
 *                 <GraphIcon />
 *                 Endpoints
 *               </a>
 *             </Sidebar.ItemButton>
 *           </Sidebar.Item>
 *         </Sidebar.List>
 *       </Sidebar.Group>
 *     </Sidebar.Body>
 *     <Sidebar.Footer>
 *       <Sidebar.Separator />
 *       <DropdownMenu.Root>
 *         <DropdownMenu.Trigger asChild>
 *           <Sidebar.SwitcherTrigger>
 *             <Avatar.Root appearance="square" colorSeed="acc_123">
 *               <Avatar.Fallback name="Acme Corp" />
 *             </Avatar.Root>
 *             <span className="text-strong min-w-0 flex-1 truncate text-sm font-medium">Acme Corp</span>
 *           </Sidebar.SwitcherTrigger>
 *         </DropdownMenu.Trigger>
 *         <DropdownMenu.Content width="trigger" className="min-w-(--sidebar-row-width)">…</DropdownMenu.Content>
 *       </DropdownMenu.Root>
 *     </Sidebar.Footer>
 *   </Sidebar.Nav>
 *   <Sidebar.Trigger />
 * </Sidebar.Root>
 * ```
 */
const SidebarSeparator = ({
	className,
	"data-slot": dataSlot,
	...props
}: SidebarSeparatorProps) => (
	<Separator
		data-slot={joinDataSlot(dataSlot, "sidebar-separator")}
		className={cx(
			"my-3",
			"group-not-data-expanded/sidebar-nav:w-9",
			// The rule shortens to the chip's width on the sidebar's clock, with the rows.
			"transition-[width]",
			collapseTransitionClassName,
			className,
		)}
		{...props}
	/>
);

export {
	//,
	Header,
	Body,
	Footer,
	Item,
	SearchTrigger,
	SwitcherTrigger,
	SidebarSeparator,
};
