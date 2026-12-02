import { CodeBlock, createMantleCodeBlockValue } from "@ngrok/mantle/code-block";
import { data, href, Link, type ShouldRevalidateFunctionArgs, useSearchParams } from "react-router";
import { highlightTsx, iconDetail, type IconPath } from "~/features/icon-catalog.server";
import { type IconWeight, iconModule, iconSlug, iconWeights } from "~/features/icon-names";
import { canonicalHref } from "~/utilities/canonical-origin";
import type { Route } from "./+types/icons.$slug";

/** The sizes the detail panel shows, as mantle's Tailwind size classes. */
const sizes = ["size-4", "size-5", "size-6", "size-8"] as const;

/**
 * The code a person copies for one icon: the import, and the JSX for each
 * place mantle takes an icon.
 */
function usageCode(module: string) {
	const component = `${module}Icon`;
	return {
		importLine: `import { ${component} } from "@ngrok/mantle-icons/${module}";`,
		jsx: `<${component} />`,
		// Why one component: the copied code parses as is, with each prop that the parts need.
		mantle: [
			`import { Button, IconButton } from "@ngrok/mantle/button";`,
			`import { DropdownMenu } from "@ngrok/mantle/dropdown-menu";`,
			`import { Icon } from "@ngrok/mantle/icon";`,
			`import { ${component} } from "@ngrok/mantle-icons/${module}";`,
			``,
			`function Example() {`,
			`\treturn (`,
			`\t\t<>`,
			`\t\t\t<Icon svg={<${component} />} />`,
			`\t\t\t<Button type="button" appearance="outlined" intent="neutral" icon={<${component} />}>`,
			`\t\t\t\tLabel`,
			`\t\t\t</Button>`,
			`\t\t\t<IconButton type="button" appearance="ghost" intent="neutral" label="Label" icon={<${component} />} />`,
			`\t\t\t<DropdownMenu.Root>`,
			`\t\t\t\t<DropdownMenu.Trigger asChild>`,
			`\t\t\t\t\t<Button type="button" appearance="outlined" intent="neutral">`,
			`\t\t\t\t\t\tOpen`,
			`\t\t\t\t\t</Button>`,
			`\t\t\t\t</DropdownMenu.Trigger>`,
			`\t\t\t\t<DropdownMenu.Content>`,
			`\t\t\t\t\t<DropdownMenu.Item icon={<${component} />}>Label</DropdownMenu.Item>`,
			`\t\t\t\t</DropdownMenu.Content>`,
			`\t\t\t</DropdownMenu.Root>`,
			`\t\t</>`,
			`\t);`,
			`}`,
		].join("\n"),
	};
}

/** The weight in `?weight=`, or regular. */
function parseWeight(value: string | null): IconWeight {
	return iconWeights.find((weight) => weight === value) ?? "regular";
}

/**
 * The detail of one icon, with the code of the weight in `?weight=`
 * highlighted on the server. A slug that names no icon is a 404.
 */
export async function loader({ params, request }: Route.LoaderArgs) {
	const detail = iconDetail(params.slug);
	if (detail == null) {
		throw data(null, { status: 404 });
	}
	const weight = parseWeight(new URL(request.url).searchParams.get("weight"));
	const module = iconModule({ name: detail.name, weight });
	const code = usageCode(module);
	const [importLine, jsx, mantle] = await Promise.all([
		highlightTsx(code.importLine),
		highlightTsx(code.jsx),
		highlightTsx(code.mantle),
	]);
	const toValue = (result: typeof importLine) =>
		createMantleCodeBlockValue({
			language: "tsx",
			code: result.code,
			preHtml: result.html,
			showLineNumbers: false,
		});
	return {
		detail,
		weight,
		module,
		importLine: toValue(importLine),
		jsx: toValue(jsx),
		mantle: toValue(mantle),
	};
}

/** Why: the detail depends on the slug and the weight only, so a `?q=` or `?category=` write keeps it. */
export function shouldRevalidate({ currentUrl, nextUrl }: ShouldRevalidateFunctionArgs) {
	return (
		currentUrl.pathname !== nextUrl.pathname ||
		currentUrl.searchParams.get("weight") !== nextUrl.searchParams.get("weight")
	);
}

export function meta({ loaderData }: Route.MetaArgs) {
	if (loaderData == null) {
		return [{ title: "Icon not found - @ngrok/mantle" }];
	}
	const { name, tags } = loaderData.detail;
	const url = canonicalHref(href("/icons/:slug", { slug: iconSlug(name) }));
	const pageTitle = `${name} icon - @ngrok/mantle`;
	const description = `The ${name} icon from @ngrok/mantle-icons in six weights, with its import and JSX for mantle.${tags.length > 0 ? ` Tags: ${tags.join(", ")}.` : ""}`;
	return [
		{ title: pageTitle },
		{ name: "description", content: description },
		{ property: "og:title", content: pageTitle },
		{ property: "og:description", content: description },
		{ tagName: "link" as const, rel: "canonical", href: url },
		{ name: "og:url", property: "og:url", content: url },
	];
}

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
 * The detail panel of one icon, beside the grid of `/icons`. It shows the
 * icon at mantle's sizes and in each weight, and the code to copy.
 */
export default function IconDetailPanel({ loaderData }: Route.ComponentProps) {
	const { detail, weight, module, importLine, jsx, mantle } = loaderData;
	const [searchParams] = useSearchParams();
	const closeSearch = new URLSearchParams(searchParams);
	closeSearch.delete("weight");
	const closeQuery = closeSearch.toString();

	return (
		<aside
			aria-labelledby="icon-detail-title"
			className="border-card-muted bg-card lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto scrollbar lg:w-120 lg:shrink-0 rounded-lg border p-4"
		>
			<div className="flex items-start justify-between gap-2">
				{/* Why focus on each new icon: on a narrow screen the panel sits above the grid, and focus brings it into view. */}
				<h2
					key={detail.name}
					ref={focusElement}
					tabIndex={-1}
					id="icon-detail-title"
					translate="no"
					className="text-strong text-xl font-medium break-all outline-none"
				>
					{module}Icon
				</h2>
				<Link
					to={`/icons${closeQuery === "" ? "" : `?${closeQuery}`}`}
					preventScrollReset
					className="text-muted hover:text-strong focus-visible:focus-ring rounded text-sm"
				>
					Close
				</Link>
			</div>

			<div className="text-strong mt-4 flex items-end justify-center gap-6 py-4">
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
					<CodeBlock.Code value={importLine} />
				</CodeBlock.Body>
			</CodeBlock.Root>

			<h3 className="text-strong mt-4 text-sm font-medium">JSX</h3>
			<CodeBlock.Root className="mt-2">
				<CodeBlock.Body>
					<CodeBlock.CopyButton label="Copy JSX" />
					<CodeBlock.Code value={jsx} />
				</CodeBlock.Body>
			</CodeBlock.Root>

			<h3 className="text-strong mt-4 text-sm font-medium">With mantle</h3>
			<p className="text-body mt-1 text-sm">
				Pass the icon to an <code>icon</code> prop. Mantle sizes it, so leave off the size class.
			</p>
			<CodeBlock.Root className="mt-2">
				<CodeBlock.Body>
					<CodeBlock.CopyButton label="Copy mantle usage" />
					<CodeBlock.Code value={mantle} />
				</CodeBlock.Body>
			</CodeBlock.Root>

			{(detail.tags.length > 0 || detail.alias != null) && (
				<dl className="text-body mt-6 space-y-2 text-sm">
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
			)}
		</aside>
	);
}
