"use client";

import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { startTransition, useEffect, useState } from "react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands } from "vitest/browser";
import * as Accordion from "./accordion-parts.js";

/**
 * Coverage that needs Chromium. happy-dom has no `onbeforematch`, so only a real
 * browser reaches the `hidden="until-found"` branch through native detection.
 * happy-dom also reports `offsetHeight` as zero, so only a real layout can show
 * that the reveal handler un-clips the region.
 */

let styleElement: HTMLStyleElement;

// Why the compiled CSS: the reveal opens the box through its classes, and a
// hand-written copy keeps passing when one breaks. Why the button rule: it is
// Tailwind's preflight, which gives the button the line height of its parent.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = `button { font: inherit; }\n${await commands.tailwindCss("./accordion.tsx")}`;
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

describe("Accordion (browser)", () => {
	const items = (
		<>
			<Accordion.Item value="a">
				<Accordion.Trigger>
					Trigger A
					<Accordion.TriggerIcon />
				</Accordion.Trigger>
				<Accordion.Content>
					<Accordion.Body>Body of section A</Accordion.Body>
				</Accordion.Content>
			</Accordion.Item>
			<Accordion.Item value="b">
				<Accordion.Trigger>
					Trigger B
					<Accordion.TriggerIcon />
				</Accordion.Trigger>
				<Accordion.Content>
					<Accordion.Body>Body of section B</Accordion.Body>
				</Accordion.Content>
			</Accordion.Item>
		</>
	);

	const regionFor = (text: string) =>
		screen.getByText(text).closest('[data-slot="accordion-content"]');

	test('find-in-page reveal: collapsed content carries hidden="until-found" and "beforematch" opens it', async () => {
		render(
			<Accordion.Root type="single" defaultValue="">
				{items}
			</Accordion.Root>,
		);

		const region = regionFor("Body of section A");
		expect(region).not.toBeNull();
		// Collapsed content stays in the DOM, kept findable via hidden="until-found".
		await waitFor(() => expect(region).toHaveAttribute("hidden", "until-found"));
		// `inert` would hide the text from find-in-page, so it must not coexist.
		expect(region).not.toHaveAttribute("inert");

		// The browser fires `beforematch` on the element right before it reveals a
		// find-in-page match; that opens the section and clears the hidden attribute.
		region?.dispatchEvent(new Event("beforematch", { bubbles: true }));
		await waitFor(() => expect(region).not.toHaveAttribute("hidden"));
		// Why wait: the state change renders in a later task in WebKit. The next
		// test pins the synchronous part, the unhidden box.
		await waitFor(() => expect(region).toHaveAttribute("data-open"));
	});

	test('"beforematch" opens the content at full size before the next frame', async () => {
		render(
			<Accordion.Root type="single" defaultValue="">
				{items}
			</Accordion.Root>,
		);

		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}
		expect(region.offsetHeight).toBe(0);

		region.dispatchEvent(new Event("beforematch", { bubbles: true }));
		// Why a microtask and no frame: the browser scrolls to the match and paints
		// its highlight in the next frame, so the box must be open before it.
		await Promise.resolve();

		expect(region).toHaveAttribute("data-open");
		expect(region).not.toHaveAttribute("hidden");
		// Why the full height: an eased open would start the box at zero and clip the match.
		expect(region.offsetHeight).toBe(region.scrollHeight);
		expect(getComputedStyle(region).opacity).toBe("1");
		// The reveal turns the transition off only for its own flush.
		expect(getComputedStyle(region).transitionProperty).toContain("height");
	});

	test("a find-in-page reveal keeps the consumer's inline transition", () => {
		render(
			<Accordion.Root type="single" defaultValue="">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content style={{ transition: "color 300ms" }}>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);

		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}
		// The closed item's layout effect runs on mount and must leave the style alone.
		expect(region.style.transition).toBe("color 300ms");

		region.dispatchEvent(new Event("beforematch", { bubbles: true }));

		expect(region.style.transition).toBe("color 300ms");
	});

	test("a find-in-page reveal keeps the consumer's inline transition longhand", () => {
		render(
			<Accordion.Root type="single" defaultValue="">
				<Accordion.Item value="a">
					<Accordion.Trigger>Trigger A</Accordion.Trigger>
					<Accordion.Content style={{ transitionDuration: "500ms" }}>
						<Accordion.Body>Body of section A</Accordion.Body>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>,
		);

		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}

		region.dispatchEvent(new Event("beforematch", { bubbles: true }));

		// Why a longhand: with only one longhand set, the `transition` shorthand reads
		// as empty, so a reveal that saves and restores the shorthand deletes it.
		expect(region.style.transitionDuration).toBe("500ms");
		expect(region.style.transitionProperty).toBe("");
	});

	test('closing a "beforematch"-revealed section hides it until found again', async () => {
		const user = userEvent.setup();
		render(
			<Accordion.Root type="single" defaultValue="">
				{items}
			</Accordion.Root>,
		);

		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}

		region.dispatchEvent(new Event("beforematch", { bubbles: true }));
		await waitFor(() => expect(region).toHaveAttribute("data-open"));

		await user.click(screen.getByRole("button", { name: /Trigger A/ }));

		await waitFor(() => expect(region).not.toHaveAttribute("data-open"));
		expect(region.style.transition).toBe("");
		expect(region).toHaveAttribute("hidden", "until-found");
	});

	// A fragment link reveals the content the same way find-in-page does: the
	// browser fires `beforematch`, then removes `hidden`.
	const revealByFragment = async (id: string, check: () => Promise<void>) => {
		window.location.hash = `#${id}`;
		try {
			await check();
		} finally {
			history.replaceState(null, "", window.location.pathname);
		}
	};

	const ControlledItem = ({
		value,
		onValueChange,
	}: {
		value: string;
		onValueChange: (value: string) => void;
	}) => (
		<Accordion.Root type="single" value={value} onValueChange={onValueChange}>
			<Accordion.Item value="a">
				<Accordion.Trigger>Trigger A</Accordion.Trigger>
				<Accordion.Content>
					<Accordion.Body id="controlled-a">Body of section A</Accordion.Body>
				</Accordion.Content>
			</Accordion.Item>
		</Accordion.Root>
	);

	test("a controlled root that refuses a find-in-page reveal hides the content again", async () => {
		const onValueChange = vi.fn<(value: string) => void>();
		render(<ControlledItem value="" onValueChange={onValueChange} />);
		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}
		await waitFor(() => expect(region).toHaveAttribute("hidden", "until-found"));

		await revealByFragment("controlled-a", async () => {
			await vi.waitFor(() => expect(onValueChange.mock.calls).toEqual([["a"]]));
			await vi.waitFor(() => expect(region).toHaveAttribute("hidden", "until-found"));
		});
		// A close slide would keep the refused content visible and interactive.
		expect(region.getAnimations()).toEqual([]);
		expect(screen.getByRole("button", { name: "Trigger A" })).toHaveAttribute(
			"aria-expanded",
			"false",
		);
		expect(region).not.toHaveAttribute("data-open");
		expect(region.offsetHeight).toBe(0);
	});

	test("a controlled root that accepts a find-in-page reveal in a transition never hides it again", async () => {
		const Transitioned = () => {
			const [value, setValue] = useState("");
			return (
				<ControlledItem
					value={value}
					onValueChange={(next) => {
						startTransition(() => {
							setValue(next);
						});
					}}
				/>
			);
		};
		render(<Transitioned />);
		const region = regionFor("Body of section A");
		if (!(region instanceof HTMLElement)) {
			throw new Error("expected the content region to be an HTMLElement");
		}
		await waitFor(() => expect(region).toHaveAttribute("hidden", "until-found"));
		const hiddenValues: (string | null)[] = [];
		const observer = new MutationObserver(() => {
			hiddenValues.push(region.getAttribute("hidden"));
		});
		observer.observe(region, { attributeFilter: ["hidden"] });

		await revealByFragment("controlled-a", async () => {
			await vi.waitFor(() => expect(region).toHaveAttribute("data-open"));
			// Why three frames: a refusal hides the content in the second one.
			await new Promise((resolve) => {
				requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			});
		});
		observer.disconnect();
		expect(hiddenValues).not.toContain("until-found");
		expect(region.offsetHeight).toBeGreaterThan(0);
		expect(screen.getByRole("button", { name: "Trigger A" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
	});

	test("a reveal from a React effect opens the section without a React error", async () => {
		const errors = vi.spyOn(console, "error").mockImplementation(() => {});
		const RevealOnMount = () => {
			useEffect(() => {
				window.location.hash = "#effect-a";
			}, []);
			return (
				<Accordion.Root type="single" defaultValue="">
					<Accordion.Item value="a">
						<Accordion.Trigger>Trigger A</Accordion.Trigger>
						<Accordion.Content>
							<Accordion.Body id="effect-a">Body of section A</Accordion.Body>
						</Accordion.Content>
					</Accordion.Item>
				</Accordion.Root>
			);
		};
		try {
			render(<RevealOnMount />);
			await vi.waitFor(() => {
				expect(screen.getByRole("button", { name: "Trigger A" })).toHaveAttribute(
					"aria-expanded",
					"true",
				);
			});
			expect(errors).not.toHaveBeenCalled();
		} finally {
			errors.mockRestore();
			history.replaceState(null, "", window.location.pathname);
		}
	});

	const verticalCenter = (rect: DOMRect) => rect.top + rect.height / 2;

	// Why 1px: glyph boxes round differently per platform font, up to 0.5px from the
	// line box center on Linux. A misaligned icon is off by 2px or more.
	const expectCentersAligned = (a: DOMRect, b: DOMRect) => {
		expect(Math.abs(verticalCenter(a) - verticalCenter(b))).toBeLessThanOrEqual(1);
	};

	const iconRect = () => {
		const icon = document.querySelector('[data-slot~="accordion-trigger-icon"]');
		if (!icon) {
			throw new Error("expected the trigger icon");
		}
		return icon.getBoundingClientRect();
	};

	test("TriggerIcon centers on the first line of a wrapped label", () => {
		const label = "What happens when I run out of usage credit on Hobbyist?";
		render(
			<div style={{ width: 200, font: "16px/24px sans-serif" }}>
				<Accordion.Root>
					<Accordion.Item value="a">
						<Accordion.Trigger>
							{label}
							<Accordion.TriggerIcon />
						</Accordion.Trigger>
					</Accordion.Item>
				</Accordion.Root>
			</div>,
		);

		const range = document.createRange();
		// The text node alone, so the icon box is not one of the rects.
		const text = screen.getByRole("button", { name: label }).firstChild;
		if (!text) {
			throw new Error("expected the label text node");
		}
		range.selectNodeContents(text);
		const lines = [...range.getClientRects()];
		const firstLine = lines[0];
		if (!firstLine) {
			throw new Error("expected the label to render a line box");
		}
		expect(lines.length).toBeGreaterThan(1);
		expectCentersAligned(iconRect(), firstLine);
	});

	test("TriggerIcon centers with children shorter than one trigger line", () => {
		render(
			<div style={{ font: "16px/24px sans-serif" }}>
				<Accordion.Root>
					<Accordion.Item value="a">
						<Accordion.Trigger>
							<span className="text-sm">on_tcp_connect</span>
							<Accordion.TriggerIcon />
						</Accordion.Trigger>
					</Accordion.Item>
				</Accordion.Root>
			</div>,
		);

		const labelRect = screen.getByText("on_tcp_connect").getBoundingClientRect();
		expectCentersAligned(iconRect(), labelRect);
	});
});
