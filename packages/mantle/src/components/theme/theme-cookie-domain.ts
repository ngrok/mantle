/**
 * The ngrok sites that share one theme cookie. A cookie cannot span two
 * registrable domains, so each one keeps its own.
 */
const themeCookieDomains = ["ngrok.com", "ngrok.ai"] as const;

/**
 * Returns the `domain` attribute for the theme cookie on `hostname`: the ngrok
 * site that `hostname` is on or under, with a leading dot. Returns `undefined`
 * on every other host, so the cookie stays host-only there.
 *
 * Why a domain: the theme must follow the user across the subdomains of one
 * ngrok site, such as `ngrok.ai` and `app.ngrok.ai`.
 *
 * @example
 * themeCookieDomain("app.ngrok.ai"); // ".ngrok.ai"
 * themeCookieDomain("dashboard.ngrok.com"); // ".ngrok.com"
 * themeCookieDomain("localhost"); // undefined
 */
function themeCookieDomain(hostname: string) {
	const site = themeCookieDomains.find(
		(domain) => hostname === domain || hostname.endsWith(`.${domain}`),
	);

	return site == null ? undefined : `.${site}`;
}

export {
	//,
	themeCookieDomain,
};
