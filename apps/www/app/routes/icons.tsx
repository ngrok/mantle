import { FocusShortcut } from "@ngrok/mantle/focus-shortcut";
import { useIsHydrated } from "@ngrok/mantle/hooks";
import { Input, InputCapture } from "@ngrok/mantle/input";
import { Main } from "@ngrok/mantle/main";
import { cx } from "@ngrok/mantle/cx";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { useQuery } from "@tanstack/react-query";
import {
	type KeyboardEvent,
	startTransition,
	useDeferredValue,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { href, Link, Outlet, useNavigate, useParams, useSearchParams } from "react-router";
import { PageContainer } from "~/components/page-container";
import {
	iconCategories,
	iconNames,
	iconSearchIndexHref,
	regularSpriteHref,
} from "~/features/icon-catalog.server";
import { iconGridHtml, showIcons } from "~/features/icon-grid";
import { parseIconSearchIndex, searchIcons } from "~/features/icon-search";
import { canonicalHref } from "~/utilities/canonical-origin";
import type { Route } from "./+types/icons";

export function meta({ loaderData }: Route.MetaArgs) {
	const title = "Icons";
	const description = `Search all ${loaderData?.names.length ?? ""} Phosphor icons in @ngrok/mantle-icons by name, tag, or category, and copy the import and the JSX for mantle.`;
	const url = canonicalHref(href("/icons"));
	const pageTitle = `${title} - @ngrok/mantle`;
	return [
		{ title: pageTitle },
		{ name: "description", content: description },
		{ property: "og:title", content: pageTitle },
		{ name: "twitter:title", content: pageTitle },
		{ property: "og:description", content: description },
		{ name: "twitter:description", content: description },
		{ tagName: "link" as const, rel: "canonical", href: url },
		{ name: "og:url", property: "og:url", content: url },
		{ name: "twitter:url", content: url },
	];
}

/**
 * The names that the grid renders, and the URLs of the sprite and the search
 * index. Why no tags here: the grid needs only the names to hydrate, and the
 * page fetches the tags after it hydrates.
 */
export function loader() {
	return {
		names: iconNames,
		categories: iconCategories,
		spriteHref: regularSpriteHref,
		searchIndexHref: iconSearchIndexHref,
	};
}

/** Why never: the names and the URLs change only with a deploy, and a `?q=` write must not refetch them. */
export function shouldRevalidate() {
	return false;
}

/**
 * Moves focus between the tiles of the grid with the arrow keys, Home, and
 * End. Why measure rows: the column count follows the width of the grid. Why
 * no `offsetTop`: `content-visibility` makes each tile its own offset parent.
 */
function moveTileFocus(event: KeyboardEvent<HTMLUListElement>) {
	const tiles = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>(":scope > li > a")];
	const index = tiles.findIndex((tile) => tile === document.activeElement);
	// Why the modifiers: Alt+ArrowLeft and others are browser shortcuts, such as Back.
	if (index === -1 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
		return;
	}
	const top = tiles[0]?.getBoundingClientRect().top;
	const firstOfRowTwo = tiles.findIndex((tile) => tile.getBoundingClientRect().top !== top);
	// Why infinity on one row: ArrowUp and ArrowDown then leave focus where it is.
	const columnCount = firstOfRowTwo === -1 ? Number.POSITIVE_INFINITY : firstOfRowTwo;
	const next = {
		ArrowLeft: index - 1,
		ArrowRight: index + 1,
		ArrowUp: index - columnCount,
		ArrowDown: index + columnCount,
		Home: 0,
		End: tiles.length - 1,
	}[event.key];
	if (next == null) {
		return;
	}
	event.preventDefault();
	// Why no clamp: a key with no tile in its direction leaves focus where it is.
	tiles[next]?.focus();
}

/**
 * Whether the grid can filter by the category in the URL. Only the search
 * index knows each icon's categories, so the grid shows every icon until
 * the index loads, and after it fails to load.
 */
function readCategoryState({
	isCategory,
	isError,
	hasIndex,
}: {
	isCategory: boolean;
	isError: boolean;
	hasIndex: boolean;
}): "none" | "loading" | "failed" | "ready" {
	if (!isCategory) {
		return "none";
	}
	if (isError) {
		return "failed";
	}
	return hasIndex ? "ready" : "loading";
}

