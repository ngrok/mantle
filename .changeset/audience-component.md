---
"@ngrok/mantle": minor
---

Add `Audience` (`@ngrok/mantle/audience`). It writes one passage of an MDX page for one audience: `for="humans"` for people who read the HTML page, and `for="agents"` for agents that read the markdown version of the page, such as a `.md` URL, an `Accept: text/markdown` response, or `llms-full.txt`. Use a pair to give people a dashboard click path and agents the API call for the same step.

Add `mantleAudienceRemarkPlugin` from `@ngrok/mantle-vite-plugins` to remove each block from the output it is not for at build time. Without the plugin, `Audience` renders `for="humans"` children and renders nothing for `for="agents"`, but the agent text ships in the page JavaScript.

Docs: https://mantle.ngrok.com/components/primitives/audience
