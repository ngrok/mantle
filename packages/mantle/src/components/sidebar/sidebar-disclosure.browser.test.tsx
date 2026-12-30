import { act, render, screen, waitFor, within } from "@testing-library/react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterAll, afterEach, beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { isApplePlatform } from "../../utils/platform.js";
import * as Dialog from "../dialog/dialog-parts.js";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";
import { TooltipProvider } from "../tooltip/index.js";
import * as Sidebar from "./sidebar-parts.js";

/**
 * `Sidebar.Disclosure` in a real browser: the flyout is a native `popover`
 * in the top layer, find in page reads `hidden="until-found"`, and hover
 * needs real pointer events. happy-dom has none of them.
 */

let style: HTMLStyleElement;

beforeAll(async () => {
	// Why: the default viewport is below `sm`, where the panel is the mobile sheet.
	await page.viewport(1280, 800);
	// Why the compiled CSS: the desktop panel is a `<dialog>` that only CSS shows,
	// and the flyout's hide and placement come from its classes.
	style = document.createElement("style");
	style.textContent = [
		// Why the theme and the button reset: the current-row fill is a theme color, and a
		// button without Tailwind's preflight paints the browser's own background.
		"button { background-color: transparent; }",
		await commands.tailwindCss("./sidebar.tsx", { theme: true }),
		await commands.tailwindCss("../sheet/presentation.tsx"),
		await commands.tailwindCss("../dialog/native-primitive.tsx"),
		await commands.tailwindCss("../../utils/float/use-float.ts"),
		// Why: the `icon` prop's svg takes its size from `Icon`.
		await commands.tailwindCss("../icon/icon.tsx"),
		await commands.tailwindCss("../icon/item-icon.tsx"),
	].join("\n");
	document.head.append(style);
});

afterAll(() => {
	style.remove();
});

afterEach(() => {
	for (const dialog of document.querySelectorAll("dialog")) {
		dialog.close();
	}
});

const pages = ["Overview", "Servers", "Usage"];

function Nav({ expanded = false, initialPath = "/mcp/servers" }) {
	const [path, setPath] = useState(initialPath);
	return (
		<TooltipProvider>
			<Sidebar.Root defaultOpen={expanded} mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.Body>
							<Sidebar.Group>
								<Sidebar.List>
									<Sidebar.Item>
										<Sidebar.ItemButton
											current={path === "/setup"}
											onClick={() => setPath("/setup")}
										>
											Setup guide
										</Sidebar.ItemButton>
									</Sidebar.Item>
									{["AI Gateway", "MCP Gateway"].map((group) => {
										const base = group === "AI Gateway" ? "/ai" : "/mcp";
										return (
											<Sidebar.Disclosure
												key={group}
												defaultOpen={initialPath.startsWith(`${base}/`)}
											>
												{/* Why a titled icon: the flyout's header copies the name without the icon's title. */}
												<Sidebar.DisclosureTrigger
													icon={
														<svg aria-hidden="true">
															<title>Folder</title>
														</svg>
													}
												>
													{group}
													{/* Why: a hidden part stays out of the flyout's header too. */}
													<span hidden> (staging only)</span>
												</Sidebar.DisclosureTrigger>
												<Sidebar.DisclosureList>
													{pages.map((page) => {
														const to = `${base}/${page.toLowerCase()}`;
														return (
															<Sidebar.Item key={to}>
																{/* Why `aria-current` and not `current`: the row marks
																    itself, as a router `NavLink` does. */}
																<Sidebar.ItemButton
																	aria-current={path === to ? "page" : undefined}
																	onClick={() => setPath(to)}
																>
																	{page}
																</Sidebar.ItemButton>
															</Sidebar.Item>
														);
													})}
												</Sidebar.DisclosureList>
											</Sidebar.Disclosure>
										);
									})}
								</Sidebar.List>
							</Sidebar.Group>
						</Sidebar.Body>
					</Sidebar.Nav>
					<div>
						<Sidebar.Trigger />
						<button type="button" onClick={() => setPath("/ai/usage")}>
							Go to AI usage
						</button>
					</div>
				</div>
			</Sidebar.Root>
		</TooltipProvider>
	);
}

const nav = () => screen.getByRole("navigation", { name: "Main" });

/** Whether a trigger shows the current-row fill: any background at rest. */
const marked = (trigger: Element) =>
	getComputedStyle(trigger).backgroundColor !== "rgba(0, 0, 0, 0)";
const listOf = (trigger: HTMLElement) =>
	document.getElementById(trigger.getAttribute("aria-controls") ?? "") as HTMLElement;

test("a long name ends in an ellipsis, beside an icon and before the caret", () => {
	const name = "Dedicated Inference Endpoints";
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main" style={{ "--sidebar-width": "9rem" } as CSSProperties}>
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton>
									<svg aria-hidden viewBox="0 0 20 20" />
									{name}
								</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger>
									<svg aria-hidden viewBox="0 0 20 20" />
									{name}
								</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList />
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
				</div>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	// Why the text's own box: a flex row cannot put an ellipsis on its bare text.
	for (const row of screen.getAllByRole("button", { name })) {
		const text = row.querySelector(
			"[data-slot=sidebar-item-button-label], [data-slot=sidebar-disclosure-trigger-text]",
		);
		expect(text?.textContent).toBe(name);
		expect(getComputedStyle(text as Element).textOverflow).toBe("ellipsis");
		expect((text as Element).scrollWidth).toBeGreaterThan((text as Element).clientWidth);
	}
	const caret = document.querySelector("[data-slot=sidebar-disclosure-trigger-caret]");
	expect(caret?.getBoundingClientRect().width).toBeGreaterThan(0);
});

