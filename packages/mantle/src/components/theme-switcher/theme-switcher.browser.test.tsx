"use client";

import { useState } from "react";
import { renderToString } from "react-dom/server";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { commands } from "vitest/browser";
import mantleCss from "../../mantle.css?raw";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";
import * as Dialog from "../dialog/dialog-parts.js";
import { ThemeIcon } from "../icons/theme.js";
import { ThemeProvider, useTheme } from "../theme/theme-provider.js";
import {
	ThemeDropdownMenuItem,
	ThemeSwitcher,
	ThemeSwitcherIcon,
	useThemeToggle,
} from "./theme-switcher.js";

/**
 * The theme-swap rules from `mantle.css`, a probe whose color follows the
 * theme through a slow transition, a slow icon swap, and a slow dialog overlay
 * exit animation. `beforeAll` adds the compiled utilities of the switcher and
 * of `IconSwap`, which show the icon and write the name.
 */
const STYLE = `
${mantleCss.match(/[^{}]*\[data-theme-transition(?:-many)?\][^{]*\{[^}]*\}/g)?.join("\n") ?? ""}
[data-testid="probe"] { color: rgb(0, 0, 0); transition: color 1s linear; }
.dark [data-testid="probe"] { color: rgb(255, 255, 255); }
[data-slot~="theme-switcher-icon"] > * { transition: opacity 1s linear; }
.dark [data-slot~="theme-switcher-icon"] > * { opacity: 0.5; }
@keyframes slow-exit { to { opacity: 0; } }
[data-slot~="dialog-content"][data-closing] { animation: slow-exit 1s; }
[data-slot~="dialog-positioner"][data-closing]::backdrop { animation: slow-exit 1s; }
`;

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = [
		await commands.tailwindCss("../icon/icon-swap.tsx"),
		await commands.tailwindCss("./theme-switcher.tsx"),
		STYLE,
	].join("\n");
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

/** The view transitions that swaps start in the running test. */
const swaps: ViewTransition[] = [];

beforeEach(() => {
	swaps.length = 0;
	if (typeof document.startViewTransition !== "function") {
		return;
	}
	const start = document.startViewTransition.bind(document);
	vi.spyOn(document, "startViewTransition").mockImplementation((update) => {
		const swap = start(update);
		swaps.push(swap);
		return swap;
	});
});

/**
 * Waits for a step of each swap. Why the swap's own promises: they settle on the
 * frames the swap renders, and WebKit in CI can render no frame for more than
 * the 1 s a `waitFor` allows.
 */
async function swapStep(step: "updateCallbackDone" | "ready" | "finished") {
	await Promise.allSettled(swaps.map((swap) => swap[step]));
}

/** Ends a running theme swap's view transition at once. */
function finishSwap() {
	for (const animation of document.getAnimations()) {
		if (
			animation.effect instanceof KeyframeEffect &&
			animation.effect.pseudoElement?.startsWith("::view-transition")
		) {
			animation.finish();
		}
	}
}

afterEach(async () => {
	// Why wait: a running view transition holds the next test's clicks.
	finishSwap();
	await swapStep("finished");
	await waitFor(() => {
		if (document.documentElement.hasAttribute("data-theme-transition")) {
			throw new Error("the theme swap still runs");
		}
	});
	document.cookie = "mantle-ui-theme=; max-age=0; path=/";
	await commands.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
});

function renderSwitcher({ rows = 0 }: { rows?: number } = {}) {
	render(
		<ThemeProvider>
			<ThemeSwitcher />
			<p data-testid="probe">Probe</p>
			{Array.from({ length: rows }, (_, index) => (
				<p key={index} data-testid="probe">
					Row
				</p>
			))}
		</ThemeProvider>,
	);
	return screen.getByRole("button", { name: "Switch to dark theme" });
}

