import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import mantleCss from "./mantle.css?raw";

let styleElement: HTMLStyleElement;

/**
 * The `data-pending` rules of `mantle.css`: the base-layer rule, its reduced-motion block, and
 * both keyframes. The test injects them alone, so it needs no Tailwind compile.
 */
function pendingRules(): string {
	const start = mantleCss.indexOf(":where([data-pending]) {");
	const end = mantleCss.indexOf("MARK: UTILITIES");
	if (start === -1 || end === -1) {
		throw new Error("mantle.css holds no data-pending rule.");
	}
	// Why the replace: the slice ends the `@layer base` block that the slice does not open.
	return mantleCss
		.slice(start, mantleCss.lastIndexOf("/**", end))
		.replace(/\n\}\n\n@keyframes/, "\n\n@keyframes");
}

beforeAll(() => {
	styleElement = document.createElement("style");
	styleElement.textContent = pendingRules();
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

afterEach(async () => {
	document.body.replaceChildren();
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

function renderButton(): HTMLButtonElement {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = "Open";
	document.body.append(button);
	return button;
}

describe("data-pending", () => {
	test("shows a pressed control with a progress cursor after a delay, and drops it at once", async () => {
		const button = renderButton();
		button.setAttribute("data-pending", "");
		// Why the delay: ebi's contract shows nothing for the first 100 ms, so a fast start does
		// not flash the pressed look.
		expect(getComputedStyle(button).animationDelay).toBe("0.1s");

		await expect.poll(() => getComputedStyle(button).scale).toBe("0.97");
		const style = getComputedStyle(button);
		expect(style.opacity).toBe("0.8");
		expect(style.cursor).toBe("progress");
		expect(style.animationTimingFunction).toBe("cubic-bezier(0.23, 1, 0.32, 1)");

		button.removeAttribute("data-pending");
		expect(getComputedStyle(button).opacity).toBe("1");
		expect(getComputedStyle(button).scale).toBe("none");
	});

	test("keeps the fade and drops the scale under reduced motion", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const button = renderButton();
		button.setAttribute("data-pending", "");

		await expect.poll(() => getComputedStyle(button).opacity).toBe("0.8");
		expect(getComputedStyle(button).scale).toBe("none");
		expect(getComputedStyle(button).cursor).toBe("progress");
	});
});
