import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { type ReactNode, createRef } from "react";
import type { Root as ReactRoot } from "react-dom/client";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as DisclosureNav from "./disclosure-nav-parts.js";

function Nav({ label = "Products" }: { label?: ReactNode }) {
	return (
		<DisclosureNav.Root aria-label="Main">
			<DisclosureNav.List>
				<DisclosureNav.Item>
					<DisclosureNav.Trigger>{label}</DisclosureNav.Trigger>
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
		</DisclosureNav.Root>
	);
}

describe("server render", () => {
	test("puts the links of a closed panel in the HTML, joined to a collapsed trigger", () => {
		const container = document.createElement("div");
		container.innerHTML = renderToString(<Nav />);

		const trigger = container.querySelector("button");
		const content = container.querySelector('[data-slot="disclosure-nav-content"]');
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(content?.id).not.toBe("");
		expect(trigger).toHaveAttribute("aria-controls", content?.id);
		expect(content).toHaveAttribute("hidden");
		expect(content?.querySelector('a[href="/gateway"]')).toHaveTextContent("API Gateway");
	});

	test("hydrates with no mismatch, then a press opens the panel", async () => {
		const container = document.createElement("div");
		container.innerHTML = renderToString(<Nav />);
		document.body.append(container);
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn<(error: unknown) => void>();

		let root: ReactRoot | undefined;
		act(() => {
			root = hydrateRoot(container, <Nav />, { onRecoverableError });
		});
		expect(onRecoverableError).toHaveBeenCalledTimes(0);
		expect(consoleError).toHaveBeenCalledTimes(0);

		await userEvent.click(screen.getByRole("button", { name: "Products" }));
		expect(screen.getByRole("button", { name: "Products" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
		expect(container.querySelector('[data-slot="disclosure-nav-content"]')).toHaveAttribute(
			"data-open",
		);

		act(() => {
			root?.unmount();
		});
		container.remove();
	});
});

test("a list trigger renders collapsed on the server, then hydrates with no mismatch and controls the list", () => {
	const MobileNav = () => (
		<DisclosureNav.Root aria-label="Main">
			<DisclosureNav.ListTrigger aria-label="Site navigation" />
			<DisclosureNav.List>
				<DisclosureNav.Item>
					<DisclosureNav.Link href="/pricing">Pricing</DisclosureNav.Link>
				</DisclosureNav.Item>
			</DisclosureNav.List>
		</DisclosureNav.Root>
	);
	const container = document.createElement("div");
	container.innerHTML = renderToString(<MobileNav />);
	document.body.append(container);
	const button = container.querySelector('[data-slot="disclosure-nav-list-trigger"]');
	expect(button).toHaveAttribute("aria-expanded", "false");
	expect(button).toHaveAccessibleName("Site navigation");
	const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	const onRecoverableError = vi.fn<(error: unknown) => void>();

	let root: ReactRoot | undefined;
	act(() => {
		root = hydrateRoot(container, <MobileNav />, { onRecoverableError });
	});
	expect(onRecoverableError).toHaveBeenCalledTimes(0);
	expect(consoleError).toHaveBeenCalledTimes(0);
	const list = container.querySelector('[data-slot="disclosure-nav-list"]');
	expect(list?.id).not.toBe("");
	expect(button).toHaveAttribute("aria-controls", list?.id);

	act(() => {
		root?.unmount();
	});
	container.remove();
	consoleError.mockRestore();
});

test("stamps data-slot on each part", () => {
	render(<Nav />);

	const slots = [
		["navigation", "disclosure-nav"],
		["button", "disclosure-nav-trigger"],
	] as const;
	for (const [role, slot] of slots) {
		expect(screen.getByRole(role)).toHaveAttribute("data-slot", slot);
	}
	expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute(
		"data-slot",
		"disclosure-nav-link",
	);
	expect(screen.getAllByRole("list")[0]).toHaveAttribute("data-slot", "disclosure-nav-list");
	expect(screen.getAllByRole("listitem")[0]).toHaveAttribute("data-slot", "disclosure-nav-item");
	expect(
		document.getElementById(screen.getByRole("button").getAttribute("aria-controls") ?? ""),
	).toHaveAttribute("data-slot", "disclosure-nav-content");
	expect(document.querySelector('div[aria-hidden="true"]')).toHaveAttribute(
		"data-slot",
		"disclosure-nav-viewport",
	);
	expect(screen.getByText("Products")).toHaveAttribute("data-slot", "disclosure-nav-trigger-label");
});

test("marks the nav when it holds a viewport, so the panels draw no surface of their own", () => {
	const { rerender } = render(<Nav />);
	expect(screen.getByRole("navigation")).toHaveAttribute("data-viewport");

	rerender(
		<DisclosureNav.Root aria-label="Main" key="plain">
			<DisclosureNav.List />
		</DisclosureNav.Root>,
	);
	expect(screen.getByRole("navigation")).not.toHaveAttribute("data-viewport");
});

test("sets aria-current on the current link", () => {
	render(<Nav />);

	expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
	expect(screen.getByRole("link", { name: "API Gateway", hidden: true })).not.toHaveAttribute(
		"aria-current",
	);
});

test("passes className, ref, and data attributes to the nav", () => {
	const ref = createRef<HTMLElement>();
	render(
		<DisclosureNav.Root aria-label="Main" ref={ref} className="sticky" data-testid="nav">
			<DisclosureNav.List />
		</DisclosureNav.Root>,
	);

	const nav = screen.getByRole("navigation", { name: "Main" });
	expect(ref.current).toBe(nav);
	expect(nav).toHaveClass("sticky");
	expect(nav).toHaveAttribute("data-testid", "nav");
});

test("Link with asChild renders the child, and merges its class, data-slot, and ref", () => {
	const ref = createRef<HTMLAnchorElement>();
	render(
		<DisclosureNav.Link asChild current className="font-bold" ref={ref}>
			<a href="/docs" className="underline" data-slot="router-link">
				Docs
			</a>
		</DisclosureNav.Link>,
	);

	const link = screen.getByRole("link", { name: "Docs" });
	expect(ref.current).toBe(link);
	expect(link).toHaveClass("underline", "font-bold");
	expect(link).toHaveAttribute("aria-current", "page");
	expect(link.getAttribute("data-slot")).toContain("disclosure-nav-link");
});

test("Trigger outside an Item throws, naming the Item", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});

	expect(() => render(<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>)).toThrow(
		"DisclosureNav.Trigger must be rendered inside a DisclosureNav.Item.",
	);
});

