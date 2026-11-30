import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import * as Sidebar from "./sidebar-parts.js";

/**
 * `Sidebar.Root` closes the mobile sheet on a navigation, in a real browser.
 * happy-dom has no Navigation API, and only a real `history` fires the events
 * the sheet listens to. Each test navigates the test frame in place and puts
 * its URL back after.
 */
const startUrl = window.location.href;
// Why the descriptor: Chromium defines `navigation` on the window itself, so a
// delete would remove it for the tests after.
const navigationDescriptor = Object.getOwnPropertyDescriptor(window, "navigation");
const onOpenMobileChange = vi.fn<(open: boolean) => void>();

/** Renders an open sheet, and resolves once it shows: `isMobile` corrects after the first render. */
async function renderOpenSheet(props: { closeMobileOnNavigate?: boolean } = {}) {
	render(
		<Sidebar.Root openMobile onOpenMobileChange={onOpenMobileChange} {...props}>
			<Sidebar.Nav>content</Sidebar.Nav>
		</Sidebar.Root>,
	);
	await vi.waitFor(() => {
		expect(document.querySelector("dialog[open]")).not.toBeNull();
	});
	// Why a frame: the listener attaches in a passive effect, after the dialog opens.
	await new Promise<void>((resolve) => {
		requestAnimationFrame(() => {
			setTimeout(resolve);
		});
	});
}

/** Resolves on the next `popstate`, which `history.back()` fires later. */
function back(): Promise<void> {
	return new Promise((resolve) => {
		window.addEventListener("popstate", () => resolve(), { once: true });
		history.back();
	});
}

beforeEach(async () => {
	// Why the viewport: above the mobile breakpoint the sidebar is no sheet.
	await page.viewport(600, 800);
	onOpenMobileChange.mockClear();
});

afterEach(() => {
	history.replaceState(null, "", startUrl);
	if (navigationDescriptor == null) {
		Reflect.deleteProperty(window, "navigation");
	} else {
		Object.defineProperty(window, "navigation", navigationDescriptor);
	}
});

describe.each([
	["with the Navigation API", false],
	["without the Navigation API", true],
])("%s", (_, hideNavigation) => {
	beforeEach(() => {
		if (hideNavigation) {
			Object.defineProperty(window, "navigation", { configurable: true, value: undefined });
		}
	});

	test("Back to another page closes the sheet", async () => {
		history.pushState(null, "", "?page=one");
		await renderOpenSheet();
		await back();
		expect(onOpenMobileChange).toHaveBeenCalledWith(false);
	});

	test("Back across a hash jump keeps the sheet open", async () => {
		history.pushState(null, "", "#section");
		await renderOpenSheet();
		await back();
		expect(onOpenMobileChange).not.toHaveBeenCalled();
	});
});

describe.runIf("navigation" in window)("with the Navigation API", () => {
	test("a push closes the sheet", async () => {
		await renderOpenSheet();
		history.pushState(null, "", "?page=two");
		expect(onOpenMobileChange).toHaveBeenCalledWith(false);
	});

	test("a replace that changes the search params closes the sheet", async () => {
		await renderOpenSheet();
		history.replaceState(null, "", "?filter=active");
		expect(onOpenMobileChange).toHaveBeenCalledWith(false);
	});

	test("a hash jump keeps the sheet open", async () => {
		await renderOpenSheet();
		window.location.hash = "section";
		expect(onOpenMobileChange).not.toHaveBeenCalled();
	});

	test("a router push that changes only the hash keeps the sheet open", async () => {
		await renderOpenSheet();
		history.pushState(null, "", "#filters");
		expect(onOpenMobileChange).not.toHaveBeenCalled();
	});

	test("a download keeps the sheet open", async () => {
		await renderOpenSheet();
		const link = document.createElement("a");
		link.href = "data:text/plain,hello";
		link.download = "hello.txt";
		document.body.append(link);
		link.click();
		link.remove();
		expect(onOpenMobileChange).not.toHaveBeenCalled();
	});

	test("closeMobileOnNavigate={false} keeps the sheet open on a push", async () => {
		await renderOpenSheet({ closeMobileOnNavigate: false });
		history.pushState(null, "", "?page=three");
		expect(onOpenMobileChange).not.toHaveBeenCalled();
	});
});
