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

// Why: Firefox has no `::details-content`, so there the content opens and closes at once.
const slides = CSS.supports("selector(::details-content)");

const sectionOf = (label: string) => {
	const details = screen.getByText(label).closest("details");
	const summary = details?.querySelector("summary");
	if (details == null || summary == null) {
		throw new Error(`No details holds ${label}.`);
	}
	return { details, summary };
};

/** The height of the content box: the section without its header, so every engine reports it. */
const heightOf = (label: string) => {
	const { details, summary } = sectionOf(label);
	return details.getBoundingClientRect().height - summary.getBoundingClientRect().height;
};

/**
 * The opacity of the native content box. Why "1" without `::details-content`: such an
 * engine opens and closes the content at once, with no fade.
 */
const opacityOf = (label: string) =>
	slides ? getComputedStyle(sectionOf(label).details, "::details-content").opacity : "1";

const Section = ({ open = false }: { open?: boolean }) => (
	<Details open={open}>
		<Summary>Shipping</Summary>
		<p>Two to five business days.</p>
	</Details>
);

describe("Details (browser)", () => {
	test("a click opens the content, and a second click closes it", async () => {
		const user = userEvent.setup();
		render(<Section />);
		expect(heightOf("Shipping")).toBe(0);

		await user.click(screen.getByText("Shipping"));
		await expect.poll(() => heightOf("Shipping")).toBeGreaterThan(40);
		await expect.poll(() => opacityOf("Shipping")).toBe("1");

		await user.click(screen.getByText("Shipping"));
		await expect.poll(() => heightOf("Shipping")).toBe(0);
	});

	test.skipIf(!slides)(
		"the content slides and fades from zero, and fades out on close",
		async () => {
			const user = userEvent.setup();
			render(<Section />);

			await user.click(screen.getByText("Shipping"));
			// Why mid-way: the content starts the slide at zero and grows, not at its end size.
			expect(heightOf("Shipping")).toBeLessThan(40);
			await expect.poll(() => heightOf("Shipping")).toBeGreaterThan(40);

			await user.click(screen.getByText("Shipping"));
			// Why poll the fade: layout rounds the height to zero a frame before the fade ends.
			await expect.poll(() => opacityOf("Shipping")).toBe("0");
		},
	);

	test("a close in the middle of the open slide ends closed", async () => {
		const user = userEvent.setup();
		render(<Section />);

		await user.click(screen.getByText("Shipping"));
		await user.click(screen.getByText("Shipping"));

		await expect.poll(() => heightOf("Shipping")).toBe(0);
	});

	test("under reduced motion, a click opens the content at its end size at once", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const user = userEvent.setup();
		render(<Section />);

		await user.click(screen.getByText("Shipping"));

		expect(heightOf("Shipping")).toBeGreaterThan(40);
		expect(opacityOf("Shipping")).toBe("1");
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
