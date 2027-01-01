"use client";

import { CaretDownIcon } from "@ngrok/mantle-icons/CaretDown";
import { PlusIcon } from "@ngrok/mantle-icons/Plus";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import * as Tooltip from "../tooltip/tooltip-parts.js";
import { TooltipProvider } from "../tooltip/tooltip.js";
import { Button } from "./button.js";

/**
 * Mirrors the CSS Tailwind 4 emits for the utilities this test depends on. We
 * inline it instead of importing the mantle stylesheet so the test stays
 * hermetic and needs no Tailwind build step.
 *
 * Keep the selector form and the numeric values identical to Tailwind's output:
 * `gap-1.5` is `0.375rem`, which is `6px` at the default root font size.
 */
const STYLE = `
@layer utilities {
	.contents { display: contents; }
	.inline-flex { display: inline-flex; }
	.inline-grid { display: inline-grid; }
	.grid { display: grid; }
	.place-items-center { place-items: center; }
	.col-start-1 { grid-column-start: 1; }
	.row-start-1 { grid-row-start: 1; }
	.items-center { align-items: center; }
	.gap-1\\.5 { gap: 6px; }
	.order-last { order: 9999; }
	.shrink-0 { flex-shrink: 0; }
	.size-5 { width: 20px; height: 20px; }
	.max-w-48 { max-width: 192px; }
	.min-w-0 { min-width: 0; }
	.flex-1 { flex: 1 1 0%; }
	.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	/*
	 * Why these two rules: the button must NOT carry either utility. user-event
	 * refuses to hover an element whose computed pointer-events is none, so if a
	 * change adds the utility back, the rule below turns it on and the tooltip
	 * tests fail.
	 */
	.disabled\\:pointer-events-none:disabled { pointer-events: none; }
	.aria-disabled\\:pointer-events-none[aria-disabled="true"] { pointer-events: none; }
}
`;

const GAP = 6;

let styleElement: HTMLStyleElement;

