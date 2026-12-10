import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { lockPageScroll } from "./scroll-lock.js";

const root = document.documentElement;
const width = () => root.style.getPropertyValue("--mantle-scrollbar-width");
// Why a child: a consumer reads the variable in a part of the page, where it inherits.
const read = () => getComputedStyle(document.body).getPropertyValue("--mantle-scrollbar-width");
const styleElement = document.createElement("style");

beforeAll(async () => {
	styleElement.textContent = await commands.tailwindCss("./scroll-lock.browser.test.ts", {
		mantleCss: true,
	});
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

afterEach(() => {
	lockPageScroll({ owner: document.body, lock: false });
	root.style.removeProperty("--mantle-scrollbar-width");
});

describe("lockPageScroll", () => {
	// Why: the property inherits, so each write restyles the whole page. A phone has no scrollbar to measure.
	test("a page with no scrollbar locks with no write, and reads a width of 0px", () => {
		expect(read()).toBe("0px");
		lockPageScroll({ owner: document.body, lock: true });
		expect(root).toHaveAttribute("data-mantle-scroll-lock");
		expect(width()).toBe("");
		expect(read()).toBe("0px");
	});

	test("a lock writes a scrollbar width that changed", () => {
		root.style.setProperty("--mantle-scrollbar-width", "15px");
		expect(read()).toBe("15px");
		lockPageScroll({ owner: document.body, lock: true });
		expect(width()).toBe("0px");
		expect(read()).toBe("0px");
	});

	test("a lock gives the body the width of the scrollbar it hides", () => {
		// Why a styled scrollbar: it takes room in each engine that supports it, also where scrollbars overlay.
		// Why a tall body and no root overflow: the lock must hide this scrollbar, so a width read after
		// the mark would see none.
		// Why the variable and not the padding: the test page's own `body` rule is not in a layer, so it wins.
		const gutter = document.createElement("style");
		gutter.textContent = "body { min-height: 200vh } ::-webkit-scrollbar { width: 15px }";
		document.head.appendChild(gutter);
		try {
			const expected = window.innerWidth - root.clientWidth;
			lockPageScroll({ owner: document.body, lock: true });
			expect(read()).toBe(`${expected}px`);
			expect(window.innerWidth - root.clientWidth).toBe(0);
		} finally {
			gutter.remove();
		}
	});

	test.each([
		{ name: "a unitless 0", rule: ":root { --mantle-scrollbar-width: 0 }" },
		{
			name: "a width that applies only under the lock",
			rule: ":root[data-mantle-scroll-lock] { --mantle-scrollbar-width: 7px }",
		},
	])("a lock writes the measured width over $name", ({ rule }) => {
		const sheet = document.createElement("style");
		sheet.textContent = rule;
		document.head.appendChild(sheet);
		try {
			const expected = window.innerWidth - root.clientWidth;
			lockPageScroll({ owner: document.body, lock: true });
			expect(read()).toBe(`${expected}px`);
		} finally {
			sheet.remove();
		}
	});
});