/** The glyph of each theme icon, from the first `<path>` of its single-path svg. */
const glyphs = Object.fromEntries(
	(["light", "dark"] as const).map((theme) => {
		const template = document.createElement("template");
		template.innerHTML = renderToString(<ThemeIcon theme={theme} />);
		return [theme, template.content.querySelector("path")?.getAttribute("d")];
	}),
);

/** The glyphs of the icons that paint inside `element`. */
function shownGlyphs(element: Element) {
	return [...element.querySelectorAll("svg")]
		.filter((svg) => svg.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
		.map((svg) => svg.querySelector("path")?.getAttribute("d"));
}

function getSwitcherIcon() {
	const icon = document.querySelector('[data-slot~="theme-switcher-icon"]');
	if (icon == null) {
		throw new Error("no ThemeSwitcherIcon is rendered");
	}
	return icon;
}

describe("ThemeSwitcher name and icon from the theme on <html>", () => {
	test.each([
		{ stored: "system", os: "light", shown: "light", name: "Switch to dark theme" },
		{ stored: "system", os: "dark", shown: "dark", name: "Switch to light theme" },
		{ stored: "light", os: "dark", shown: "light", name: "Switch to dark theme (system default)" },
		{ stored: "dark", os: "light", shown: "dark", name: "Switch to light theme (system default)" },
		{ stored: "dark", os: "dark", shown: "dark", name: "Switch to light theme" },
	] as const)(
		"with $stored stored on a $os OS, the switcher is named $name and both parts show the $shown icon",
		async ({ stored, os, shown, name }) => {
			document.cookie = `mantle-ui-theme=${stored}; path=/`;
			await commands.emulateMedia({ colorScheme: os });
			render(
				<ThemeProvider>
					<ThemeSwitcher />
					<ThemeSwitcherIcon />
				</ThemeProvider>,
			);

			const button = screen.getByRole("button", { name });
			expect(shownGlyphs(button)).toEqual([glyphs[shown]]);
			expect(shownGlyphs(getSwitcherIcon())).toEqual([glyphs[shown]]);
		},
	);

	test.each([
		{ stored: "system", os: "light", name: "Switch to dark theme" },
		{ stored: "system", os: "dark", name: "Switch to light theme" },
		{ stored: "light", os: "light", name: "Switch to dark theme" },
		{ stored: "light", os: "dark", name: "Switch to dark theme (system default)" },
		{ stored: "dark", os: "light", name: "Switch to light theme (system default)" },
		{ stored: "dark", os: "dark", name: "Switch to light theme" },
	] as const)(
		"before hydration, with $stored stored on a $os OS, CSS names the switcher $name",
		async ({ stored, os, name }) => {
			await commands.emulateMedia({ colorScheme: os });
			const html = document.documentElement;
			const previous = {
				className: html.className,
				theme: html.dataset.theme,
				appliedTheme: html.dataset.appliedTheme,
			};
			// Why no hydration: the server HTML has no `aria-label`, so only CSS names it.
			const container = document.createElement("div");
			container.innerHTML = renderToString(
				<ThemeProvider>
					<ThemeSwitcher />
				</ThemeProvider>,
			);
			document.body.appendChild(container);
			// Why after the render: in a browser, `ThemeProvider` writes `<html>` as
			// it renders, which a server never does.
			const applied = stored === "system" ? os : stored;
			html.dataset.theme = stored;
			html.dataset.appliedTheme = applied;
			html.className = applied;
			try {
				expect(screen.getByRole("button", { name })).not.toHaveAttribute("aria-label");
			} finally {
				container.remove();
				html.className = previous.className;
				for (const key of ["theme", "appliedTheme"] as const) {
					if (previous[key] == null) {
						delete html.dataset[key];
					} else {
						html.dataset[key] = previous[key];
					}
				}
			}
		},
	);

	test("an OS change renames the switcher and swaps its icon", async () => {
		renderSwitcher();
		await commands.emulateMedia({ colorScheme: "dark" });

		const button = await screen.findByRole("button", { name: "Switch to light theme" });
		// Why wait for the swap: both icons paint while it crossfades, and a loaded
		// runner can run it past a poll's timeout.
		await Promise.all(
			button
				.getAnimations({ subtree: true })
				.filter((animation) => animation instanceof CSSTransition)
				.map((animation) => animation.finished),
		);
		expect(shownGlyphs(button)).toEqual([glyphs.dark]);
	});

	test("each click names the theme the next click shows", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const button = renderSwitcher();

		// Why `getByRole`: jest-dom's name matcher reads no `::before` content.
		await userEvent.click(button);
		expect(screen.getByRole("button", { name: "Switch to light theme (system default)" })).toBe(
			button,
		);
		// Why no poll: under reduced motion the icons swap with no transition.
		expect(shownGlyphs(button)).toEqual([glyphs.dark]);

		await userEvent.click(button);
		expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBe(button);
	});

	test("a .dark class on an ancestor other than <html> changes neither the name nor the icon", () => {
		render(
			<div className="dark">
				<ThemeProvider>
					<ThemeSwitcher />
					<ThemeSwitcherIcon />
				</ThemeProvider>
			</div>,
		);

		const button = screen.getByRole("button", { name: "Switch to dark theme" });
		expect(shownGlyphs(button)).toEqual([glyphs.light]);
		expect(shownGlyphs(getSwitcherIcon())).toEqual([glyphs.light]);
	});

	test("under forceTheme, both parts show the forced icon", () => {
		render(
			<ThemeProvider forceTheme="dark">
				<ThemeSwitcher />
				<ThemeSwitcherIcon />
			</ThemeProvider>,
		);

		const button = screen.getByRole("button", { name: "Theme set by this page" });
		expect(shownGlyphs(button)).toEqual([glyphs.dark]);
		expect(shownGlyphs(getSwitcherIcon())).toEqual([glyphs.dark]);
	});
});

