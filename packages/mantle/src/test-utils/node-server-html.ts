import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";

/**
 * The HTML that a Node server writes for `node`, rendered in a browser test.
 *
 * Why the rewrite: a part writes `hidden="until-found"` only on a server with
 * no DOM, and a browser test has one, so `renderToString` writes `hidden=""`.
 * `reveal-on-find.server.test.tsx` pins the Node output. Use it only for parts
 * whose `hidden` elements are all hidden until found.
 */
function nodeServerHtml(node: ReactNode): string {
	return renderToString(node).replaceAll(' hidden=""', ' hidden="until-found"');
}

export {
	//,
	nodeServerHtml,
};
