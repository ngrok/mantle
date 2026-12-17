import { fireEvent, render, screen } from "@testing-library/react";
import type { CSSProperties, ReactNode } from "react";
import axe from "axe-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { cx } from "../../utils/cx/cx.js";
import { Popover } from "../popover/index.js";
import * as DisclosureNav from "./disclosure-nav-parts.js";

let styleElement: HTMLStyleElement;

// Why the compiled CSS: the browser project loads no stylesheet. A closed panel
// hides, the open one shows, and the viewport follows it only through these utilities.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = [
		"*, ::before, ::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; }",
		// Why this file too: a test sets a padding class on a panel.
		await commands.tailwindCss(
			["./disclosure-nav.tsx", "./disclosure-nav-static.tsx", "./disclosure-nav.browser.test.tsx"],
			{
				theme: true,
			},
		),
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
/**
 * Waits until no transition runs or holds its end. Why before axe: it measures
 * contrast through opacity, and a panel that still fades in reads as low contrast.
 * Why a frame and not `finished`: WebKit keeps a finished transition in
 * `getAnimations()` and in the style until its next rendering update, which a
 * busy runner can delay by more than 600ms. Only that update removes it, and
 * a style change then can start a new transition, such as the viewport that
 * follows the box of its anchor.
 */
async function settled() {
	while (document.getAnimations().length > 0) {
		await new Promise((resolve) => {
			requestAnimationFrame(resolve);
		});
	}
}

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
		// Why not a poll: in WebKit the viewport follows the panel's slide, so it can end after a poll gives up.
		await settled();
		const box = viewport?.getBoundingClientRect();
		const target = panel?.getBoundingClientRect();
		expect(
			box != null &&
				target != null && [
					box.left - target.left,
					box.top - target.top,
					box.width - target.width,
					box.height - target.height,
				],
		).toEqual([0, 0, 0, 0]);
	});

	// Why: an open gives each closed panel its slide direction, and a closed panel that slides to it costs
	// a style and layout pass on each frame of the open.
	test("an open runs no transition on a closed panel", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		const closed = link("Blog").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		expect(closed).toHaveAttribute("data-direction", "forward");
		expect(closed?.getAnimations()).toEqual([]);
	});

	test("a panel opens under its trigger and fades out for 150ms after it closes", async () => {
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		expect(panel?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			trigger("Products").getBoundingClientRect().bottom,
		);

		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		try {
			// Why a dispatched key: a busy runner can return from `userEvent` after the exit ends.
			fireEvent.keyDown(trigger("Products"), { key: "Escape" });
			expect(panel).toHaveAttribute("data-closing");
			expect(panel?.inert).toBe(true);
			vi.advanceTimersByTime(149);
			expect(panel).toHaveAttribute("data-closing");
			vi.advanceTimersByTime(1);
			expect(panel).not.toHaveAttribute("data-closing");
		} finally {
			vi.useRealTimers();
		}
		expect(panel).not.toBeVisible();
	});

	test("with reduced motion, a panel hides at once when it closes", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		render(<Nav />);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");

		// Why a dispatched key: after a slow `userEvent`, a 150ms exit would also be over.
		fireEvent.keyDown(trigger("Products"), { key: "Escape" });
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
	await settled();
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
		// Why Enter: it runs the same click with no mouse. A click rests the mouse on the trigger,
		// and a slow click outlasts the delay after which a resting mouse opens the panel.
		trigger("Products").focus();
		await userEvent.keyboard("{Enter}");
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

describe("mobile overlay", () => {
	function MobileNav() {
		return (
			<>
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.ListTrigger aria-label="Site navigation" />
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content className="w-80">
								<DisclosureNav.List>
									<DisclosureNav.Item>
										<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
									</DisclosureNav.Item>
								</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
					<DisclosureNav.Viewport />
				</DisclosureNav.Root>
				<p style={{ height: 2000 }}>Page</p>
			</>
		);
	}

	// Why a label query: at lg the button is hidden, and out of the accessibility tree.
	const menu = () => screen.getByLabelText("Site navigation");
	const locked = () => document.documentElement.hasAttribute("data-mantle-scroll-lock");

	beforeEach(async () => {
		await page.viewport(400, 800);
	});

	afterEach(async () => {
		await page.viewport(1280, 800);
	});

	test("below lg, the menu button opens the list as an overlay under the nav that locks the page", async () => {
		render(<MobileNav />);
		expect(shows("Pricing")).toBe(false);

		await userEvent.click(menu());
		expect(menu()).toHaveAttribute("aria-expanded", "true");
		const list = link("Pricing").closest("ul");
		expect(menu()).toHaveAttribute("aria-controls", list?.id);
		expect(shows("Pricing")).toBe(true);
		expect(locked()).toBe(true);
		const nav = screen.getByRole("navigation").getBoundingClientRect();
		// Why `settled`: the overlay settles down from 4px above as it opens.
		await settled();
		const box = list?.getBoundingClientRect();
		expect([box?.top, box?.left, box?.width, box?.bottom]).toEqual([
			nav.bottom,
			0,
			window.innerWidth,
			window.innerHeight,
		]);

		await userEvent.click(menu());
		expect(locked()).toBe(false);
		// Why `settled`: the overlay fades out before it hides.
		await settled();
		expect(shows("Pricing")).toBe(false);
	});

	test("a panel opens inline under its trigger, and a hover does not open it", async () => {
		render(<MobileNav />);
		await userEvent.click(menu());

		await userEvent.hover(trigger("Products"));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");

		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		expect(panel ? getComputedStyle(panel).position : null).toBe("static");
		// Why Pricing: an inline panel pushes the next item down, under the panel.
		expect(link("Pricing").getBoundingClientRect().top).toBeGreaterThanOrEqual(
			panel?.getBoundingClientRect().bottom ?? Infinity,
		);
	});

	test("a switch past an open panel above scrolls the new trigger to the top at once, also in a scaled nav, and a switch to a trigger in view leaves the list still", async () => {
		await page.viewport(400, 600);
		const links = (name: string) =>
			Array.from({ length: 30 }, (_, index) => (
				<DisclosureNav.Item key={index}>
					<DisclosureNav.Link href={`#${name}-${index}`}>{`${name} ${index}`}</DisclosureNav.Link>
				</DisclosureNav.Item>
			));
		// Why a scale: the client rect then holds the transform, and the scroll offset does not.
		render(
			<DisclosureNav.Root aria-label="Main" style={{ scale: 0.8, transformOrigin: "top left" }}>
				<DisclosureNav.ListTrigger aria-label="Site navigation" />
				{/* Why a smooth scroll: the switch must still show the new panel at the top on its first frame. */}
				<DisclosureNav.List className="scroll-smooth">
					{/* Why links above: a switch to Resources then needs a scroll to keep it still, not a scroll to the top. */}
					{links("Docs").slice(0, 15)}
					{["Products", "Resources"].map((name) => (
						<DisclosureNav.Item key={name}>
							<DisclosureNav.Trigger>{name}</DisclosureNav.Trigger>
							<DisclosureNav.Content>
								<DisclosureNav.List>{links(name)}</DisclosureNav.List>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					))}
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(menu());
		await userEvent.click(trigger("Products"));
		await settled();
		const list = trigger("Products").closest("ul");
		if (list == null) {
			throw new Error("The overlay list must hold the Products trigger.");
		}
		const offset = (name: string) =>
			Math.round(trigger(name).getBoundingClientRect().top - list.getBoundingClientRect().top);

		// Why the bottom: Resources then shows under the open Products, and the closed Products lifts it above the view.
		list.scrollTo({ top: list.scrollHeight, behavior: "instant" });
		await userEvent.click(trigger("Resources"));
		expect(offset("Resources")).toBeCloseTo(0, 0);

		// Why: a panel that closes below the trigger moves nothing above it, so the list stays still.
		list.scrollBy({ top: -200, behavior: "instant" });
		const scrollTop = list.scrollTop;
		const before = offset("Products");
		await userEvent.click(trigger("Products"));
		expect([list.scrollTop, offset("Products")]).toEqual([scrollTop, before]);
	});

	test("a padding class on a panel applies in the overlay too", async () => {
		render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.ListTrigger aria-label="Site navigation" />
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="py-4">
							<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(menu());
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		const style = panel == null ? null : getComputedStyle(panel);
		expect([style?.paddingTop, style?.paddingInlineStart, style?.paddingInlineEnd]).toEqual([
			"16px",
			"12px",
			"0px",
		]);
	});

	test("Escape closes the open panel, then a second Escape closes the overlay and focuses the menu button", async () => {
		render(<MobileNav />);
		await userEvent.click(menu());
		await userEvent.click(trigger("Products"));
		link("API Gateway").focus();

		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Products")).toHaveFocus();
		expect(menu()).toHaveAttribute("aria-expanded", "true");

		await userEvent.keyboard("{Escape}");
		expect(menu()).toHaveAttribute("aria-expanded", "false");
		expect(menu()).toHaveFocus();
		expect(locked()).toBe(false);
	});

	test("a press on a link closes the overlay", async () => {
		render(<MobileNav />);
		await userEvent.click(menu());
		await userEvent.click(link("Pricing"));

		expect(menu()).toHaveAttribute("aria-expanded", "false");
		expect(locked()).toBe(false);
	});

	test("a window that widens past lg closes the overlay and shows the list in a row", async () => {
		render(<MobileNav />);
		await userEvent.click(menu());

		await page.viewport(1280, 800);
		await expect.poll(() => menu().getAttribute("aria-expanded")).toBe("false");
		expect(locked()).toBe(false);
		expect(menu()).not.toBeVisible();
		expect(trigger("Products").getBoundingClientRect().top).toBe(
			link("Pricing").getBoundingClientRect().top,
		);
	});

	test("the overlay ends at the bottom of the screen when the open button grows", async () => {
		await page.viewport(400, 600);
		render(
			<DisclosureNav.Root aria-label="Main">
				<style>
					{"[aria-expanded=true][aria-label='Site navigation'] { height: 64px !important }"}
				</style>
				<DisclosureNav.ListTrigger aria-label="Site navigation" />
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(menu());
		const list = menu().nextElementSibling;
		await expect.poll(() => Math.round(list?.getBoundingClientRect().bottom ?? 0)).toBe(600);
	});

	test("an unmount while the overlay is open frees the page", async () => {
		const { unmount } = render(<MobileNav />);
		await userEvent.click(menu());
		unmount();
		expect(locked()).toBe(false);
	});

	test("has no axe violations with the overlay and a panel open", async () => {
		render(<MobileNav />);
		await userEvent.click(menu());
		await userEvent.click(trigger("Products"));
		await settled();
		const results = await axe.run(document.body, {
			runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
		});
		expect(results.violations).toEqual([]);
	});
});

describe("align", () => {
	function Aligned({ align }: { align: "center" | "end" }) {
		return (
			<DisclosureNav.Root aria-label="Main" style={{ marginInlineStart: 320 }}>
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content align={align} style={{ width: 384 }}>
							<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				<DisclosureNav.Viewport />
			</DisclosureNav.Root>
		);
	}

	const boxes = async () => {
		await userEvent.click(trigger("Products"));
		const item = trigger("Products").closest("li")?.getBoundingClientRect();
		const panel = link("API Gateway")
			.closest("[data-slot~=disclosure-nav-content]")
			?.getBoundingClientRect();
		return { item, panel };
	};

	test("center lines a panel wider than its item up with the item's center", async () => {
		await page.viewport(1280, 800);
		render(<Aligned align="center" />);
		const { item, panel } = await boxes();
		expect(panel?.width).toBeGreaterThan(item?.width ?? Infinity);
		const center = (box?: DOMRect) => (box == null ? NaN : box.left + box.width / 2);
		expect(Math.abs(center(panel) - center(item))).toBeLessThan(1);
		// Why: the shared viewport reads the panel's box through its anchor, so it must follow too.
		const viewport = document.querySelector("[data-slot~=disclosure-nav-viewport]");
		await expect.poll(() => viewport?.getBoundingClientRect().left).toBe(panel?.left);
	});

	test.each(["start", "center", "end"] as const)(
		"%s moves a panel that would run past the window back inside it, 8px from the edge",
		async (align) => {
			await page.viewport(1100, 800);
			render(
				<DisclosureNav.Root
					aria-label="Main"
					style={{ display: "flex", justifyContent: "flex-end" }}
				>
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content align={align} style={{ width: 960 }}>
								<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
					<DisclosureNav.Viewport />
				</DisclosureNav.Root>,
			);
			await userEvent.click(trigger("Products"));
			const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
			// Why within 1px: the behavior reads whole-pixel layout boxes.
			await expect
				.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - (1100 - 8)))
				.toBeLessThan(1);
			expect(panel?.getBoundingClientRect().width).toBe(960);
		},
	);

	test.each([
		{
			name: "an item with a border",
			itemStyle: { borderInlineStart: "16px solid" },
			key: undefined,
		},
		{ name: "a panel that remounts while open", itemStyle: {}, key: "b" },
	])("fits $name", async ({ itemStyle, key }) => {
		await page.viewport(1100, 800);
		const Wide = ({ panelKey }: { panelKey: string }) => (
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={itemStyle}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content key={panelKey} style={{ width: 960 }}>
							<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		);
		const { rerender } = render(<Wide panelKey="a" />);
		await userEvent.click(trigger("Products"));
		if (key != null) {
			rerender(<Wide panelKey={key} />);
		}
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - (1100 - 8)))
			.toBeLessThan(1);
	});

	test("a panel under a scaled ancestor keeps 8px from the edge", async () => {
		await page.viewport(1100, 800);
		render(
			<div style={{ transform: "scale(1.25)", transformOrigin: "top left", width: 880 }}>
				<DisclosureNav.Root
					aria-label="Main"
					style={{ display: "flex", justifyContent: "flex-end" }}
				>
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content style={{ width: 400 }}>
								<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</div>,
		);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - (1100 - 8)))
			.toBeLessThan(1);
	});

	test("a panel wider than a right-to-left window keeps its right edge 8px inside", async () => {
		await page.viewport(1100, 800);
		render(
			<div dir="rtl">
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content align="end" style={{ width: 1600 }}>
								<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</div>,
		);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - (1100 - 8)))
			.toBeLessThan(1);
	});

	test("an open panel fits again when its align changes", async () => {
		await page.viewport(1100, 800);
		const Nav = ({ align }: { align: "start" | "end" }) => (
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={{ width: 100 }}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content align={align} style={{ width: 400 }}>
							<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		);
		const { rerender } = render(<Nav align="start" />);
		await userEvent.click(trigger("Products"));
		rerender(<Nav align="end" />);
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		// Why 1092: the end-aligned panel keeps its 8px gutter. The start shift, kept, would end it at 792.
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - 1092))
			.toBeLessThan(1);
	});

	test("a switch under a viewport keeps the surface inside the window and does not slide sideways", async () => {
		await page.viewport(1100, 800);
		render(
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Narrow</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ width: 192 }}>
							<DisclosureNav.Link href="#narrow">Narrow link</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Wide</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ width: 960 }}>
							<DisclosureNav.Link href="#wide">Wide link</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				<DisclosureNav.Viewport />
			</DisclosureNav.Root>,
		);
		await userEvent.click(trigger("Narrow"));
		const viewport = document.querySelector<HTMLElement>("[data-slot~=disclosure-nav-viewport]");
		const wide = link("Wide link").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		// Why a second switch: a person hovers back and forth, and the panel keeps its shift from the first open.
		await userEvent.click(trigger("Wide"));
		await userEvent.click(trigger("Narrow"));
		await userEvent.click(trigger("Wide"));
		const samples: { right: number; translate: string }[] = [];
		for (let frame = 0; frame < 20; frame += 1) {
			await new Promise(requestAnimationFrame);
			samples.push({
				right: viewport?.getBoundingClientRect().right ?? 0,
				translate: wide == null ? "" : getComputedStyle(wide).translate,
			});
		}
		expect(Math.max(...samples.map((sample) => sample.right))).toBeLessThanOrEqual(1100);
		expect(
			samples.every((sample) => sample.translate === "none" || sample.translate.startsWith("0px")),
		).toBe(true);
	});

	test("a first open under a viewport never puts the surface past the window", async () => {
		await page.viewport(1100, 800);
		render(
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={{ width: 100 }}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ width: 960 }}>
							<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				<DisclosureNav.Viewport />
			</DisclosureNav.Root>,
		);
		const viewport = document.querySelector<HTMLElement>("[data-slot~=disclosure-nav-viewport]");
		await userEvent.click(trigger("Products"));
		const rights: number[] = [];
		for (let frame = 0; frame < 20; frame += 1) {
			rights.push(viewport?.getBoundingClientRect().right ?? 0);
			await new Promise(requestAnimationFrame);
		}
		expect(Math.max(...rights)).toBeLessThanOrEqual(1100);
	});

	test("an auto-width panel keeps the same box on each open", async () => {
		await page.viewport(1100, 800);
		render(
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={{ width: 100 }}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							{["One", "Two", "Three"].map((name) => (
								<DisclosureNav.Link
									key={name}
									href={`#${name}`}
									style={{ display: "inline-block", width: 180 }}
								>
									{name}
								</DisclosureNav.Link>
							))}
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		const panel = () =>
			link("One").closest("[data-slot~=disclosure-nav-content]")?.getBoundingClientRect() ??
			new DOMRect();
		// Why no gutter check: a panel that wraps takes the width from its start to the item's end, so it ends with the item.
		await userEvent.click(trigger("Products"));
		await expect.poll(() => panel().right).toBeLessThanOrEqual(1100);
		const first = panel();
		await userEvent.click(trigger("Products"));
		await userEvent.click(trigger("Products"));
		await expect.poll(() => [panel().left, panel().width]).toEqual([first.left, first.width]);
	});

	test("an open panel whose content shrinks moves back to its item", async () => {
		await page.viewport(1100, 800);
		const Nav = ({ childWidth }: { childWidth: number }) => (
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={{ width: 100 }}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="p-0">
							<DisclosureNav.Link href="#gateway" style={{ display: "block", width: childWidth }}>
								API Gateway
							</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		);
		const { rerender } = render(<Nav childWidth={382} />);
		await userEvent.click(trigger("Products"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - 1092))
			.toBeLessThan(1);
		rerender(<Nav childWidth={62} />);
		const item = trigger("Products").closest("li")?.getBoundingClientRect();
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().left ?? 0) - (item?.left ?? NaN)))
			.toBeLessThan(1);
	});

	test.each(["a panel remount", "a new root ref", "a padding change"] as const)(
		"an open panel fits again when it grows after %s",
		async (change) => {
			await page.viewport(1100, 800);
			const errors: string[] = [];
			const onError = (event: ErrorEvent) => errors.push(event.message);
			window.addEventListener("error", onError);
			const Nav = ({ width, step }: { width: number; step: number }) => (
				<DisclosureNav.Root
					aria-label="Main"
					ref={change === "a new root ref" && step > 0 ? () => {} : undefined}
					style={{ display: "flex", justifyContent: "flex-end" }}
				>
					<DisclosureNav.List>
						<DisclosureNav.Item style={{ width: 100 }}>
							<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content
								key={change === "a panel remount" ? step : 0}
								style={{ padding: change === "a padding change" && step > 0 ? 40 : 0 }}
							>
								<DisclosureNav.Link href="#gateway" style={{ display: "block", width }}>
									API Gateway
								</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			);
			const { rerender } = render(<Nav width={400} step={0} />);
			await userEvent.click(trigger("Products"));
			const right = () =>
				link("API Gateway").closest("[data-slot~=disclosure-nav-content]")?.getBoundingClientRect()
					.right ?? 0;
			await expect.poll(() => Math.abs(right() - 1092)).toBeLessThan(1);
			rerender(<Nav width={400} step={1} />);
			await new Promise(requestAnimationFrame);
			await new Promise(requestAnimationFrame);
			rerender(<Nav width={change === "a padding change" ? 400 : 600} step={1} />);
			await expect.poll(() => Math.abs(right() - 1092)).toBeLessThan(1);
			window.removeEventListener("error", onError);
			expect(errors).toEqual([]);
		},
	);

	test("a wrapping panel that grows fits with no resize loop error", async () => {
		await page.viewport(1100, 800);
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);
		window.addEventListener("error", onError);
		const Nav = ({ width }: { width: number }) => (
			<DisclosureNav.Root aria-label="Main" style={{ display: "flex", justifyContent: "flex-end" }}>
				<DisclosureNav.List>
					<DisclosureNav.Item style={{ width: 100 }}>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content className="border-0 p-0">
							{["One", "Two", "Three"].map((name) => (
								<DisclosureNav.Link
									key={name}
									href={`#${name}`}
									style={{ display: "inline-block", width }}
								>
									{name}
								</DisclosureNav.Link>
							))}
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		);
		const { rerender } = render(<Nav width={180} />);
		await userEvent.click(trigger("Products"));
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		rerender(<Nav width={230} />);
		for (let frame = 0; frame < 6; frame += 1) {
			await new Promise(requestAnimationFrame);
		}
		window.removeEventListener("error", onError);
		expect(errors).toEqual([]);
	});

	test("a panel under a scale with a fractional item width keeps 8px from the edge", async () => {
		await page.viewport(1100, 800);
		render(
			<div style={{ transform: "scale(1.25)", transformOrigin: "top left" }}>
				<DisclosureNav.Root aria-label="Main" style={{ marginInlineStart: 52 }}>
					<DisclosureNav.List>
						<DisclosureNav.Item style={{ width: 33.5 }}>
							<DisclosureNav.Trigger className="w-full min-w-0 overflow-hidden p-0">
								P
							</DisclosureNav.Trigger>
							<DisclosureNav.Content style={{ width: 832 }}>
								<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</div>,
		);
		await userEvent.click(trigger("P"));
		const panel = link("API Gateway").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().right ?? 0) - 1092))
			.toBeLessThan(1);
	});

	test("a switch after a viewport mounts mid-open only fades the next panel", async () => {
		await page.viewport(1280, 800);
		const Nav = ({ viewport }: { viewport: boolean }) => (
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>A</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<DisclosureNav.Link href="#a">A link</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>B</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<DisclosureNav.Link href="#b">B link</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				{viewport && <DisclosureNav.Viewport />}
			</DisclosureNav.Root>
		);
		const { rerender } = render(<Nav viewport={false} />);
		if (!CSS.supports("anchor-name: --a")) {
			return;
		}
		await userEvent.click(trigger("A"));
		rerender(<Nav viewport />);
		await userEvent.click(trigger("B"));
		const panel = link("B link").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		const properties = (panel?.getAnimations() ?? []).map(
			(animation) => (animation as CSSTransition).transitionProperty,
		);
		expect(properties.filter((property) => property !== "opacity")).toEqual([]);
	});

	test("a panel wider than the window keeps its start edge 8px inside", async () => {
		await page.viewport(1100, 800);
		render(
			<DisclosureNav.Root aria-label="Wide" style={{ marginInlineStart: 200 }}>
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Wide</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ width: 2000 }}>
							<DisclosureNav.Link href="#wide">Wide link</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(trigger("Wide"));
		const panel = link("Wide link").closest<HTMLElement>("[data-slot~=disclosure-nav-content]");
		await expect
			.poll(() => Math.abs((panel?.getBoundingClientRect().left ?? 0) - 8))
			.toBeLessThan(1);
	});

	test("end lines the panel up with the item's right edge", async () => {
		await page.viewport(1280, 800);
		render(<Aligned align="end" />);
		const { item, panel } = await boxes();
		expect(panel?.right).toBe(item?.right);
	});
});

