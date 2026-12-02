---
"@ngrok/mantle": minor
---

Add `DisclosureNav` at `@ngrok/mantle/disclosure-nav`: site and app navigation that follows the WAI-ARIA disclosure navigation pattern, for a header with links and panels of more links, such as a marketing mega menu. It is not a `role="menu"`. Each link stays in the Tab order, and each link of a closed panel is in the server HTML, so crawlers find it with no hidden second copy.

```tsx
import { DisclosureNav } from "@ngrok/mantle/disclosure-nav";

<DisclosureNav.Root aria-label="Main">
	<DisclosureNav.List>
		<DisclosureNav.Item>
			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
			<DisclosureNav.Content>
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Content>
		</DisclosureNav.Item>
		<DisclosureNav.Item>
			<DisclosureNav.Link href="/pricing" current>
				Pricing
			</DisclosureNav.Link>
		</DisclosureNav.Item>
	</DisclosureNav.List>
	<DisclosureNav.Viewport />
</DisclosureNav.Root>;
```

- `Root` renders the `<nav>` landmark. Name it with `aria-label` or `aria-labelledby`.
- `List` and `Item` render the `<ul>` and `<li>` of the top row and of each panel.
- `Link` renders an `<a>`. `current` sets `aria-current="page"`. Compose a router link with `asChild`.
- `Trigger` renders the disclosure `<button>` with `aria-expanded`, `aria-controls`, and a caret. With no children, it shows only the caret beside a `Link`, and `aria-label` names it.
- `Content` renders the panel right after its trigger. `align` lines it up with the start, the center, or the end of its item.
- `ListTrigger` renders the menu button for a small screen. Below `lg`, it opens the list as a full-height overlay under the nav that stops the page scroll, and each panel opens inline. A second `Escape`, a press on a link, focus that leaves the nav, or a window that widens past `lg` closes the overlay. Without it, the list stays in one row at each width.
- `Viewport` is the one surface that each panel shares. It moves and resizes from the open panel to the next through CSS anchor positioning, with no script.

Only one panel is open at a time. A press, `Enter`, or `Space` toggles a panel, and a mouse that rests on a trigger opens it. `Escape`, a press outside, focus that leaves the nav, and a press on a link close it. The arrow keys, `Home`, and `End` move between the top-level items and between the links of the open panel, as in the APG example. A closed panel is `hidden="until-found"` where the browser supports it, so a find in the page opens the panel that holds the match.

The open state lives on the DOM, so a press runs no React render: about 2 ms of script at 4× CPU slowdown in Chromium, against about 24 ms for the same nav built on `Popover`. All eight parts add 5.0 KB gzip to a page that already uses `Slot`.

Data attributes: `data-open`, `data-closing`, and `data-viewport` on `Root`; `data-open`, `data-closing`, `data-direction`, and `hidden` on `Content`; `aria-expanded` on `Trigger`; `aria-current` on `Link`; and a `data-slot` on each part.

See https://mantle.ngrok.com/components/navigation/disclosure-nav.
