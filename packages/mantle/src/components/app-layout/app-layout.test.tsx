import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps, FocusEventHandler } from "react";
import { createRef, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { mockMatchMedia } from "../../test-utils/mock-match-media.js";
import * as Combobox from "../combobox/combobox-parts.js";
import * as Sidebar from "../sidebar/sidebar-parts.js";
import { TooltipProvider } from "../tooltip/index.js";
import type { AppLayoutSidePanelState } from "./app-layout.js";
import * as AppLayout from "./app-layout-parts.js";
import { useSidePanel } from "./app-layout.js";

describe("AppLayout.Root", () => {
	test("renders a div stamped data-slot app-layout", () => {
		render(<AppLayout.Root data-testid="root">content</AppLayout.Root>);
		const root = screen.getByTestId("root");
		expect(root.tagName).toBe("DIV");
		expect(root).toHaveAttribute("data-slot", "app-layout");
	});

	test("merges the viewport-pinning classes for real app shells", () => {
		render(
			<AppLayout.Root className="fixed inset-0" data-testid="root">
				content
			</AppLayout.Root>,
		);
		const root = screen.getByTestId("root");
		// tailwind-merge override contract: the consumer's position utility replaces
		// the default `relative` instead of sitting next to it.
		expect(root).toHaveClass("inset-0");
		const position = Array.from(root.classList).filter((name) =>
			/^(?:static|fixed|absolute|relative|sticky)$/.test(name),
		);
		expect(position).toEqual(["fixed"]);
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Root className="consumer-frame" data-flavor="shell" data-testid="root" ref={ref}>
				content
			</AppLayout.Root>,
		);
		const root = screen.getByTestId("root");
		expect(root.className).toContain("consumer-frame");
		expect(root).toHaveAttribute("data-flavor", "shell");
		expect(ref.current).toBe(root);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Root data-slot="app-shell" data-testid="root">
				content
			</AppLayout.Root>,
		);
		expect(screen.getByTestId("root")).toHaveAttribute("data-slot", "app-shell app-layout");
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Root asChild className="consumer-frame" data-flavor="shell" ref={ref}>
				<section data-testid="root">content</section>
			</AppLayout.Root>,
		);
		const root = screen.getByTestId("root");
		expect(root.tagName).toBe("SECTION");
		expect(root).toHaveAttribute("data-slot", "app-layout");
		expect(root.className).toContain("consumer-frame");
		expect(root).toHaveAttribute("data-flavor", "shell");
		expect(ref.current).toBe(root);
	});
});

describe("AppLayout.Notice", () => {
	test("renders a div stamped data-slot app-layout-notice with its children", () => {
		render(<AppLayout.Notice data-testid="notice">maintenance</AppLayout.Notice>);
		const notice = screen.getByTestId("notice");
		expect(notice.tagName).toBe("DIV");
		expect(notice).toHaveAttribute("data-slot", "app-layout-notice");
		expect(notice).toHaveTextContent("maintenance");
	});

	test("is not a header banner landmark", () => {
		render(<AppLayout.Notice>maintenance</AppLayout.Notice>);
		expect(screen.queryByRole("banner")).not.toBeInTheDocument();
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Notice
				className="consumer-notice"
				data-flavor="maintenance"
				data-testid="notice"
				ref={ref}
			>
				maintenance
			</AppLayout.Notice>,
		);
		const notice = screen.getByTestId("notice");
		expect(notice.className).toContain("consumer-notice");
		expect(notice).toHaveAttribute("data-flavor", "maintenance");
		expect(ref.current).toBe(notice);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Notice data-slot="app-shell" data-testid="notice">
				maintenance
			</AppLayout.Notice>,
		);
		expect(screen.getByTestId("notice")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-notice",
		);
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Notice asChild className="consumer-notice" data-flavor="maintenance" ref={ref}>
				<aside data-testid="notice">maintenance</aside>
			</AppLayout.Notice>,
		);
		const notice = screen.getByTestId("notice");
		expect(notice.tagName).toBe("ASIDE");
		expect(notice).toHaveAttribute("data-slot", "app-layout-notice");
		expect(notice.className).toContain("consumer-notice");
		expect(notice).toHaveAttribute("data-flavor", "maintenance");
		expect(ref.current).toBe(notice);
	});
});

describe("AppLayout.Workspace", () => {
	test("renders a div stamped data-slot app-layout-workspace", () => {
		render(<AppLayout.Workspace data-testid="workspace">columns</AppLayout.Workspace>);
		const workspace = screen.getByTestId("workspace");
		expect(workspace.tagName).toBe("DIV");
		expect(workspace).toHaveAttribute("data-slot", "app-layout-workspace");
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Workspace
				className="consumer-workspace"
				data-flavor="columns"
				data-testid="workspace"
				ref={ref}
			>
				columns
			</AppLayout.Workspace>,
		);
		const workspace = screen.getByTestId("workspace");
		expect(workspace.className).toContain("consumer-workspace");
		expect(workspace).toHaveAttribute("data-flavor", "columns");
		expect(ref.current).toBe(workspace);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Workspace data-slot="app-shell" data-testid="workspace">
				columns
			</AppLayout.Workspace>,
		);
		expect(screen.getByTestId("workspace")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-workspace",
		);
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Workspace asChild className="consumer-workspace" data-flavor="columns" ref={ref}>
				<section data-testid="workspace">columns</section>
			</AppLayout.Workspace>,
		);
		const workspace = screen.getByTestId("workspace");
		expect(workspace.tagName).toBe("SECTION");
		expect(workspace).toHaveAttribute("data-slot", "app-layout-workspace");
		expect(workspace.className).toContain("consumer-workspace");
		expect(workspace).toHaveAttribute("data-flavor", "columns");
		expect(ref.current).toBe(workspace);
	});
});