describe("review fixes", () => {
	function Two({
		viewport = true,
		listTrigger = false,
		resourcesAlign,
		navRef,
	}: {
		viewport?: boolean;
		listTrigger?: boolean;
		resourcesAlign?: "end";
		navRef?: (node: HTMLElement | null) => void;
	}) {
		return (
			<>
				<header style={{ display: "flex", justifyContent: "flex-end" }}>
					<DisclosureNav.Root aria-label="Main" ref={navRef}>
						{listTrigger && <DisclosureNav.ListTrigger aria-label="Site navigation" />}
						<DisclosureNav.List>
							<DisclosureNav.Item>
								<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
								<DisclosureNav.Content style={{ width: 320 }}>
									<DisclosureNav.List>
										<DisclosureNav.Item>
											<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
										</DisclosureNav.Item>
										<DisclosureNav.Item>
											<DisclosureNav.Link href="#tunnels">Secure Tunnels</DisclosureNav.Link>
										</DisclosureNav.Item>
									</DisclosureNav.List>
								</DisclosureNav.Content>
							</DisclosureNav.Item>
							<DisclosureNav.Item>
								<DisclosureNav.Trigger>Resources</DisclosureNav.Trigger>
								<DisclosureNav.Content align={resourcesAlign} style={{ width: 320 }}>
									<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
								</DisclosureNav.Content>
							</DisclosureNav.Item>
							<DisclosureNav.Item>
								<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
							</DisclosureNav.Item>
						</DisclosureNav.List>
						{viewport && <DisclosureNav.Viewport />}
					</DisclosureNav.Root>
				</header>
				<button type="button">Outside</button>
			</>
		);
	}

	const locked = () => document.documentElement.hasAttribute("data-mantle-scroll-lock");
	const menu = () => screen.getByLabelText("Site navigation");

	afterEach(async () => {
		await page.viewport(1280, 800);
	});

	test("a header that drops the menu button while the overlay is open frees the page", async () => {
		await page.viewport(400, 800);
		const { rerender } = render(<Two listTrigger />);
		await userEvent.click(menu());
		expect(locked()).toBe(true);
		link("Pricing").focus();

		rerender(<Two />);
		await expect.poll(locked).toBe(false);
	});

	test("the overlay follows the nav when the window turns between two narrow widths", async () => {
		await page.viewport(700, 400);
		render(<Two listTrigger />);
		await userEvent.click(menu());
		// Why the event and not a poll: the nav places the list in its own `resize` listener, which runs first, and a busy runner can deliver the event late.
		const resized = new Promise((resolve) => {
			window.addEventListener("resize", resolve, { once: true });
		});
		await page.viewport(400, 800);
		await resized;

		const box = link("Pricing").closest("ul")?.getBoundingClientRect();
		expect([box?.left, box?.right]).toEqual([0, 400]);
	});

	test("a new ref past lg does not lock the page again for an overlay that was open", async () => {
		await page.viewport(400, 800);
		const { rerender } = render(<Two listTrigger navRef={() => {}} />);
		await page.viewport(1280, 800);
		// Why the attribute by hand: a resize can drop the old media listener before its change, so the reconnect must read the width itself.
		menu().setAttribute("aria-expanded", "true");
		rerender(<Two listTrigger navRef={() => {}} />);
		expect(locked()).toBe(false);
		expect(menu()).toHaveAttribute("aria-expanded", "false");
	});

	test("closed panels add no scroll width to a page with the nav at its right edge", async () => {
		render(<Two />);
		expect(document.documentElement.scrollWidth).toBe(window.innerWidth);
	});

	test("Content with asChild keeps the id that the trigger names", async () => {
		render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content asChild>
							<section id="products">
								<a href="#gateway">API Gateway</a>
							</section>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(trigger("Products"));
		expect(document.getElementById(trigger("Products").getAttribute("aria-controls") ?? "")).toBe(
			link("API Gateway").closest("section"),
		);
		expect(shows("API Gateway")).toBe(true);
	});

	test("a switch to the next panel marks the nav again after the viewport unmounts", async () => {
		const { rerender } = render(<Two />);
		await userEvent.click(trigger("Products"));
		rerender(<Two viewport={false} />);
		await userEvent.click(trigger("Resources"));
		expect(screen.getByRole("navigation")).not.toHaveAttribute("data-viewport");
	});

	test("a hover over the next trigger keeps the panel that holds the keyboard focus", async () => {
		render(<Two />);
		await userEvent.click(trigger("Products"));
		link("API Gateway").focus();
		await userEvent.hover(trigger("Resources"));
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
		expect(link("API Gateway")).toHaveFocus();
	});

	test("Escape with focus outside the nav closes a hover panel before a document listener, such as a dialog's", async () => {
		const seen: boolean[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
		document.addEventListener("keydown", listener);
		try {
			render(<Two />);
			screen.getByText("Outside").focus();
			await userEvent.hover(trigger("Products"));
			await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
			await userEvent.keyboard("{Escape}");
			expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
			expect(seen).toEqual([true]);
		} finally {
			document.removeEventListener("keydown", listener);
		}
	});

	test("Escape in a panel leaves an open popup in it to close itself", async () => {
		render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<button
								type="button"
								aria-haspopup="listbox"
								aria-expanded="true"
								aria-controls="picker"
							>
								Pick
							</button>
							<div id="picker" data-open="" />
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(trigger("Products"));
		screen.getByText("Pick").focus();
		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
	});

	test("Enter on a trigger that a hover opened closes its panel", async () => {
		render(<Two />);
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		trigger("Products").focus();
		await userEvent.keyboard("{Enter}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
	});

	test("per the APG table, ArrowRight on an open trigger enters its panel, and Escape from another item focuses the trigger", async () => {
		render(<Two />);
		trigger("Products").focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("{ArrowRight}");
		expect(link("API Gateway")).toHaveFocus();

		trigger("Resources").focus();
		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "false");
		expect(trigger("Products")).toHaveFocus();
	});

	test("Space follows a focused link, as the APG table says", async () => {
		render(<Two />);
		await userEvent.click(trigger("Products"));
		link("API Gateway").focus();
		await userEvent.keyboard(" ");
		expect(window.location.hash).toBe("#gateway");
		window.history.replaceState(null, "", window.location.pathname + window.location.search);
	});

	test("ArrowDown skips a link with visibility: hidden", async () => {
		render(<Two />);
		await userEvent.click(trigger("Products"));
		link("API Gateway").style.visibility = "hidden";
		trigger("Products").focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Secure Tunnels")).toHaveFocus();
	});

	test("a slotted button trigger does not submit a form around the nav", async () => {
		let submits = 0;
		render(
			<form
				onSubmit={(event) => {
					event.preventDefault();
					submits += 1;
				}}
			>
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger asChild>
								{/* oxlint-disable-next-line react/button-has-type -- Why: the test checks that the trigger gives a slotted button its type. */}
								<button>Products</button>
							</DisclosureNav.Trigger>
							<DisclosureNav.Content>
								<a href="#gateway">API Gateway</a>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</form>,
		);
		await userEvent.click(trigger("Products"));
		expect(submits).toBe(0);
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
	});

	test("a panel that mounts after the nav connects is searchable", async () => {
		const { rerender } = render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List />
			</DisclosureNav.Root>,
		);
		rerender(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<a href="#gateway">API Gateway</a>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		const panel = link("API Gateway").closest("[data-slot~=disclosure-nav-content]");
		expect(panel).toHaveAttribute("hidden", "until-found");
	});

	test("a match in a panel of the collapsed mobile list opens the list too", async () => {
		await page.viewport(400, 800);
		render(<Two listTrigger />);
		// Why by text: the collapsed list is out of the accessibility tree.
		screen.getByText("API Gateway").dispatchEvent(new Event("beforematch", { bubbles: true }));
		expect(menu()).toHaveAttribute("aria-expanded", "true");
		expect(shows("API Gateway")).toBe(true);
	});

	// Why not Firefox: it does not transition `display`, so the overlay hides at once there, the fallback in docs/motion.md.
	test.skipIf(navigator.userAgent.includes("Firefox"))(
		"the mobile overlay fades out when it closes",
		async () => {
			await page.viewport(400, 800);
			render(<Two listTrigger />);
			await userEvent.click(menu());
			// Why: a close at the start of the fade-in has no opacity to fade out.
			await settled();
			// Why a DOM click: the fade lasts 150ms, and a busy runner can return from `userEvent` after it ends.
			menu().click();
			expect(menu()).toHaveAttribute("aria-expanded", "false");
			const list = link("Pricing").closest("ul");
			const fading = list
				?.getAnimations()
				.map((animation) => (animation as CSSTransition).transitionProperty);
			expect(fading).toContain("opacity");
			expect(shows("Pricing")).toBe(true);
			await settled();
			expect(shows("Pricing")).toBe(false);
		},
	);
});

describe("review round 2 fixes", () => {
	function Panel({
		children,
		triggerKey,
		rootStyle,
		navRef,
	}: {
		children?: ReactNode;
		triggerKey?: string;
		rootStyle?: CSSProperties;
		navRef?: (node: HTMLElement | null) => void;
	}) {
		return (
			<>
				<header style={{ display: "flex", justifyContent: "flex-end" }}>
					<DisclosureNav.Root aria-label="Main" style={rootStyle} ref={navRef}>
						<DisclosureNav.List>
							<DisclosureNav.Item>
								<DisclosureNav.Trigger key={triggerKey}>Products</DisclosureNav.Trigger>
								<DisclosureNav.Content style={{ width: 384 }}>
									<DisclosureNav.Link href="#gateway">API Gateway</DisclosureNav.Link>
									{children}
								</DisclosureNav.Content>
							</DisclosureNav.Item>
							<DisclosureNav.Item>
								<DisclosureNav.Trigger>Resources</DisclosureNav.Trigger>
								<DisclosureNav.Content>
									<DisclosureNav.Link href="#blog">Blog</DisclosureNav.Link>
								</DisclosureNav.Content>
							</DisclosureNav.Item>
						</DisclosureNav.List>
					</DisclosureNav.Root>
				</header>
				<button type="button">Outside</button>
			</>
		);
	}

	afterEach(async () => {
		await page.viewport(1280, 800);
	});

	test("Escape leaves an open picker whose list is in a portal to close itself", async () => {
		render(
			<Panel>
				<button
					type="button"
					aria-haspopup="listbox"
					aria-expanded="true"
					aria-controls="far-picker"
				>
					Pick
				</button>
			</Panel>,
		);
		const portal = document.createElement("div");
		portal.id = "far-picker";
		portal.setAttribute("data-open", "");
		document.body.append(portal);
		try {
			await userEvent.click(trigger("Products"));
			screen.getByText("Pick").focus();
			await userEvent.keyboard("{Escape}");
			expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
		} finally {
			portal.remove();
		}
	});

	test("a dialog over the nav takes its own Escape while a hover panel is open", async () => {
		const dialog = document.createElement("dialog");
		dialog.innerHTML = '<button type="button">In dialog</button>';
		document.body.append(dialog);
		let cancels = 0;
		dialog.addEventListener("keydown", (event) => {
			if (event.key === "Escape" && !event.defaultPrevented) {
				cancels += 1;
			}
		});
		try {
			render(<Panel />);
			screen.getByText("Outside").focus();
			await userEvent.hover(trigger("Products"));
			await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
			dialog.showModal();
			dialog.querySelector("button")?.focus();
			await userEvent.keyboard("{Escape}");
			expect(cancels).toBe(1);
		} finally {
			dialog.remove();
		}
	});

	test("a trigger that remounts leaves no panel open without an owner", async () => {
		const { rerender } = render(<Panel triggerKey="a" />);
		// Why a click with no focus: a focused trigger that unmounts closes the panel through focusout, which hides this case.
		trigger("Products").click();
		rerender(<Panel triggerKey="b" />);
		trigger("Resources").click();
		expect(
			document.querySelectorAll("[data-slot~=disclosure-nav-content][data-open]"),
		).toHaveLength(1);
	});

	test("Content keeps the id that the trigger names through nested asChild slots", async () => {
		render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content asChild>
							<DisclosureNav.List asChild>
								<ol id="custom-panel">
									<li>
										<a href="#gateway">API Gateway</a>
									</li>
								</ol>
							</DisclosureNav.List>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		await userEvent.click(trigger("Products"));
		expect(document.getElementById(trigger("Products").getAttribute("aria-controls") ?? "")).toBe(
			link("API Gateway").closest("ol"),
		);
	});

	test("closed panels add no scroll width when a transform holds the nav", async () => {
		render(<Panel rootStyle={{ transform: "translateY(0)" }} />);
		expect(document.documentElement.scrollWidth).toBe(window.innerWidth);
	});

	test("a nav in a panel runs its own top-level keys and mobile list", async () => {
		render(
			<Panel>
				<DisclosureNav.Root aria-label="Inner">
					<DisclosureNav.ListTrigger aria-label="Inner navigation" />
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#one">One</DisclosureNav.Link>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#two">Two</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</Panel>,
		);
		await userEvent.click(trigger("Products"));
		link("One").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(link("Two")).toHaveFocus();

		await page.viewport(400, 800);
		const inner = screen.getByLabelText("Inner navigation");
		inner.click();
		expect(inner).toHaveAttribute("aria-expanded", "true");
		inner.click();
	});

	test("the arrow keys skip an item that takes no focus", async () => {
		render(
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#a">A</DisclosureNav.Link>
					</DisclosureNav.Item>
					<DisclosureNav.Item inert>
						<DisclosureNav.Link href="#b">B</DisclosureNav.Link>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link>No href</DisclosureNav.Link>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#c">C</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>,
		);
		link("A").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(link("C")).toHaveFocus();
	});

	test("with reduced motion, the caret turns at once", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		render(<Panel />);
		// Why a DOM click: after a slow `userEvent`, a 200ms turn would also be over.
		trigger("Products").click();
		expect(trigger("Products")).toHaveAttribute("aria-expanded", "true");
		const caret = trigger("Products").querySelector("[data-slot~=disclosure-nav-trigger-caret]");
		expect(caret?.getAnimations()).toEqual([]);
	});

	test("a hover panel whose mouse left before a new ref still closes", async () => {
		const { rerender } = render(<Panel navRef={() => {}} />);
		await userEvent.hover(trigger("Products"));
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("true");
		await userEvent.hover(screen.getByText("Outside"));
		rerender(<Panel navRef={() => {}} />);
		await expect.poll(() => trigger("Products").getAttribute("aria-expanded")).toBe("false");
	});
});

