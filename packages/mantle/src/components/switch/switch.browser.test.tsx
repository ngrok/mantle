import { render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { contrast, readColor } from "../../test-utils/contrast.js";
import { Switch } from "./switch.js";

// Why browser mode: the thumb must stay visible on the track in each theme, and only the
// compiled CSS with mantle's theme tokens shows both colors. Why 3:1: WCAG 2.2 asks it of
// the parts of a control that show its state (1.4.11).
describe("intent", () => {
	let style: HTMLStyleElement;
	beforeAll(async () => {
		style = document.createElement("style");
		style.textContent = await commands.tailwindCss("./switch.tsx", { mantleCss: true });
		document.head.append(style);
	});
	afterAll(() => {
		style.remove();
	});
	afterEach(() => {
		document.documentElement.classList.remove("dark");
	});

	const colors = (name: string) => {
		const track = screen.getByRole("switch", { name });
		const thumb = track.firstElementChild;
		if (!(thumb instanceof HTMLElement)) {
			throw new Error("expected a thumb in the switch");
		}
		return {
			track: getComputedStyle(track).backgroundColor,
			thumb: getComputedStyle(thumb).backgroundColor,
		};
	};

	test.each(["light", "dark"] as const)(
		'in the %s theme, intent="neutral" paints its own track, and the thumb keeps 3:1 against it',
		(theme) => {
			document.documentElement.classList.toggle("dark", theme === "dark");
			render(
				<>
					<Switch aria-label="Accent" defaultChecked />
					<Switch aria-label="Neutral" intent="neutral" defaultChecked />
				</>,
			);

			const neutral = colors("Neutral");
			expect(screen.getByRole("switch", { name: "Neutral" })).toHaveAttribute(
				"data-intent",
				"neutral",
			);
			expect(neutral.track).not.toBe(colors("Accent").track);
			expect(contrast(readColor(neutral.thumb), readColor(neutral.track))).toBeGreaterThanOrEqual(
				3,
			);
		},
	);

	test('validation="error" wins over intent="neutral" and keeps the white thumb', () => {
		document.documentElement.classList.add("dark");
		render(
			<>
				<Switch aria-label="Accent error" validation="error" defaultChecked />
				<Switch aria-label="Neutral error" intent="neutral" validation="error" defaultChecked />
			</>,
		);

		expect(colors("Neutral error")).toEqual(colors("Accent error"));
	});
});