test("a trigger with no children shows only its caret and takes its name from aria-label", () => {
	render(
		<DisclosureNav.Root aria-label="Workspace">
			<DisclosureNav.List>
				<DisclosureNav.Item>
					<DisclosureNav.Link href="/endpoints">Endpoints</DisclosureNav.Link>
					<DisclosureNav.Trigger aria-label="More endpoint pages" />
					<DisclosureNav.Content />
				</DisclosureNav.Item>
			</DisclosureNav.List>
		</DisclosureNav.Root>,
	);

	const trigger = screen.getByRole("button", { name: "More endpoint pages" });
	expect(trigger.querySelector('[data-slot="disclosure-nav-trigger-label"]')).toBeNull();
	expect(trigger.querySelector('[data-slot="disclosure-nav-trigger-caret"]')).toHaveAttribute(
		"aria-hidden",
		"true",
	);
});

test("a translated trigger label swaps from text to an element without a crash", () => {
	const { rerender } = render(<Nav label="Products" />);
	translateTextNodes(screen.getByRole("button"));

	rerender(<Nav label={<span>Platform</span>} />);
	expect(screen.getByRole("button", { name: "Platform" })).toBeInTheDocument();
});

describe("a forwarded `type: undefined` keeps the default button type", () => {
	test.each([
		{ type: undefined, expected: "button" },
		{ type: "submit" as const, expected: "submit" },
	])('Products: type $type renders type="$expected"', ({ type, expected }) => {
		render(
			<form aria-label="Settings">
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger type={type}>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content />
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</form>,
		);
		expect(screen.getByRole("button", { name: "Products" })).toHaveAttribute("type", expected);
	});

	test.each([
		{ type: undefined, expected: "button" },
		{ type: "submit" as const, expected: "submit" },
	])('Site navigation: type $type renders type="$expected"', ({ type, expected }) => {
		render(
			<form aria-label="Settings">
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.ListTrigger aria-label="Site navigation" type={type} />
					<DisclosureNav.List />
				</DisclosureNav.Root>
			</form>,
		);
		expect(screen.getByRole("button", { name: "Site navigation" })).toHaveAttribute(
			"type",
			expected,
		);
	});
});