describe("review round 3 fixes", () => {
	function Site({
		children,
		list = true,
		listTriggerKey,
		triggerKey,
		contentKey,
		label = "Main",
		innerViewport = false,
	}: {
		children?: ReactNode;
		list?: boolean;
		listTriggerKey?: string;
		triggerKey?: string;
		contentKey?: string;
		label?: string;
		innerViewport?: boolean;
	}) {
		return (
			<DisclosureNav.Root aria-label={label}>
				<DisclosureNav.ListTrigger key={listTriggerKey} aria-label={`${label} navigation`} />
				{list && (
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger key={triggerKey}>{`${label} products`}</DisclosureNav.Trigger>
							<DisclosureNav.Content key={contentKey} style={{ width: 320 }}>
								<DisclosureNav.Link href="#gateway">{`${label} gateway`}</DisclosureNav.Link>
								{children}
								<DisclosureNav.Link href="#tunnels">{`${label} tunnels`}</DisclosureNav.Link>
								{innerViewport && (
									<DisclosureNav.Root aria-label="Inner">
										<DisclosureNav.Viewport />
									</DisclosureNav.Root>
								)}
							</DisclosureNav.Content>
						</DisclosureNav.Item>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#pricing">{`${label} pricing`}</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				)}
			</DisclosureNav.Root>
		);
	}

	const locked = () => document.documentElement.hasAttribute("data-mantle-scroll-lock");
	const expanded = (name: string) => trigger(name).getAttribute("aria-expanded");

	beforeEach(async () => {
		await page.viewport(1280, 800);
	});

	afterEach(async () => {
		await page.viewport(1280, 800);
	});

	test("Escape in a dialog in a panel leaves the panel open for the dialog to close", async () => {
		render(
			<Site>
				<dialog>
					<button type="button">In dialog</button>
				</dialog>
			</Site>,
		);
		await userEvent.click(trigger("Main products"));
		const dialog = document.querySelector("dialog");
		try {
			dialog?.showModal();
			screen.getByText("In dialog").focus();
			await userEvent.keyboard("{Escape}");
			expect(dialog?.open).toBe(false);
			// Why a text query: the modal dialog makes the rest of the page inert, out of the accessibility tree.
			expect(screen.getByText("Main products").closest("button")).toHaveAttribute(
				"aria-expanded",
				"true",
			);
		} finally {
			dialog?.close();
		}
	});

	test("a header that drops the list, or renders a new menu button, frees the page", async () => {
		await page.viewport(400, 800);
		const { rerender } = render(<Site />);
		await userEvent.click(screen.getByLabelText("Main navigation"));
		expect(locked()).toBe(true);
		rerender(<Site list={false} />);
		await expect.poll(locked).toBe(false);

		rerender(<Site />);
		await userEvent.click(screen.getByLabelText("Main navigation"));
		expect(locked()).toBe(true);
		rerender(<Site listTriggerKey="b" />);
		await expect.poll(locked).toBe(false);
	});

	test("focus and a press in a popup that a control in the panel owns keep the panel open", async () => {
		render(
			<Site>
				<button
					type="button"
					aria-haspopup="dialog"
					aria-expanded="true"
					aria-controls="owned-popup"
				>
					Pick
				</button>
			</Site>,
		);
		const popup = document.createElement("div");
		popup.id = "owned-popup";
		popup.style.cssText = "position: fixed; bottom: 0;";
		popup.innerHTML = '<button type="button">In popup</button>';
		document.body.append(popup);
		try {
			await userEvent.click(trigger("Main products"));
			screen.getByText("Pick").focus();
			await page.getByRole("button", { name: "In popup" }).click();
			expect(screen.getByText("In popup")).toHaveFocus();
			expect(expanded("Main products")).toBe("true");
		} finally {
			popup.remove();
		}
	});

	test("a window that crosses lg keeps focus on a part that shows", async () => {
		render(<Site />);
		link("Main pricing").focus();
		await page.viewport(400, 800);
		await expect.poll(() => document.activeElement).toBe(screen.getByLabelText("Main navigation"));

		await userEvent.click(screen.getByLabelText("Main navigation"));
		await userEvent.click(trigger("Main products"));
		link("Main gateway").focus();
		await page.viewport(1280, 800);
		await expect.poll(() => document.activeElement).toBe(trigger("Main products"));
		expect(locked()).toBe(false);
	});

	test("Escape closes the panel of a trigger that remounted, and a remounted panel of an open trigger shows", async () => {
		const { rerender } = render(<Site triggerKey="a" />);
		trigger("Main products").click();
		rerender(<Site triggerKey="b" />);
		link("Main pricing").focus();
		await userEvent.keyboard("{Escape}");
		expect(
			document.querySelectorAll("[data-slot~=disclosure-nav-content][data-open]"),
		).toHaveLength(0);

		trigger("Main products").click();
		rerender(<Site triggerKey="b" contentKey="b" />);
		expect(shows("Main gateway")).toBe(true);
	});

	test("Escape in a nav closes its own panel and not the hover panel of another nav", async () => {
		render(
			<div style={{ display: "flex", gap: 480 }}>
				<Site label="One" />
				<Site label="Two" />
			</div>,
		);
		await userEvent.click(trigger("One products"));
		link("One gateway").focus();
		await page.getByRole("button", { name: "Two products" }).hover();
		await expect.poll(() => expanded("Two products")).toBe("true");
		await userEvent.keyboard("{Escape}");
		expect(expanded("One products")).toBe("false");
		expect(expanded("Two products")).toBe("true");
	});

	test("the arrow keys in a panel skip an inert link", async () => {
		render(
			<Site>
				<div inert>
					<DisclosureNav.Link href="#inert">Inert</DisclosureNav.Link>
				</div>
			</Site>,
		);
		await userEvent.click(trigger("Main products"));
		link("Main gateway").focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Main tunnels")).toHaveFocus();
	});

	test("a viewport of a nav in a panel does not mark the outer nav", async () => {
		render(<Site innerViewport />);
		await userEvent.click(trigger("Main products"));
		expect(screen.getByRole("navigation", { name: "Main" })).not.toHaveAttribute("data-viewport");
	});
});

describe("review round 4 fixes", () => {
	function Site({
		children,
		label = "Main",
		after,
	}: {
		children?: ReactNode;
		label?: string;
		after?: ReactNode;
	}) {
		return (
			<DisclosureNav.Root aria-label={label}>
				<DisclosureNav.ListTrigger aria-label={`${label} navigation`} />
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>{`${label} products`}</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ width: 320 }}>
							<DisclosureNav.Link href="#gateway">{`${label} gateway`}</DisclosureNav.Link>
							{children}
							<DisclosureNav.Link href="#tunnels">{`${label} tunnels`}</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger>{`${label} resources`}</DisclosureNav.Trigger>
						<DisclosureNav.Content>
							<DisclosureNav.Link href="#blog">{`${label} blog`}</DisclosureNav.Link>
						</DisclosureNav.Content>
					</DisclosureNav.Item>
				</DisclosureNav.List>
				{after}
			</DisclosureNav.Root>
		);
	}

	/** Puts a popup that a button in the panel owns into a portal at the bottom of the page. */
	function portal(id: string, html: string, box = false) {
		const element = document.createElement("div");
		element.style.cssText = "position: fixed; bottom: 0; left: 0;";
		element.innerHTML = box
			? `<div data-mantle-popup><div id="${id}" data-open></div>${html}</div>`
			: `<div id="${id}" data-open>${html}</div>`;
		document.body.append(element);
		return element;
	}

	const owner = (id: string, haspopup: "dialog" | "listbox" = "dialog") => (
		<button type="button" aria-haspopup={haspopup} aria-expanded="true" aria-controls={id}>
			Pick
		</button>
	);
	const expanded = (name: string) => trigger(name).getAttribute("aria-expanded");
	const locked = () => document.documentElement.hasAttribute("data-mantle-scroll-lock");

	beforeEach(async () => {
		await page.viewport(1280, 800);
	});

	afterEach(async () => {
		await page.viewport(1280, 800);
	});

	test("Enter on a trigger works in a part that stops the click, such as Popover.Content", async () => {
		render(
			<Popover.Root defaultOpen>
				<Popover.Trigger asChild>
					<button type="button">Open</button>
				</Popover.Trigger>
				<Popover.Content>
					<Site />
				</Popover.Content>
			</Popover.Root>,
		);
		trigger("Main products").focus();
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => expanded("Main products")).toBe("true");
	});

	test("focus that leaves a popup the panel owns for the page closes the overlay and frees the page", async () => {
		await page.viewport(400, 800);
		render(
			<>
				<Site>{owner("round4-popup")}</Site>
				<button type="button">Page</button>
			</>,
		);
		const popup = portal("round4-popup", '<button type="button">In popup</button>');
		try {
			await userEvent.click(screen.getByLabelText("Main navigation"));
			await userEvent.click(trigger("Main products"));
			popup.querySelector("button")?.focus();
			expect(expanded("Main products")).toBe("true");
			screen.getByText("Page").focus();
			// Why a text query: the closed overlay hides the list, out of the accessibility tree.
			expect(screen.getByText("Main products").closest("button")).toHaveAttribute(
				"aria-expanded",
				"false",
			);
			expect(locked()).toBe(false);
		} finally {
			popup.remove();
		}
	});

	test("focus on a footer in the popup box of a picker keeps the panel open", async () => {
		render(<Site>{owner("round4-list", "listbox")}</Site>);
		const popup = portal("round4-list", '<button type="button">Load more</button>', true);
		try {
			await userEvent.click(trigger("Main products"));
			screen.getByText("Pick").focus();
			popup.querySelector("button")?.focus();
			expect(expanded("Main products")).toBe("true");
		} finally {
			popup.remove();
		}
	});

	test("Escape in a nav in a Popover closes the panel first, then the popover", async () => {
		render(
			<Popover.Root defaultOpen>
				<Popover.Trigger asChild>
					<button type="button">Open</button>
				</Popover.Trigger>
				<Popover.Content>
					<Site />
				</Popover.Content>
			</Popover.Root>,
		);
		// Why `Enter` and not a press: a mouse that rests on the trigger also opens the panel, so the poll could pass before the click runs.
		trigger("Main products").focus();
		await userEvent.keyboard("{Enter}");
		// Why a poll: `Popover.Content` stops the click, so the nav opens the panel in a later task.
		await expect.poll(() => expanded("Main products")).toBe("true");
		link("Main gateway").focus();
		expect(link("Main gateway")).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		expect(expanded("Main products")).toBe("false");
		expect(trigger("Main products")).toHaveFocus();
		// Why the open state and not `toBeVisible`: the popover can still be at the start of its fade-in.
		expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-expanded", "true");
	});

	test("a native popover in a panel takes its own Escape", async () => {
		render(
			<Site>
				<button type="button" popoverTarget="round4-native">
					Choose
				</button>
				<div popover="auto" id="round4-native">
					<button type="button">One</button>
				</div>
			</Site>,
		);
		await userEvent.click(trigger("Main products"));
		const popover = document.getElementById("round4-native");
		popover?.showPopover();
		screen.getByText("One").focus();
		await userEvent.keyboard("{Escape}");
		expect(popover?.matches(":popover-open")).toBe(false);
		expect(expanded("Main products")).toBe("true");
	});

	test("Escape on a panel whose trigger remounted focuses the new trigger and clears the nav state", async () => {
		function Keyed({ triggerKey }: { triggerKey: string }) {
			return (
				<DisclosureNav.Root aria-label="Main">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Trigger key={triggerKey}>Products</DisclosureNav.Trigger>
							<DisclosureNav.Content>
								<DisclosureNav.Link href="#gateway">Gateway</DisclosureNav.Link>
							</DisclosureNav.Content>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			);
		}
		const { rerender } = render(<Keyed triggerKey="a" />);
		trigger("Products").click();
		rerender(<Keyed triggerKey="b" />);
		link("Gateway").focus();
		await userEvent.keyboard("{Escape}");
		expect(trigger("Products")).toHaveFocus();
		expect(screen.getByRole("navigation")).not.toHaveAttribute("data-open");
	});

	test("a window that widens past lg moves focus from the menu button to the first item", async () => {
		await page.viewport(400, 800);
		render(<Site />);
		const menu = screen.getByLabelText("Main navigation");
		menu.focus();
		await userEvent.keyboard("{Enter}");
		await page.viewport(1280, 800);
		await expect.poll(() => document.activeElement).toBe(trigger("Main products"));
	});

	test("a link of a nav in a panel closes the outer overlay", async () => {
		await page.viewport(400, 800);
		render(
			<Site>
				<DisclosureNav.Root aria-label="Inner">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#inner">Inner link</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</Site>,
		);
		await userEvent.click(screen.getByLabelText("Main navigation"));
		await userEvent.click(trigger("Main products"));
		await userEvent.click(link("Inner link"));
		expect(locked()).toBe(false);
		expect(screen.getByLabelText("Main navigation")).toHaveAttribute("aria-expanded", "false");
	});

	test("a hover over the next trigger keeps a panel whose popup holds the focus", async () => {
		render(<Site>{owner("round4-hover")}</Site>);
		const popup = portal("round4-hover", '<button type="button">In popup</button>');
		try {
			await userEvent.click(trigger("Main products"));
			popup.querySelector("button")?.focus();
			// Why no wait: a hover with a panel open switches at once, with no timer.
			await page.getByRole("button", { name: "Main resources" }).hover();
			expect(expanded("Main products")).toBe("true");
		} finally {
			popup.remove();
		}
	});

	test("the arrow keys in a panel skip the links of a nav in it", async () => {
		render(
			<Site>
				<DisclosureNav.Root aria-label="Inner">
					<DisclosureNav.List>
						<DisclosureNav.Item>
							<DisclosureNav.Link href="#inner">Inner link</DisclosureNav.Link>
						</DisclosureNav.Item>
					</DisclosureNav.List>
				</DisclosureNav.Root>
			</Site>,
		);
		await userEvent.click(trigger("Main products"));
		link("Main gateway").focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(link("Main tunnels")).toHaveFocus();
	});

	test("an Escape that ends a composition keeps the panel open", async () => {
		render(
			<Site>
				<input aria-label="Search" />
			</Site>,
		);
		await userEvent.click(trigger("Main products"));
		const input = screen.getByLabelText("Search");
		input.focus();
		input.dispatchEvent(
			new KeyboardEvent("keydown", {
				key: "Escape",
				isComposing: true,
				bubbles: true,
				cancelable: true,
			}),
		);
		expect(expanded("Main products")).toBe("true");
	});

	test("Shift and Space on a link do not follow it", async () => {
		render(<Site />);
		await userEvent.click(trigger("Main products"));
		const follow = vi.fn<(event: MouseEvent) => void>((event) => event.preventDefault());
		link("Main gateway").addEventListener("click", follow);
		link("Main gateway").focus();
		await userEvent.keyboard("{Shift>} {/Shift}");
		expect(follow).not.toHaveBeenCalled();
	});
});

