import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import * as Accordion from "../components/accordion/accordion-parts.js";
import * as ClampedText from "../components/clamped-text/clamped-text-parts.js";
import * as DisclosureNav from "../components/disclosure-nav/disclosure-nav-parts.js";
import * as Tabs from "../components/tabs/tabs-parts.js";

/**
 * The server HTML of each part that hides closed content until found. A part
 * writes `hidden="until-found"` only on a server with no DOM, so find in page
 * and a fragment link reach the text before hydration.
 *
 * Why a stub and not a Node environment: the unit project shares one
 * happy-dom window across files, and its setup needs it. The parts tell a server
 * with no DOM by its missing `document`, so the stub is that server.
 */
beforeEach(() => {
	vi.stubGlobal("document", undefined);
});

/**
 * The opening tags with `data-slot` `slot`. Why `HIDDEN` becomes `hidden`: the
 * HTML parser lowercases attribute names.
 */
const tags = (html: string, slot: string) =>
	[...html.matchAll(/<[a-z]+ [^>]*>/g)]
		.map(([tag]) => tag.replace(" HIDDEN=", " hidden="))
		.filter((tag) => tag.includes(`data-slot="${slot}"`));

describe("server HTML with no DOM", () => {
	test("Accordion hides closed content until found and pairs each trigger with its content", () => {
		const html = renderToString(
			<Accordion.Root type="single" defaultValue="a">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
				<Accordion.Item value="b">
					<Accordion.Trigger>Trigger B</Accordion.Trigger>
					<Accordion.Content>
						<Accordion.Body>Body of section B</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);
		const contents = tags(html, "accordion-content");

		expect(contents).toHaveLength(2);
		expect(contents[0]).not.toContain(" hidden=");
		expect(contents[1]).toContain('hidden="until-found"');
		expect(html).toContain("Body of section B");
		for (const content of contents) {
			const id = /id="([^"]+)"/.exec(content)?.[1];
			expect(html).toContain(`aria-controls="${id}"`);
		}
	});

	test("Tabs renders an inactive panel hidden until found with its text, and a plain one empty", () => {
		const html = renderToString(
			<Tabs.Root defaultValue="a">
				<Tabs.List>
					<Tabs.Trigger value="a">A</Tabs.Trigger>
					<Tabs.Trigger value="b">B</Tabs.Trigger>
				</Tabs.List>
				<Tabs.Content value="a" hiddenUntilFound>
					Panel A
				</Tabs.Content>
				<Tabs.Content value="b" hiddenUntilFound>
					Panel B
				</Tabs.Content>
				<Tabs.Content value="c">Panel C</Tabs.Content>
			</Tabs.Root>,
		);
		const panels = [...html.matchAll(/<div role="tabpanel"[^>]*>/g)].map(([tag]) =>
			tag.toLowerCase(),
		);

		expect(panels).toHaveLength(3);
		expect(panels[0]).not.toContain(" hidden=");
		expect(panels[1]).toContain('hidden="until-found"');
		// A plain inactive panel stays an empty `hidden` element, so its tab's `aria-controls` resolves.
		expect(panels[2]).toContain('hidden=""');
		expect(html).toContain("Panel B");
		expect(html).not.toContain("Panel C");
	});

	test("ClampedText hides closed text until found, and open text not at all", () => {
		const render = (defaultOpen: boolean) =>
			renderToString(
				<ClampedText.Root defaultOpen={defaultOpen}>
					<ClampedText.Text>Text</ClampedText.Text>
					<ClampedText.Trigger />
				</ClampedText.Root>,
			);

		expect(tags(render(false), "clamped-text-text")[0]).toContain('hidden="until-found"');
		expect(tags(render(true), "clamped-text-text")[0]).not.toContain(" hidden=");
	});

	test("DisclosureNav hides a closed panel until found", () => {
		const html = renderToString(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);

		expect(tags(html, "disclosure-nav-content")[0]).toContain('hidden="until-found"');
		expect(html).toContain("API Gateway");
	});
});