/** Waits for a reveal animation on the new snapshot of the root, other than `except`. */
async function revealAnimation({ except }: { except?: Animation } = {}) {
	let reveal: Animation | undefined;
	await swapStep("ready");
	await waitFor(() => {
		reveal = document
			.getAnimations()
			.find(
				(animation) =>
					animation !== except &&
					animation.effect instanceof KeyframeEffect &&
					animation.effect.pseudoElement === "::view-transition-new(root)",
			);
		expect(reveal).toBeDefined();
	});
	if (reveal == null) {
		throw new Error("no reveal animation");
	}
	return reveal;
}

/** Reads the radius and the center of a `circle(<r>px at <x>px <y>px)` value. */
function parseCircle(value: unknown) {
	const match = /^circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)$/.exec(String(value));
	if (match == null) {
		throw new Error(`not a circle: ${String(value)}`);
	}
	const [, radius, x, y] = match.map(Number);
	return { radius, x, y };
}

describe("ThemeSwitcher theme swap in Chromium", () => {
	test("the new theme grows in a circle from the button, and the swap ends", async () => {
		const button = renderSwitcher();
		await userEvent.click(button);

		const reveal = await revealAnimation();
		const keyframes = (reveal.effect as KeyframeEffect).getKeyframes();
		const from = parseCircle(keyframes[0]?.clipPath);
		const to = parseCircle(keyframes.at(-1)?.clipPath);
		const { left, top, width, height } = button.getBoundingClientRect();
		expect(from.radius).toBe(0);
		expect(from.x).toBeCloseTo(left + width / 2);
		expect(from.y).toBeCloseTo(top + height / 2);
		expect(to.radius).toBeGreaterThan(Math.hypot(window.innerWidth, window.innerHeight) / 2);
		expect(document.documentElement).toHaveClass("dark");

		reveal.finish();
		await swapStep("finished");
		await waitFor(() =>
			expect(document.documentElement).not.toHaveAttribute("data-theme-transition"),
		);
	});

	test("colors change at once during the swap, and the swap changes no transition style", async () => {
		const button = renderSwitcher();
		const probe = screen.getByTestId("probe");
		await userEvent.click(button);

		await swapStep("updateCallbackDone");
		await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
		expect(document.documentElement).toHaveAttribute("data-theme-transition");
		expect(getComputedStyle(probe).color).toBe("rgb(255, 255, 255)");
		// Why: a rule that stops transitions on every element restyles the whole
		// document when the swap starts and again when it ends.
		expect(getComputedStyle(probe).transitionDuration).toBe("1s");
	});

	test("on a page that holds many transitions, a rule stops them during the swap and they return after it", async () => {
		// Why 2,200 rows: above 2,000 elements with a transition, the list of
		// them costs more than the rule does.
		const button = renderSwitcher({ rows: 2200 });
		const [probe] = screen.getAllByTestId("probe");
		if (probe == null) {
			throw new Error("the page renders no probe");
		}
		await userEvent.click(button);

		await swapStep("updateCallbackDone");
		await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
		expect(document.documentElement).toHaveAttribute("data-theme-transition-many");
		expect(getComputedStyle(probe).color).toBe("rgb(255, 255, 255)");
		expect(getComputedStyle(probe).transitionDuration).toBe("0s");

		finishSwap();
		await swapStep("finished");
		await waitFor(() =>
			expect(document.documentElement).not.toHaveAttribute("data-theme-transition"),
		);
		expect(document.documentElement).not.toHaveAttribute("data-theme-transition-many");
		expect(getComputedStyle(probe).transitionDuration).toBe("1s");
	});

	test("fast clicks on the switcher during the reveal toggle each time and start no second reveal", async () => {
		const button = renderSwitcher();
		const startViewTransition = vi.spyOn(document, "startViewTransition");
		await userEvent.click(button);
		const reveal = await revealAnimation();

		// While a view transition runs, Chromium targets <html> with each click.
		const { left, top, width, height } = button.getBoundingClientRect();
		for (let i = 0; i < 4; i++) {
			fireEvent.click(document.documentElement, {
				clientX: left + width / 2,
				clientY: top + height / 2,
			});
		}

		// Five toggles from light: dark, light, dark, light, dark.
		await swapStep("finished");
		await waitFor(() =>
			expect(document.documentElement).not.toHaveAttribute("data-theme-transition"),
		);
		expect(document.documentElement).toHaveClass("dark");
		expect(startViewTransition).toHaveBeenCalledOnce();
		// The skip stops the reveal; it does not run on to its end.
		expect(reveal.playState).toBe("idle");
	});

	test("with reduced motion, the theme swaps at once with no reveal", async () => {
		await commands.emulateMedia({ reducedMotion: "reduce" });
		const button = renderSwitcher();
		await userEvent.click(button);

		expect(document.documentElement).toHaveClass("dark");
		expect(document.documentElement).not.toHaveAttribute("data-theme-transition");
		expect(
			document
				.getAnimations()
				.some(
					(animation) =>
						animation.effect instanceof KeyframeEffect &&
						animation.effect.pseudoElement === "::view-transition-new(root)",
				),
		).toBe(false);
	});
});