describe("AppLayout.Header", () => {
	test("stamps data-slot app-layout-header and renders its children", () => {
		render(<AppLayout.Header data-testid="header">toolbar</AppLayout.Header>);
		const header = screen.getByTestId("header");
		expect(header).toHaveAttribute("data-slot", "app-layout-header");
		expect(header).toHaveTextContent("toolbar");
	});

	test("renders a div, so it never becomes the banner landmark", () => {
		// AppLayout.Body is the main landmark and the header is its sibling, so a
		// <header> here would have no sectioning ancestor and would BE the banner.
		render(
			<AppLayout.Root>
				<AppLayout.Workspace>
					<AppLayout.Content>
						<AppLayout.Header data-testid="header">toolbar</AppLayout.Header>
						<AppLayout.Body>page</AppLayout.Body>
					</AppLayout.Content>
				</AppLayout.Workspace>
			</AppLayout.Root>,
		);
		expect(screen.getByTestId("header").tagName).toBe("DIV");
		expect(screen.getByRole("main")).toHaveTextContent("page");
		expect(screen.queryByRole("banner")).not.toBeInTheDocument();
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Header
				className="consumer-toolbar"
				data-flavor="toolbar"
				data-testid="header"
				ref={ref}
			>
				toolbar
			</AppLayout.Header>,
		);
		const header = screen.getByTestId("header");
		expect(header.className).toContain("consumer-toolbar");
		expect(header).toHaveAttribute("data-flavor", "toolbar");
		expect(ref.current).toBe(header);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Header data-slot="app-shell" data-testid="header">
				toolbar
			</AppLayout.Header>,
		);
		expect(screen.getByTestId("header")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-header",
		);
	});

	test("asChild restores a semantic element, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Header asChild className="consumer-toolbar" data-flavor="toolbar" ref={ref}>
				<header data-testid="header">toolbar</header>
			</AppLayout.Header>,
		);
		const header = screen.getByTestId("header");
		// Why: proves the banner query the two absence tests rely on can match.
		expect(screen.getByRole("banner")).toBe(header);
		expect(header.tagName).toBe("HEADER");
		expect(header).toHaveAttribute("data-slot", "app-layout-header");
		expect(header.className).toContain("consumer-toolbar");
		expect(header).toHaveAttribute("data-flavor", "toolbar");
		expect(ref.current).toBe(header);
	});

	test("both halves of the :has() coupling line up with what Sidebar.Header emits", () => {
		// The derived height is pure CSS, so happy-dom cannot measure it, but it
		// can prove the selector has something to match: AppLayout.Root names the
		// `app-layout` group the variant is scoped to, and Sidebar.Header stamps the
		// `data-slot` token the `:has()` looks for. Renaming either side silently
		// unaligns the two rows in a browser, and fails loudly here.
		// Sidebar.Header is rendered on its own rather than inside a Sidebar.Nav
		// because Nav requires Sidebar.Root's context and a mocked breakpoint hook,
		// and `:has()` matches the token at any depth regardless.
		render(
			<AppLayout.Root data-testid="root">
				<AppLayout.Workspace>
					<Sidebar.Header data-testid="sidebar-header">account switcher</Sidebar.Header>
					<AppLayout.Content>
						<AppLayout.Header data-testid="header">toolbar</AppLayout.Header>
						<AppLayout.Body>page</AppLayout.Body>
					</AppLayout.Content>
					<AppLayout.SidePanelRoot defaultOpen>
						<AppLayout.SidePanel>
							<AppLayout.SidePanelHeader data-testid="panel-header">
								assistant
							</AppLayout.SidePanelHeader>
						</AppLayout.SidePanel>
					</AppLayout.SidePanelRoot>
				</AppLayout.Workspace>
			</AppLayout.Root>,
		);
		const root = screen.getByTestId("root");
		expect([...root.classList]).toContain("group/app-layout");
		expect(root.querySelector('[data-slot~="sidebar-header"]')).not.toBeNull();
		const derivedHeight =
			// oxlint-disable-next-line mantle/no-structural-combinator -- Why: asserts the class of panel.tsx.
			"group-has-[[data-slot~=sidebar-header]:not([data-mobile]_:where([data-slot~=sidebar-header]))]/app-layout:h-[calc(var(--sidebar-header-height,4.5rem)-2*var(--app-layout-card-gutter,0.5rem)-2px)]";
		expect(screen.getByTestId("header").className).toContain(derivedHeight);
		// The panel header sits on the same band, so a derivation that reaches one
		// row and not the other unaligns the two cards.
		expect(screen.getByTestId("panel-header").className).toContain(derivedHeight);
		// The other half of the token contract: the sidebar header spends the same
		// variable, with the same fallback, on the grid track its first row sits in.
		// Two files spelling one token, so they are pinned in one test. Rename it on
		// either side and the toolbar stops matching the switcher row.
		expect(screen.getByTestId("sidebar-header")).toHaveClass(
			"grid-rows-(--sidebar-header-height,4.5rem)",
		);
	});
});

describe("AppLayout.Content", () => {
	test("renders a div stamped data-slot app-layout-content", () => {
		render(<AppLayout.Content data-testid="content">page</AppLayout.Content>);
		const content = screen.getByTestId("content");
		expect(content.tagName).toBe("DIV");
		expect(content).toHaveAttribute("data-slot", "app-layout-content");
	});

	test("owns the card gutter as its own margin, driven by a public variable", () => {
		render(<AppLayout.Content data-testid="content">page</AppLayout.Content>);
		// Cross-file spelling pin: the docs-page API table and `AppLayout.Header`'s
		// `calc` both name `--app-layout-card-gutter`. This margin utility is where
		// the card reads it.
		expect(screen.getByTestId("content").className).toContain(
			"m-(--app-layout-card-gutter,0.5rem)",
		);
	});

	test("merges custom className deterministically", () => {
		// tailwind-merge override contract: the consumer's radius replaces the
		// default instead of sitting next to it.
		render(
			<AppLayout.Content className="rounded-none" data-testid="content">
				page
			</AppLayout.Content>,
		);
		const content = screen.getByTestId("content");
		expect(content.className).toContain("rounded-none");
		expect(content.className).not.toContain("rounded-xl");
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Content
				className="consumer-card"
				data-flavor="card"
				data-testid="content"
				ref={ref}
			>
				page
			</AppLayout.Content>,
		);
		const content = screen.getByTestId("content");
		expect(content.className).toContain("consumer-card");
		expect(content).toHaveAttribute("data-flavor", "card");
		expect(ref.current).toBe(content);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Content data-slot="app-shell" data-testid="content">
				page
			</AppLayout.Content>,
		);
		expect(screen.getByTestId("content")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-content",
		);
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Content asChild className="consumer-card" data-flavor="card" ref={ref}>
				<article data-testid="content">page</article>
			</AppLayout.Content>,
		);
		const content = screen.getByTestId("content");
		expect(content.tagName).toBe("ARTICLE");
		expect(content).toHaveAttribute("data-slot", "app-layout-content");
		expect(content.className).toContain("consumer-card");
		expect(content).toHaveAttribute("data-flavor", "card");
		expect(ref.current).toBe(content);
	});
});

