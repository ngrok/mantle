import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { nodeServerHtml } from "../../test-utils/node-server-html.js";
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
		nodeServerHtml(<Clamped text="short" />),
		nodeServerHtml(<Clamped text={long} />),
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

test("closed text that a server with a DOM wrote as plain `hidden` still shows its clamp", async () => {
	const container = document.createElement("div");
	Object.assign(container.style, { width: "200px", font: "16px/20px sans-serif" });
	container.innerHTML = renderToString(<Clamped text={long} />);
	document.body.appendChild(container);

	try {
		const text = container.querySelector("[data-slot~='clamped-text-text']");
		expect(text?.getAttribute("hidden")).toBe("");
		expect(text?.getBoundingClientRect().height).toBe(60);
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

test("find in page opens the closed text at full height at once", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	await screen.findByRole("button", { name: "Show all" });
	const text = textElement();
	const fullHeight = text.scrollHeight;

	// Why: each engine here has `beforematch`, and the attribute must not hide the clamp.
	expect(text.getAttribute("hidden")).toBe("until-found");
	expect(text.getBoundingClientRect().height).toBe(60);
	expect(text).toHaveTextContent("word39");

	// Why a dispatch: a test cannot drive the browser's find bar. Why a microtask
	// and no frame: the browser scrolls to the match in the next frame.
	text.dispatchEvent(new Event("beforematch"));
	await Promise.resolve();

	expect(text.getBoundingClientRect().height).toBe(fullHeight);
	expect(text.hasAttribute("hidden")).toBe(false);
	expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
});

test("the default trigger keeps its width when its label swaps", async () => {
	render(
		<div style={containerStyle}>
			<Clamped text={long} />
		</div>,
	);
	const trigger = await screen.findByRole("button", { name: "Show all" });
	const width = trigger.getBoundingClientRect().width;

	await userEvent.click(trigger);

	expect(trigger).toHaveAccessibleName("Show less");
	expect(trigger.getBoundingClientRect().width).toBe(width);

	await userEvent.click(trigger);

	// Why: a `<button>` centers its text, which would push the shorter label in.
	const label = document.createRange();
	label.selectNodeContents(screen.getByText("Show all"));
	expect(label.getBoundingClientRect().left).toBe(trigger.getBoundingClientRect().left);
});

test("a 1px overhang shows no trigger and no fade, and 2px shows both", async () => {
	// Why a block child: it overhangs the 60px clamp by an exact amount.
	function Overhang({ height }: { height: number }) {
		return (
			<div style={containerStyle}>
				<ClampedText.Root lines={3}>
					<ClampedText.Text data-testid="text">
						<div style={{ height }} />
					</ClampedText.Text>
					<ClampedText.Trigger />
				</ClampedText.Root>
			</div>
		);
	}
	const { rerender } = render(<Overhang height={61} />);
	await nextFrames();

	expect(screen.queryByRole("button")).toBeNull();
	expect(getComputedStyle(textElement()).maskImage).toBe("none");

	rerender(<Overhang height={62} />);

	await screen.findByRole("button", { name: "Show all" });
	// Why only engines with scroll timelines: elsewhere no line fades.
	const fades = CSS.supports("animation-timeline", "scroll()");
	await expect.poll(() => getComputedStyle(textElement()).maskImage !== "none").toBe(fades);
});

test("closing text taller than the screen keeps the trigger on screen", async () => {
	const longer = Array.from({ length: 2000 }, (_, index) => `word${index}`).join(" ");
	render(
		<div style={containerStyle}>
			<Clamped text={longer} />
			{/* Why: a page that ends at the trigger clamps the scroll and hides the bug. */}
			<div style={{ height: 5000 }} />
		</div>,
	);
	await userEvent.click(await screen.findByRole("button", { name: "Show all" }));
	const trigger = screen.getByRole("button", { name: "Show less" });
	await expect
		.poll(() => textElement().getBoundingClientRect().height)
		.toBeGreaterThan(window.innerHeight);
	trigger.scrollIntoView({ block: "end" });

	await userEvent.click(trigger);
	await expect.poll(() => textElement().getBoundingClientRect().height).toBe(60);

	const { top, bottom } = trigger.getBoundingClientRect();
	expect(top).toBeGreaterThanOrEqual(0);
	expect(bottom).toBeLessThanOrEqual(window.innerHeight);
	expect(trigger).toHaveFocus();
	window.scrollTo(0, 0);
});

test("a close through the `open` prop keeps focus on the trigger", async () => {
	const { rerender } = render(
		<div style={containerStyle}>
			<ClampedText.Root open>
				<ClampedText.Text data-testid="text">{long}</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
		</div>,
	);
	const trigger = screen.getByRole("button", { name: "Show less" });
	trigger.focus();

	rerender(
		<div style={containerStyle}>
			<ClampedText.Root open={false}>
				<ClampedText.Text data-testid="text">{long}</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
		</div>,
	);
	await nextFrames();

	expect(trigger).toHaveFocus();
	expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("a root that refuses a focus open shows the first lines and the trigger once focus leaves", async () => {
	render(
		<div style={containerStyle}>
			<ClampedText.Root open={false} onOpenChange={() => {}}>
				<ClampedText.Text data-testid="text">
					{long} <a href="#end">End</a>
				</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
			<button type="button">After</button>
		</div>,
	);
	await nextFrames();
	const text = textElement();

	screen.getByRole("link", { name: "End" }).focus();
	await vi.waitFor(() => {
		expect(text.scrollTop).toBeGreaterThan(0);
	});
	await nextFrames();
	screen.getByRole("button", { name: "After" }).focus();
	await nextFrames();

	expect(text.scrollTop).toBe(0);
	expect(text).not.toHaveAttribute("data-open");
	expect(screen.getByRole("button", { name: "Show all" })).toBeVisible();
});

test("a root that refuses a fragment match is asked once and shows its first lines", async () => {
	const onOpenChange = vi.fn<(open: boolean) => void>();
	render(
		<div style={containerStyle}>
			<a href="#clamped-tail">Go</a>
			<ClampedText.Root lines={1} open={false} onOpenChange={onOpenChange}>
				<ClampedText.Text data-testid="text">
					first
					<br />
					second
					<br />
					<span id="clamped-tail">third</span>
				</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
		</div>,
	);
	await nextFrames();

	await userEvent.click(screen.getByRole("link", { name: "Go" }));
	await vi.waitFor(() => {
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});
	await nextFrames();
	await nextFrames();

	expect(onOpenChange).toHaveBeenLastCalledWith(true);
	expect(textElement().scrollTop).toBe(0);
	expect(screen.getByRole("button", { name: "Show all" })).toBeVisible();
	history.replaceState(null, "", window.location.pathname);
});

test("a fragment link focuses a link in text that fits", async () => {
	render(
		<div style={containerStyle}>
			<a href="#clamped-short">Go</a>
			<ClampedText.Root>
				<ClampedText.Text>
					<a href="#clamped-short" id="clamped-short">
						Short
					</a>
				</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
		</div>,
	);
	await nextFrames();

	await userEvent.click(screen.getByRole("link", { name: "Go" }));
	await nextFrames();
	await nextFrames();

	expect(screen.getByRole("link", { name: "Short" })).toHaveFocus();
	history.replaceState(null, "", window.location.pathname);
});

test("in Tailwind's important mode, a slotted trigger still hides while the text fits", async () => {
	const important = document.createElement("style");
	// Why the layer: important mode marks each utility important in the `utilities` layer.
	important.textContent = "@layer utilities { .inline-flex { display: inline-flex !important; } }";
	document.head.append(important);
	render(
		<div style={containerStyle}>
			<ClampedText.Root>
				<ClampedText.Text>short</ClampedText.Text>
				<ClampedText.Trigger asChild>
					<button type="button" className="inline-flex">
						Read
					</button>
				</ClampedText.Trigger>
			</ClampedText.Root>
		</div>,
	);
	await nextFrames();

	expect(screen.queryByRole("button")).toBeNull();
	important.remove();
});

test("a root that refuses a smooth focus scroll is asked once", async () => {
	const onOpenChange = vi.fn<(open: boolean) => void>();
	render(
		<div style={containerStyle}>
			<ClampedText.Root lines={2} open={false} onOpenChange={onOpenChange}>
				<ClampedText.Text data-testid="text" style={{ scrollBehavior: "smooth" }}>
					{long} {long} {long} <a href="#end">End</a>
				</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
			<button type="button">After</button>
		</div>,
	);
	await nextFrames();
	const text = textElement();

	screen.getByRole("link", { name: "End" }).focus();
	await vi.waitFor(() => {
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});
	await nextFrames();
	await nextFrames();
	screen.getByRole("button", { name: "After" }).focus();
	await vi.waitFor(() => {
		expect(text.scrollTop).toBe(0);
	});
	await nextFrames();

	expect(onOpenChange).toHaveBeenCalledTimes(1);
	expect(onOpenChange).toHaveBeenLastCalledWith(true);
});

test("a root that refuses a focus open keeps the scroll while focus moves between links in the text", async () => {
	const onOpenChange = vi.fn<(open: boolean) => void>();
	render(
		<div style={containerStyle}>
			<ClampedText.Root lines={2} open={false} onOpenChange={onOpenChange}>
				<ClampedText.Text data-testid="text">
					{long} <a href="#two">Two</a> word <a href="#one">One</a>
				</ClampedText.Text>
				<ClampedText.Trigger />
			</ClampedText.Root>
			<button type="button">After</button>
		</div>,
	);
	await nextFrames();
	const text = textElement();

	screen.getByRole("link", { name: "One" }).focus();
	await vi.waitFor(() => {
		expect(text.scrollTop).toBeGreaterThan(0);
	});
	await nextFrames();
	const offset = text.scrollTop;
	// Why "Two" sits just before "One": it shows at this offset, so focus has no reason to scroll.
	screen.getByRole("link", { name: "Two" }).focus();
	await nextFrames();
	expect(text.scrollTop).toBe(offset);
	expect(onOpenChange).toHaveBeenCalledTimes(1);

	screen.getByRole("button", { name: "After" }).focus();
	await nextFrames();
	expect(text.scrollTop).toBe(0);
});
