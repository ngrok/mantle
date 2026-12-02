import { canUseDOM } from "../components/browser-only/can-use-dom.js";

/**
 * Whether the browser has `hidden="until-found"` and the `beforematch` event,
 * so its find in page can reveal collapsed content. React renders `hidden` as
 * a boolean, so a part renders `hidden` or `inert` on the server and sets
 * `hidden="until-found"` on the client when this is `true`. Client only: it
 * reads `false` on the server.
 *
 * @example
 * ```ts
 * if (supportsBeforeMatch()) {
 * 	node.setAttribute("hidden", "until-found");
 * }
 * ```
 */
function supportsBeforeMatch(): boolean {
	return canUseDOM() && document.body != null && "onbeforematch" in document.body;
}

export {
	//,
	supportsBeforeMatch,
};
