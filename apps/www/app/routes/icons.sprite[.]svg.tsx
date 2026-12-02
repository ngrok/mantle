import { regularSprite } from "~/features/icon-catalog.server";

/**
 * The regular weight of each `@ngrok/mantle-icons` icon as one SVG sprite,
 * for the tiles of `/icons`. The page links it with the hash of its content,
 * so a browser keeps it until the paths change.
 */
export function loader() {
	return new Response(regularSprite, {
		headers: {
			"Content-Type": "image/svg+xml; charset=utf-8",
			"Cache-Control": "public, max-age=31536000, immutable",
		},
	});
}