beforeAll(() => {
	styleElement = document.createElement("style");
	styleElement.textContent = STYLE;
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

/** The horizontal distance between two elements laid out in a row. */
function horizontalDistance(left: Element, right: Element) {
	return right.getBoundingClientRect().left - left.getBoundingClientRect().right;
}

describe("Button label slot layout", () => {
	test("the button's gap falls between two children, not around them", () => {
		render(
			<Button appearance="filled" intent="neutral">
				<span data-testid="count">+3</span>
				<span data-testid="word">more</span>
			</Button>,
		);

		// The proof that the label slot generates no box: both children are flex
		// items of the button, so the container's `gap` separates them. With a box
		// on the slot they would be one flex item, laid out flush at 0px.
		expect(horizontalDistance(screen.getByTestId("count"), screen.getByTestId("word"))).toBeCloseTo(
			GAP,
			0,
		);
	});

	test("a leading icon slot and a trailing child icon both take the gap", () => {
		render(
			<Button appearance="filled" intent="neutral" icon={<PlusIcon data-testid="lead" />}>
				<span data-testid="word">Create endpoint</span>
				<CaretDownIcon data-testid="trail" />
			</Button>,
		);

		// A button with two icons lays out on one row with even spacing: the `icon`
		// slot is a flex item, and so is every child of the label slot.
		expect(horizontalDistance(screen.getByTestId("lead"), screen.getByTestId("word"))).toBeCloseTo(
			GAP,
			0,
		);
		expect(horizontalDistance(screen.getByTestId("word"), screen.getByTestId("trail"))).toBeCloseTo(
			GAP,
			0,
		);
	});

	test("iconPlacement='end' draws the icon slot after the label", () => {
		render(
			<Button
				appearance="filled"
				intent="neutral"
				icon={<CaretDownIcon data-testid="caret" />}
				iconPlacement="end"
			>
				<span data-testid="word">Show more</span>
			</Button>,
		);

		// `order-last` moves the icon visually without moving it in the DOM, which is
		// what keeps its `insertBefore` aimed at the label element.
		const caret = screen.getByTestId("caret");
		const word = screen.getByTestId("word");
		expect(horizontalDistance(word, caret)).toBeCloseTo(GAP, 0);
		expect(caret.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	test("a child label shrinks and truncates inside a width-constrained button", () => {
		render(
			<Button
				appearance="filled"
				intent="neutral"
				className="max-w-48 min-w-0"
				icon={<PlusIcon data-testid="lead" />}
			>
				<span data-testid="label" className="min-w-0 flex-1 truncate">
					A label far too long for the width of this button
				</span>
				<CaretDownIcon data-testid="trail" />
			</Button>,
		);

		// The shape ai-dashboard's access-key chip uses: a leading icon, a label that
		// absorbs the slack, and a trailing caret. `flex-1` and `min-w-0` only reach the
		// label while it is a flex item of the button, so a label slot that laid out a
		// box would drop both and the text would push past `max-w-48`.
		const label = screen.getByTestId("label");
		expect(screen.getByRole("button").getBoundingClientRect().width).toBeLessThanOrEqual(192);
		expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
		expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
		// The icons keep their size while the label absorbs the shrink.
		expect(screen.getByTestId("lead").getBoundingClientRect().width).toBeCloseTo(20, 0);
		expect(screen.getByTestId("trail").getBoundingClientRect().width).toBeGreaterThan(0);
	});
});

describe("a disabled button keeps pointer events", () => {
	test("a Tooltip on a disabled native button opens on hover", async () => {
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<Tooltip.Root>
					<Tooltip.Trigger asChild>
						<Button appearance="filled" intent="neutral" disabled>
							Save
						</Button>
					</Tooltip.Trigger>
					<Tooltip.Content>Fill in every field first</Tooltip.Content>
				</Tooltip.Root>
			</TooltipProvider>,
		);

		await user.hover(screen.getByRole("button", { name: "Save" }));

		expect(await screen.findByRole("tooltip")).toHaveTextContent("Fill in every field first");
	});

	test("a Tooltip on a disabled asChild link opens on hover", async () => {
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<Tooltip.Root>
					<Tooltip.Trigger asChild>
						<Button appearance="filled" intent="neutral" asChild disabled>
							<a href="/save">Save</a>
						</Button>
					</Tooltip.Trigger>
					<Tooltip.Content>Fill in every field first</Tooltip.Content>
				</Tooltip.Root>
			</TooltipProvider>,
		);

		await user.hover(screen.getByRole("link", { name: "Save" }));

		expect(await screen.findByRole("tooltip")).toHaveTextContent("Fill in every field first");
	});
});

describe("Button loading layout", () => {
	let tailwind: HTMLStyleElement;

	beforeAll(async () => {
		tailwind = document.createElement("style");
		tailwind.textContent = await commands.tailwindCss("./button.tsx", { mantleCss: true });
		document.head.appendChild(tailwind);
	});

	afterAll(() => {
		tailwind.remove();
	});

	test("the press feedback eases on the strong curve, and reduced motion turns it off", async () => {
		await commands.emulateMedia({ reducedMotion: "no-preference" });
		render(
			<Button appearance="filled" intent="neutral">
				Save
			</Button>,
		);
		const button = screen.getByRole("button", { name: "Save" });
		expect(getComputedStyle(button).transitionProperty).toContain("scale");
		expect(getComputedStyle(button).transitionTimingFunction).toBe(
			"cubic-bezier(0.23, 1, 0.32, 1)",
		);

		await commands.emulateMedia({ reducedMotion: "reduce" });
		await expect.poll(() => getComputedStyle(button).transitionProperty).toBe("none");
		await commands.emulateMedia({ reducedMotion: "no-preference" });
	});

	test("a button with no icon keeps its width and name while it loads", () => {
		function Actions({ isLoading }: { isLoading: boolean }) {
			return (
				<div style={{ display: "flex", gap: 8 }}>
					<Button appearance="filled" intent="neutral" isLoading={isLoading}>
						Save changes
					</Button>
					<Button appearance="outlined" intent="neutral">
						Cancel
					</Button>
				</div>
			);
		}
		const { rerender } = render(<Actions isLoading={false} />);
		const save = screen.getByRole("button", { name: "Save changes" });
		const cancel = screen.getByRole("button", { name: "Cancel" });
		const idle = save.getBoundingClientRect();
		const cancelLeft = cancel.getBoundingClientRect().left;

		rerender(<Actions isLoading />);

		const loading = save.getBoundingClientRect();
		expect(loading.width).toBe(idle.width);
		expect(loading.height).toBe(idle.height);
		expect(cancel.getBoundingClientRect().left).toBe(cancelLeft);
		expect(screen.getByRole("button", { name: "Save changes" })).toBe(save);
		const svg = save.querySelector("svg");
		const spinner = svg?.getBoundingClientRect();
		expect((spinner?.top ?? 0) + (spinner?.height ?? 0) / 2).toBeCloseTo(
			loading.top + loading.height / 2,
			0,
		);
		expect(spinner).toBeDefined();
		expect((spinner?.left ?? 0) + (spinner?.width ?? 0) / 2).toBeCloseTo(
			loading.left + loading.width / 2,
			0,
		);
	});
});
