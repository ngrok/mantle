import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import * as Tooltip from "./tooltip-parts.js";
import { TooltipProvider } from "./tooltip.js";

/**
 * Mirrors the CSS Tailwind 4 emits for the utilities this test reads. Inlined so
 * the test stays hermetic and needs no Tailwind build step: a browser test loads
 * no stylesheet, so without this the wrapper would report its initial `display`
 * and the assertion would pass for the wrong reason.
 */
const TOOLTIP_LAYOUT_STYLE = `
@layer utilities {
	.contents { display: contents; }
}
`;

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = [
		TOOLTIP_LAYOUT_STYLE,
		await commands.tailwindCss(["./tooltip.tsx", "../../utils/float/use-float.ts"]),
	].join("\n");
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

test("Tooltip.Content's label div generates no box, so a body element stays a child of the surface", async () => {
	const user = userEvent.setup();
	render(
		<TooltipProvider>
			<Tooltip.Root>
				<Tooltip.Trigger>Hover me</Tooltip.Trigger>
				<Tooltip.Content>
					<p>This feature is part of your plan</p>
				</Tooltip.Content>
			</Tooltip.Root>
		</TooltipProvider>,
	);

	await user.hover(screen.getByRole("button", { name: "Hover me" }));
	const tooltip = await screen.findByRole("tooltip");
	const label = tooltip.querySelector('[data-slot="tooltip-label"]');
	if (label == null) {
		throw new Error('No element carries data-slot="tooltip-label".');
	}

	expect(getComputedStyle(label).display).toBe("contents");
	expect(label.getClientRects()).toHaveLength(0);
	// A `<div>` may legally hold the `<p>` the documented example passes.
	expect(label.tagName).toBe("DIV");
});

test("the next tooltip across a toolbar shows at once, with no enter transition", async () => {
	const user = userEvent.setup();
	// Why an event log: a transition that already ended leaves no running animation, so only the
	// `transitionrun` event shows whether a tooltip started one.
	const started = new Set<EventTarget | null>();
	// Why only these two: the exit keeps its `display` and `overlay` transitions.
	const onRun = (event: TransitionEvent) => {
		if (event.propertyName === "opacity" || event.propertyName === "scale") {
			started.add(event.target);
		}
	};
	document.addEventListener("transitionrun", onRun);
	render(
		<TooltipProvider>
			<Tooltip.Root>
				<Tooltip.Trigger>Bold</Tooltip.Trigger>
				<Tooltip.Content>Bold text</Tooltip.Content>
			</Tooltip.Root>
			<Tooltip.Root>
				<Tooltip.Trigger>Italic</Tooltip.Trigger>
				<Tooltip.Content>Italic text</Tooltip.Content>
			</Tooltip.Root>
		</TooltipProvider>,
	);

	await user.hover(screen.getByRole("button", { name: "Bold" }));
	const first = await screen.findByRole("tooltip", { name: "Bold text" });
	// The control: the first tooltip fades and scales in.
	await waitFor(() => expect(started.has(first)).toBe(true));

	await user.hover(screen.getByRole("button", { name: "Italic" }));
	const second = await screen.findByRole("tooltip", { name: "Italic text" });
	// Why two frames: the browser dispatches `transitionrun` with the animation events of the next frame.
	await new Promise(requestAnimationFrame);
	await new Promise(requestAnimationFrame);
	document.removeEventListener("transitionrun", onRun);
	expect(started.has(second)).toBe(false);
	expect(getComputedStyle(second).opacity).toBe("1");
});
