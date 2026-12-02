import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { cx } from "../../utils/cx/cx.js";
import * as DisclosureNav from "./disclosure-nav-parts.js";

let styleElement: HTMLStyleElement;

// Why the compiled CSS: the browser project loads no stylesheet. A closed panel
// hides, the open one shows, and the viewport follows it only through these utilities.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = [
		"*, ::before, ::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; }",
		await commands.tailwindCss(["./disclosure-nav.tsx", "./disclosure-nav-static.tsx"], {
			theme: true,
		}),
	].join("\n");
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

afterEach(async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
	// Why: browser tests share one real mouse, and a mouse left on a trigger opens the next render's panel.
	await userEvent.unhover(document.body);
});

function Nav({ viewport = false }: { viewport?: boolean }) {
	return (
		<>
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="w-80">
							<DisclosureNav.List>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#ai-gateway">AI Gateway</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#tunnels">Secure Tunnels</DisclosureNav.Link>
								</DisclosureNav.Item>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Resources</DisclosureNav.Trigger>
						<DisclosureNav.Content className="w-48">
							<DisclosureNav.List>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
								</DisclosureNav.Item>
								<DisclosureNav.Item>
									<DisclosureNav.Link href="#changelog">Changelog</DisclosureNav.Link>
								</DisclosureNav.Item>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				{viewport && <DisclosureNav.Viewport />}
			</DisclosureNav.Root>
			<button type="button" style={{ marginTop: 400 }}>
				Outside
			</button>
		</>
	);
}

const trigger = (name: string) => screen.getByRole("button", { name });
const link = (name: string) => screen.getByRole("link", { name });
/**
 * Whether a link shows. Why not a role query: Testing Library reads only
 * `hidden === true`, and a closed `hidden="until-found"` panel keeps its box.
 */
const shows = (name: string) => screen.getByText(name).checkVisibility();

describe("press", () => {
	test("toggles a panel and puts its links after the trigger in the Tab order", async () => {
		render(<Nav />);
		const products = trigger("Products");

		await userEvent.click(products);
		expect(products).toHaveAttribute("aria-expanded", "true");
		expect(shows("API Gateway")).toBe(true);

		await userEvent.tab();
		expect(link("API Gateway")).toHaveFocus();

		await userEvent.click(products);
		expect(products).toHaveAttribute("aria-expanded", "false");
		await expect.poll(() => shows("API Gateway")).toBe(false);
	});

	test("opens one panel at a time", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		await userEvent.click(trigger("Resources"));

		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Resources")).toHaveAttribute("aria-expanded", "true");
		expect(shows("API Gateway")).toBe(false);
	});

	test("closes the panel on a press outside the nav", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		await userEvent.click(screen.getByText("Outside"));

		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});

	test("closes the panel on a press on one of its links, and keeps it on a modified press", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));

		// Why a dispatched event: a real Control press opens a new tab, which the test page cannot see.
		link("AI Gateway").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");

		await userEvent.click(link("AI Gateway"));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});
});

