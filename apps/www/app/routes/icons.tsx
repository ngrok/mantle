import { FocusShortcut } from "@ngrok/mantle/focus-shortcut";
import { useIsHydrated } from "@ngrok/mantle/hooks";
import { Input, InputCapture } from "@ngrok/mantle/input";
import { Main } from "@ngrok/mantle/main";
import { cx } from "@ngrok/mantle/cx";
import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useDeferredValue, useEffect, useRef } from "react";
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
import { useQueryParamInput } from "~/features/query-url-state";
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
	if (index === -1) {
		return;
	}
	const top = tiles[0]?.getBoundingClientRect().top;
	const firstOfRowTwo = tiles.findIndex((tile) => tile.getBoundingClientRect().top !== top);
	const columnCount = firstOfRowTwo === -1 ? tiles.length : firstOfRowTwo;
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
	tiles[Math.min(Math.max(next, 0), tiles.length - 1)]?.focus();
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
	// Why names only until the index loads, or when it fails: a search by name still works.
	const entries =
		searchIndex.data ?? names.map((name) => ({ name, keywords: "", categories: [] as number[] }));
	const navigate = useNavigate();
	const { slug } = useParams();
	const [searchParams] = useSearchParams();
	const { query, setQuery } = useQueryParamInput();
	// Why gate on hydration: the prerendered HTML has no query, so the first client render must match it.
	const shownQuery = isHydrated ? query : "";
	const category = isHydrated ? searchParams.get("category") : null;
	const deferredQuery = useDeferredValue(shownQuery);
	const categoryIndex = categories.findIndex((item) => item.name === category);
	const listRef = useRef<HTMLUListElement>(null);
	const gridHtml = iconGridHtml({ names, spriteHref });
	const visible = searchIcons(
		categoryIndex === -1
			? entries
			: entries.filter((entry) => entry.categories.includes(categoryIndex)),
		deferredQuery,
	);

	// Why an effect: the tiles live outside React (see `iconGridHtml`), so the search moves them after each render.
	useEffect(() => {
		if (listRef.current != null) {
			showIcons(listRef.current, { names: visible, currentSlug: slug });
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
									type="search"
									aria-label="Search icons"
									aria-controls="icon-grid"
									placeholder={`Search ${names.length} icons by name, tag, or category`}
									autoComplete="off"
									value={shownQuery}
									onChange={(event) => setQuery(event.target.value)}
									onKeyDown={(event) => {
										if (event.key === "ArrowDown") {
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
								const isCurrent = item.name === "all" ? category == null : item.name === category;
								const params = new URLSearchParams(searchParams);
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
							{visible.length === names.length
								? `${names.length} icons`
								: `${visible.length} of ${names.length} icons`}
						</h2>
						{visible.length === 0 && (
							<p className="text-body py-16 text-center">
								No icon matches <code translate="no">{deferredQuery}</code>. Try a shorter word, or{" "}
								<Link className="text-accent-600 underline" to="/icons" replace>
									clear the search
								</Link>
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
								"[&>li>a:focus-visible]:focus-ring [&>li>a:hover]:text-strong [&>li>a:hover]:bg-neutral-500/10",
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
								// Why here: a tile links to the canonical URL, and the search follows the click.
								void navigate(`${tile.pathname}${window.location.search}`, {
									preventScrollReset: true,
								});
							}}
							// Why constant: the HTML never changes, so React never replaces the tiles that `showIcons` moves.
							dangerouslySetInnerHTML={{ __html: gridHtml }}
						/>
					</section>
				</div>
			</Main>
		</PageContainer>
	);
}
