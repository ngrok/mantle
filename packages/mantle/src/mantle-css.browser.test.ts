import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	// Why this file as the source: it compiles the `data-pending:animate-none` utility below.
	styleElement.textContent = await commands.tailwindCss("./mantle-css.browser.test.ts", {
		mantleCss: true,
	});
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

afterEach(async () => {
	document.body.replaceChildren();
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

function render<T extends HTMLElement>(element: T): T {
	element.textContent = "Open";
	element.setAttribute("data-pending", "");
	document.body.append(element);
	return element;
}

/** Waits until each animation on the element ends. */
async function finishAnimations(element: Element): Promise<void> {
	await Promise.all(element.getAnimations().map((animation) => animation.finished));
}

describe("data-pending", () => {
	test("shows a pressed control with a progress cursor after a delay, and drops it at once", async () => {
		const button = render(document.createElement("button"));
		// Why the delay: ebi's contract shows nothing for the first 100 ms, so a fast start does
		// not flash the pressed look.
		expect(getComputedStyle(button).opacity).toBe("1");
		expect(getComputedStyle(button).scale).toBe("none");

		await finishAnimations(button);
		const style = getComputedStyle(button);
		expect(style.opacity).toBe("0.8");
		expect(style.scale).toBe("0.97");
		expect(style.cursor).toBe("progress");

		button.removeAttribute("data-pending");
		expect(getComputedStyle(button).opacity).toBe("1");
		expect(getComputedStyle(button).scale).toBe("none");
	});

	test("keeps the cursor out of the animation that the compositor runs", () => {
		const button = render(document.createElement("button"));
		const pressed = button
			.getAnimations()
			.find((animation) => (animation as CSSAnimation).animationName === "mantle-pending");
		if (!(pressed?.effect instanceof KeyframeEffect)) {
			throw new Error("The button runs no mantle-pending animation.");
		}
		const properties = pressed.effect.getKeyframes().flatMap(Object.keys);
		expect(properties).toContain("opacity");
		expect(properties).not.toContain("cursor");
	});

	test("changes no disabled control and no element that is not a control", async () => {
		const disabled = render(document.createElement("button"));
		disabled.disabled = true;
		const ariaDisabled = render(document.createElement("button"));
		ariaDisabled.setAttribute("aria-disabled", "true");
		const region = render(document.createElement("main"));

		for (const element of [disabled, ariaDisabled, region]) {
			expect(element.getAnimations()).toHaveLength(0);
		}
	});

	test("turns off with a data-pending:animate-none utility", () => {
		const button = render(document.createElement("button"));
		button.className = "data-pending:animate-none";
		expect(button.getAnimations()).toHaveLength(0);
	});

	test("keeps the fade and drops the scale under reduced motion", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const button = render(document.createElement("button"));

		await finishAnimations(button);
		const style = getComputedStyle(button);
		expect(style.opacity).toBe("0.8");
		expect(style.scale).toBe("none");
		expect(style.cursor).toBe("progress");
	});
});

describe("search clear button", () => {
	/** Each style rule in the sheet, including those inside `@layer` and other grouping rules. */
	function styleRules(rules: Iterable<CSSRule>): CSSStyleRule[] {
		return [...rules].flatMap((rule) => {
			if (rule instanceof CSSStyleRule) {
				return [rule];
			}
			return rule instanceof CSSGroupingRule ? styleRules(rule.cssRules) : [];
		});
	}

	// Why: Chromium and Safari draw the clear button of `type="search"` with the arrow cursor
	// unless `mantle.css` sets it (DXP-421). `getComputedStyle` cannot read a vendor
	// pseudo-element, so this reads the compiled rule.
	test("gives the native clear button a pointer", () => {
		const rule = styleRules(styleElement.sheet?.cssRules ?? []).find((candidate) =>
			candidate.selectorText.includes("::-webkit-search-cancel-button"),
		);

		expect(rule?.selectorText).toContain('input[type="search"]');
		expect(rule?.style.cursor).toBe("pointer");
	});
});