describe("ThemeDropdownMenuItem theme swap in Chromium", () => {
	test("the new theme grows in a circle from the icon, and the menu stays open", async () => {
		render(
			<ThemeProvider>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>Account</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<ThemeDropdownMenuItem />
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</ThemeProvider>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		const item = await screen.findByRole("menuitem", { name: "Theme: Switch to dark theme" });
		const icon = item.querySelector('[data-slot~="theme-switcher-icon"]');
		if (icon == null) {
			throw new Error("the item renders no icon");
		}
		await userEvent.click(item);

		const reveal = await revealAnimation();
		const from = parseCircle((reveal.effect as KeyframeEffect).getKeyframes()[0]?.clipPath);
		const { left, top, width, height } = icon.getBoundingClientRect();
		expect(from.x).toBeCloseTo(left + width / 2);
		expect(from.y).toBeCloseTo(top + height / 2);
		expect(document.documentElement).toHaveClass("dark");
		expect(item).toHaveAccessibleName("Theme: Switch to light theme (system default)");
		expect(screen.getByRole("menu")).toBeInTheDocument();
	});
});

describe("useThemeToggle theme swap in Chromium", () => {
	test("the new theme grows in a circle from a ThemeSwitcherIcon placed first, and the icon keeps its swap", async () => {
		function ThemeItem() {
			const toggle = useThemeToggle();
			return (
				<DropdownMenu.Item disabled={toggle.disabled} onSelect={toggle.onSelect}>
					<ThemeSwitcherIcon />
					Theme
				</DropdownMenu.Item>
			);
		}
		render(
			<ThemeProvider>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>Account</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<ThemeItem />
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</ThemeProvider>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Account" }));
		const item = await screen.findByRole("menuitem", { name: "Theme" });
		const icon = item.querySelector('[data-slot~="theme-switcher-icon"]');
		if (icon == null) {
			throw new Error("the item renders no icon");
		}
		await userEvent.click(item);

		const reveal = await revealAnimation();
		const from = parseCircle((reveal.effect as KeyframeEffect).getKeyframes()[0]?.clipPath);
		const { left, top, width, height } = icon.getBoundingClientRect();
		expect(from.x).toBeCloseTo(left + width / 2);
		expect(from.y).toBeCloseTo(top + height / 2);
		expect(document.documentElement).toHaveClass("dark");
		expect(screen.getByRole("menu")).toBeInTheDocument();
		// Why check during the reveal: the swap cancels every other transition.
		expect(document.documentElement).toHaveAttribute("data-theme-transition");
		const swap = icon.firstElementChild;
		if (swap == null) {
			throw new Error("the icon renders no swap");
		}
		const iconMotion = document
			.getAnimations()
			.filter(
				(animation) =>
					animation instanceof CSSTransition &&
					animation.effect instanceof KeyframeEffect &&
					animation.effect.target === swap,
			);
		expect(iconMotion.map((animation) => animation.playState)).toEqual(["running"]);
	});
});

/**
 * A palette-like dialog with one button that sets the dark theme and closes
 * the dialog in the same press, with no `origin`.
 */
function DarkThemeDialog() {
	const [, setTheme] = useTheme();
	const [open, setOpen] = useState(true);
	return (
		<Dialog.Root open={open} onOpenChange={setOpen}>
			<Dialog.Content>
				<Dialog.Title>Palette</Dialog.Title>
				<button
					type="button"
					onClick={() => {
						setTheme("dark");
						setOpen(false);
					}}
				>
					Use Dark theme
				</button>
			</Dialog.Content>
		</Dialog.Root>
	);
}

describe("setTheme theme swap in Chromium", () => {
	test("with no origin, the new theme grows from the focused element, and a closing dialog leaves at once", async () => {
		render(
			<ThemeProvider>
				<DarkThemeDialog />
			</ThemeProvider>,
		);
		const button = await screen.findByRole("button", { name: "Use Dark theme" });
		button.focus();
		const { left, top, width, height } = button.getBoundingClientRect();
		await userEvent.click(button);

		const reveal = await revealAnimation();
		const from = parseCircle((reveal.effect as KeyframeEffect).getKeyframes()[0]?.clipPath);
		expect(from.x).toBeCloseTo(left + width / 2);
		expect(from.y).toBeCloseTo(top + height / 2);
		expect(document.documentElement).toHaveClass("dark");
		// An exit animation of the panel or the backdrop would leave the dialog in the old snapshot.
		expect(document.querySelector('[data-slot~="dialog-positioner"]')).toBeNull();
	});
});