describe("AppLayout.Body", () => {
	test("renders the Main landmark stamped data-slot app-layout-body main", () => {
		render(<AppLayout.Body data-testid="body">page</AppLayout.Body>);
		const body = screen.getByTestId("body");
		expect(body.tagName).toBe("MAIN");
		expect(body).toHaveAttribute("id", "main");
		expect(body).toHaveAttribute("tabindex", "-1");
		expect(body).toHaveAttribute("data-slot", "app-layout-body main");
		expect(body).toHaveTextContent("page");
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLElement>();
		render(
			<AppLayout.Body className="consumer-page" data-flavor="page" data-testid="body" ref={ref}>
				page
			</AppLayout.Body>,
		);
		const body = screen.getByTestId("body");
		expect(body.className).toContain("consumer-page");
		expect(body).toHaveAttribute("data-flavor", "page");
		expect(ref.current).toBe(body);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.Body data-slot="app-shell" data-testid="body">
				page
			</AppLayout.Body>,
		);
		expect(screen.getByTestId("body")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-body main",
		);
	});

	test("asChild renders the child with no landmark, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<AppLayout.Body asChild className="consumer-page" data-flavor="page" ref={ref}>
				<div data-testid="body">page</div>
			</AppLayout.Body>,
		);
		const body = screen.getByTestId("body");
		expect(body.tagName).toBe("DIV");
		expect(screen.queryByRole("main")).not.toBeInTheDocument();
		expect(body).not.toHaveAttribute("id");
		expect(body).toHaveAttribute("data-slot", "app-layout-body");
		expect(body.className).toContain("consumer-page");
		expect(body).toHaveAttribute("data-flavor", "page");
		expect(ref.current).toBe(body);
	});
});

describe.each([
	["HeaderStart", AppLayout.HeaderStart, "app-layout-header-start"],
	["HeaderContent", AppLayout.HeaderContent, "app-layout-header-content"],
	["HeaderActions", AppLayout.HeaderActions, "app-layout-header-actions"],
] as const)("AppLayout.%s", (_name, Slot, slot) => {
	test(`renders a div stamped data-slot ${slot} with its children`, () => {
		render(<Slot data-testid="slot">controls</Slot>);
		const element = screen.getByTestId("slot");
		expect(element.tagName).toBe("DIV");
		expect(element).toHaveAttribute("data-slot", slot);
		expect(element).toHaveTextContent("controls");
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Slot className="consumer-slot" data-flavor="controls" data-testid="slot" ref={ref}>
				controls
			</Slot>,
		);
		const element = screen.getByTestId("slot");
		expect(element.className).toContain("consumer-slot");
		expect(element).toHaveAttribute("data-flavor", "controls");
		expect(ref.current).toBe(element);
	});

	test("joins an ancestor's data-slot ahead of its own", () => {
		render(
			<Slot data-slot="app-shell" data-testid="slot">
				controls
			</Slot>,
		);
		expect(screen.getByTestId("slot")).toHaveAttribute("data-slot", `app-shell ${slot}`);
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Slot asChild className="consumer-slot" data-flavor="controls" ref={ref}>
				<nav data-testid="slot">controls</nav>
			</Slot>,
		);
		const element = screen.getByTestId("slot");
		expect(element.tagName).toBe("NAV");
		expect(element).toHaveAttribute("data-slot", slot);
		expect(element.className).toContain("consumer-slot");
		expect(element).toHaveAttribute("data-flavor", "controls");
		expect(ref.current).toBe(element);
	});
});

describe("AppLayout.Header slots", () => {
	test("the three slots land in the header in start, content, actions order", () => {
		render(
			<AppLayout.Header data-testid="header">
				<AppLayout.HeaderStart>trigger</AppLayout.HeaderStart>
				<AppLayout.HeaderContent>trail</AppLayout.HeaderContent>
				<AppLayout.HeaderActions>actions</AppLayout.HeaderActions>
			</AppLayout.Header>,
		);
		// The slot chain is public API: consumer CSS and the docs both name it, and
		// the browser test reads the same three attributes to measure the row.
		const slots = [...screen.getByTestId("header").children].map((child) =>
			child.getAttribute("data-slot"),
		);
		expect(slots).toEqual([
			"app-layout-header-start",
			"app-layout-header-content",
			"app-layout-header-actions",
		]);
	});

	test("a consumer's margin on HeaderActions replaces the end alignment", () => {
		// tailwind-merge override contract: the consumer's `ml-0` replaces the
		// default `ml-auto` instead of sitting next to it.
		render(
			<AppLayout.HeaderActions className="ml-0" data-testid="actions">
				actions
			</AppLayout.HeaderActions>,
		);
		const actions = screen.getByTestId("actions");
		expect(Array.from(actions.classList).filter((name) => name.startsWith("ml-"))).toEqual([
			"ml-0",
		]);
	});
});

