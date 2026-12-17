import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import * as ClampedText from "./clamped-text-parts.js";

let styleElement: HTMLStyleElement;

// Why all of mantle.css: the overflow test, the clamp, and the fade are `@utility`
// rules and keyframes there, and a hand-written copy keeps passing when one breaks.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = await commands.tailwindCss("./clamped-text.tsx", { mantleCss: true });
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

afterEach(async () => {
	await commands.emulateMedia({ reducedMotion: "no-preference" });
});

const long = Array.from({ length: 40 }, (_, index) => `word${index}`).join(" ");

/** 20px lines, so three lines are 60px. */
const containerStyle = { width: 200, font: "16px/20px sans-serif" };

function Clamped({ text }: { text: string }) {
	return (
		<ClampedText.Root lines={3}>
			<ClampedText.Text data-testid="text">{text}</ClampedText.Text>
			<ClampedText.Trigger />
		</ClampedText.Root>
	);
}

/**
 * Waits two frames. Why: Chromium and Firefox make a scroll timeline active in
 * the frame after it mounts, before any script of a page that hydrates runs.
 */
async function nextFrames() {
	await new Promise(requestAnimationFrame);
	await new Promise(requestAnimationFrame);
}

function textElement() {
	return screen.getByTestId("text");
}

test("text that fits shows whole and renders no trigger", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text="short" />
		</div>,
	);
	await nextFrames();

	expect(textElement().getBoundingClientRect().height).toBe(20);
	expect(screen.queryByRole("button")).toBeNull();
});

test("long text shows three lines and a trigger that controls it", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);

	const trigger = await screen.findByRole("button", { name: "Show all" });
	expect(textElement().getBoundingClientRect().height).toBe(60);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(trigger).toHaveAttribute("aria-controls", textElement().id);
});

test("the server HTML decides the trigger before any script runs", async () => {
	const container = document.createElement("div");
	Object.assign(container.style, { width: "200px", font: "16px/20px sans-serif" });
	container.innerHTML = [
		renderToString(<Clamped text="short" />),
		renderToString(<Clamped text={long} />),
	].join("");
	document.body.appendChild(container);
	await nextFrames();

	try {
		const [fits, cut] = [...container.querySelectorAll("[data-slot~='clamped-text-trigger']")];
		expect(fits && getComputedStyle(fits).display).toBe("none");
		expect(cut && getComputedStyle(cut).display).not.toBe("none");
	} finally {
		container.remove();
	}
});

test("the trigger opens and closes the text", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	const text = textElement();

	await userEvent.click(await screen.findByRole("button", { name: "Show all" }));

	const trigger = screen.getByRole("button", { name: "Show less" });
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect.poll(() => text.getBoundingClientRect().height).toBe(text.scrollHeight);

	await userEvent.click(trigger);

	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(trigger).toHaveFocus();
	// Why each frame: the close starts at full height, where the text fits, and a
	// trigger that hid for one frame would drop the focus.
	while (text.getBoundingClientRect().height > 60) {
		expect(getComputedStyle(trigger).display).not.toBe("none");
		await new Promise(requestAnimationFrame);
	}
	await nextFrames();
	expect(getComputedStyle(trigger).display).not.toBe("none");
	expect(trigger).toHaveAccessibleName("Show all");
});

test("the trigger hides when a wider container fits the text, with no render", async () => {
	render(
		<div data-testid="container" style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	const trigger = await screen.findByRole("button", { name: "Show all" });

	screen.getByTestId("container").style.width = "2000px";

	await expect.poll(() => getComputedStyle(trigger).display).toBe("none");
});

test("a scroll into a cut line, as focus makes, opens the text at full height at once", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	await nextFrames();
	const text = textElement();
	const fullHeight = text.scrollHeight;

	// Why a scroll: focus that moves into a cut line scrolls the clipped box.
	text.scrollTop = 20;

	await expect.poll(() => text.hasAttribute("data-open")).toBe(true);
	// Why no poll: a height that eased open would read short here.
	expect(text.getBoundingClientRect().height).toBe(fullHeight);
	expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
});