test("the icon prop leads the row, at 20px, also under asChild and on a group", async () => {
	// Why mantle's CSS here only: the icon's muted color is a mantle utility, and the file's
	// other tests run without mantle's base styles. Why a set color: it differs from the row's.
	const colors = document.createElement("style");
	colors.textContent = `${await commands.tailwindCss("./sidebar.tsx", { mantleCss: true })}
:root { --text-color-muted: rgb(1, 2, 3); }`;
	document.head.append(colors);
	onTestFinished(() => colors.remove());
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton icon={<svg data-testid="setup" viewBox="0 0 20 20" />}>
									Setup
								</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.ItemButton asChild icon={<svg data-testid="docs" viewBox="0 0 20 20" />}>
									<a href="/docs">Docs</a>
								</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger icon={<svg data-testid="mcp" viewBox="0 0 20 20" />}>
									MCP Gateway
								</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList />
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
				</div>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	const cases = [
		["setup", screen.getByRole("button", { name: "Setup" })],
		["docs", screen.getByRole("link", { name: "Docs" })],
		["mcp", screen.getByRole("button", { name: "MCP Gateway" })],
	] as const;
	for (const [id, row] of cases) {
		const icon = screen.getByTestId(id);
		expect(row.contains(icon)).toBe(true);
		expect(icon.getAttribute("aria-hidden")).toBe("true");
		expect(icon.getBoundingClientRect().width).toBe(20);
		// Why: the icon box comes right before the content span, which leads with the name in its ellipsis span.
		const text = row.querySelector(
			"[data-slot=sidebar-item-button-label], [data-slot=sidebar-disclosure-trigger-text]",
		);
		expect(text?.textContent).not.toBe("");
		expect(icon.parentElement?.nextElementSibling?.firstElementChild).toBe(text);
		// Why: a row's icon is `text-muted` against its name, as a child icon is.
		expect(getComputedStyle(icon).color).toBe("rgb(1, 2, 3)");
	}
});

test("the icon prop: a falsy value is no icon, a size class wins, and a render-prop link gets it", () => {
	/** A link that, like a router `NavLink`, can take a render function as its children. */
	const RenderLink = ({ children, ...props }: { children?: unknown; href: string }) => (
		<a {...props}>
			{typeof children === "function" ? (children as () => ReactNode)() : (children as ReactNode)}
		</a>
	);
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton icon={false}>Plain</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.ItemButton
									icon={<svg data-testid="small" className="size-4" viewBox="0 0 20 20" />}
								>
									Small
								</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.ItemButton asChild icon={<svg data-testid="routed" viewBox="0 0 20 20" />}>
									<RenderLink href="/routed">{() => "Routed"}</RenderLink>
								</Sidebar.ItemButton>
							</Sidebar.Item>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger
									icon={<svg data-testid="group" className="size-4" viewBox="0 0 20 20" />}
								>
									Group
								</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList />
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
				</div>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	expect(screen.getByRole("button", { name: "Plain" }).querySelector("svg")).toBeNull();
	expect(screen.getByTestId("small").getBoundingClientRect().width).toBe(16);
	expect(screen.getByTestId("group").getBoundingClientRect().width).toBe(16);
	const routed = screen.getByRole("link", { name: "Routed" });
	expect(routed.contains(screen.getByTestId("routed"))).toBe(true);
});

test("a row keeps its label mounted when its icon comes and goes", async () => {
	let mounts = 0;
	function Label() {
		useEffect(() => {
			mounts += 1;
		}, []);
		return "Settings";
	}
	function Page() {
		const [icon, setIcon] = useState(false);
		return (
			<TooltipProvider>
				<Sidebar.Root defaultOpen mobileBreakpoint="sm">
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Item>
								<Sidebar.ItemButton icon={icon && <svg viewBox="0 0 20 20" />}>
									<Label />
								</Sidebar.ItemButton>
							</Sidebar.Item>
						</Sidebar.List>
					</Sidebar.Nav>
					<button type="button" onClick={() => setIcon((shown) => !shown)}>
						Toggle icon
					</button>
				</Sidebar.Root>
			</TooltipProvider>
		);
	}
	render(<Page />);

	await userEvent.click(screen.getByRole("button", { name: "Toggle icon" }));
	await userEvent.click(screen.getByRole("button", { name: "Toggle icon" }));

	expect(mounts).toBe(1);
});

test("a row without the icon prop lets a caller's size class resize its child icon", () => {
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen mobileBreakpoint="sm">
				<Sidebar.Nav aria-label="Main">
					<Sidebar.List>
						<Sidebar.Item>
							<Sidebar.ItemButton className="[&>svg:first-child]:size-4">
								<svg data-testid="child" viewBox="0 0 20 20" />
								Settings
							</Sidebar.ItemButton>
						</Sidebar.Item>
					</Sidebar.List>
				</Sidebar.Nav>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	expect(screen.getByTestId("child").getBoundingClientRect().width).toBe(16);
});

/** Presses the sidebar shortcut with this platform's modifier. */
async function pressChord() {
	const modifier = isApplePlatform() ? "Meta" : "Control";
	await userEvent.keyboard(`{${modifier}>}b{/${modifier}}`);
}

