/**
 * The clock and the gates every collapse transition under `Sidebar.Nav`
 * shares, so the sidebar, its rows, and its labels move together. The nav's own
 * width transition keys its gate on itself (`not-data-hydrated:`); everything
 * inside keys on the nav's group. Bare utilities, so a consumer
 * `transition-none` or `duration-*` replaces the default through
 * tailwind-merge, and the `motion-reduce` rule wins on order at equal
 * specificity.
 */
const collapseTransitionClassName =
	"duration-200 ease-out-strong motion-reduce:transition-none group-not-data-hydrated/sidebar-nav:transition-none";

/**
 * The chrome every row in the panel shares: `Sidebar.ItemButton` and
 * `Sidebar.SearchTrigger`.
 *
 * Shared rather than duplicated because "these are the same row" *is* the
 * contract: a search row whose geometry drifts from the navigation rows below it
 * reads as a foreign control, and in the collapsed sidebar it has to be the
 * same 28px chip in the same column. Both parts add their own state styling on
 * top (`aria-current` for a nav row, the revealed shortcut hint for search).
 *
 * Why one string: `cx` caches a call by the identity of its string arguments.
 * An array argument skips that cache, and the call then joins and re-hashes a
 * fresh class string on every row render.
 */
const rowShapeClassName =
	"focus-visible:focus-ring flex w-full min-w-0 items-center gap-2 truncate rounded-md px-2 py-1 text-left font-normal text-body hover:text-strong hover:bg-neutral-500/10";

/** In the collapsed sidebar a row's name clips with no ellipsis, so a collapse shows no shimmer of dots. */
const railClipClassName = "group-not-data-expanded/sidebar-nav:text-clip";

/**
 * A row composed as a menu or dialog trigger stays highlighted while the
 * surface it opens is open, matching Sidebar.SwitcherTrigger.
 */
const rowExpandedClassName = "aria-expanded:bg-neutral-500/15 aria-expanded:text-strong";

/**
 * A row inside `Sidebar.DisclosureList`. It keeps the row shape in the
 * collapsed sidebar too: there the list is a flyout beside the rail, with room
 * for each label.
 */
const nestedRowClassName = `${rowShapeClassName} ${rowExpandedClassName}`;

/**
 * The 28px chip that a row in the collapsed sidebar turns into, with the
 * transition that runs on the sidebar's clock.
 */
const rowChipClassName = [
	// In the collapsed sidebar the row returns to its original 28px square
	// chip. ml-1 keeps body and footer icons aligned with their expanded
	// position and the switcher indicators.
	"group-not-data-expanded/sidebar-nav:ml-1",
	"group-not-data-expanded/sidebar-nav:w-7",
	"group-not-data-expanded/sidebar-nav:p-1",
	railClipClassName,
	// Why these three properties: the chip and the row trade width, padding,
	// and margin, and the sidebar's width runs on the same clock, so the row grows
	// with the sidebar instead of taking the row shape on the first frame. Colors
	// stay instant.
	`transition-[width,padding,margin] ${collapseTransitionClassName}`,
].join(" ");

const rowClassName = `${nestedRowClassName} ${rowChipClassName}`;

export {
	//,
	collapseTransitionClassName,
	nestedRowClassName,
	railClipClassName,
	rowChipClassName,
	rowClassName,
	rowExpandedClassName,
	rowShapeClassName,
};
