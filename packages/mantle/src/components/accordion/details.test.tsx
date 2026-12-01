import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import { Details, Summary } from "./index.js";

describe("Details", () => {
	test("server HTML is a native details group that opens with no client JavaScript", () => {
		const html = renderToString(
			<>
				<Details name="faq" open>
					<Summary>Shipping</Summary>
					Two to five business days.
				</Details>
				<Details name="faq">
					<Summary>Returns</Summary>
					Within 30 days.
				</Details>
			</>,
		);
		const container = document.createElement("div");
		container.innerHTML = html;
		const [first, second] = container.querySelectorAll("details");

		expect(first).toHaveAttribute("name", "faq");
		expect(first).toHaveAttribute("open");
		expect(second).toHaveAttribute("name", "faq");
		expect(second).not.toHaveAttribute("open");
		// Why the first child: the browser toggles a details only from its first summary.
		expect(first?.firstElementChild?.tagName).toBe("SUMMARY");
	});

	test("each part carries its data-slot", () => {
		render(
			<Details data-testid="details">
				<Summary>Shipping</Summary>
				Two to five business days.
			</Details>,
		);
		const summary = screen.getByText("Shipping").closest("summary");

		expect(screen.getByTestId("details")).toHaveAttribute("data-slot", "details");
		expect(summary).toHaveAttribute("data-slot", "summary");
		// Why `~=`: `Icon` joins its own slot after the one it receives.
		expect(summary?.lastElementChild).toBe(summary?.querySelector('[data-slot~="summary-icon"]'));
		expect(summary?.lastElementChild).toHaveAttribute("aria-hidden", "true");
		expect(screen.getByText("Shipping")).toHaveAttribute("data-slot", "summary-label");
	});

	// Why a class assertion: a tailwind-merge override contract. A consumer padding wins
	// over the default, so the header can match a marketing layout.
	test("a consumer className replaces the default padding of Summary", () => {
		render(
			<Details>
				<Summary className="py-6">Shipping</Summary>
			</Details>,
		);

		const summary = screen.getByText("Shipping").closest("summary");
		expect(summary).toHaveClass("py-6");
		expect(summary?.className.split(" ")).not.toContain("py-4");
	});

	test("a translated Summary label swaps to an element without a DOM error", () => {
		const { container, rerender } = render(
			<Details>
				<Summary>Shipping</Summary>
			</Details>,
		);
		translateTextNodes(container);

		rerender(
			<Details>
				<Summary>
					<strong>Shipping</strong>
				</Summary>
			</Details>,
		);
		expect(screen.getByText("Shipping").tagName).toBe("STRONG");
	});
});
