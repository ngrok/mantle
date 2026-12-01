import { act, render, screen } from "@testing-library/react";
import axe from "axe-core";
import type { ComponentProps } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import * as Calendar from "./calendar-parts.js";

const may = (day: number) => new Date(2024, 4, day);

const axeViolations = async () => {
	// Why WCAG tags only: `region` is a best practice for whole pages, and a test page has no landmarks.
	// Why no `target-size`: the test page loads no Tailwind, so a day is one bare line of text.
	const results = await axe.run(document.body, {
		resultTypes: ["violations"],
		rules: { "target-size": { enabled: false } },
		runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
	});
	return results.violations.map((violation) => violation.id);
};

const TwoMonths = (props: ComponentProps<typeof Calendar.Root>) => (
	<Calendar.Root today={may(15)} numberOfMonths={2} {...props}>
		<Calendar.Header>
			<Calendar.Prev />
			<Calendar.Title />
			<Calendar.Next />
		</Calendar.Header>
		<Calendar.Grid offset={0} showOutsideDays />
		<Calendar.Title offset={1} />
		<Calendar.Grid offset={1} />
	</Calendar.Root>
);

const day = (name: RegExp) => screen.getByRole("button", { name });

describe("Calendar keyboard, focus, and ARIA contract", () => {
	test("Tab reaches the month buttons, then one day; the keys move focus in a real browser", async () => {
		render(
			<>
				<button type="button">Before</button>
				<TwoMonths mode="range" defaultValue={{ from: may(3), to: may(6) }} />
			</>,
		);
		expect(await axeViolations()).toEqual([]);

		await userEvent.click(screen.getByRole("button", { name: "Before" }));
		await userEvent.keyboard("{Tab}");
		expect(screen.getByRole("button", { name: "Previous month" })).toHaveFocus();
		await userEvent.keyboard("{Tab}{Tab}");
		expect(day(/May 3, 2024/)).toHaveFocus();

		await userEvent.keyboard("{PageDown}{End}");
		expect(day(/Saturday, June 8, 2024/)).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(day(/June 8, 2024/)).toHaveAttribute("data-range-end");
		expect(await axeViolations()).toEqual([]);
	});

	test("single and multiple modes, a disabled day, and a locale have no axe violations", async () => {
		render(
			<>
				<Calendar.Root
					mode="single"
					today={may(15)}
					isDateDisabled={(date) => date.getDate() === 9}
				>
					<Calendar.Title />
					<Calendar.Grid />
				</Calendar.Root>
				<Calendar.Root mode="multiple" today={may(15)} locale="de-DE" defaultValue={[may(2)]}>
					<Calendar.Title />
					<Calendar.Grid />
				</Calendar.Root>
			</>,
		);

		expect(await axeViolations()).toEqual([]);
	});

	test("the server markup hydrates with no mismatch", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const tree = <TwoMonths mode="single" defaultValue={may(20)} />;
		const container = document.createElement("div");
		container.innerHTML = renderToString(tree);
		document.body.append(container);

		await act(async () => {
			hydrateRoot(container, tree, {
				onRecoverableError: (recoverable) => {
					throw recoverable;
				},
			});
		});

		expect(error).toHaveBeenCalledTimes(0);
		expect(container.querySelector('[data-date="2024-05-20"]')).toHaveAttribute("tabindex", "0");
		container.remove();
	});
});