describe("keyboard", () => {
	test("Enter and Space toggle the panel of the focused trigger", async () => {
		render(<Nav />);
		trigger("Products").focus();

		await userEvent.keyboard("{Enter}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
		await userEvent.keyboard(" ");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});

	test("Escape in a panel closes it and moves focus to its trigger", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		link("AI Gateway").focus();

		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Products")).toHaveFocus();
	});

	test("Escape on a trigger closes its panel and keeps focus on it", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));

		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Products")).toHaveFocus();
	});

	test("the arrow keys, Home, and End move between the top-level items, and stop at each end", async () => {
		render(<Nav />);
		trigger("Products").focus();

		await userEvent.keyboard("{ArrowRight}");
		expect(trigger("Resources")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Pricing")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(link("Pricing")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		expect(trigger("Products")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(trigger("Products")).toHaveFocus();
		await userEvent.keyboard("{End}");
		expect(link("Pricing")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}");
		expect(trigger("Resources")).toHaveFocus();
	});

	test("ArrowDown on the trigger of an open panel moves focus into it, and the arrows move between its links", async () => {
		render(<Nav />);
		trigger("Products").focus();
		await userEvent.keyboard("{Enter}");

		await userEvent.keyboard("{ArrowDown}");
		expect(link("API Gateway")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("AI Gateway")).toHaveFocus();
		await userEvent.keyboard("{End}");
		expect(link("Secure Tunnels")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Secure Tunnels")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		expect(link("API Gateway")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}");
		expect(link("API Gateway")).toHaveFocus();
	});

	test("focus that leaves the nav closes the panel", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Resources"));
		link("Changelog").focus();

		// Changelog is the last link in the last panel, then Pricing, then the page.
		await userEvent.tab();
		expect(link("Pricing")).toHaveFocus();
		expect(trigger("Resources")).toHaveAttribute("aria-expanded", "true");
		await userEvent.tab();
		expect(screen.getByText("Outside")).toHaveFocus();
		expect(trigger("Resources")).toHaveAttribute("aria-expanded", "false");
	});
});

describe("hover", () => {
	test("a mouse that rests on a trigger opens its panel, and moving to the next trigger switches it", async () => {
		render(<Nav />);
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");

		await userEvent.hover(trigger("Resources"));
		expect(trigger("Resources")).toHaveAttribute("aria-expanded", "true");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});

	test("a panel that a hover opened closes when the mouse leaves the nav, unless a press pinned it", async () => {
		render(<Nav />);
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		await userEvent.hover(screen.getByText("Outside"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("false");

		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		await userEvent.click(trigger("Products"));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
		await userEvent.hover(screen.getByText("Outside"));
		await expect
			.poll(() =>
				document.querySelector("[data-slot~=disclosure-nav]")?.hasAttribute("data-closing"),
			)
			.toBe(false);
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
	});

	test("Escape closes a panel that a hover opened while focus is outside the nav", async () => {
		render(<Nav />);
		screen.getByText("Outside").focus();
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");

		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(screen.getByText("Outside")).toHaveFocus();
	});
});

describe("motion and layout", () => {
	test("the viewport takes the box of the open panel", async () => {
		render(<Nav viewport />);
		const viewport = document.querySelector<HTMLElement>("[data-slot~=disclosure-nav-viewport]");
		await userEvent.click(trigger("Products"));
		await userEvent.click(trigger("Resources"));

		const panel = link("Blog").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => {
				const box = viewport?.getBoundingClientRect();
				const target = panel?.getBoundingClientRect();
				return box != null && target != null && [box.left - target.left, box.width - target.width];
			})
			.toEqual([0, 0]);
	});

	test("a panel opens under its trigger and fades out for 150ms after it closes", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		expect(panel?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			trigger("Products").getBoundingClientRect().bottom,
		);

		await userEvent.keyboard("{Escape}");
		expect(panel).toHaveAttribute("data-closing");
		expect(panel?.inert).toBe(true);
		await expect.poll(() => panel?.hasAttribute("data-closing")).toBe(false);
		expect(panel).not.toBeVisible();
	});

	test("with reduced motion, a panel hides at once when it closes", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");

		await userEvent.keyboard("{Escape}");
		expect(panel).not.toHaveAttribute("data-closing");
		expect(panel).not.toBeVisible();
	});
});

test("a find in the page opens the closed panel that holds the match", async () => {
	render(<Nav />);
	const panel = document.getElementById(trigger("Resources").getAttribute("aria-controls") ?? "");
	expect(panel).toHaveAttribute("hidden", "until-found");

	// Why a dispatched event: Playwright cannot drive the browser's find bar, which sends this event.
	panel?.querySelector("a")?.dispatchEvent(new Event("beforematch", { bubbles: true }));
	expect(trigger("Resources")).toHaveAttribute("aria-expanded", "true");
	expect(shows("Blog")).toBe(true);
});

