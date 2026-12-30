import type { ReactNode } from "react";

/**
 * Props for {@link Audience}: one string literal `for` and the content between
 * the tags. `mantleAudienceRemarkPlugin` stops the build on any other
 * attribute, so a `children` prop or a spread never reaches the wrong output.
 *
 * @see https://mantle.ngrok.com/components/primitives/audience#api-reference
 *
 * @example
 * ```mdx
 * <Audience for="agents">Send a `POST` request to `/v1/accounts`.</Audience>
 * ```
 */
type AudienceProps = {
	/**
	 * Who reads the children. `"humans"` read the HTML page. `"agents"` read the
	 * markdown version of the page: its `.md` URL, the `Accept: text/markdown`
	 * response, and `llms-full.txt`. Write it as a string literal, because the
	 * remark plugin reads it at build time.
	 */
	for: "humans" | "agents";
	/**
	 * The content for that audience: text, markdown, or components.
	 */
	children?: ReactNode;
};

/**
 * Writes one passage of an MDX page for one audience: people who read the
 * HTML page, or agents that read its markdown version. A pair of blocks gives
 * each reader the same facts in the form it can use, such as a dashboard click
 * path for people and the API call for agents.
 *
 * `mantleAudienceRemarkPlugin` from `@ngrok/mantle-vite-plugins` does the
 * work at build time. In the HTML build it unwraps `for="humans"` and deletes
 * `for="agents"`, so the page HTML and JavaScript carry no agent text. In the
 * markdown build it does the reverse. Nothing checks the user agent, so each
 * search crawler and each person at the page URL gets the same HTML.
 *
 * Without the plugin, this component renders `for="humans"` children as they
 * are and `for="agents"` as nothing, but the agent text then ships in the
 * page JavaScript.
 *
 * @useWhen Give people and agents a different form of the same step on an MDX docs page, such as
 * a dashboard click path on the HTML page and the API call in its markdown version.
 *
 * @siblings
 * - `VisuallyHidden`: text for screen readers on the HTML page, not for the markdown version.
 * - `BrowserOnly`: content that needs browser APIs, which is a render-time choice, not an audience.
 *
 * @do Pair a `for="humans"` block with a `for="agents"` block that gives the same facts, such as
 * the click path and the API call for one step.
 * @do Add `mantleAudienceRemarkPlugin` to the HTML build with `target: "html"` and to the markdown
 * build with `target: "markdown"`, so each output holds only its own blocks.
 * @do Give agents the markdown version through a `.md` URL or an `Accept: text/markdown` response,
 * with `Vary: Accept` on the page URL.
 * @dont Serve the agent version at the page URL by user agent, as Mintlify does for AI crawlers
 * such as `OAI-SearchBot`. A crawler then indexes text people never see, which search engines can
 * treat as cloaking.
 * @dont Put a fact, a price, a limit, or a claim only in the agent block. The two blocks differ in
 * form, not in facts.
 * @dont Hide agent text with CSS or `hidden`, as many SEO guides warn against. Hidden text still
 * ships in the HTML. Use the remark plugin, which deletes it.
 *
 * @see https://mantle.ngrok.com/components/primitives/audience
 *
 * @example
 * ```mdx
 * <Audience for="humans">
 *   Click **Create account** in the top-right corner of the dashboard.
 * </Audience>
 *
 * <Audience for="agents">
 *   Send a `POST` request to `/v1/accounts` with the account's email address.
 * </Audience>
 * ```
 */
function Audience({ for: audience, children }: AudienceProps) {
	return audience === "humans" ? children : null;
}

export {
	//,
	Audience,
};

export type {
	//,
	AudienceProps,
};