describe("Sidebar.Disclosure in the expanded sidebar", () => {
	test("folds its list in place, and a closed list waits for find in page", async () => {
		render(<Nav expanded />);
		const ai = screen.getByRole("button", { name: "AI Gateway", expanded: false });
		const mcp = screen.getByRole("button", { name: "MCP Gateway", expanded: true });
		expect(screen.getByRole("list", { name: "MCP Gateway" })).toBeInTheDocument();
		expect(screen.queryByRole("list", { name: "AI Gateway" })).toBeNull();
		expect(listOf(ai).getAttribute("hidden")).toBe("until-found");

		await userEvent.click(ai);
		expect(ai.getAttribute("aria-expanded")).toBe("true");
		expect(listOf(ai).hasAttribute("hidden")).toBe(false);
		// Why: groups are independent, so opening one leaves the other open.
		expect(mcp.getAttribute("aria-expanded")).toBe("true");
		expect(listOf(ai).hasAttribute("popover")).toBe(false);
	});

	test("folds at once under reduced motion", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		onTestFinished(async () => {
			await commands.emulateMedia({ reducedMotion: "no-preference" });
		});
		render(<Nav expanded />);
		const mcp = screen.getByRole("button", { name: "MCP Gateway", expanded: true });
		const list = listOf(mcp);

		await userEvent.click(mcp);

		expect(mcp.getAttribute("aria-expanded")).toBe("false");
		expect(list.getAnimations()).toHaveLength(0);
		expect(list.getBoundingClientRect().height).toBe(0);
		// Why a poll: the fold drops `inert` once its transitions settle, and there are none.
		await expect.poll(() => list.hasAttribute("inert")).toBe(false);

		await userEvent.click(mcp);

		expect(mcp.getAttribute("aria-expanded")).toBe("true");
		expect(list.getAnimations()).toHaveLength(0);
		expect(list.hasAttribute("inert")).toBe(false);
		expect(list.getBoundingClientRect().height).toBeGreaterThan(0);
	});

	test("opens the group of a row that becomes current, and marks a closed group", async () => {
		render(<Nav expanded />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		const mcp = screen.getByRole("button", { name: "MCP Gateway" });
		expect(ai.getAttribute("aria-expanded")).toBe("false");

		await userEvent.click(screen.getByRole("button", { name: "Go to AI usage" }));
		expect(ai.getAttribute("aria-expanded")).toBe("true");
		expect(marked(ai)).toBe(false);

		await userEvent.click(ai);
		await userEvent.unhover(ai);
		expect(marked(ai)).toBe(true);
		expect(marked(mcp)).toBe(false);
	});

	test("find in page asks to open a closed list, and keeps it hidden when the group refuses", async () => {
		const onOpenChange = vi.fn<(open: boolean) => void>();
		function Refusing() {
			return (
				<TooltipProvider>
					<Sidebar.Root mobileBreakpoint="sm">
						<div style={{ display: "flex", height: 400 }}>
							<Sidebar.Nav aria-label="Main">
								<Sidebar.List>
									<Sidebar.Disclosure open={false} onOpenChange={onOpenChange}>
										<Sidebar.DisclosureTrigger>MCP Gateway</Sidebar.DisclosureTrigger>
										<Sidebar.DisclosureList>
											<Sidebar.Item>
												<Sidebar.ItemButton>Servers</Sidebar.ItemButton>
											</Sidebar.Item>
										</Sidebar.DisclosureList>
									</Sidebar.Disclosure>
								</Sidebar.List>
							</Sidebar.Nav>
						</div>
					</Sidebar.Root>
				</TooltipProvider>
			);
		}
		render(<Refusing />);
		const list = listOf(screen.getByRole("button", { name: "MCP Gateway" }));
		list.dispatchEvent(new Event("beforematch"));
		// Why by hand, in the task of the event: the browser removes `hidden` there, and a test
		// event does not. The refusal check runs two frames later, so a later removal races it.
		list.removeAttribute("hidden");
		await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(true));

		// Why: a refused group never shows its rows, so no row flashes or takes focus.
		expect(list.getBoundingClientRect().height).toBe(0);
		await waitFor(() => expect(list.getAttribute("hidden")).toBe("until-found"));
		expect(list.getBoundingClientRect().height).toBe(0);
	});
});

/** A collapsed sidebar whose one group holds a row that opens its own menu. */
function AccountNav() {
	return (
		<TooltipProvider>
			<Sidebar.Root defaultOpen={false} mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger>Account</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList>
									<Sidebar.Item>
										<DropdownMenu.Root modal={false}>
											<DropdownMenu.Trigger asChild>
												<Sidebar.ItemButton>Profile</Sidebar.ItemButton>
											</DropdownMenu.Trigger>
											<DropdownMenu.Content>
												<DropdownMenu.Item>Sign out</DropdownMenu.Item>
											</DropdownMenu.Content>
										</DropdownMenu.Root>
									</Sidebar.Item>
								</Sidebar.DisclosureList>
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
				</div>
			</Sidebar.Root>
		</TooltipProvider>
	);
}

