import { createMantleCodeBlockValue } from "@ngrok/mantle/code-block";
import { data, href, type ShouldRevalidateFunctionArgs } from "react-router";
import { highlightTsx, iconDetail } from "~/features/icon-catalog.server";
import { type IconWeight, iconModule, iconSlug, iconWeights } from "~/features/icon-names";
import { canonicalHref } from "~/utilities/canonical-origin";
import type { Route } from "./+types/icons.$slug";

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
			`\t\t\t<Button`,
			`\t\t\t\ttype="button"`,
			`\t\t\t\tappearance="outlined"`,
			`\t\t\t\tintent="neutral"`,
			`\t\t\t\ticon={<${component} />}`,
			`\t\t\t>`,
			`\t\t\t\tLabel`,
			`\t\t\t</Button>`,
			`\t\t\t<IconButton`,
			`\t\t\t\ttype="button"`,
			`\t\t\t\tappearance="ghost"`,
			`\t\t\t\tintent="neutral"`,
			`\t\t\t\tlabel="Label"`,
			`\t\t\t\ticon={<${component} />}`,
			`\t\t\t/>`,
			`\t\t\t<DropdownMenu.Root>`,
			`\t\t\t\t<DropdownMenu.Trigger asChild>`,
			`\t\t\t\t\t<Button`,
			`\t\t\t\t\t\ttype="button"`,
			`\t\t\t\t\t\tappearance="outlined"`,
			`\t\t\t\t\t\tintent="neutral"`,
			`\t\t\t\t\t>`,
			`\t\t\t\t\t\tOpen`,
			`\t\t\t\t\t</Button>`,
			`\t\t\t\t</DropdownMenu.Trigger>`,
			`\t\t\t\t<DropdownMenu.Content>`,
			`\t\t\t\t\t<DropdownMenu.Item icon={<${component} />}>`,
			`\t\t\t\t\t\tLabel`,
			`\t\t\t\t\t</DropdownMenu.Item>`,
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

/** Why: the detail depends on the slug and the weight only, so a `?q=` write keeps it. */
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

/**
 * Renders nothing. `/icons` shows the detail in its side panel, so the panel
 * keeps the last icon while it slides closed.
 */
export default function IconDetailRoute() {
	return null;
}
