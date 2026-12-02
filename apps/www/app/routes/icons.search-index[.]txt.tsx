import { iconSearchIndex } from "~/features/icon-catalog.server";

/**
 * The tags, categories, and aliases that `/icons` searches. The page fetches
 * it after it hydrates, so the HTML carries only the icon names. The page
 * links it with the hash of its content, so a browser keeps it until it changes.
 */
export function loader() {
	return new Response(iconSearchIndex, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "public, max-age=31536000, immutable",
		},
	});
}