describe("AppLayout.SidePanel", () => {
	/**
	 * A controlled shell with one control inside the panel and two outside it, so
	 * a test can place focus on either side and then close from the parent.
	 */
	const controlledShell = (open: boolean) => (
		<TooltipProvider>
			<AppLayout.SidePanelRoot open={open}>
				<button type="button">search</button>
				<AppLayout.SidePanelTrigger label="Toggle the assistant" />
				<AppLayout.SidePanel data-testid="panel">
					<button type="button">send</button>
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>
		</TooltipProvider>
	);

	test("renders an aside stamped data-slot app-layout-side-panel with the root's id and its children", () => {
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.SidePanel aria-label="Assistant">conversation</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		const panel = screen.getByRole("complementary", { name: "Assistant" });
		expect(panel.tagName).toBe("ASIDE");
		expect(panel).toHaveAttribute("data-slot", "app-layout-side-panel");
		expect(panel).toHaveAttribute("id");
		expect(panel).toHaveTextContent("conversation");
	});

	test("throws outside AppLayout.SidePanelRoot", () => {
		// Why: silence React's error log for the expected throw.
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<AppLayout.SidePanel>conversation</AppLayout.SidePanel>)).toThrow(
			"AppLayout.SidePanel must be rendered inside AppLayout.SidePanelRoot.",
		);
	});

	test("starts closed and inert, and the trigger opens and closes it and reports each state to onOpenChange", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot onOpenChange={onOpenChange}>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle side panel" });
		const panel = screen.getByTestId("panel");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(panel).not.toHaveAttribute("data-open");
		expect(panel).toHaveAttribute("inert");

		await user.click(trigger);
		expect(trigger).toHaveAttribute("aria-expanded", "true");
		expect(panel).toHaveAttribute("data-open");
		expect(panel).not.toHaveAttribute("inert");
		// Why assert the uncontrolled call: the cookie recipe writes from it.
		expect(onOpenChange).toHaveBeenNthCalledWith(1, true);

		await user.click(trigger);
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(panel).not.toHaveAttribute("data-open");
		expect(panel).toHaveAttribute("inert");
		expect(onOpenChange).toHaveBeenNthCalledWith(2, false);
		expect(onOpenChange).toHaveBeenCalledTimes(2);
		// Still mounted: the closed panel keeps its children's state.
		expect(panel).toHaveTextContent("conversation");
	});

	test("keeps a child's state across a close and a reopen", async () => {
		// Why an input: text content survives a remount with identical output,
		// and a typed value does not. Catches a `{open && children}` or a key on `open`.
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">
						<label>
							Draft
							<input type="text" />
						</label>
					</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.type(screen.getByRole("textbox", { name: "Draft" }), "hello");
		const trigger = screen.getByRole("button", { name: "Toggle side panel" });
		await user.click(trigger);
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		await user.click(trigger);
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
		expect(screen.getByRole("textbox", { name: "Draft" })).toHaveValue("hello");
	});

	test("defaultOpen starts the panel open", () => {
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		const panel = screen.getByTestId("panel");
		expect(panel).toHaveAttribute("data-open");
		expect(panel).not.toHaveAttribute("inert");
	});

	test("the trigger's aria-controls references the panel", () => {
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle side panel" });
		expect(trigger).toHaveAttribute("aria-controls", screen.getByTestId("panel").id);
	});

	test("on the panel's home page, the trigger controls no panel", () => {
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen homeActive>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle side panel" });
		expect(screen.queryByTestId("panel")).toBeNull();
		expect(trigger).not.toHaveAttribute("aria-controls");
		expect(trigger).not.toHaveAttribute("aria-expanded");
	});

	test("controlled open reports changes through onOpenChange without flipping itself", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot open onOpenChange={onOpenChange}>
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.click(screen.getByRole("button", { name: "Toggle side panel" }));
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
		// controlled: the parent did not update `open`, so the panel stays open
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
	});

	test("the trigger respects event.defaultPrevented from the consumer onClick", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot onOpenChange={onOpenChange}>
					<AppLayout.SidePanelTrigger onClick={(event) => event.preventDefault()} />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.click(screen.getByRole("button", { name: "Toggle side panel" }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
	});

	test("the trigger renders a small ghost neutral IconButton with its label as the tooltip", async () => {
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.SidePanelTrigger label="Toggle the assistant" />
					<AppLayout.SidePanel>conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle the assistant" });
		// Tooltip.Trigger's slot, the part's slot, then IconButton's own.
		expect(trigger).toHaveAttribute(
			"data-slot",
			"tooltip-trigger app-layout-side-panel-trigger icon-button",
		);
		expect(trigger).toHaveAttribute("data-appearance", "ghost");
		expect(trigger).toHaveAttribute("data-intent", "neutral");
		// Why "sm": the part overrides IconButton's own "md" default, so the
		// trigger sits level with the other size="sm" controls in a header row.
		expect(trigger).toHaveAttribute("data-size", "sm");
		await user.hover(trigger);
		const tooltip = await screen.findByRole("tooltip");
		expect(tooltip).toHaveTextContent("Toggle the assistant");
		// Why the slot: it is the documented styling hook for the label popup,
		// joined ahead of Tooltip.Content's own.
		expect(tooltip).toHaveAttribute(
			"data-slot",
			"app-layout-side-panel-trigger-tooltip tooltip-content",
		);
	});

	test("the trigger forwards className, a ref, and arbitrary data-* to the rendered button", () => {
		const ref = createRef<HTMLButtonElement>();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.SidePanelTrigger
						className="consumer-trigger"
						data-flavor="assistant"
						label="Toggle the assistant"
						ref={ref}
					/>
					<AppLayout.SidePanel>conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle the assistant" });
		expect(trigger.className).toContain("consumer-trigger");
		expect(trigger).toHaveAttribute("data-flavor", "assistant");
		expect(ref.current).toBe(trigger);
	});

	test("the trigger joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.SidePanelTrigger data-slot="app-shell" label="Toggle the assistant" />
					<AppLayout.SidePanel>conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveAttribute(
			"data-slot",
			// Tooltip.Trigger's slot, the ancestor's chain, the part's slot, then IconButton's own.
			"tooltip-trigger app-shell app-layout-side-panel-trigger icon-button",
		);
	});

	test("a custom icon, appearance, and size replace the trigger's defaults", () => {
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.SidePanelTrigger
						appearance="outlined"
						icon={<svg data-testid="custom-icon" />}
						label="Toggle the assistant"
						size="md"
					/>
					<AppLayout.SidePanel>conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const trigger = screen.getByRole("button", { name: "Toggle the assistant" });
		expect(trigger).toHaveAttribute("data-appearance", "outlined");
		expect(trigger).toHaveAttribute("data-size", "md");
		expect(trigger).toContainElement(screen.getByTestId("custom-icon"));
	});

	test("closing from a trigger inside the panel moves focus to the trigger outside it", async () => {
		const user = userEvent.setup();
		// Why the panel first: document order puts the inside trigger ahead, so
		// only the inside-the-panel guard reaches the outside one.
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<AppLayout.SidePanel data-testid="panel">
						<AppLayout.SidePanelHeader>
							<AppLayout.SidePanelTrigger label="Close the assistant" />
						</AppLayout.SidePanelHeader>
					</AppLayout.SidePanel>
					<AppLayout.SidePanelTrigger label="Toggle the assistant" />
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		// Why: a closed panel is `inert`, so focus left inside it falls to <body>.
		await user.click(screen.getByRole("button", { name: "Close the assistant" }));
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveFocus();
		expect(screen.getByRole("button", { name: "Close the assistant" })).not.toHaveFocus();
	});

	test("skips a trigger outside the panel that cannot take focus and lands on the next one", async () => {
		// Why the `hidden` attribute: a responsive header hides the desktop trigger
		// at a narrow width. No test loads Tailwind, so a `hidden` class hides nothing here.
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<div hidden>
						<AppLayout.SidePanelTrigger label="Desktop toggle" />
					</div>
					<AppLayout.SidePanelTrigger label="Mobile toggle" />
					<AppLayout.SidePanel data-testid="panel">
						<AppLayout.SidePanelHeader>
							<AppLayout.SidePanelTrigger label="Close the assistant" />
						</AppLayout.SidePanelHeader>
					</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.click(screen.getByRole("button", { name: "Close the assistant" }));
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		expect(screen.getByRole("button", { name: "Mobile toggle" })).toHaveFocus();
	});

	test("tries the next trigger outside the panel when the engine refuses to focus the first", async () => {
		// Why a spy: a real engine refuses `focus()` on a `display: none` control, and
		// happy-dom does not. The spy simulates the refusal on a visible trigger.
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<AppLayout.SidePanelTrigger label="Refuses focus" />
					<AppLayout.SidePanelTrigger label="Toggle the assistant" />
					<AppLayout.SidePanel data-testid="panel">
						<AppLayout.SidePanelHeader>
							<AppLayout.SidePanelTrigger label="Close the assistant" />
						</AppLayout.SidePanelHeader>
					</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		const refusing = screen.getByRole("button", { name: "Refuses focus" });
		const refusedFocus = vi.spyOn(refusing, "focus").mockImplementation(() => {});
		await user.click(screen.getByRole("button", { name: "Close the assistant" }));
		expect(refusedFocus).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveFocus();
	});

	test("closing with no focus history inside the panel leaves focus where it is", async () => {
		const user = userEvent.setup();
		// Why not a trigger: the trigger is the element a focus return lands on,
		// so closing from it cannot tell a return from no move at all.
		// Why blur: a shortcut or a toolbar action can close the panel while
		// nothing holds focus, and focus that was never inside must not move.
		function Dismiss() {
			const { setOpen } = useSidePanel();
			return (
				<button
					type="button"
					onClick={(event) => {
						event.currentTarget.blur();
						setOpen(false);
					}}
				>
					dismiss
				</button>
			);
		}
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<Dismiss />
					<AppLayout.SidePanelTrigger label="Toggle the assistant" />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.click(screen.getByRole("button", { name: "dismiss" }));
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		expect(document.body).toHaveFocus();
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).not.toHaveFocus();
	});

	test("a controlled close with focus inside the panel moves focus to the trigger outside it", async () => {
		const user = userEvent.setup();
		const { rerender } = render(controlledShell(true));
		await user.click(screen.getByRole("button", { name: "send" }));
		// Why rerender: the parent flips `open` itself (a shortcut, a route effect,
		// a cross-tab sync), so no trigger click and no `setOpen` call precedes the close.
		rerender(controlledShell(false));
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveFocus();
	});

	test("a controlled close after focus fell from the panel to the document moves focus to the trigger outside it", async () => {
		const user = userEvent.setup();
		const { rerender } = render(controlledShell(true));
		const send = screen.getByRole("button", { name: "send" });
		await user.click(send);
		// Why blur: a control the panel loses (disabled mid-save, removed, the
		// `inert` fixup) drops focus to `<body>` with no `relatedTarget`. happy-dom
		// applies no `inert` fixup, so the test drops it by hand.
		send.blur();
		expect(document.body).toHaveFocus();
		rerender(controlledShell(false));
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveFocus();
	});

	test("a controlled close after focus landed outside the panel leaves it there", async () => {
		const user = userEvent.setup();
		const { rerender } = render(controlledShell(true));
		const send = screen.getByRole("button", { name: "send" });
		await user.click(send);
		send.blur();
		// Why blur first: focus returns from `<body>` to the page with no `focusout`
		// from the panel, so the tracker still names "send" when the panel closes.
		const search = screen.getByRole("button", { name: "search" });
		await user.click(search);
		rerender(controlledShell(false));
		expect(search).toHaveFocus();
	});

	test("composes a consumer onFocus and onBlur on the panel", async () => {
		const user = userEvent.setup();
		const onFocus = vi.fn<FocusEventHandler<HTMLElement>>();
		const onBlur = vi.fn<FocusEventHandler<HTMLElement>>();
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<button type="button">search</button>
				<AppLayout.SidePanel onBlur={onBlur} onFocus={onFocus}>
					<button type="button">send</button>
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		await user.click(screen.getByRole("button", { name: "send" }));
		expect(onFocus).toHaveBeenCalledTimes(1);
		await user.click(screen.getByRole("button", { name: "search" }));
		expect(onBlur).toHaveBeenCalledTimes(1);
	});

	test("stamps id, data-open, and inert after a wider props object", () => {
		// Why: a consumer value for any of these would break the trigger's
		// `aria-controls`, desync the collapse from the root, or leave a closed
		// panel in the tab order.
		const consumerProps = { id: "mine", "data-open": "", inert: false };
		render(
			<AppLayout.SidePanelRoot>
				<AppLayout.SidePanel data-testid="panel" {...consumerProps}>
					conversation
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		const panel = screen.getByTestId("panel");
		expect(panel.id).not.toBe("mine");
		expect(panel).not.toHaveAttribute("data-open");
		expect(panel).toHaveAttribute("inert");
	});

	test("stamps data-hydrated one frame after mount, not in the mount commit", async () => {
		// Why a frame: a persisted-state correction commits in the mount flush, and
		// the transition gate keys off the attribute, so a same-commit stamp animates it.
		render(
			<AppLayout.SidePanelRoot>
				<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		const panel = screen.getByTestId("panel");
		expect(panel).not.toHaveAttribute("data-hydrated");
		await waitFor(() => {
			expect(panel).toHaveAttribute("data-hydrated", "");
		});
	});

	test("the server render carries the cookie's state and no hydration stamp", () => {
		// Why renderToString: the first paint is the server HTML, and a mount
		// effect would overwrite what this asserts before a post-mount read.
		const html = renderToString(
			<AppLayout.SidePanelRoot defaultOpen={false}>
				<AppLayout.SidePanel>conversation</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		// The class list names the attribute in its variants, so match the stamp itself.
		expect(html).not.toContain('data-open=""');
		expect(html).toContain("inert");
		// The class list names the attribute in its gate, so match the stamp itself.
		expect(html).not.toContain('data-hydrated=""');
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLElement>();
		render(
			<AppLayout.SidePanelRoot>
				<AppLayout.SidePanel
					className="consumer-panel"
					data-flavor="assistant"
					data-testid="panel"
					ref={ref}
				>
					conversation
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		const panel = screen.getByTestId("panel");
		expect(panel.className).toContain("consumer-panel");
		expect(panel).toHaveAttribute("data-flavor", "assistant");
		expect(ref.current).toBe(panel);
	});

	test("joins an ancestor-provided data-slot ahead of its own", () => {
		render(
			<AppLayout.SidePanelRoot>
				<AppLayout.SidePanel data-slot="app-shell" data-testid="panel">
					conversation
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		expect(screen.getByTestId("panel")).toHaveAttribute(
			"data-slot",
			"app-shell app-layout-side-panel",
		);
	});
});

/**
 * The floating panel is an overlay and the covering panel is modal. happy-dom
 * resolves no stylesheet, so the float is an inline `position: absolute` on
 * the panel, the one fact `AppLayout.SidePanel` reads for it, and the cover
 * is the viewport query the panel subscribes to.
 */
describe("AppLayout.SidePanel as an overlay", () => {
	const coverQuery = "(width < 48rem)";

	/** A row with a sidebar, a card holding the outside trigger, and the open panel. */
	const coveringShell = (
		mobileBreakpoint?: ComponentProps<typeof AppLayout.SidePanel>["mobileBreakpoint"],
	) => (
		<TooltipProvider>
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.Workspace>
					<div data-testid="sidebar">
						<button type="button">sidebar</button>
					</div>
					<AppLayout.Content data-testid="card">
						<AppLayout.SidePanelTrigger label="Toggle the assistant" />
					</AppLayout.Content>
					<AppLayout.SidePanel
						aria-label="Assistant"
						data-testid="panel"
						mobileBreakpoint={mobileBreakpoint}
					>
						<AppLayout.SidePanelHeader>
							<AppLayout.SidePanelTrigger label="Close the assistant" />
						</AppLayout.SidePanelHeader>
						<button type="button">send</button>
					</AppLayout.SidePanel>
				</AppLayout.Workspace>
			</AppLayout.SidePanelRoot>
		</TooltipProvider>
	);

	test("Escape inside a floating panel closes it and returns focus to the trigger outside", async () => {
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot defaultOpen>
					<AppLayout.SidePanelTrigger label="Toggle the assistant" />
					<AppLayout.SidePanel data-testid="panel" style={{ position: "absolute" }}>
						<button type="button">send</button>
					</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		screen.getByRole("button", { name: "send" }).focus();
		await user.keyboard("{Escape}");
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
		expect(screen.getByRole("button", { name: "Toggle the assistant" })).toHaveFocus();
	});

	test("Escape inside a panel in the lane leaves it open", async () => {
		const user = userEvent.setup();
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.SidePanel data-testid="panel">
					<button type="button">send</button>
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		screen.getByRole("button", { name: "send" }).focus();
		await user.keyboard("{Escape}");
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
	});

	test("Escape inside an open combobox in a floating panel closes the popup only", async () => {
		const user = userEvent.setup();
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.SidePanel data-testid="panel" style={{ position: "absolute" }}>
					<Combobox.Root>
						<Combobox.Input aria-label="Fruit" />
						<Combobox.Content>
							<Combobox.Item value="Apple" />
							<Combobox.Item value="Banana" />
						</Combobox.Content>
					</Combobox.Root>
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		await user.click(screen.getByRole("combobox", { name: "Fruit" }));
		await screen.findByRole("option", { name: "Apple" });
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("option", { name: "Apple" })).not.toBeInTheDocument();
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
		await user.keyboard("{Escape}");
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
	});

	test("a consumer onKeyDown that prevents the default keeps Escape from closing the panel", async () => {
		const user = userEvent.setup();
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.SidePanel
					data-testid="panel"
					style={{ position: "absolute" }}
					onKeyDown={(event) => {
						event.preventDefault();
					}}
				>
					<button type="button">send</button>
				</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		screen.getByRole("button", { name: "send" }).focus();
		await user.keyboard("{Escape}");
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
	});

	test("a covering panel open on mount makes the row's other children inert and leaves focus on the page", () => {
		mockMatchMedia({ [coverQuery]: true });
		render(coveringShell());
		expect(screen.getByTestId("sidebar")).toHaveAttribute("inert");
		expect(screen.getByTestId("card")).toHaveAttribute("inert");
		expect(screen.getByTestId("panel")).not.toHaveAttribute("inert");
		expect(document.body).toHaveFocus();
	});

	test("focus in a popup portaled out of a covering panel open on mount stays there", () => {
		mockMatchMedia({ [coverQuery]: true });
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.Workspace>
					<AppLayout.Content />
					<AppLayout.SidePanel aria-label="Assistant">
						<button type="button">send</button>
						{createPortal(<button type="button">popup</button>, document.body)}
					</AppLayout.SidePanel>
				</AppLayout.Workspace>
			</AppLayout.SidePanelRoot>,
		);
		const popup = screen.getByRole("button", { name: "popup" });
		act(() => {
			popup.focus();
		});
		expect(popup).toHaveFocus();
	});

	test("a panel open on mount that a resize covers moves focus in from the card", () => {
		const media = mockMatchMedia({ [coverQuery]: false });
		render(coveringShell());
		const trigger = screen.getByRole("button", { name: "Toggle the assistant" });
		trigger.focus();
		act(() => {
			media.setMatches(coverQuery, true);
		});
		expect(screen.getByTestId("card")).toHaveAttribute("inert");
		expect(screen.getByRole("button", { name: "Close the assistant" })).toHaveFocus();
	});

	/** Server-render the covering shell, focus one of its buttons, then hydrate it. */
	function hydrateWithFocusOn(name: string) {
		const container = document.createElement("div");
		document.body.append(container);
		container.innerHTML = renderToString(coveringShell());
		const button = Array.from(container.querySelectorAll("button")).find(
			(candidate) =>
				candidate.textContent === name || candidate.getAttribute("aria-label") === name,
		);
		button?.focus();
		render(coveringShell(), { container, hydrate: true });
		return button;
	}

	test("hydration at a phone width moves no focus into the panel", async () => {
		mockMatchMedia({ [coverQuery]: true });
		hydrateWithFocusOn("Toggle the assistant");
		await waitFor(() => {
			expect(screen.getByTestId("panel")).toHaveAttribute("data-hydrated");
		});
		expect(screen.getByTestId("card")).toHaveAttribute("inert");
		// Why not the toggle: a browser drops focus from an `inert` control.
		expect(screen.getByTestId("panel")).not.toContainElement(document.activeElement as HTMLElement);
	});

	test("focus inside a covering panel before hydration arms the trap", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		const send = hydrateWithFocusOn("send");
		expect(send).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("button", { name: "Close the assistant" })).toHaveFocus();
	});

	test("a controlled panel open on mount that a parent closes and reopens moves focus inside", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		function ControlledPanel() {
			const [open, setOpen] = useState(true);
			return (
				<AppLayout.SidePanelRoot open={open} onOpenChange={setOpen}>
					<button type="button" onClick={() => setOpen(!open)}>
						outside toggle
					</button>
					<AppLayout.Workspace>
						<AppLayout.Content />
						<AppLayout.SidePanel aria-label="Assistant">
							<button type="button">close</button>
						</AppLayout.SidePanel>
					</AppLayout.Workspace>
				</AppLayout.SidePanelRoot>
			);
		}
		render(<ControlledPanel />);
		const toggle = screen.getByRole("button", { name: "outside toggle" });
		await user.click(toggle);
		expect(toggle).toHaveFocus();
		await user.click(toggle);
		expect(screen.getByRole("button", { name: "close" })).toHaveFocus();
	});

	const stopFocus: FocusEventHandler = (event) => {
		event.stopPropagation();
	};
	test.each([
		["onFocus", { onFocus: stopFocus }],
		["onFocusCapture", { onFocusCapture: stopFocus }],
	] as const)("focus that a child's %s stops still arms the trap", async (_, handlers) => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.Workspace>
					<AppLayout.Content />
					<AppLayout.SidePanel aria-label="Assistant">
						<button type="button">close</button>
						<button type="button" {...handlers}>
							send
						</button>
					</AppLayout.SidePanel>
				</AppLayout.Workspace>
				<button type="button">after</button>
			</AppLayout.SidePanelRoot>,
		);
		act(() => {
			screen.getByRole("button", { name: "send" }).focus();
		});
		await user.tab();
		expect(screen.getByRole("button", { name: "close" })).toHaveFocus();
	});

	test("focus a parent moves in during the mount commit arms the trap", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		function FocusOnMount() {
			useLayoutEffect(() => {
				screen.getByRole("button", { name: "send" }).focus();
			}, []);
			return (
				<AppLayout.SidePanelRoot defaultOpen>
					<AppLayout.Workspace>
						<AppLayout.Content />
						<AppLayout.SidePanel aria-label="Assistant">
							<button type="button">close</button>
							<button type="button">send</button>
						</AppLayout.SidePanel>
					</AppLayout.Workspace>
					<button type="button">after</button>
				</AppLayout.SidePanelRoot>
			);
		}
		render(<FocusOnMount />);
		await user.tab();
		expect(screen.getByRole("button", { name: "close" })).toHaveFocus();
	});

	test("a forwarded undefined tabIndex keeps the waiting cover a tab stop", () => {
		mockMatchMedia({ [coverQuery]: true });
		render(
			<AppLayout.SidePanelRoot defaultOpen>
				<AppLayout.Workspace>
					<AppLayout.Content />
					<AppLayout.SidePanel aria-label="Assistant" data-testid="panel" tabIndex={undefined} />
				</AppLayout.Workspace>
			</AppLayout.SidePanelRoot>,
		);
		expect(screen.getByTestId("panel")).toHaveAttribute("tabindex", "0");
	});

	test("a covering panel that mounts when the reader opens it moves focus inside", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		function LazyPanel() {
			const [open, setOpen] = useState(false);
			return (
				<AppLayout.SidePanelRoot open={open} onOpenChange={setOpen}>
					<button type="button" onClick={() => setOpen(true)}>
						open
					</button>
					<AppLayout.Workspace>
						<AppLayout.Content data-testid="card" />
						{open && (
							<AppLayout.SidePanel aria-label="Assistant">
								<button type="button">close</button>
							</AppLayout.SidePanel>
						)}
					</AppLayout.Workspace>
				</AppLayout.SidePanelRoot>
			);
		}
		render(<LazyPanel />);
		await user.click(screen.getByRole("button", { name: "open" }));
		expect(screen.getByRole("button", { name: "close" })).toHaveFocus();
	});

	test("a covering panel the reader opens moves focus inside", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		render(
			<TooltipProvider>
				<AppLayout.SidePanelRoot>
					<AppLayout.Workspace>
						<AppLayout.Content data-testid="card">
							<AppLayout.SidePanelTrigger label="Toggle the assistant" />
						</AppLayout.Content>
						<AppLayout.SidePanel aria-label="Assistant">
							<AppLayout.SidePanelHeader>
								<AppLayout.SidePanelTrigger label="Close the assistant" />
							</AppLayout.SidePanelHeader>
						</AppLayout.SidePanel>
					</AppLayout.Workspace>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>,
		);
		await user.click(screen.getByRole("button", { name: "Toggle the assistant" }));
		expect(screen.getByTestId("card")).toHaveAttribute("inert");
		expect(screen.getByRole("button", { name: "Close the assistant" })).toHaveFocus();
	});

	test("a covering panel open on mount traps Tab once focus enters it", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		render(coveringShell());
		// Why focus by hand: happy-dom's tab order ignores `inert`; the browser test tabs in.
		act(() => {
			screen.getByRole("button", { name: "Close the assistant" }).focus();
		});
		await user.tab({ shift: true });
		expect(screen.getByRole("button", { name: "send" })).toHaveFocus();
	});

	test("Tab wraps inside a covering panel", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		render(coveringShell());
		screen.getByRole("button", { name: "send" }).focus();
		await user.tab();
		expect(screen.getByRole("button", { name: "Close the assistant" })).toHaveFocus();
		await user.tab({ shift: true });
		expect(screen.getByRole("button", { name: "send" })).toHaveFocus();
	});

	test("a panel that stops covering releases the row and the trap without a remount", async () => {
		const user = userEvent.setup();
		const media = mockMatchMedia({ [coverQuery]: true });
		render(coveringShell());
		const send = screen.getByRole("button", { name: "send" });
		act(() => {
			media.setMatches(coverQuery, false);
		});
		expect(screen.getByTestId("card")).not.toHaveAttribute("inert");
		// Why the same node: the aside stays mounted across the cover and the lane.
		expect(screen.getByRole("button", { name: "send" })).toBe(send);
		send.focus();
		await user.tab();
		expect(send).not.toHaveFocus();
	});

	test("a panel in the lane leaves the row alone and moves no focus", () => {
		mockMatchMedia({ [coverQuery]: false });
		render(coveringShell());
		expect(screen.getByTestId("card")).not.toHaveAttribute("inert");
		expect(document.body).toHaveFocus();
	});

	test("closing a covering panel from inside releases the trigger outside and focuses it", async () => {
		const user = userEvent.setup();
		mockMatchMedia({ [coverQuery]: true });
		render(coveringShell());
		await user.click(screen.getByRole("button", { name: "Close the assistant" }));
		const trigger = screen.getByRole("button", { name: "Toggle the assistant" });
		expect(screen.getByTestId("card")).not.toHaveAttribute("inert");
		expect(trigger).toHaveFocus();
	});

	test.each([
		["sm", "(width < 40rem)"],
		["md", "(width < 40rem)"],
		["lg", "(width < 48rem)"],
	] as const)("mobileBreakpoint %s covers below %s", (mobileBreakpoint, query) => {
		const media = mockMatchMedia({ [query]: true });
		render(coveringShell(mobileBreakpoint));
		expect(screen.getByTestId("card")).toHaveAttribute("inert");
		act(() => {
			media.setMatches(query, false);
		});
		expect(screen.getByTestId("card")).not.toHaveAttribute("inert");
	});
});

