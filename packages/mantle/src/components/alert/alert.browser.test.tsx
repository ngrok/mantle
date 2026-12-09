import { CheckCircleIcon } from "@ngrok/mantle-icons/CheckCircle";
import { InfoIcon } from "@ngrok/mantle-icons/Info";
import { MegaphoneIcon } from "@ngrok/mantle-icons/Megaphone";
import { WarningIcon } from "@ngrok/mantle-icons/Warning";
import { WarningDiamondIcon } from "@ngrok/mantle-icons/WarningDiamond";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, onTestFinished, test } from "vitest";
import { commands } from "vitest/browser";
import * as Alert from "./alert-parts.js";

/** The path data of a mantle icon, to name the glyph an alert shows without trusting its markup order. */
const pathsOf = (icon: ReactNode) =>
	[...renderToString(icon).matchAll(/ d="([^"]+)"/g)].map((match) => match[1]).join(" ");

const expected = {
	danger: pathsOf(<WarningIcon />),
	important: pathsOf(<MegaphoneIcon />),
	info: pathsOf(<InfoIcon />),
	success: pathsOf(<CheckCircleIcon />),
	warning: pathsOf(<WarningDiamondIcon />),
} as const;

/** Server-render `page` with the alert CSS, before any hydration. */
async function renderServerHtml(page: ReactNode) {
	const style = document.createElement("style");
	style.textContent = await commands.tailwindCss("./alert.tsx");
	document.head.append(style);
	const container = document.createElement("div");
	container.innerHTML = renderToString(page);
	document.body.append(container);
	onTestFinished(() => {
		container.remove();
		style.remove();
	});
	return container;
}

/** The path data of each glyph group that shows in `icon`. */
const shownGlyphs = (icon: Element | undefined | null) =>
	[...(icon?.querySelectorAll(":scope > g") ?? [])]
		.filter((group) => getComputedStyle(group).display !== "none")
		.map((group) =>
			[...group.querySelectorAll("path")].map((path) => path.getAttribute("d")).join(" "),
		);

describe("Alert.Icon server render (browser)", () => {
	test.each(Object.keys(expected) as (keyof typeof expected)[])(
		"a %s alert shows only its own icon",
		async (intent) => {
			const container = await renderServerHtml(
				<Alert.Root intent={intent}>
					<Alert.Icon />
					<Alert.Content>
						<Alert.Title>Title</Alert.Title>
					</Alert.Content>
				</Alert.Root>,
			);
			const icon = container.querySelector('[data-slot~="alert-icon"]');

			expect(shownGlyphs(icon)).toEqual([expected[intent]]);
		},
	);

	test("an alert nested in another shows its own icon, not the outer one", async () => {
		const container = await renderServerHtml(
			<Alert.Root intent="danger">
				<Alert.Icon />
				<Alert.Content>
					<Alert.Root intent="info">
						<Alert.Icon />
						<Alert.Content>
							<Alert.Title>Inner</Alert.Title>
						</Alert.Content>
					</Alert.Root>
				</Alert.Content>
			</Alert.Root>,
		);
		const [outer, inner] = container.querySelectorAll('[data-slot~="alert-icon"]');

		expect(shownGlyphs(outer)).toEqual([expected.danger]);
		expect(shownGlyphs(inner)).toEqual([expected.info]);
	});
});