/**
 * The searchable grid of `@ngrok/mantle-icons`. The server renders every
 * tile, so the page is complete and indexable before it hydrates. The search
 * reads `?q=` and `?category=` after hydration, because the prerendered HTML
 * has no query.
 */
export default function IconsPage({ loaderData }: Route.ComponentProps) {
	const { names, categories, spriteHref, searchIndexHref } = loaderData;
	const isHydrated = useIsHydrated();
	const searchIndex = useQuery({
		queryKey: [searchIndexHref],
		queryFn: async ({ signal }) => {
			const response = await fetch(searchIndexHref, { signal });
			if (!response.ok) {
				throw new Error(`The icon search index answered ${response.status}`);
			}
			return parseIconSearchIndex(await response.text());
		},
		staleTime: Number.POSITIVE_INFINITY,
	});
	const entries = useMemo(() => {
		// Why names only until the index loads, or when it fails: a search by name still works.
		if (searchIndex.data == null) {
			return names.map((name) => ({ name, keywords: "", categories: [] as string[] }));
		}
		// Why: an index from another deploy can add an icon that this page has no tile for, or omit one that it has.
		const byName = new Map(searchIndex.data.map((entry) => [entry.name, entry]));
		return names.map((name) => byName.get(name) ?? { name, keywords: "", categories: [] });
	}, [names, searchIndex.data]);
	const navigate = useNavigate();
	const { slug } = useParams();
	const [searchParams, setSearchParams] = useSearchParams();
	const urlQuery = searchParams.get("q") ?? "";
	const [query, setQuery] = useState(urlQuery);
	// The `q` this page last wrote. When the URL comes back with it, the typed text stays.
	const [writtenQuery, setWrittenQuery] = useState(urlQuery);
	const [previousUrlQuery, setPreviousUrlQuery] = useState(urlQuery);
	if (urlQuery !== previousUrlQuery) {
		setPreviousUrlQuery(urlQuery);
		if (urlQuery !== writtenQuery) {
			setQuery(urlQuery);
			setWrittenQuery(urlQuery);
		}
	}
	/**
	 * Writes the typed text to `?q=` at once. Why no debounce: a timer that
	 * fires during a tile's navigation would cancel it. Each write replaces the
	 * last one, and the routes do not revalidate on `q`, so a write fetches nothing.
	 */
	function writeQuery(nextQuery: string, { clearCategory }: { clearCategory: boolean }) {
		setQuery(nextQuery);
		setWrittenQuery(nextQuery);
		startTransition(() => {
			setSearchParams(
				(current) => {
					const next = new URLSearchParams(current);
					if (nextQuery === "") {
						next.delete("q");
					} else {
						next.set("q", nextQuery);
					}
					if (clearCategory) {
						next.delete("category");
					}
					return next;
				},
				{ replace: true, preventScrollReset: true },
			);
		});
	}
	// Why gate on hydration: the prerendered HTML has no query, so the first client render must match it.
	const shownQuery = isHydrated ? query : "";
	const category = isHydrated ? searchParams.get("category") : null;
	const deferredQuery = useDeferredValue(shownQuery);
	const isCategory = categories.some((item) => item.name === category);
	// Why: an unknown category filters nothing, so the links show All as current.
	const selectedCategory = isCategory ? category : null;
	const categoryState = readCategoryState({
		isCategory,
		isError: searchIndex.isError,
		hasIndex: searchIndex.data != null,
	});
	const listRef = useRef<HTMLUListElement>(null);
	const previousSlugRef = useRef(slug);
	// Why memo: React compares this prop by identity, and a new object replaces every tile.
	const gridHtml = useMemo(
		() => ({ __html: iconGridHtml({ names, spriteHref }) }),
		[names, spriteHref],
	);
	// Why memo: a new array on each keystroke would make the effect move every tile for the old query.
	const visible = useMemo(
		() =>
			searchIcons(
				categoryState === "ready"
					? entries.filter((entry) => category != null && entry.categories.includes(category))
					: entries,
				deferredQuery,
			),
		[entries, categoryState, category, deferredQuery],
	);
	const isIndexLoading = searchIndex.data == null && !searchIndex.isError;
	const countText =
		visible.length === names.length
			? `${names.length} icons`
			: `${visible.length} of ${names.length} icons`;
	const resultsText = {
		// Why: until the index loads, a word that is only a tag matches no name.
		none: visible.length === 0 && isIndexLoading ? "Loading the tags…" : countText,
		ready: countText,
		loading: "Loading the categories…",
		failed: "The category filter is not available. Search by name still works.",
	}[categoryState];
	// Why the hydration guard: the prerendered links have no query, so the first client render must match.
	const linkParams = new URLSearchParams(isHydrated ? searchParams : undefined);
	if (shownQuery === "") {
		linkParams.delete("q");
	} else {
		linkParams.set("q", shownQuery);
	}

	// Why an effect: the tiles live outside React (see `iconGridHtml`), so the search moves them after each render.
	useEffect(() => {
		const list = listRef.current;
		if (list == null) {
			return;
		}
		showIcons(list, { names: visible, currentSlug: slug });
		// Why: closing the panel removes the focused element, so focus goes back to the icon or the search.
		const closedSlug = previousSlugRef.current;
		previousSlugRef.current = slug;
		if (closedSlug != null && slug == null && document.activeElement === document.body) {
			const tile = list.querySelector<HTMLAnchorElement>(
				`:scope > li > a[href="/icons/${closedSlug}"]`,
			);
			(tile ?? document.querySelector<HTMLInputElement>("#icon-search"))?.focus();
		}
	}, [visible, slug]);

	return (
		<PageContainer>
			<Main className="pb-16">
				<header className="max-w-3xl">
					<h1 className="text-strong text-4xl font-medium sm:text-5xl">Icons</h1>
					<p className="text-body mt-4 text-lg leading-relaxed text-pretty">
						Every icon in <code translate="no">@ngrok/mantle-icons</code>: {names.length} Phosphor
						icons in six weights. Each weight is its own module, with no client code. Pick an icon
						to copy its import and its JSX for mantle.
					</p>
				</header>

				<search className="mt-8 flex flex-col gap-3">
					<FocusShortcut.Root>
						<Input className="max-w-xl">
							<MagnifyingGlassIcon />
							<FocusShortcut.Field>
								<InputCapture
									id="icon-search"
									type="search"
									aria-label="Search icons"
									aria-controls="icon-grid"
									placeholder={`Search ${names.length} icons by name, tag, or category`}
									autoComplete="off"
									value={shownQuery}
									onChange={(event) => writeQuery(event.target.value, { clearCategory: false })}
									onKeyDown={(event) => {
										// Why `isComposing`: ArrowDown picks an IME candidate while the user composes.
										if (event.key === "ArrowDown" && !event.nativeEvent.isComposing) {
											event.preventDefault();
											document.querySelector<HTMLAnchorElement>("#icon-grid a")?.focus();
										}
									}}
								/>
							</FocusShortcut.Field>
							<FocusShortcut.Hint />
						</Input>
					</FocusShortcut.Root>
					<nav aria-label="Icon categories" className="scrollbar -mx-1 overflow-x-auto px-1 pb-1">
						<ul className="flex gap-1.5 text-sm">
							{[{ name: "all", count: names.length }, ...categories].map((item) => {
								const isCurrent =
									item.name === "all" ? selectedCategory == null : item.name === selectedCategory;
								const params = new URLSearchParams(linkParams);
								if (item.name === "all") {
									params.delete("category");
								} else {
									params.set("category", item.name);
								}
								const categorySearch = params.toString();
								return (
									<li key={item.name} className="shrink-0">
										<Link
											to={`${slug == null ? "/icons" : `/icons/${slug}`}${categorySearch === "" ? "" : `?${categorySearch}`}`}
											replace
											preventScrollReset
											// Why nofollow: each filter shows the same server HTML under the same canonical URL.
											rel="nofollow"
											aria-current={isCurrent ? "page" : undefined}
											className={cx(
												"focus-visible:focus-ring inline-flex items-center gap-1.5 rounded-full border px-3 py-1 capitalize",
												isCurrent
													? "border-accent-600 bg-accent-500/10 text-strong"
													: "border-card-muted text-body hover:bg-neutral-500/10",
											)}
										>
											{item.name}
											<span className="text-muted tabular-nums">{item.count}</span>
										</Link>
									</li>
								);
							})}
						</ul>
					</nav>
				</search>

				{/* Why the panel first: the browser paints the long grid before the rest of the HTML arrives, so a panel after it would shift the grid. */}
				<div className="mt-6 flex flex-col gap-6 lg:flex-row-reverse lg:items-start">
					<Outlet />
					<section aria-labelledby="icon-results" className="min-w-0 flex-1">
						<h2 id="icon-results" className="text-muted mb-3 text-sm" aria-live="polite">
							{resultsText}
						</h2>
						{visible.length === 0 && !isIndexLoading && (
							<p className="text-body py-16 text-center">
								<span>
									{searchIndex.isError
										? "No icon name matches, and tag search is not available. Try a shorter word, or "
										: "No icon matches. Try a shorter word, or "}
								</span>
								<button
									type="button"
									className="text-accent-600 focus-visible:focus-ring cursor-pointer rounded underline"
									onClick={() => writeQuery("", { clearCategory: true })}
								>
									clear the search
								</button>
								.
							</p>
						)}
						<ul
							ref={listRef}
							id="icon-grid"
							translate="no"
							hidden={visible.length === 0}
							// Why the styles sit on the list: 1,512 tiles would repeat each class in the HTML.
							className={cx(
								"grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2",
								"*:[contain-intrinsic-size:auto_6.5rem] *:[content-visibility:auto]",
								// Why child selectors: a search re-styles each tile it moves, and a descendant selector checks each ancestor.
								"[&>li>a]:text-body [&>li>a]:border-card-muted [&>li>a]:flex [&>li>a]:h-26 [&>li>a]:flex-col [&>li>a]:items-center [&>li>a]:justify-center [&>li>a]:gap-2 [&>li>a]:rounded-md [&>li>a]:border [&>li>a]:px-1",
								// Why the inset outline: forced colors drop the ring, and the contained tile clips an outline outside it.
								"[&>li>a:focus-visible]:focus-ring [&>li>a:focus-visible]:ring-inset [&>li>a:focus-visible]:-outline-offset-2 [&>li>a:hover]:text-strong [&>li>a:hover]:bg-neutral-500/10",
								"[&>li>a[aria-current]]:border-accent-600 [&>li>a[aria-current]]:bg-accent-500/10 [&>li>a[aria-current]]:text-strong",
								"[&>li>a>svg]:size-8 [&>li>a>span]:w-full [&>li>a>span]:truncate [&>li>a>span]:text-center [&>li>a>span]:text-xs",
							)}
							onKeyDown={moveTileFocus}
							onClick={(event) => {
								// Why one listener: each tile is a plain link, so the grid hydrates
								// with no router hook for each of its tiles.
								const tile =
									event.target instanceof Element
										? event.target.closest<HTMLAnchorElement>("#icon-grid a")
										: null;
								if (
									tile == null ||
									event.button !== 0 ||
									event.metaKey ||
									event.ctrlKey ||
									event.shiftKey ||
									event.altKey
								) {
									return;
								}
								event.preventDefault();
								// Why the typed query: a tile links to the canonical URL, and the search follows the click.
								const params = new URLSearchParams(window.location.search);
								if (query === "") {
									params.delete("q");
								} else {
									params.set("q", query);
								}
								const search = params.toString();
								const destination = `${tile.pathname}${search === "" ? "" : `?${search}`}`;
								void navigate(destination, {
									preventScrollReset: true,
									// Why: opening the open icon again must not add a history entry.
									replace: tile.pathname === window.location.pathname,
								});
							}}
							// Why constant: the HTML never changes, so React never replaces the tiles that `showIcons` moves.
							dangerouslySetInnerHTML={gridHtml}
						/>
					</section>
				</div>
			</Main>
		</PageContainer>
	);
}