describe("useSidePanel", () => {
	test("throws when called outside AppLayout.SidePanelRoot", () => {
		function Standalone() {
			useSidePanel();
			return null;
		}
		// Why: silence React's error log for the expected throw.
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<Standalone />)).toThrow(
			"useSidePanel must be used within AppLayout.SidePanelRoot.",
		);
	});

	test("exposes toggle and setOpen that drive the panel", async () => {
		const user = userEvent.setup();
		function CustomControls() {
			const { open, setOpen, toggle } = useSidePanel();
			return (
				<>
					<button type="button" onClick={toggle}>
						{open ? "close it" : "open it"}
					</button>
					<button type="button" onClick={() => setOpen(false)}>
						dismiss
					</button>
				</>
			);
		}
		render(
			<AppLayout.SidePanelRoot>
				<CustomControls />
				<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
			</AppLayout.SidePanelRoot>,
		);
		await user.click(screen.getByRole("button", { name: "open it" }));
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
		await user.click(screen.getByRole("button", { name: "dismiss" }));
		expect(screen.getByTestId("panel")).not.toHaveAttribute("data-open");
	});

	/** The trigger and the panel under the `TooltipProvider` the trigger needs. */
	function Panel({ children, ...props }: ComponentProps<typeof AppLayout.SidePanelRoot>) {
		return (
			<TooltipProvider>
				<AppLayout.SidePanelRoot {...props}>
					{children}
					<AppLayout.SidePanelTrigger />
					<AppLayout.SidePanel data-testid="panel">conversation</AppLayout.SidePanel>
				</AppLayout.SidePanelRoot>
			</TooltipProvider>
		);
	}

	test("a controlled panel stays open when a consumer effect lists setOpen as a dependency", async () => {
		// Why an inline `onOpenChange`: the parent re-renders with a new callback
		// after every open. If `setOpen` changes identity with it, the effect
		// re-runs and closes the panel in the same flush.
		const user = userEvent.setup();
		function CloseOnNavigate() {
			const { setOpen } = useSidePanel();
			useEffect(() => {
				setOpen(false);
			}, [setOpen]);
			return null;
		}
		function Page() {
			const [open, setOpen] = useState(false);
			return (
				<Panel open={open} onOpenChange={(next) => setOpen(next)}>
					<CloseOnNavigate />
				</Panel>
			);
		}
		render(<Page />);
		await user.click(screen.getByRole("button", { name: "Toggle side panel" }));
		expect(screen.getByTestId("panel")).toHaveAttribute("data-open");
	});

	test("a parent rerender with a new inline onOpenChange keeps the context value's identity", () => {
		// A `useSidePanel()` consumer skips a parent render only while the context
		// value keeps its identity. The test catches a dropped `useMemo` around that value.
		const values: AppLayoutSidePanelState[] = [];
		function Probe() {
			values.push(useSidePanel());
			return null;
		}
		const { rerender } = render(
			<AppLayout.SidePanelRoot onOpenChange={vi.fn<(open: boolean) => void>()}>
				<Probe />
			</AppLayout.SidePanelRoot>,
		);
		rerender(
			<AppLayout.SidePanelRoot onOpenChange={vi.fn<(open: boolean) => void>()}>
				<Probe />
			</AppLayout.SidePanelRoot>,
		);
		expect(values).toHaveLength(2);
		expect(values[1]).toBe(values[0]);
	});

	test("a rerender swaps in the latest onOpenChange before the next toggle", async () => {
		// The test catches a ref that holds the first render's callback forever.
		const user = userEvent.setup();
		const first = vi.fn<(open: boolean) => void>();
		const latest = vi.fn<(open: boolean) => void>();
		const { rerender } = render(<Panel onOpenChange={first} />);
		rerender(<Panel onOpenChange={latest} />);
		await user.click(screen.getByRole("button", { name: "Toggle side panel" }));
		expect(first).toHaveBeenCalledTimes(0);
		expect(latest).toHaveBeenCalledExactlyOnceWith(true);
	});

	test("a consumer effect in the rerender's own commit sees the latest onOpenChange", () => {
		// A consumer's `useEffect` runs before the root's in the same commit, so a
		// passive write of the callback ref hands it the previous render's callback.
		function Opener({ when }: { when: boolean }) {
			const { setOpen } = useSidePanel();
			useEffect(() => {
				if (when) {
					setOpen(true);
				}
			}, [when, setOpen]);
			return null;
		}
		const first = vi.fn<(open: boolean) => void>();
		const latest = vi.fn<(open: boolean) => void>();
		const { rerender } = render(
			<AppLayout.SidePanelRoot onOpenChange={first}>
				<Opener when={false} />
			</AppLayout.SidePanelRoot>,
		);
		rerender(
			<AppLayout.SidePanelRoot onOpenChange={latest}>
				<Opener when />
			</AppLayout.SidePanelRoot>,
		);
		expect(first).toHaveBeenCalledTimes(0);
		expect(latest).toHaveBeenCalledExactlyOnceWith(true);
	});
});

