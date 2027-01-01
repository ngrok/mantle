import { Code } from "@ngrok/mantle/code";
import { AppLayout } from "@ngrok/mantle/app-layout";
import { IconButton } from "@ngrok/mantle/button";
import { CodeBlock } from "@ngrok/mantle/code-block";
import { XIcon } from "@ngrok/mantle-icons/X";
import { Link, useSearchParams } from "react-router";
import { iconSlug, iconWeights } from "~/features/icon-names";
import type { loader } from "~/routes/icons.$slug";
import type { IconPath } from "./icon-catalog.server";

/** The sizes the detail panel shows, as mantle's Tailwind size classes. */
const sizes = ["size-4", "size-5", "size-6", "size-8"] as const;

/**
 * Wraps a long line, such as the import of a long icon name, instead of
 * scrolling it. The copy button copies the code as one line. Why the right
 * padding: the copy button sits over the end of the first line.
 */
const wrapClassName = "pr-12 whitespace-pre-wrap wrap-anywhere [&>code]:w-auto";

/** One icon weight drawn from its paths, so the panel ships no icon module. */
function IconPaths({ paths, className }: { paths: IconPath[]; className?: string }) {
	return (
		<svg aria-hidden viewBox="0 0 256 256" fill="currentColor" className={className}>
			{paths.map((path) => (
				<path key={path.d} d={path.d} opacity={path.opacity} />
			))}
		</svg>
	);
}

/**
 * Focuses the heading when a tile opens it. Why a module function: React calls
 * a stable ref once on mount, and the `key` remounts the heading for each icon.
 * Why the check: on hydration, a control the user focused keeps its focus.
 */
function focusElement(element: HTMLElement | null) {
	const active = document.activeElement;
	if (element != null && (active === document.body || active?.closest("#icon-grid") != null)) {
		element.focus();
	}
}

/**
 * The header and the body of the `/icons` side panel for one icon: the icon at
 * mantle's sizes and in each weight, and the code to copy. Render it inside
 * `AppLayout.SidePanel`.
 *
 * @example
 * <AppLayout.SidePanel aria-labelledby="icon-detail-title">
 *   <IconDetail {...detailData} closeHref="/icons?q=trash" />
 * </AppLayout.SidePanel>
 */
export function IconDetail({
	detail,
	weight,
	module,
	importLine,
	jsx,
	mantle,
	closeHref,
}: Awaited<ReturnType<typeof loader>> & { closeHref: string }) {
	const [searchParams] = useSearchParams();

	return (
		<>
			<AppLayout.SidePanelHeader>
				<h2
					key={detail.name}
					ref={focusElement}
					tabIndex={-1}
					id="icon-detail-title"
					translate="no"
					className="text-strong min-w-0 flex-1 truncate font-medium outline-none"
				>
					{module}Icon
				</h2>
				<IconButton asChild appearance="ghost" intent="neutral" label="Close" icon={<XIcon />}>
					<Link to={closeHref} preventScrollReset />
				</IconButton>
			</AppLayout.SidePanelHeader>
			<AppLayout.SidePanelBody>
				<div className="px-4 pb-6">
					<div className="text-strong flex items-end justify-center gap-6 py-4">
						{sizes.map((size) => (
							<figure key={size} className="flex flex-col items-center gap-2">
								<IconPaths paths={detail.paths[weight]} className={size} />
								<figcaption className="text-muted font-mono text-xs">{size}</figcaption>
							</figure>
						))}
					</div>

					<nav aria-label="Weights" className="mt-2">
						<ul className="grid grid-cols-3 gap-1.5">
							{iconWeights.map((item) => {
								const params = new URLSearchParams(searchParams);
								if (item === "regular") {
									params.delete("weight");
								} else {
									params.set("weight", item);
								}
								const query = params.toString();
								return (
									<li key={item}>
										<Link
											to={`/icons/${iconSlug(detail.name)}${query === "" ? "" : `?${query}`}`}
											replace
											preventScrollReset
											// Why nofollow: each weight shows the same page under the same canonical URL.
											rel="nofollow"
											aria-current={item === weight ? "true" : undefined}
											className="border-card-muted text-body hover:bg-neutral-500/10 aria-current:border-accent-600 aria-current:bg-accent-500/10 aria-current:text-strong focus-visible:focus-ring flex flex-col items-center gap-1 rounded-md border py-2 text-xs capitalize"
										>
											<IconPaths paths={detail.paths[item]} className="size-6" />
											{item}
										</Link>
									</li>
								);
							})}
						</ul>
					</nav>

					<h3 className="text-strong mt-6 text-sm font-medium">Import</h3>
					<CodeBlock.Root className="mt-2">
						<CodeBlock.Body>
							<CodeBlock.CopyButton label="Copy import" />
							<CodeBlock.Code value={importLine} className={wrapClassName} />
						</CodeBlock.Body>
					</CodeBlock.Root>

					<h3 className="text-strong mt-4 text-sm font-medium">JSX</h3>
					<CodeBlock.Root className="mt-2">
						<CodeBlock.Body>
							<CodeBlock.CopyButton label="Copy JSX" />
							<CodeBlock.Code value={jsx} className={wrapClassName} />
						</CodeBlock.Body>
					</CodeBlock.Root>

					<h3 className="text-strong mt-4 text-sm font-medium">With mantle</h3>
					<p className="text-body mt-1 text-sm">
						Pass the icon to an <Code>icon</Code> prop. Mantle sizes it, so leave off the size
						class.
					</p>
					<CodeBlock.Root className="mt-2">
						<CodeBlock.Body>
							<CodeBlock.CopyButton label="Copy mantle usage" />
							<CodeBlock.Code value={mantle} className={wrapClassName} />
						</CodeBlock.Body>
					</CodeBlock.Root>

					<dl className="text-body mt-6 between:mbe-2 text-sm">
						<div>
							<dt className="text-strong font-medium">Categories</dt>
							<dd className="capitalize">{detail.categories.join(", ")}</dd>
						</div>
						{detail.tags.length > 0 && (
							<div>
								<dt className="text-strong font-medium">Tags</dt>
								<dd>{detail.tags.join(", ")}</dd>
							</div>
						)}
						{detail.alias != null && (
							<div>
								<dt className="text-strong font-medium">Phosphor alias</dt>
								<dd translate="no">{detail.alias}</dd>
							</div>
						)}
					</dl>
				</div>
			</AppLayout.SidePanelBody>
		</>
	);
}