test("has no axe violations, closed and open", async () => {
	render(<Nav viewport />);
	const run = () =>
		axe.run(document.body, {
			runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
		});

	expect((await run()).violations).toEqual([]);
	await userEvent.click(trigger("Products"));
	expect((await run()).violations).toEqual([]);
});

describe("edge cases", () => {
	function Small({
		onClick,
		disabled = false,
		hiddenFirst = false,
		viewport = false,
		navRef,
	}: {
		onClick?: (event: React.MouseEvent) => void;
		disabled?: boolean;
		hiddenFirst?: boolean;
		viewport?: boolean;
		navRef?: (node: HTMLElement | null) => void;
	}) {
		return (
			<>
				<DisclosureNav.Root aria-label="Main" ref={navRef}>
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger onClick={onClick}>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content>
								<DisclosureNav.List>
									<DisclosureNav.Item className={cx(hiddenFirst && "hidden")}>
										<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#tunnels">Secure Tunnels</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger disabled={disabled}>Resources</DisclosureNav.Trigger>
							<DisclosureNav.Content>
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
					{viewport && <DisclosureNav.Viewport />}
				</DisclosureNav.Root>
				<button type="button" style={{ marginTop: 400 }}>
					Outside
				</button>
			</>
		);
	}

	test("the arrow keys skip a disabled trigger, and a hover does not switch to it", async () => {
		render(<Small disabled />);
		trigger("Products").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(link("Pricing")).toHaveFocus();

		// Why from an open panel: a hover there switches at once, with no timer to wait on.
		await userEvent.click(trigger("Products"));
		await userEvent.hover(trigger("Resources"));
		expect(trigger("Resources")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
	});

	test("ArrowDown on an open trigger skips a link that a breakpoint hides", async () => {
		render(<Small hiddenFirst />);
		await userEvent.click(trigger("Products"));
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Secure Tunnels")).toHaveFocus();
	});

	test("a consumer onClick that prevents the default keeps the panel closed", async () => {
		render(<Small onClick={(event) => event.preventDefault()} />);
		await userEvent.click(trigger("Products"));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});

	test("Escape in the nav runs before a document listener, such as a dialog's, and prevents it", async () => {
		const seen: boolean[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
		document.addEventListener("keydown", listener);
		try {
			render(<Small />);
			await userEvent.click(trigger("Products"));
			await userEvent.keyboard("{Escape}");
			expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
			expect(seen).toEqual([true]);
		} finally {
			document.removeEventListener("keydown", listener);
		}
	});

	test("keyboard focus that enters a panel cancels the close a mouse leaving started", async () => {
		render(<Small />);
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		vi.useFakeTimers();
		try {
			await userEvent.hover(screen.getByText("Outside"));
			link("API Gateway").focus();
			vi.advanceTimersByTime(400);
		} finally {
			vi.useRealTimers();
		}
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
	});

	test("a viewport that mounts or unmounts after the nav updates data-viewport on the next open", async () => {
		const { rerender } = render(<Small viewport />);
		const nav = screen.getByRole("navigation");
		expect(nav).toHaveAttribute("data-viewport");

		rerender(<Small />);
		await userEvent.click(trigger("Products"));
		expect(nav).not.toHaveAttribute("data-viewport");
		await userEvent.click(trigger("Products"));

		rerender(<Small viewport />);
		await userEvent.click(trigger("Products"));
		expect(nav).toHaveAttribute("data-viewport");
	});

	test("a new ref on the nav keeps an open panel dismissible", async () => {
		const { rerender } = render(<Small navRef={() => {}} />);
		screen.getByText("Outside").focus();
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		rerender(<Small navRef={() => {}} />);

		// Why Escape with focus outside: only the document listener sees it, so the reconnect must restore it.
		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});
});
