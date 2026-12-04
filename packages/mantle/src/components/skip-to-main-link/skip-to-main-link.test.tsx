import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Anchor } from "../anchor/anchor.js";
import { SkipToMainLink } from "./skip-to-main-link.js";

// Why: the props the server render hands `Anchor` are the one observable trace of
// a link that lets a server-first framework, such as ebi, skip the React start.
vi.mock("../anchor/anchor.js", { spy: true });

describe("SkipToMainLink", () => {
	afterEach(() => {
		window.history.replaceState(null, "", "/");
	});

	test("passes no click handler in the server render, so it does not make the page start React", () => {
		renderToString(<SkipToMainLink />);
		expect(vi.mocked(Anchor)).toHaveBeenCalledTimes(1);
		expect(vi.mocked(Anchor).mock.lastCall?.[0].onClick).toBeUndefined();
	});

	test("still reaches the target when a consumer `onClick` cancels the click before hydration", () => {
		const handleClick = vi.fn<(event: { preventDefault: () => void }) => void>((event) => {
			event.preventDefault();
		});
		const page = (
			<>
				<SkipToMainLink onClick={handleClick} />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(page);
		// Why the server render: hydration first renders the same props, so this is the handler
		// a click meets before `useIsHydrated` flips.
		expect(vi.mocked(Anchor).mock.lastCall?.[0].onClick).not.toBe(handleClick);
		render(page, { container: document.body.appendChild(container), hydrate: true });

		fireEvent.click(screen.getByRole("link", { name: "Skip to main content" }));

		expect(handleClick).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("main")).toHaveFocus();
		expect(window.location.hash).toBe("#main");
	});

	test("takes over the click once hydrated, so the hash update adds no history entry", () => {
		const page = (
			<>
				<SkipToMainLink />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(page);
		render(page, { container: document.body.appendChild(container), hydrate: true });
		const click = new MouseEvent("click", { bubbles: true, cancelable: true });

		fireEvent(screen.getByRole("link", { name: "Skip to main content" }), click);

		expect(click.defaultPrevented).toBe(true);
		expect(screen.getByRole("main")).toHaveFocus();
	});

	test("renders an anchor with `href` derived from the default `targetId`", () => {
		render(<SkipToMainLink />);
		const link = screen.getByRole("link", { name: "Skip to main content" });
		expect(link).toHaveAttribute("href", "#main");
	});

	test("joins the ancestor `data-slot` chain ahead of its own slot on the anchor", () => {
		render(<SkipToMainLink data-slot="outer" />);
		expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
			"data-slot",
			"outer skip-to-main-link anchor",
		);
	});

	test("renders an anchor with `href` derived from a custom `targetId`", () => {
		render(<SkipToMainLink targetId="content" />);
		const link = screen.getByRole("link", { name: "Skip to main content" });
		expect(link).toHaveAttribute("href", "#content");
	});

	test("cancels the click so the browser neither scrolls nor adds a history entry", () => {
		// The anchor keeps `href="#main"` for copy-link and no-JS semantics, so only
		// `preventDefault()` stops the browser's own hash navigation. A spy on
		// `pushState` cannot observe that default, so assert the cancellation itself.
		render(
			<>
				<SkipToMainLink />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>,
		);
		const link = screen.getByRole("link", { name: "Skip to main content" });
		const click = new MouseEvent("click", { bubbles: true, cancelable: true });

		fireEvent(link, click);

		expect(click.defaultPrevented).toBe(true);
	});

	test("on click, focuses the target element and lets the browser scroll it into view", async () => {
		const user = userEvent.setup();
		render(
			<>
				<SkipToMainLink />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>,
		);
		const main = screen.getByRole("main");
		const focusSpy = vi.spyOn(main, "focus");

		await user.click(screen.getByRole("link", { name: "Skip to main content" }));

		// Why no options: `preventScroll` would leave an off-screen target focused
		// but out of view.
		expect(focusSpy).toHaveBeenCalledTimes(1);
		expect(focusSpy).toHaveBeenCalledWith();
		expect(main).toHaveFocus();
	});

	test("on click, focuses the element matching a custom `targetId`", async () => {
		const user = userEvent.setup();
		render(
			<>
				<SkipToMainLink targetId="content" />
				{/* a decoy with the default id: the lookup must follow targetId,
				    not the hard-coded "main" */}
				<div id="main" tabIndex={-1} data-testid="decoy" />
				<main id="content" tabIndex={-1}>
					main content
				</main>
			</>,
		);

		await user.click(screen.getByRole("link", { name: "Skip to main content" }));

		expect(screen.getByRole("main")).toHaveFocus();
		expect(screen.getByTestId("decoy")).not.toHaveFocus();
		expect(window.location.hash).toBe("#content");
	});

	test("on click, still updates the hash when no element matches `targetId`", async () => {
		const user = userEvent.setup();
		render(<SkipToMainLink targetId="not-in-the-document" />);
		const link = screen.getByRole("link", { name: "Skip to main content" });

		await user.click(link);

		// the optional-chained lookup must not throw, and the hash update runs
		// before it, so a broken landmark id still leaves a shareable URL
		expect(window.location.hash).toBe("#not-in-the-document");
		expect(link).toHaveFocus();
	});

	test("on click, updates the URL hash via history.replaceState (no new history entry)", async () => {
		const user = userEvent.setup();
		const replaceStateSpy = vi.spyOn(window.history, "replaceState");
		const pushStateSpy = vi.spyOn(window.history, "pushState");

		render(
			<>
				<SkipToMainLink />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>,
		);

		await user.click(screen.getByRole("link", { name: "Skip to main content" }));

		expect(replaceStateSpy).toHaveBeenCalledTimes(1);
		expect(replaceStateSpy).toHaveBeenLastCalledWith(null, "", "#main");
		expect(pushStateSpy).not.toHaveBeenCalled();
		expect(window.location.hash).toBe("#main");
	});

	test("calls the consumer `onClick` after the hash update and the focus move", async () => {
		const user = userEvent.setup();
		let hashAtCall = "";
		let focusedAtCall: Element | null = null;
		const handleClick = vi.fn<() => void>(() => {
			hashAtCall = window.location.hash;
			focusedAtCall = document.activeElement;
		});
		render(
			<>
				<SkipToMainLink onClick={handleClick} />
				<main id="main" tabIndex={-1}>
					main content
				</main>
			</>,
		);

		await user.click(screen.getByRole("link", { name: "Skip to main content" }));

		expect(handleClick).toHaveBeenCalledTimes(1);
		expect(hashAtCall).toBe("#main");
		expect(focusedAtCall).toBe(screen.getByRole("main"));
	});
});
