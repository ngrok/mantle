import { regularSprite, regularSpriteHref } from "~/features/icon-catalog.server";
import type { Route } from "./+types/icons.sprite[.]svg";

/**
 * The regular weight of each `@ngrok/mantle-icons` icon as one SVG sprite,
 * for the tiles of `/icons`. The page links it with the hash of its content,
 * so a browser keeps it until the paths change.
 */
export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	return new Response(regularSprite, {
		headers: {
			"Content-Type": "image/svg+xml; charset=utf-8",
			// Why the check: during a deploy, a server can get the hash of another deploy, and it must not cache its own bytes under it.
			"Cache-Control":
				`${url.pathname}${url.search}` === regularSpriteHref
					? "public, max-age=31536000, immutable"
					: "no-cache",
		},
	});
}
