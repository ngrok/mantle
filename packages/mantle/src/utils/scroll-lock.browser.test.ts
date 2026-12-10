import { afterEach, describe, expect, test } from "vitest";
import { lockPageScroll } from "./scroll-lock.js";

const root = document.documentElement;
const width = () => root.style.getPropertyValue("--mantle-scrollbar-width");

afterEach(() => {
	lockPageScroll({ owner: document.body, lock: false });
	root.style.removeProperty("--mantle-scrollbar-width");
});

describe("lockPageScroll", () => {
	// Why: the property inherits, so each write restyles the whole page. A phone has no scrollbar to measure.
	test("a page with no scrollbar locks with no write to the scrollbar width", () => {
		const owner = document.body;
		lockPageScroll({ owner, lock: true });
		expect(root).toHaveAttribute("data-mantle-scroll-lock");
		expect(width()).toBe("");
	});

	test("a lock writes a scrollbar width that changed", () => {
		root.style.setProperty("--mantle-scrollbar-width", "15px");
		const owner = document.body;
		lockPageScroll({ owner, lock: true });
		expect(width()).toBe("0px");
	});
});
