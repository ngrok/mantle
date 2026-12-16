"use client";

import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { Checkbox } from "./checkbox.js";

test('checked="indeterminate" sets the native indeterminate DOM property while staying controlled', async () => {
	const { rerender } = render(<Checkbox checked="indeterminate" onChange={() => {}} />);
	const checkbox = screen.getByRole<HTMLInputElement>("checkbox");

	// Why waitFor: a layout effect writes the DOM-only `indeterminate` property after
	// the commit. `checked` stays a controlled boolean, so the input never flips to
	// uncontrolled.
	await waitFor(() => expect(checkbox.indeterminate).toBe(true));
	expect(checkbox.checked).toBe(false);

	// A concrete boolean clears `indeterminate` and keeps the input controlled.
	rerender(<Checkbox checked={true} onChange={() => {}} />);
	await waitFor(() => expect(checkbox.indeterminate).toBe(false));
	expect(checkbox.checked).toBe(true);
});

test('defaultChecked="indeterminate" sets the native indeterminate DOM property on the uncontrolled path', async () => {
	const user = userEvent.setup();
	render(<Checkbox aria-label="Select all" defaultChecked="indeterminate" />);
	const checkbox = screen.getByRole<HTMLInputElement>("checkbox");

	// The uncontrolled path emits no `aria-checked`, so the DOM property is the only
	// observable of the mixed state. The input must not read the value as `checked`.
	await waitFor(() => expect(checkbox.indeterminate).toBe(true));
	expect(checkbox.checked).toBe(false);

	// Why a real click: the HTML spec clears `indeterminate` on activation, and the
	// effect keys on the stable initial `defaultChecked`, so it must not reapply it.
	await user.click(checkbox);

	expect(checkbox.indeterminate).toBe(false);
	expect(checkbox.checked).toBe(true);
});

// Why browser mode: the intent and validation fills tie on specificity with other classes,
// so only the compiled CSS shows which fill a box paints.
describe("intent", () => {
	let style: HTMLStyleElement;
	beforeAll(async () => {
		style = document.createElement("style");
		style.textContent = await commands.tailwindCss("./checkbox.tsx", { mantleCss: true });
		document.head.append(style);
	});
	afterAll(() => {
		style.remove();
	});

	const fill = (name: string) =>
		getComputedStyle(screen.getByRole("checkbox", { name })).backgroundColor;

	test('intent="neutral" paints a fill of its own, and validation="error" still wins over it', () => {
		render(
			<>
				<Checkbox aria-label="Accent" defaultChecked />
				<Checkbox aria-label="Neutral" intent="neutral" defaultChecked />
				<Checkbox aria-label="Neutral mixed" intent="neutral" defaultChecked="indeterminate" />
				<Checkbox aria-label="Accent error" validation="error" defaultChecked />
				<Checkbox aria-label="Neutral error" intent="neutral" validation="error" defaultChecked />
				<div
					data-testid="swatch"
					style={{ backgroundColor: "var(--background-color-filled-neutral)" }}
				/>
			</>,
		);

		expect(screen.getByRole("checkbox", { name: "Neutral" })).toHaveAttribute(
			"data-intent",
			"neutral",
		);
		const swatch = getComputedStyle(screen.getByTestId("swatch")).backgroundColor;
		expect(fill("Neutral")).toBe(swatch);
		expect(fill("Neutral")).not.toBe(fill("Accent"));
		expect(fill("Neutral mixed")).toBe(fill("Neutral"));
		expect(fill("Neutral error")).toBe(fill("Accent error"));
	});
});
