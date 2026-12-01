import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { Details, Summary } from "./details.js";

let styleElement: HTMLStyleElement;

// Why the compiled CSS with the theme: the slide lives on `::details-content` in the
// component's classes, and its padding reads the theme's `--spacing`.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = await commands.tailwindCss("./details.tsx", { theme: true });
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

// Why pinned: the host's own setting would otherwise decide which path a test runs.
beforeEach(async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

// Why after each test: the emulation belongs to the page, and the page outlives this file.
afterEach(async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

/** The computed style of the native content box of the section that `label` heads. */
const contentOf = (label: string): CSSStyleDeclaration => {
	const details = screen.getByText(label).closest("details");
	if (details == null) {
		throw new Error(`No details holds ${label}.`);
	}
	return getComputedStyle(details, "::details-content");
};

const heightOf = (label: string) => Number.parseFloat(contentOf(label).height);

const Section = ({ open = false }: { open?: boolean }) => (
	<Details open={open}>
		<Summary>Shipping</Summary>
		<p>Two to five business days.</p>
	</Details>
);

describe("Details (browser)", () => {
	test("a click slides the content open, and a second click slides it closed", async () => {
		const user = userEvent.setup();
		render(<Section />);
		expect(heightOf("Shipping")).toBe(0);

		await user.click(screen.getByText("Shipping"));
		// Why mid-way: the content starts the slide at zero and grows, not at its end size.
		expect(heightOf("Shipping")).toBeLessThan(40);
		await expect.poll(() => contentOf("Shipping").opacity).toBe("1");
		await expect.poll(() => heightOf("Shipping")).toBeGreaterThan(40);

		await user.click(screen.getByText("Shipping"));
		// Why opacity first: layout rounds the height to zero a frame before the fade ends.
		await expect.poll(() => contentOf("Shipping").opacity).toBe("0");
		expect(heightOf("Shipping")).toBe(0);
	});

	test("a close in the middle of the open slide ends closed", async () => {
		const user = userEvent.setup();
		render(<Section />);

		await user.click(screen.getByText("Shipping"));
		await user.click(screen.getByText("Shipping"));

		// Why opacity first: layout rounds the height to zero a frame before the fade ends.
		await expect.poll(() => contentOf("Shipping").opacity).toBe("0");
		expect(heightOf("Shipping")).toBe(0);
	});

	test("under reduced motion, a click opens the content at its end size at once", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const user = userEvent.setup();
		render(<Section />);

		await user.click(screen.getByText("Shipping"));

		expect(heightOf("Shipping")).toBeGreaterThan(40);
		expect(contentOf("Shipping").opacity).toBe("1");
	});

	test("a closed section inside an open one keeps its caret closed", () => {
		render(
			<Details open>
				<Summary>Outer</Summary>
				<Details>
					<Summary>Inner</Summary>
					Nested content.
				</Details>
			</Details>,
		);
		const caretOf = (label: string) =>
			screen.getByText(label).closest("summary")?.querySelector('[data-slot~="summary-icon"]');

		expect(getComputedStyle(caretOf("Outer") ?? document.body).rotate).toBe("180deg");
		expect(getComputedStyle(caretOf("Inner") ?? document.body).rotate).toBe("none");
	});
});