describe.each([
	// Why both slots: each part renders the matching `Panel` part, and the
	// `app-layout-side-panel-*` slot stays for the selectors that read it.
	["SidePanelHeader", AppLayout.SidePanelHeader, "app-layout-side-panel-header panel-header"],
	["SidePanelBody", AppLayout.SidePanelBody, "app-layout-side-panel-body panel-body"],
	["SidePanelFooter", AppLayout.SidePanelFooter, "app-layout-side-panel-footer panel-footer"],
] as const)("AppLayout.%s", (_name, Part, slot) => {
	test(`renders a div stamped data-slot ${slot} with its children and no landmark`, () => {
		render(<Part data-testid="part">conversation</Part>);
		const element = screen.getByTestId("part");
		expect(element.tagName).toBe("DIV");
		expect(element).toHaveAttribute("data-slot", slot);
		expect(element).toHaveTextContent("conversation");
		// Why: the page's body owns `main`, and a second landmark in the panel
		// would read as a second page.
		expect(screen.queryByRole("main")).not.toBeInTheDocument();
	});

	test("forwards className, a ref, and arbitrary data-* to the rendered root", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Part className="consumer-part" data-flavor="assistant" data-testid="part" ref={ref}>
				conversation
			</Part>,
		);
		const element = screen.getByTestId("part");
		expect(element.className).toContain("consumer-part");
		expect(element).toHaveAttribute("data-flavor", "assistant");
		expect(ref.current).toBe(element);
	});

	test("joins an ancestor's data-slot ahead of its own", () => {
		render(
			<Part data-slot="app-shell" data-testid="part">
				conversation
			</Part>,
		);
		expect(screen.getByTestId("part")).toHaveAttribute("data-slot", `app-shell ${slot}`);
	});

	test("asChild renders the child, merging classes, data attributes, and the ref", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Part asChild className="consumer-part" data-flavor="assistant" ref={ref}>
				<section data-testid="part">conversation</section>
			</Part>,
		);
		const element = screen.getByTestId("part");
		expect(element.tagName).toBe("SECTION");
		expect(element).toHaveAttribute("data-slot", slot);
		expect(element.className).toContain("consumer-part");
		expect(element).toHaveAttribute("data-flavor", "assistant");
		expect(ref.current).toBe(element);
	});
});