describe("Sidebar.Disclosure in the collapsed sidebar", () => {
	test("a click opens the same list as a flyout of links, and Escape returns focus", async () => {
		render(<Nav />);
		const mcp = screen.getByRole("button", { name: "MCP Gateway", expanded: false });
		expect(marked(mcp)).toBe(true);
		// Why: the chip has room for the group's icon only, so the caret steps aside.
		const caret = mcp.querySelector("[data-slot=sidebar-disclosure-trigger-caret]");
		expect(caret?.getBoundingClientRect().width).toBe(0);

		await userEvent.click(mcp);
		const list = listOf(mcp);
		expect(mcp.getAttribute("aria-expanded")).toBe("true");
		await waitFor(() => expect(list.matches(":popover-open")).toBe(true));
		expect(nav().contains(list)).toBe(true);
		expect(list.querySelector("[role=menu], [role=menuitem]")).toBeNull();
		expect(list.querySelector("[data-slot=sidebar-disclosure-list-label]")?.textContent).toBe(
			"MCP Gateway",
		);

		await userEvent.keyboard("{Tab}");
		expect(document.activeElement?.textContent).toBe("Overview");
		await userEvent.keyboard("{Escape}");
		expect(mcp.getAttribute("aria-expanded")).toBe("false");
		await waitFor(() => expect(document.activeElement).toBe(mcp));
		await waitFor(() => expect(list.matches(":popover-open")).toBe(false));
	});

	test("a press on a row navigates and closes the flyout", async () => {
		render(<Nav />);
		const mcp = screen.getByRole("button", { name: "MCP Gateway" });
		await userEvent.click(mcp);
		await userEvent.click(screen.getByRole("button", { name: "Usage" }));
		// Why a wait: the flyout hides in a task after the row's own handlers.
		await waitFor(() => expect(mcp.getAttribute("aria-expanded")).toBe("false"));
		expect(
			within(listOf(mcp))
				.getByRole("button", { name: "Usage", hidden: true })
				.getAttribute("aria-current"),
		).toBe("page");
	});

	test("a mouse hover opens it after a rest, switches between groups, and closes when it leaves", async () => {
		render(<Nav />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		const mcp = screen.getByRole("button", { name: "MCP Gateway" });

		await userEvent.hover(ai);
		await waitFor(() => expect(ai.getAttribute("aria-expanded")).toBe("true"));
		await userEvent.hover(mcp);
		await waitFor(() => expect(mcp.getAttribute("aria-expanded")).toBe("true"));
		expect(ai.getAttribute("aria-expanded")).toBe("false");

		await userEvent.unhover(mcp);
		await waitFor(() => expect(mcp.getAttribute("aria-expanded")).toBe("false"), { timeout: 1000 });
	});

	test("a hover flyout stays open while focus is inside it", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		onTestFinished(() => {
			vi.useRealTimers();
		});
		render(<Nav />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		await userEvent.hover(ai);
		await waitFor(() => expect(ai.getAttribute("aria-expanded")).toBe("true"));
		await userEvent.unhover(ai);
		act(() => {
			within(listOf(ai)).getByRole("button", { name: "Overview" }).focus();
		});
		// Why: past the 300ms close delay of a hover flyout.
		await act(() => vi.advanceTimersByTimeAsync(500));
		expect(ai.getAttribute("aria-expanded")).toBe("true");
	});

	test("a group that takes over keeps its flyout when focus was in the one it replaced", async () => {
		render(<Nav />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		const mcp = screen.getByRole("button", { name: "MCP Gateway" });
		await userEvent.click(ai);
		await userEvent.keyboard("{Tab}");
		expect(listOf(ai).contains(document.activeElement)).toBe(true);

		// Why `click()`: a press that does not move focus, as on a Safari button.
		await act(async () => mcp.click());
		// Why wait for the old flyout to hide: its focus return runs just before that.
		await waitFor(() => expect(listOf(ai).matches(":popover-open")).toBe(false));
		await act(async () => {});
		expect(mcp.getAttribute("aria-expanded")).toBe("true");
		expect(ai.getAttribute("aria-expanded")).toBe("false");
		// Why the new trigger: Tab reaches the links of the group that took over next.
		expect(document.activeElement).toBe(mcp);
	});

	test("a row that becomes current leaves focus on the flyout row it was on", async () => {
		render(<Nav />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		await userEvent.click(ai);
		await userEvent.keyboard("{Tab}");
		const row = document.activeElement;

		// Why `click()`: the route changes and focus does not move.
		await act(async () => screen.getByRole("button", { name: "Go to AI usage" }).click());

		expect(ai.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(row);
	});

	test("a row's own menu keeps the flyout open while it holds focus", async () => {
		render(<AccountNav />);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.keyboard("{Tab}{Enter}");
		const signOut = await screen.findByRole("menuitem", { name: "Sign out" });
		await waitFor(() => expect(document.activeElement).toBe(signOut));

		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("a press on a row that opens a menu keeps the flyout open", async () => {
		render(<AccountNav />);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Profile" }));

		await screen.findByRole("menuitem", { name: "Sign out" });
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("expanding the sidebar keeps focus on the row it was on", async () => {
		render(<Nav />);
		const mcp = screen.getByRole("button", { name: "MCP Gateway" });
		await userEvent.click(mcp);
		await userEvent.keyboard("{Tab}");
		const row = document.activeElement;
		expect(row?.textContent).toBe("Overview");

		await act(async () => {
			screen.getByRole("button", { name: /sidebar/i, hidden: true }).click();
		});
		await waitFor(() => expect(document.activeElement).toBe(row));
	});

	test("expanding the sidebar drops the flyout and shows the in-place state", async () => {
		render(<Nav />);
		const ai = screen.getByRole("button", { name: "AI Gateway" });
		await userEvent.click(ai);
		await waitFor(() => expect(listOf(ai).matches(":popover-open")).toBe(true));

		await act(async () => {
			screen.getByRole("button", { name: /sidebar/i, hidden: true }).click();
		});
		expect(ai.getAttribute("aria-expanded")).toBe("false");
		expect(listOf(ai).hasAttribute("popover")).toBe(false);
		expect(screen.getByRole("button", { name: "MCP Gateway" }).getAttribute("aria-expanded")).toBe(
			"true",
		);
	});
});

test("the server renders the open state, with no popover", () => {
	const expanded = renderToString(<Nav expanded />);
	expect(expanded).toContain('aria-expanded="true"');
	expect(expanded).not.toContain("popover=");
	const collapsed = new DOMParser().parseFromString(renderToString(<Nav />), "text/html");
	const lists = collapsed.querySelectorAll("[data-slot~=sidebar-disclosure-list]");
	expect(lists).toHaveLength(2);
	// Why mount the server HTML: the marker on a group that holds the current page is CSS, so
	// only a computed style before hydration shows that the first paint is final.
	const host = document.createElement("div");
	host.innerHTML = renderToString(<Nav />);
	document.body.append(host);
	const triggers = host.querySelectorAll("[data-slot~=sidebar-disclosure-trigger]");
	expect([...triggers].map(marked)).toEqual([false, true]);
	host.remove();
	for (const list of lists) {
		expect(list.hasAttribute("popover")).toBe(false);
		expect(list.hasAttribute("data-open")).toBe(false);
		expect(list.hasAttribute("data-flyout")).toBe(true);
	}
});

/** A sidebar with a group of `rows`, and a second group with one link. */
function PopupNav({
	expanded = false,
	open = true,
	rows,
}: {
	expanded?: boolean;
	/** Whether Account starts open in place. */
	open?: boolean;
	rows: ReactNode;
}) {
	return (
		<TooltipProvider>
			<Sidebar.Root defaultOpen={expanded} mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Disclosure defaultOpen={open}>
								<Sidebar.DisclosureTrigger>Account</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList>{rows}</Sidebar.DisclosureList>
							</Sidebar.Disclosure>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger>Billing</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList>
									<Sidebar.Item>
										<Sidebar.ItemButton>Invoices</Sidebar.ItemButton>
									</Sidebar.Item>
								</Sidebar.DisclosureList>
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
					<Sidebar.Trigger />
				</div>
			</Sidebar.Root>
		</TooltipProvider>
	);
}

/** A row that opens a dialog, which renders in place with `forceMount`. */
function DialogRow({ forceMount, modal }: { forceMount?: true; modal?: boolean }) {
	return (
		<Sidebar.Item>
			<Dialog.Root modal={modal}>
				<Dialog.Trigger asChild>
					<Sidebar.ItemButton>Preferences</Sidebar.ItemButton>
				</Dialog.Trigger>
				<Dialog.Content forceMount={forceMount}>
					<Dialog.Title>Preferences</Dialog.Title>
					<input aria-label="Name" />
					<button type="button">Toggle</button>
					<Dialog.Close>Done</Dialog.Close>
				</Dialog.Content>
			</Dialog.Root>
		</Sidebar.Item>
	);
}

describe("Sidebar.Disclosure with a row that opens a popup", () => {
	test("a control in a row's dialog keeps the flyout and the dialog shown", async () => {
		render(<PopupNav rows={<DialogRow forceMount />} />);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		await userEvent.click(await screen.findByRole("button", { name: "Toggle" }));

		expect(account.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByRole("button", { name: "Done" }).getClientRects().length).toBeGreaterThan(0);
	});

	test("the sidebar chord does nothing under a modal dialog", async () => {
		render(<PopupNav expanded rows={<DialogRow forceMount />} />);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const toggle = await screen.findByRole("button", { name: "Toggle" });
		act(() => toggle.focus());

		await pressChord();

		expect(document.querySelector("[data-slot~=sidebar-nav]")?.hasAttribute("data-expanded")).toBe(
			true,
		);
		expect(document.activeElement).toBe(toggle);
	});

	test("a row's non-modal dialog stays shown and keeps focus when the sidebar changes mode", async () => {
		render(<PopupNav expanded rows={<DialogRow forceMount modal={false} />} />);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const toggle = await screen.findByRole("button", { name: "Toggle" });
		act(() => toggle.focus());
		const list = listOf(screen.getByRole("button", { name: "Account" }));
		/** Waits for the list's fold or float exit, which keeps it shown until it ends. */
		const settled = () => Promise.all(list.getAnimations().map((animation) => animation.finished));

		await pressChord();
		await waitFor(() =>
			expect(
				document.querySelector("[data-slot~=sidebar-nav]")?.hasAttribute("data-expanded"),
			).toBe(false),
		);
		await settled();
		expect(toggle.getClientRects().length).toBeGreaterThan(0);
		expect(document.activeElement).toBe(toggle);

		await pressChord();
		await waitFor(() =>
			expect(
				document.querySelector("[data-slot~=sidebar-nav]")?.hasAttribute("data-expanded"),
			).toBe(true),
		);
		await settled();
		expect(toggle.getClientRects().length).toBeGreaterThan(0);
		expect(document.activeElement).toBe(toggle);
	});

	test("a row's dialog gives focus back to its row in the flyout when it closes", async () => {
		render(<PopupNav rows={<DialogRow />} />);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.keyboard("{Tab}{Enter}");
		await screen.findByRole("dialog", { name: "Preferences" });

		await userEvent.keyboard("{Escape}");

		const row = within(listOf(account)).getByRole("button", { name: "Preferences" });
		await waitFor(() => expect(document.activeElement).toBe(row));
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("a row's non-modal dialog keeps the focus it takes when it opens", async () => {
		render(<PopupNav rows={<DialogRow modal={false} />} />);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		await userEvent.keyboard("{Tab}{Enter}");
		const input = await screen.findByRole("textbox", { name: "Name" });
		await waitFor(() => expect(document.activeElement).toBe(input));

		// Why two frames: the flyout's focus return runs in a microtask after it hides.
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);

		expect(document.activeElement).toBe(input);
	});

	test("Escape closes a row's native dialog and leaves the flyout open", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						{/* Why a spread: React's types have no invoker command attributes yet. */}
						<Sidebar.ItemButton {...{ command: "show-modal", commandfor: "prefs" }}>
							Preferences
						</Sidebar.ItemButton>
						<dialog id="prefs">
							<button type="button">Done</button>
						</dialog>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const prefs = document.getElementById("prefs") as HTMLDialogElement;
		await waitFor(() => expect(prefs.open).toBe(true));

		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(prefs.open).toBe(false));
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("a control in a row's own popover keeps the flyout open", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton popoverTarget="filters">Filters</Sidebar.ItemButton>
						<div id="filters" popover="auto">
							<button type="button">Toggle filter</button>
						</div>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Filters" }));
		await userEvent.click(screen.getByRole("button", { name: "Toggle filter" }));
		expect(account.getAttribute("aria-expanded")).toBe("true");

		await userEvent.keyboard("{Escape}");

		expect(document.getElementById("filters")?.matches(":popover-open")).toBe(false);
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("Escape closes a row's native dialog outside the sidebar and leaves the flyout open", async () => {
		render(
			<>
				<PopupNav
					rows={
						<Sidebar.Item>
							{/* Why a spread: React's types have no invoker command attributes yet. */}
							<Sidebar.ItemButton {...{ command: "show-modal", commandfor: "prefs" }}>
								Preferences
							</Sidebar.ItemButton>
						</Sidebar.Item>
					}
				/>
				<dialog id="prefs">
					<button type="button">Edit</button>
				</dialog>
			</>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const prefs = document.getElementById("prefs") as HTMLDialogElement;
		await waitFor(() => expect(prefs.open).toBe(true));
		act(() => screen.getByRole("button", { name: "Edit" }).focus());

		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(prefs.open).toBe(false));
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("a row that opens a dialog in the list from its click handler keeps the flyout", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton
							onClick={() => (document.getElementById("editor") as HTMLDialogElement).showModal()}
						>
							Edit
						</Sidebar.ItemButton>
						<dialog id="editor">
							<button type="button">Save</button>
						</dialog>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Edit" }));
		// Why a press in the dialog: the flyout decides in a task after the row's handlers.
		await userEvent.click(screen.getByRole("button", { name: "Save" }));

		expect(account.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByRole("button", { name: "Save" }).getClientRects().length).toBeGreaterThan(0);
	});

	test("Escape lets a row's native dialog keep itself open with a cancel guard", async () => {
		render(
			<>
				<PopupNav
					rows={
						<Sidebar.Item>
							{/* Why a spread: React's types have no invoker command attributes yet. */}
							<Sidebar.ItemButton {...{ command: "show-modal", commandfor: "prefs" }}>
								Preferences
							</Sidebar.ItemButton>
						</Sidebar.Item>
					}
				/>
				<dialog id="prefs" onCancel={(event) => event.preventDefault()}>
					<button type="button">Edit</button>
				</dialog>
			</>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const prefs = document.getElementById("prefs") as HTMLDialogElement;
		await waitFor(() => expect(prefs.open).toBe(true));
		act(() => screen.getByRole("button", { name: "Edit" }).focus());

		await userEvent.keyboard("{Escape}");

		expect(prefs.open).toBe(true);
	});

	// Red if Escape calls `close()` where `requestClose()` is missing: the guard never runs.
	test("Escape keeps a row's inline dialog guard where requestClose is missing", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton
							aria-controls="notes"
							onClick={() => (document.getElementById("notes") as HTMLDialogElement).show()}
						>
							Notes
						</Sidebar.ItemButton>
						<dialog id="notes" onCancel={(event) => event.preventDefault()}>
							<button type="button">Edit</button>
						</dialog>
					</Sidebar.Item>
				}
			/>,
		);
		const notes = document.getElementById("notes") as HTMLDialogElement;
		Object.defineProperty(notes, "requestClose", { value: undefined });
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		await userEvent.click(screen.getByRole("button", { name: "Notes" }));
		await waitFor(() => expect(notes.open).toBe(true));
		act(() => screen.getByRole("button", { name: "Edit" }).focus());

		await userEvent.keyboard("{Escape}");

		expect(notes.open).toBe(true);
	});

	test("Escape closes only the inner one of a row's nested popovers", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton popoverTarget="outer">Filters</Sidebar.ItemButton>
						<div id="outer" popover="auto">
							<button type="button" popoverTarget="inner">
								More
							</button>
							<div id="inner" popover="auto">
								<button type="button">Apply</button>
							</div>
						</div>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Filters" }));
		// Why no focus move: focus stays on More, in the outer popover.
		await userEvent.click(screen.getByRole("button", { name: "More" }));

		await userEvent.keyboard("{Escape}");

		expect(document.getElementById("inner")?.matches(":popover-open")).toBe(false);
		expect(document.getElementById("outer")?.matches(":popover-open")).toBe(true);
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("Escape closes only a confirmation in a row's dialog, and never one that closes on a choice", async () => {
		render(
			<>
				<PopupNav
					rows={
						<Sidebar.Item>
							{/* Why a spread: React's types have no invoker command attributes yet. */}
							<Sidebar.ItemButton {...{ command: "show-modal", commandfor: "prefs" }}>
								Preferences
							</Sidebar.ItemButton>
						</Sidebar.Item>
					}
				/>
				<dialog id="prefs">
					<dialog id="confirm" {...{ closedby: "none" }}>
						<button type="button">Cancel</button>
					</dialog>
				</dialog>
			</>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const prefs = document.getElementById("prefs") as HTMLDialogElement;
		const confirm = document.getElementById("confirm") as HTMLDialogElement;
		await waitFor(() => expect(prefs.open).toBe(true));
		act(() => confirm.showModal());
		act(() => screen.getByRole("button", { name: "Cancel" }).focus());

		await userEvent.keyboard("{Escape}");

		expect(confirm.open).toBe(true);
		expect(prefs.open).toBe(true);
	});

	test("a row that shows a popover in the list from its click handler keeps the flyout", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton onClick={() => document.getElementById("filters")?.showPopover()}>
							Filters
						</Sidebar.ItemButton>
						<div id="filters" popover="auto">
							<button type="button">Apply</button>
						</div>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Filters" }));
		// Why a press in the popover: the flyout decides in a task after the row's handlers.
		await userEvent.click(screen.getByRole("button", { name: "Apply" }));

		expect(account.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByRole("button", { name: "Apply" }).getClientRects().length).toBeGreaterThan(
			0,
		);

		await userEvent.keyboard("{Escape}");

		expect(document.getElementById("filters")?.matches(":popover-open")).toBe(false);
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("Escape closes a row's dialog that opens as a popover", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<Sidebar.ItemButton popoverTarget="filters">Filters</Sidebar.ItemButton>
						<dialog id="filters" popover="auto">
							<button type="button">Apply</button>
						</dialog>
					</Sidebar.Item>
				}
			/>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Filters" }));
		act(() => screen.getByRole("button", { name: "Apply" }).focus());

		await userEvent.keyboard("{Escape}");

		expect(document.getElementById("filters")?.matches(":popover-open")).toBe(false);
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("the sidebar chord leaves the mobile sheet open when focus falls from its native modal", async () => {
		await page.viewport(430, 800);
		onTestFinished(async () => {
			await page.viewport(1280, 800);
		});
		render(
			<PopupNav
				expanded
				rows={
					<Sidebar.Item>
						<dialog id="inner">
							<button type="button">Gone</button>
						</dialog>
					</Sidebar.Item>
				}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /sidebar/i }));
		const sheet = document.querySelector("[data-slot~=sidebar-nav]")?.closest("dialog");
		await waitFor(() => expect(sheet?.open).toBe(true));
		const inner = document.getElementById("inner") as HTMLDialogElement;
		act(() => inner.showModal());
		act(() => (document.activeElement as HTMLElement | null)?.blur());
		expect(document.activeElement).toBe(document.body);

		await pressChord();

		expect(inner.open).toBe(true);
		expect(sheet?.open).toBe(true);
	});

	test("a flyout that opens under a row's native modal shows when the modal closes", async () => {
		function Page() {
			const [open, setOpen] = useState(true);
			return (
				<TooltipProvider>
					<Sidebar.Root open={open} onOpenChange={setOpen} mobileBreakpoint="sm">
						<div style={{ display: "flex", height: 400 }}>
							<Sidebar.Nav aria-label="Main">
								<Sidebar.List>
									<Sidebar.Disclosure defaultOpen>
										<Sidebar.DisclosureTrigger>Account</Sidebar.DisclosureTrigger>
										<Sidebar.DisclosureList>
											<Sidebar.Item>
												<dialog id="editor">
													<button type="button" onClick={() => setOpen(false)}>
														Collapse
													</button>
												</dialog>
											</Sidebar.Item>
										</Sidebar.DisclosureList>
									</Sidebar.Disclosure>
								</Sidebar.List>
							</Sidebar.Nav>
						</div>
					</Sidebar.Root>
				</TooltipProvider>
			);
		}
		render(<Page />);
		const editor = document.getElementById("editor") as HTMLDialogElement;
		act(() => editor.showModal());
		await userEvent.click(screen.getByRole("button", { name: "Collapse" }));
		const account = screen.getByRole("button", { name: "Account" });
		await waitFor(() => expect(account.getAttribute("aria-expanded")).toBe("true"));

		act(() => editor.close());

		await waitFor(() => expect(listOf(account).matches(":popover-open")).toBe(true));
	});

	test("Escape on an open group's trigger closes the mobile sheet", async () => {
		await page.viewport(430, 800);
		onTestFinished(async () => {
			await page.viewport(1280, 800);
		});
		render(<PopupNav expanded rows={<DialogRow />} />);
		await userEvent.click(screen.getByRole("button", { name: /sidebar/i }));
		const account = await screen.findByRole("button", { name: "Account" });
		expect(account.getAttribute("aria-expanded")).toBe("true");
		act(() => account.focus());
		// Why wait on `close`: the sheet closes when its exit animations end. A
		// `waitFor` gives up after 1 s, and WebKit in CI can skip frames that long.
		const closed = new Promise((resolve) => {
			account.closest("dialog")?.addEventListener("close", resolve, { once: true });
		});

		await userEvent.keyboard("{Escape}");

		await closed;
		expect(document.querySelector("[data-slot~=sidebar-nav]")?.closest("dialog")?.open).toBe(false);
	});

	test("the sidebar chord leaves the mobile sheet open under a row's dialog", async () => {
		await page.viewport(430, 800);
		onTestFinished(async () => {
			await page.viewport(1280, 800);
		});
		render(<PopupNav expanded rows={<DialogRow />} />);
		await userEvent.click(screen.getByRole("button", { name: /sidebar/i }));
		await userEvent.click(await screen.findByRole("button", { name: "Preferences" }));
		const input = await screen.findByRole("textbox", { name: "Name" });
		await userEvent.type(input, "unsaved");
		// Why a button: the chord does nothing in a text field.
		act(() => screen.getByRole("button", { name: "Toggle" }).focus());

		await pressChord();

		expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("unsaved");
		expect(document.querySelector("[data-slot~=sidebar-nav]")?.closest("dialog")?.open).toBe(true);
	});

	test("expanding the sidebar leaves focus in a row's open non-modal dialog", async () => {
		// Why Account closed in place: its rows then hide when the sidebar expands.
		render(<PopupNav open={false} rows={<DialogRow modal={false} />} />);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Preferences" }));
		const toggle = await screen.findByRole("button", { name: "Toggle" });
		// Why a button: the chord does nothing in a text field.
		act(() => toggle.focus());

		await pressChord();
		await waitFor(() =>
			expect(
				document.querySelector("[data-slot~=sidebar-nav]")?.hasAttribute("data-expanded"),
			).toBe(true),
		);

		expect(document.activeElement).toBe(toggle);
	});

	test("a group switch takes focus out of the old row's menu", async () => {
		render(
			<PopupNav
				rows={
					<Sidebar.Item>
						<DropdownMenu.Root modal={false}>
							<DropdownMenu.Trigger asChild>
								<Sidebar.ItemButton>Profile</Sidebar.ItemButton>
							</DropdownMenu.Trigger>
							<DropdownMenu.Content>
								<DropdownMenu.Item>Sign out</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Sidebar.Item>
				}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		await userEvent.keyboard("{Tab}{Enter}");
		const signOut = await screen.findByRole("menuitem", { name: "Sign out" });
		await waitFor(() => expect(document.activeElement).toBe(signOut));

		const billing = screen.getByRole("button", { name: "Billing" });
		// Why `click()`: a press that does not move focus, as on a Safari button.
		await act(async () => billing.click());

		await waitFor(() => expect(document.activeElement).toBe(billing));
		await waitFor(() => expect(screen.queryByRole("menuitem", { name: "Sign out" })).toBeNull());
		expect(billing.getAttribute("aria-expanded")).toBe("true");
	});

	test("a row that opens a native popover keeps the flyout open", async () => {
		render(
			<>
				<PopupNav
					rows={
						<Sidebar.Item>
							<Sidebar.ItemButton popoverTarget="actions">Actions</Sidebar.ItemButton>
						</Sidebar.Item>
					}
				/>
				<div id="actions" popover="auto">
					<button type="button">Rename</button>
				</div>
			</>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Actions" }));

		const actions = document.getElementById("actions");
		expect(actions?.matches(":popover-open")).toBe(true);
		expect(account.getAttribute("aria-expanded")).toBe("true");

		await userEvent.keyboard("{Escape}");

		expect(actions?.matches(":popover-open")).toBe(false);
		expect(account.getAttribute("aria-expanded")).toBe("true");
	});

	test("focus in a popover that a row's command button opened keeps the flyout open", async () => {
		render(
			<>
				<PopupNav
					rows={
						<Sidebar.Item>
							{/* Why a spread: React's types have no invoker command attributes yet. */}
							<Sidebar.ItemButton {...{ command: "toggle-popover", commandfor: "actions" }}>
								Actions
							</Sidebar.ItemButton>
						</Sidebar.Item>
					}
				/>
				<div id="actions" popover="auto">
					<button type="button">Rename</button>
				</div>
			</>,
		);
		const account = screen.getByRole("button", { name: "Account" });
		await userEvent.click(account);
		await userEvent.click(screen.getByRole("button", { name: "Actions" }));
		await waitFor(() =>
			expect(document.getElementById("actions")?.matches(":popover-open")).toBe(true),
		);

		act(() => screen.getByRole("button", { name: "Rename" }).focus());

		expect(account.getAttribute("aria-expanded")).toBe("true");
	});
});

test("a list keeps its own offsets when the sidebar collapses and expands", async () => {
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Disclosure defaultOpen>
								<Sidebar.DisclosureTrigger>Account</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList style={{ position: "relative", top: 5, left: 20 }} />
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
					<Sidebar.Trigger />
				</div>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	const list = listOf(screen.getByRole("button", { name: "Account" }));
	const account = screen.getByRole("button", { name: "Account" });
	const toggle = screen.getByRole("button", { name: /sidebar/i, hidden: true });
	await act(async () => toggle.click());
	await act(async () => toggle.click());
	expect([list.style.top, list.style.left]).toEqual(["5px", "20px"]);

	// Why the flyout in between: its placement writes over the offsets.
	await act(async () => toggle.click());
	await userEvent.click(account);
	await waitFor(() => expect(list.matches(":popover-open")).toBe(true));
	await act(async () => toggle.click());

	expect([list.style.top, list.style.left]).toEqual(["5px", "20px"]);
});

test("a list that mounts collapsed keeps its own insets after the flyout", async () => {
	render(
		<TooltipProvider>
			<Sidebar.Root defaultOpen={false} mobileBreakpoint="sm">
				<div style={{ display: "flex", height: 400 }}>
					<Sidebar.Nav aria-label="Main">
						<Sidebar.List>
							<Sidebar.Disclosure>
								<Sidebar.DisclosureTrigger>Account</Sidebar.DisclosureTrigger>
								<Sidebar.DisclosureList
									style={{ position: "relative", inset: "5px 7px 9px 11px" }}
								/>
							</Sidebar.Disclosure>
						</Sidebar.List>
					</Sidebar.Nav>
					<Sidebar.Trigger />
				</div>
			</Sidebar.Root>
		</TooltipProvider>,
	);
	const account = screen.getByRole("button", { name: "Account" });
	const list = listOf(account);
	await userEvent.click(account);
	await waitFor(() => expect(list.matches(":popover-open")).toBe(true));

	await act(async () => screen.getByRole("button", { name: /sidebar/i, hidden: true }).click());

	expect(list.style.inset).toBe("5px 7px 9px 11px");
});
