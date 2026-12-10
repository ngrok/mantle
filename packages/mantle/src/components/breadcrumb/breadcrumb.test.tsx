import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef, Fragment } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import * as Sidebar from "../sidebar/sidebar-parts.js";
import { Slot } from "../slot/index.js";
import * as Breadcrumb from "./breadcrumb-parts.js";

const Trail = ({ crumbs }: { crumbs: ReadonlyArray<string> }) => (
	<Breadcrumb.Root>
		<Breadcrumb.List>
			{crumbs.map((crumb, index) => (
				<Fragment key={crumb}>
					{index > 0 && <Breadcrumb.Separator />}
					<Breadcrumb.Item>
						{index === crumbs.length - 1 ? (
							<Breadcrumb.Page>{crumb}</Breadcrumb.Page>
						) : (
							<Breadcrumb.Link href={`/${crumb}`}>{crumb}</Breadcrumb.Link>
						)}
					</Breadcrumb.Item>
				</Fragment>
			))}
		</Breadcrumb.List>
	</Breadcrumb.Root>
);

describe("Breadcrumb", () => {
	test("Root renders a nav landmark labeled Breadcrumb by default", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
		expect(nav).toHaveAttribute("data-slot", "breadcrumb");
	});

	test("Root's default aria-label is overridable by the consumer", () => {
		render(
			<Breadcrumb.Root aria-label="Miettes de pain">
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Accueil</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByRole("navigation", { name: "Miettes de pain" })).toBeInTheDocument();
		expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).not.toBeInTheDocument();
	});

	test("Root renders as child element when asChild is true and keeps data-slot", () => {
		render(
			<Breadcrumb.Root asChild>
				<div data-testid="root">crumbs</div>
			</Breadcrumb.Root>,
		);
		const root = screen.getByTestId("root");
		expect(root.tagName).toBe("DIV");
		expect(root).toHaveAttribute("data-slot", "breadcrumb");
		expect(root).toHaveAttribute("aria-label", "Breadcrumb");
	});

	// tailwind-merge override contract: min-w-0 is what lets the landmark shrink
	// inside a flex row, so a consumer's className must compose with it rather
	// than replace it, and a conflicting min-w-* must win outright.
	test("Root keeps its min-width default beside a consumer className", () => {
		render(
			<Breadcrumb.Root className="custom-class" data-testid="root">
				crumbs
			</Breadcrumb.Root>,
		);
		expect(screen.getByTestId("root").className).toBe("min-w-0 custom-class");
	});

	test("Root's min-width default loses to a consumer min-w-* utility", () => {
		render(
			<Breadcrumb.Root className="min-w-full" data-testid="root">
				crumbs
			</Breadcrumb.Root>,
		);
		expect(screen.getByTestId("root").className).toBe("min-w-full");
	});

	test("Root forwards a ref to the nav element", () => {
		const ref = createRef<HTMLElement>();
		render(<Breadcrumb.Root ref={ref}>crumbs</Breadcrumb.Root>);
		expect(ref.current).toBe(screen.getByRole("navigation"));
	});

	test("asChild composition accumulates the data-slot chain in DOM order", () => {
		render(
			<Breadcrumb.Item asChild>
				<Breadcrumb.Page data-testid="crumb">Current</Breadcrumb.Page>
			</Breadcrumb.Item>,
		);
		expect(screen.getByTestId("crumb")).toHaveAttribute(
			"data-slot",
			"breadcrumb-item breadcrumb-page",
		);
	});

	test("List renders an ordered list", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const list = screen.getByRole("list");
		// Why tagName: the JSDoc promises an ordered list, and the list role cannot tell an <ol> from a <ul>.
		expect(list.tagName).toBe("OL");
		expect(list).toHaveAttribute("data-slot", "breadcrumb-list");
	});

	// tailwind-merge override contract: a consumer's gap replaces the default one
	// instead of landing beside it.
	test("List's gap default loses to a consumer gap utility", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List className="gap-3">
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const list = screen.getByRole("list");
		expect(list.className).toContain("gap-3");
		expect(list.className).not.toContain("gap-1.5");
	});

	// tailwind-merge override contract: a consumer's gap replaces Item's default one
	// instead of landing beside it.
	test("Item's gap default loses to a consumer gap utility", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item className="gap-4">
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const item = screen.getByRole("listitem");
		expect(item.className).toContain("gap-4");
		expect(item.className).not.toContain("gap-1.5");
	});

	// Cross-file spelling pin: `scroll-fade-x` is the @utility declared in
	// packages/mantle/src/mantle.css that masks the scrolled edges, so renaming
	// the class here without renaming it there silently drops the fade.
	test("List carries the scroll-fade-x edge mask", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByRole("list").className).toContain("scroll-fade-x");
	});

	test("Item renders a listitem and merges custom className", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item className="pl-2">
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const item = screen.getByRole("listitem");
		expect(item).toHaveAttribute("data-slot", "breadcrumb-item");
		// The tailwind-merge contract: the consumer's class survives the merge.
		expect(item).toHaveClass("pl-2");
	});

	test("Link renders an anchor with its href", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const link = screen.getByRole("link", { name: "Endpoints" });
		expect(link).toHaveAttribute("href", "/endpoints");
		expect(link).toHaveAttribute("data-slot", "breadcrumb-link");
	});

	test("Link renders as child element when asChild is true, merging className and keeping data-slot", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link asChild className="font-medium">
							<a href="/endpoints" className="router-link">
								Endpoints
							</a>
						</Breadcrumb.Link>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const link = screen.getByRole("link", { name: "Endpoints" });
		expect(link).toHaveAttribute("href", "/endpoints");
		expect(link).toHaveAttribute("data-slot", "breadcrumb-link");
		// The tailwind-merge contract: the part's className and the child's own class both survive the merge.
		expect(link.className).toContain("font-medium");
		expect(link.className).toContain("router-link");
	});

	test("Label renders a non-link crumb: no anchor, no aria-current", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Label>Settings</Breadcrumb.Label>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Page>General</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const label = screen.getByText("Settings");
		// Why tagName: the JSDoc promises a <span>, and no role names a non-link crumb.
		expect(label.tagName).toBe("SPAN");
		expect(label).toHaveAttribute("data-slot", "breadcrumb-label");
		expect(label).not.toHaveAttribute("aria-current");
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
		// The prefix names a level, so it counts as a crumb, unlike a separator.
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByText("General")).toHaveAttribute("aria-current", "page");
	});

	test("Label renders as child element when asChild is true, merging className, data attributes, and ref", () => {
		const ref = createRef<HTMLElement>();
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Label asChild className="font-medium" ref={ref}>
							<span className="section-prefix" data-testid="label">
								Settings
							</span>
						</Breadcrumb.Label>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const label = screen.getByTestId("label");
		expect(label).toHaveAttribute("data-slot", "breadcrumb-label");
		// The tailwind-merge contract: the part's className and the child's own class both survive the merge.
		expect(label.className).toContain("font-medium");
		expect(label.className).toContain("section-prefix");
		expect(ref.current).toBe(label);
	});

	test("Page renders a span with aria-current=page and is not a link", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Page>Current</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const page = screen.getByText("Current");
		// Why tagName: the JSDoc promises a <span>, and no role names the current page.
		expect(page.tagName).toBe("SPAN");
		expect(page).toHaveAttribute("aria-current", "page");
		expect(page).toHaveAttribute("data-slot", "breadcrumb-page");
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	test("Page always emits aria-current=page: a consumer-supplied value cannot override it", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Page aria-current="false">Current</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByText("Current")).toHaveAttribute("aria-current", "page");
	});

	test("Page enforces aria-current=page even when an asChild child supplies its own value", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Page asChild>
							<span aria-current="false">Current</span>
						</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByText("Current")).toHaveAttribute("aria-current", "page");
	});

	// Fails if the override lands on a `Slot` child: its own child wins the merge.
	test("Page and Separator enforce their ARIA through a Slot child", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Separator asChild>
						<Slot>
							<li role="note" aria-hidden={false}>
								/
							</li>
						</Slot>
					</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page asChild>
							<Slot>
								<a href="/here" aria-current="false">
									Here
								</a>
							</Slot>
						</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByText("Here")).toHaveAttribute("aria-current", "page");
		expect(screen.getByText("/")).toHaveAttribute("role", "presentation");
		expect(screen.getByText("/")).toHaveAttribute("aria-hidden", "true");
	});

	test("Separator stays presentational even when an asChild child supplies its own role/aria-hidden", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator asChild>
						<li data-testid="separator" role="group" aria-hidden="false">
							/
						</li>
					</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page>Current</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const separator = screen.getByTestId("separator");
		expect(separator).toHaveAttribute("role", "presentation");
		expect(separator).toHaveAttribute("aria-hidden", "true");
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});

	// Why a keyed fragment: Flight sends a keyed server child that way, and a lazy
	// child resolves through the same path.
	test("Page and Separator enforce their ARIA on an asChild child that Flight sends in a keyed fragment", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Separator asChild>
						<Fragment key="separator">
							<li data-testid="separator" role="group" aria-hidden="false">
								/
							</li>
						</Fragment>
					</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page asChild>
							<Fragment key="page">
								<span aria-current="false">Current</span>
							</Fragment>
						</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const separator = screen.getByTestId("separator");
		expect(separator).toHaveAttribute("role", "presentation");
		expect(separator).toHaveAttribute("aria-hidden", "true");
		expect(screen.getByText("Current")).toHaveAttribute("aria-current", "page");
	});

	// Why under another asChild part: Sidebar.ItemButton hands Page and Separator a
	// wrapper around the keyed host, and a plain clone would set the ARIA on the wrapper.
	test("Page and Separator enforce their ARIA on a keyed host under another asChild part", () => {
		render(
			<Sidebar.Root>
				<Sidebar.Nav>
					<Sidebar.ItemButton asChild>
						<Breadcrumb.Page asChild>
							<Fragment key="page">
								<a href="/current" aria-current="false">
									Current
								</a>
							</Fragment>
						</Breadcrumb.Page>
					</Sidebar.ItemButton>
					<Sidebar.ItemButton asChild>
						<Breadcrumb.Separator asChild>
							<Fragment key="separator">
								<span data-testid="separator" role="group" aria-hidden="false">
									/
								</span>
							</Fragment>
						</Breadcrumb.Separator>
					</Sidebar.ItemButton>
				</Sidebar.Nav>
			</Sidebar.Root>,
		);
		expect(screen.getByText("Current").closest("a")).toHaveAttribute("aria-current", "page");
		const separator = screen.getByTestId("separator");
		expect(separator).toHaveAttribute("role", "presentation");
		expect(separator).toHaveAttribute("aria-hidden", "true");
	});

	// Why: without asChild, a keyed fragment must keep its own key, so a key change
	// inside it still remounts the child.
	test("without asChild, Page and Separator remount a child whose key changes inside a fragment", () => {
		const crumbs = (id: string) => (
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Separator>
						<Fragment key="separator">
							<input key={id} aria-label="separator" defaultValue={id} />
						</Fragment>
					</Breadcrumb.Separator>
					<Breadcrumb.Item>
						<Breadcrumb.Page>
							<Fragment key="page">
								<input key={id} aria-label="page" defaultValue={id} />
							</Fragment>
						</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>
		);
		const { rerender } = render(crumbs("A"));
		rerender(crumbs("B"));
		expect(screen.getByLabelText("separator")).toHaveValue("B");
		expect(screen.getByLabelText("page")).toHaveValue("B");
	});

	test("Separator always stays presentational: consumer role/aria-hidden cannot override it", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator data-testid="separator" role="listitem" aria-hidden="false" />
					<Breadcrumb.Item>
						<Breadcrumb.Page>Current</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const separator = screen.getByTestId("separator");
		expect(separator).toHaveAttribute("role", "presentation");
		expect(separator).toHaveAttribute("aria-hidden", "true");
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});

	test("Separator renders an aria-hidden li with a default caret icon", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator data-testid="separator" />
					<Breadcrumb.Item>
						<Breadcrumb.Page>Current</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const separator = screen.getByTestId("separator");
		// Why tagName: an <ol> accepts only <li> children, and a presentational separator has no role to query.
		expect(separator.tagName).toBe("LI");
		expect(separator).toHaveAttribute("aria-hidden", "true");
		expect(separator).toHaveAttribute("role", "presentation");
		expect(separator).toHaveAttribute("data-slot", "breadcrumb-separator");
		expect(separator.querySelectorAll("svg")).toHaveLength(1);
	});

	test("Separator forwards a consumer className", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Separator className="mx-2" data-testid="separator" />
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		// The tailwind-merge contract: the consumer's class survives the merge.
		expect(screen.getByTestId("separator")).toHaveClass("mx-2");
	});

	test("Separator custom children replace the default caret", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Separator data-testid="separator">
						<span>/</span>
					</Breadcrumb.Separator>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const separator = screen.getByTestId("separator");
		expect(separator).toHaveTextContent("/");
		expect(separator.querySelectorAll("svg")).toHaveLength(0);
	});

	test("Skeleton renders one crumb-shaped placeholder with a status announcement", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/apps">Apps</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Skeleton data-testid="skeleton" />
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const skeleton = screen.getByTestId("skeleton");
		// Why tagName: an <ol> accepts only <li> children, and the placeholder has no role of its own.
		expect(skeleton.tagName).toBe("LI");
		// The part composes the Skeleton block onto its own <li>, so the chain
		// carries both stamps in DOM order.
		expect(skeleton).toHaveAttribute("data-slot", "skeleton breadcrumb-skeleton");
		// The placeholder is one crumb until the real one replaces it.
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByRole("status")).toHaveTextContent("Loading breadcrumbs…");
	});

	test("Skeleton's announcement label is overridable for localization", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Skeleton label="Chargement du fil d'Ariane…" />
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(screen.getByRole("status")).toHaveTextContent("Chargement du fil d'Ariane…");
		expect(screen.queryByText("Loading breadcrumbs…")).not.toBeInTheDocument();
	});

	test("Skeleton forwards its ref to the li", () => {
		const ref = createRef<HTMLLIElement>();
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Skeleton ref={ref} data-testid="skeleton" />
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		expect(ref.current).toBe(screen.getByTestId("skeleton"));
	});

	// tailwind-merge override contract: a consumer's width must beat the default w-24.
	test("Skeleton's default width loses to a consumer width utility", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Skeleton className="w-40" data-testid="skeleton" />
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const skeleton = screen.getByTestId("skeleton");
		expect(skeleton.className).toContain("w-40");
		expect(skeleton.className).not.toContain("w-24");
	});

	test("full composition nests navigation > list > items in order", () => {
		render(
			<Breadcrumb.Root>
				<Breadcrumb.List>
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
					</Breadcrumb.Item>
					<Breadcrumb.Separator />
					<Breadcrumb.Item>
						<Breadcrumb.Page>ep_2h8</Breadcrumb.Page>
					</Breadcrumb.Item>
				</Breadcrumb.List>
			</Breadcrumb.Root>,
		);
		const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
		const list = screen.getByRole("list");
		expect(nav).toContainElement(list);
		const items = screen.getAllByRole("listitem");
		for (const item of items) {
			expect(list).toContainElement(item);
		}
		expect(items[0]).toHaveTextContent("Home");
		expect(items[1]).toHaveTextContent("Endpoints");
		expect(items[2]).toHaveTextContent("ep_2h8");
		expect(screen.getAllByRole("link")).toHaveLength(2);
		expect(screen.getByText("ep_2h8")).toHaveAttribute("aria-current", "page");
	});

	describe("List scroll position", () => {
		// happy-dom reports every layout metric as 0, so the trail's geometry comes
		// from prototype stubs. `scrollLeft` there is a plain property, which records
		// whatever offset the component assigns. The end of a trail is its scroll
		// width less the width of the row it has to fit into.
		const stubTrail = ({
			scrollWidth,
			clientWidth,
		}: {
			scrollWidth: number;
			clientWidth: number;
		}) => ({
			scrollWidth: vi
				.spyOn(HTMLElement.prototype, "scrollWidth", "get")
				.mockReturnValue(scrollWidth),
			clientWidth: vi
				.spyOn(HTMLElement.prototype, "clientWidth", "get")
				.mockReturnValue(clientWidth),
		});

		test("the trail starts at its end, so the current page is in view", () => {
			stubTrail({ scrollWidth: 400, clientWidth: 100 });
			render(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);
			expect(screen.getByRole("list").scrollLeft).toBe(300);
		});

		test("a navigation that swaps the crumbs re-pins the trail to its new end", () => {
			const { scrollWidth } = stubTrail({ scrollWidth: 400, clientWidth: 100 });
			const { rerender } = render(<Trail crumbs={["Home", "Endpoints"]} />);
			const list = screen.getByRole("list");
			expect(list.scrollLeft).toBe(300);

			scrollWidth.mockReturnValue(700);
			rerender(<Trail crumbs={["Home", "Endpoints", "Cloud Endpoints", "ep_2h8"]} />);
			expect(list.scrollLeft).toBe(600);
		});

		test("a re-render that leaves the trail unchanged keeps the reader's scroll position", () => {
			stubTrail({ scrollWidth: 400, clientWidth: 100 });
			const { rerender } = render(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);
			const list = screen.getByRole("list");

			// The reader scrolls back to the root of the hierarchy.
			list.scrollLeft = 0;
			rerender(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);
			expect(list.scrollLeft).toBe(0);
		});

		test("a crumb under focus keeps its place when the trail changes around it", async () => {
			const user = userEvent.setup();
			const { scrollWidth } = stubTrail({ scrollWidth: 400, clientWidth: 100 });
			const { rerender } = render(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);
			const list = screen.getByRole("list");

			await user.tab();
			// The reader is reading the crumb they tabbed to, wherever it sits.
			list.scrollLeft = 40;

			scrollWidth.mockReturnValue(700);
			rerender(<Trail crumbs={["Home", "Endpoints", "Cloud Endpoints", "ep_2h8"]} />);

			expect(screen.getByRole("link", { name: "Home" })).toHaveFocus();
			expect(list.scrollLeft).toBe(40);
		});
	});

	test("the server render carries the whole trail, scroll container and all", () => {
		const html = renderToString(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);

		// The scroll pin runs in an effect, so nothing about it may hold the trail
		// back to the client: the first paint has to be the finished trail, not an
		// empty row that fills in after hydration.
		expect(html).toContain('data-slot="breadcrumb-list"');
		expect(html).toContain("Endpoints");
		expect(html).toContain('aria-current="page"');
		expect(html).toContain("ep_2h8");
	});

	test("focus reaching a crumb scrolls nothing itself", async () => {
		const user = userEvent.setup();
		const scrollIntoView = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
		render(<Trail crumbs={["Home", "Endpoints", "ep_2h8"]} />);

		await user.tab();

		// Bringing a tabbed-to crumb into view is the browser's own job, driven by
		// the list's scroll padding. Doing it here as well would fire between a
		// press and its release and slide the crumb out from under the pointer,
		// so the click would land on whatever replaced it.
		expect(screen.getByRole("link", { name: "Home" })).toHaveFocus();
		expect(scrollIntoView).not.toHaveBeenCalled();
	});
});