test("reduced motion opens the text at once", async () => {
	await commands.emulateMedia({ reducedMotion: "reduce" });
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	const text = textElement();

	await userEvent.click(await screen.findByRole("button", { name: "Show all" }));

	expect(text.getBoundingClientRect().height).toBe(text.scrollHeight);
});

test("the open text eases its height", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	const text = textElement();

	await userEvent.click(await screen.findByRole("button", { name: "Show all" }));

	const transitions = text
		.getAnimations()
		.filter((animation) => animation instanceof CSSTransition)
		.map((animation) => animation.transitionProperty);
	// Why only engines with `calc-size()`: elsewhere the box opens at once.
	const expected = CSS.supports("height", "calc-size(auto, size)") ? ["height"] : [];
	expect(transitions).toEqual(expected);
});

test("an `asChild` trigger keeps the ARIA wiring and hides while the text fits", async () => {
	render(
		<div data-testid="container" style={containerStyle}>
			<ClampedText.Root>
				<ClampedText.Text data-testid="text">{long}</ClampedText.Text>
				<ClampedText.Trigger asChild>
					{/* Why the display: a slotted mantle `Button` sets its own, which must not win. */}
					<button type="button" style={{ display: "inline-flex" }}>
						Read the rule
					</button>
				</ClampedText.Trigger>
			</ClampedText.Root>
		</div>,
	);
	const trigger = await screen.findByRole("button", { name: "Read the rule" });
	expect(trigger).toHaveAttribute("aria-controls", textElement().id);

	await userEvent.click(trigger);
	expect(trigger).toHaveAttribute("aria-expanded", "true");

	await userEvent.click(trigger);
	screen.getByTestId("container").style.width = "2000px";
	await expect.poll(() => getComputedStyle(trigger).display).toBe("none");
});

test("a closed outer root leaves an open inner trigger in place", async () => {
	render(
		<div style={containerStyle}>
			<ClampedText.Root lines={8}>
				<ClampedText.Text>
					<ClampedText.Root lines={1}>
						<ClampedText.Text>{long}</ClampedText.Text>
						<ClampedText.Trigger />
					</ClampedText.Root>
				</ClampedText.Text>
			</ClampedText.Root>
		</div>,
	);
	const trigger = await screen.findByRole("button", { name: "Show all" });

	await userEvent.click(trigger);
	await nextFrames();

	expect(getComputedStyle(trigger).display).not.toBe("none");
	expect(trigger).toHaveAccessibleName("Show less");
});

test("without scroll timelines, a text change past the clamp updates the trigger", async () => {
	// Why: the fallback runs only where `CSS.supports` reports no scroll timelines.
	// Why one line: the box keeps its 20px height, so no resize reports the change.
	const supports = CSS.supports.bind(CSS);
	vi.spyOn(CSS, "supports").mockImplementation((property: string, value?: string) => {
		if (value == null) {
			return supports(property);
		}
		return property === "animation-timeline" ? false : supports(property, value);
	});
	const { rerender } = render(
		<div style={containerStyle}>
			<ClampedText.Root data-testid="root" lines={1}>
				<ClampedText.Text>short</ClampedText.Text>
			</ClampedText.Root>
		</div>,
	);
	const root = screen.getByTestId("root");

	rerender(
		<div style={containerStyle}>
			<ClampedText.Root data-testid="root" lines={1}>
				<ClampedText.Text>{long}</ClampedText.Text>
			</ClampedText.Root>
		</div>,
	);
	await expect.poll(() => root.hasAttribute("data-overflowing")).toBe(true);

	rerender(
		<div style={containerStyle}>
			<ClampedText.Root data-testid="root" lines={1}>
				<ClampedText.Text>still short</ClampedText.Text>
			</ClampedText.Root>
		</div>,
	);
	await expect.poll(() => root.hasAttribute("data-overflowing")).toBe(false);
});
