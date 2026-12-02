import { iconSlug } from "~/features/icon-names";

/**
 * The tiles of the icon grid as HTML, one `<li>` for each icon. Why a string:
 * React does not hydrate or diff the children of `dangerouslySetInnerHTML`,
 * so 1,512 tiles cost no hydration, and a search moves the tiles instead of
 * rendering them. The names are export names, so they need no escaping.
 *
 * @example
 * iconGridHtml({ names: ["Acorn"], spriteHref: "/icons/sprite.svg?v=1" });
 * // '<li><a href="/icons/acorn"><svg aria-hidden="true" fill="currentColor"><use href="/icons/sprite.svg?v=1#Acorn"></use></svg><span>Acorn</span></a></li>'
 */
export function iconGridHtml({
	names,
	spriteHref,
}: {
	names: readonly string[];
	spriteHref: string;
}): string {
	return names
		.map(
			(name) =>
				`<li><a href="/icons/${iconSlug(name)}"><svg aria-hidden="true" fill="currentColor"><use href="${spriteHref}#${name}"></use></svg><span>${name}</span></a></li>`,
		)
		.join("");
}

/** The tile of each icon slug, read from the server HTML the first time a list is shown. */
const tilesByList = new WeakMap<HTMLUListElement, Map<string, HTMLLIElement>>();

function tilesOf(list: HTMLUListElement): Map<string, HTMLLIElement> {
	const known = tilesByList.get(list);
	if (known != null) {
		return known;
	}
	const tiles = new Map<string, HTMLLIElement>();
	for (const tile of list.querySelectorAll<HTMLLIElement>(":scope > li")) {
		const path = tile.querySelector("a")?.getAttribute("href") ?? "";
		tiles.set(path.slice("/icons/".length), tile);
	}
	tilesByList.set(list, tiles);
	return tiles;
}

/**
 * Shows the tiles of `names` in `list`, in that order, and marks the tile of
 * `currentSlug` when it is shown. It moves the tiles that `iconGridHtml`
 * rendered and creates none. When the order is already right, it changes no node.
 *
 * @example
 * showIcons(list, { names: ["Trash", "TrashSimple"], currentSlug: "trash" });
 */
export function showIcons(
	list: HTMLUListElement,
	{ names, currentSlug }: { names: readonly string[]; currentSlug: string | undefined },
): void {
	const tiles = tilesOf(list);
	const shown = names.flatMap((name) => tiles.get(iconSlug(name)) ?? []);
	const children = list.children;
	const isInOrder =
		children.length === shown.length && shown.every((tile, index) => children[index] === tile);
	if (!isInOrder) {
		// Why: moving a node blurs it, so focus goes back to the tile, or to the first tile when the filter removed it.
		const focused = list.contains(document.activeElement) ? document.activeElement : null;
		list.replaceChildren(...shown);
		if (focused instanceof HTMLElement) {
			const target = list.contains(focused) ? focused : shown[0]?.firstElementChild;
			if (target instanceof HTMLElement) {
				target.focus({ preventScroll: true });
			}
		}
	}
	// Why each tile: a tile that a search removed can still hold the marker.
	for (const tile of tiles.values()) {
		tile.firstElementChild?.removeAttribute("aria-current");
	}
	const current = currentSlug == null ? undefined : tiles.get(currentSlug);
	if (current?.parentElement === list) {
		current.firstElementChild?.setAttribute("aria-current", "page");
	}
}