describe("review round 5 fixes", () => {
	function Site({ children, triggerKey }: { children?: ReactNode; triggerKey?: string }) {
		return (
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.ListTrigger aria-label="Site navigation" />
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger key={triggerKey}>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content style={{ minHeight: 192 }}>
							<DisclosureNav.Link href="#gateway">Gateway</DisclosureNav.Link>
							{children}
						</DisclosureNav.Content>
					</DisclosureNav.Item>
					<DisclosureNav.Item>
						<DisclosureNav.Link href="#pricing">Pricing</DisclosureNav.Link>
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		);
	}

	const expanded = () =>
		screen.getByText("Products").closest("button")?.getAttribute("aria-expanded");
	const locked = () => document.documentElement.hasAttribute("data-mantle-scroll-lock");

	beforeEach(async () => {
		await page.viewport(1280, 800);
	});

	afterEach(async () => {
		vi.useRealTimers();
		await page.viewport(1280, 800);
	});

	test("a move of the pointer inside a trigger, such as onto its turning caret, does not open the panel again", async () => {
		render(<Site />);
		const products = trigger("Products");
		await userEvent.click(products);
		await userEvent.keyboard("{Escape}");
		expect(expanded()).toBe("false");
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const caret = products.querySelector("[data-slot~=disclosure-nav-trigger-caret]");
		caret?.dispatchEvent(
			new PointerEvent("pointerover", {
				bubbles: true,
				pointerType: "mouse",
				relatedTarget: products,
			}),
		);
		vi.advanceTimersByTime(500);
		expect(expanded()).toBe("false");
	});

	test("Escape on the button of an open native popover leaves the panel open", async () => {
		render(
			<Site>
				<button type="button" popoverTarget="round5-native">
					Pick
				</button>
				<div popover="auto" id="round5-native">
					Choice
				</div>
			</Site>,
		);
		await userEvent.click(trigger("Products"));
		await userEvent.click(screen.getByText("Pick"));
		const popover = document.getElementById("round5-native");
		expect(popover?.matches(":popover-open")).toBe(true);
		screen.getByText("Pick").focus();
		await userEvent.keyboard("{Escape}");
		expect(expanded()).toBe("true");
	});

	test("Escape in an open mobile list in a Popover closes the list first", async () => {
		await page.viewport(400, 800);
		render(
			<Popover.Root defaultOpen>
				<Popover.Trigger asChild>
					<button type="button">Open</button>
				</Popover.Trigger>
				<Popover.Content>
					<Site />
				</Popover.Content>
			</Popover.Root>,
		);
		await userEvent.click(screen.getByLabelText("Site navigation"));
		// Why a poll: `Popover.Content` stops the click, so the nav opens the list in a later task.
		await expect
			.poll(() => screen.getByLabelText("Site navigation").getAttribute("aria-expanded"))
			.toBe("true");
		link("Pricing").focus();
		await userEvent.keyboard("{Escape}");
		expect(screen.getByLabelText("Site navigation")).toHaveAttribute("aria-expanded", "false");
		expect(screen.getByLabelText("Site navigation")).toHaveFocus();
	});

	test("a link in a popup that the panel owns closes the overlay and frees the page", async () => {
		await page.viewport(400, 800);
		render(
			<Site>
				<button
					type="button"
					aria-haspopup="dialog"
					aria-expanded="true"
					aria-controls="round5-popup"
				>
					More
				</button>
			</Site>,
		);
		const popup = document.createElement("div");
		popup.id = "round5-popup";
		popup.style.cssText = "position: fixed; bottom: 0; left: 0;";
		popup.innerHTML = '<a href="#popup-link">Popup link</a>';
		document.body.append(popup);
		try {
			await userEvent.click(screen.getByLabelText("Site navigation"));
			await userEvent.click(trigger("Products"));
			// Why a dispatched click: the overlay covers the popup, which a real popup would sit above.
			screen.getByText("Popup link").click();
			expect(locked()).toBe(false);
		} finally {
			popup.remove();
		}
	});

	test("a link press that hides a panel whose trigger remounted clears the nav state", async () => {
		const { rerender } = render(<Site triggerKey="a" />);
		trigger("Products").click();
		rerender(<Site triggerKey="b" />);
		await userEvent.click(link("Pricing"));
		expect(screen.getByRole("navigation")).not.toHaveAttribute("data-open");
	});

	test("a closed panel with a minimum height takes no space in the mobile list", async () => {
		await page.viewport(400, 800);
		render(<Site />);
		await userEvent.click(screen.getByLabelText("Site navigation"));
		const panel = document.querySelector<HTMLElement>("[data-slot~=disclosure-nav-content]");
		expect(panel?.getBoundingClientRect().height).toBe(0);
	});
});
