import { iconSearchIndex, iconSearchIndexHref } from "~/features/icon-catalog.server";
import type { Route } from "./+types/icons.search-index[.]txt";

/**
 * The tags, categories, and aliases that `/icons` searches. The page fetches
 * it after it hydrates, so the HTML carries only the icon names. The page
 * links it with the hash of its content, so a browser keeps it until it changes.
 */
export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	return new Response(iconSearchIndex, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			// Why the check: during a deploy, a server can get the hash of another deploy, and it must not cache its own bytes under it.
			"Cache-Control":
				`${url.pathname}${url.search}` === iconSearchIndexHref
					? "public, max-age=31536000, immutable"
					: "no-cache",
		},
	});
}
