import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test } from "vitest";
import * as OverlayLink from "./overlay-link-parts.js";

describe("OverlayLink", () => {
	test("renders a link named by its aria-label, with its href, before hydration", () => {
		const html = renderToString(
			<OverlayLink.Root>
				<OverlayLink.Link href="/endpoints/ep_1" aria-label="Endpoint ep_1" />
				<h2>https://api.example.com</h2>
			</OverlayLink.Root>,
		);
		document.body.innerHTML = html;

		const link = screen.getByRole("link", { name: "Endpoint ep_1" });
		expect(link).toHaveAttribute("href", "/endpoints/ep_1");
		expect(link).toHaveAttribute("data-slot", "overlay-link-link");
		expect(link.closest("[data-slot='overlay-link-root']")).not.toBeNull();
		document.body.innerHTML = "";
	});

	test("asChild passes the link's props, slot, class, and ref to a router link", () => {
		const ref = createRef<HTMLAnchorElement>();
		render(
			<OverlayLink.Root data-slot="card" className="consumer-root">
				<OverlayLink.Link asChild aria-label="Endpoint ep_1" className="consumer-link" ref={ref}>
					<a href="/endpoints/ep_1" data-router="" />
				</OverlayLink.Link>
				<OverlayLink.Raised asChild>
					<code>ep_1</code>
				</OverlayLink.Raised>
			</OverlayLink.Root>,
		);

		const link = screen.getByRole("link", { name: "Endpoint ep_1" });
		expect(link).toHaveAttribute("data-router", "");
		expect(link).toHaveAttribute("data-slot", "overlay-link-link");
		expect(link).toHaveClass("consumer-link");
		expect(ref.current).toBe(link);
		expect(link.parentElement).toHaveAttribute("data-slot", "card overlay-link-root");
		expect(link.parentElement).toHaveClass("consumer-root");
		expect(screen.getByText("ep_1").tagName).toBe("CODE");
		expect(screen.getByText("ep_1")).toHaveAttribute("data-slot", "overlay-link-raised");
	});
});
