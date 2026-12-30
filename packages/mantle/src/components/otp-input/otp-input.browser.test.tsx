"use client";

import { render, screen } from "@testing-library/react";
import type { ClipboardEvent, ComponentProps } from "react";
import { userEvent } from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent as browserUser } from "vitest/browser";
import * as Field from "../field/field-parts.js";
import * as OtpInput from "./otp-input-parts.js";
import { REGEXP_ONLY_CHARS, REGEXP_ONLY_DIGITS } from "./patterns.js";

/**
 * Render an OTP input with `maxLength` slots (default 6) in two equal groups.
 * Returns the native input that takes keystrokes and paste, and the slots.
 */
type RenderOtpProps = {
	defaultValue?: string;
	maxLength?: ComponentProps<typeof OtpInput.Root>["maxLength"];
	minLength?: number;
	disabled?: boolean;
	readOnly?: boolean;
	pattern?: string;
	onChange?: (value: string) => void;
	onComplete?: (value: string) => void;
	pasteTransformer?: (pasted: string) => string;
};

function renderOtp({ maxLength = 6, ...props }: RenderOtpProps = {}) {
	const indexes = ([0, 1, 2, 3, 4, 5, 6, 7] as const).slice(0, maxLength);
	const result = render(
		<OtpInput.Root maxLength={maxLength} aria-label="otp" inputMode="text" {...props}>
			<OtpInput.Group>
				{indexes.slice(0, maxLength / 2).map((index) => (
					<OtpInput.Slot key={index} index={index} />
				))}
			</OtpInput.Group>
			<OtpInput.Separator />
			<OtpInput.Group>
				{indexes.slice(maxLength / 2).map((index) => (
					<OtpInput.Slot key={index} index={index} />
				))}
			</OtpInput.Group>
		</OtpInput.Root>,
	);

	const input = screen.getByRole<HTMLInputElement>("textbox", { name: "otp" });
	const slots = [...result.container.querySelectorAll('[data-slot="otp-input-slot"]')];

	return { ...result, input, slots };
}

describe("OtpInput (browser)", () => {
	test("typing fills slots in order and exposes the typed characters via context", async () => {
		const user = userEvent.setup();
		const { input, slots } = renderOtp();

		await user.click(input);
		await user.keyboard("123");

		expect(input).toHaveValue("123");
		expect(slots[0]).toHaveTextContent("1");
		expect(slots[1]).toHaveTextContent("2");
		expect(slots[2]).toHaveTextContent("3");
		expect(slots[3]).toHaveTextContent("");
	});

	test("backspace removes the last character", async () => {
		const user = userEvent.setup();
		const { input, slots } = renderOtp();

		await user.click(input);
		await user.keyboard("12{Backspace}");

		expect(input).toHaveValue("1");
		expect(slots[0]).toHaveTextContent("1");
		expect(slots[1]).toHaveTextContent("");
	});

	test("onChange is called with each new value", async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn<(value: string) => void>();
		const { input } = renderOtp({ onChange: handleChange });

		await user.click(input);
		await user.keyboard("ab");

		expect(handleChange).toHaveBeenCalledTimes(2);
		expect(handleChange).toHaveBeenNthCalledWith(1, "a");
		expect(handleChange).toHaveBeenLastCalledWith("ab");
	});

	test("onComplete fires when the final slot is filled", async () => {
		const user = userEvent.setup();
		const handleComplete = vi.fn<(value: string) => void>();
		const { input } = renderOtp({ onComplete: handleComplete });

		await user.click(input);
		await user.keyboard("12345");
		expect(handleComplete).not.toHaveBeenCalled();

		await user.keyboard("6");
		expect(handleComplete).toHaveBeenCalledTimes(1);
		expect(handleComplete).toHaveBeenCalledWith("123456");
	});

	test("disabled prevents typing", async () => {
		const user = userEvent.setup();
		const { input, slots } = renderOtp({ disabled: true });

		expect(input).toBeDisabled();

		await user.click(input);
		await user.keyboard("123");

		expect(input).toHaveValue("");
		expect(slots[0]).toHaveTextContent("");
	});

	test("pattern restricts accepted characters: letters are rejected when REGEXP_ONLY_DIGITS is set", async () => {
		const user = userEvent.setup();
		const { input, slots } = renderOtp({ pattern: REGEXP_ONLY_DIGITS });

		await user.click(input);
		await user.keyboard("1a2b3");

		expect(input).toHaveValue("123");
		expect(slots[0]).toHaveTextContent("1");
		expect(slots[1]).toHaveTextContent("2");
		expect(slots[2]).toHaveTextContent("3");
	});

	describe("paste", () => {
		test("pasting a full code fills every slot and triggers onComplete", async () => {
			const user = userEvent.setup();
			const handleComplete = vi.fn<(value: string) => void>();
			const { input, slots } = renderOtp({ onComplete: handleComplete });

			await user.click(input);
			await user.paste("987654");

			expect(input).toHaveValue("987654");
			expect(slots[0]).toHaveTextContent("9");
			expect(slots[1]).toHaveTextContent("8");
			expect(slots[2]).toHaveTextContent("7");
			expect(slots[3]).toHaveTextContent("6");
			expect(slots[4]).toHaveTextContent("5");
			expect(slots[5]).toHaveTextContent("4");
			expect(handleComplete).toHaveBeenCalledExactlyOnceWith("987654");
		});

		test("pasting more than maxLength is truncated to maxLength", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp();

			await user.click(input);
			await user.paste("1234567890");

			expect(input).toHaveValue("123456");
		});

		test("pasting a partial code fills only the corresponding slots", async () => {
			const user = userEvent.setup();
			const { input, slots } = renderOtp();

			await user.click(input);
			await user.paste("42");

			expect(input).toHaveValue("42");
			expect(slots[0]).toHaveTextContent("4");
			expect(slots[1]).toHaveTextContent("2");
			expect(slots[2]).toHaveTextContent("");
		});

		test("pasteTransformer rewrites the pasted value before it is consumed", async () => {
			const user = userEvent.setup();
			// e.g. strip dashes/spaces from "123-456" → "123456"
			// oxlint-disable-next-line consistent-function-scoping -- Why: the transformer reads best beside the test that passes it.
			const pasteTransformer = (pasted: string) => pasted.replace(/[\s-]/g, "");
			const { input } = renderOtp({ pasteTransformer });

			await user.click(input);
			await user.paste("123-456");

			expect(input).toHaveValue("123456");
		});

		test("a controlled parent that keeps its value keeps the input on that value after a transformed paste", async () => {
			const user = userEvent.setup();
			const { container } = render(
				<OtpInput.Root
					maxLength={3}
					aria-label="otp"
					value="123"
					onChange={() => {}}
					pasteTransformer={(pasted) => pasted.trim()}
				>
					<OtpInput.Group>
						<OtpInput.Slot index={0} />
						<OtpInput.Slot index={1} />
						<OtpInput.Slot index={2} />
					</OtpInput.Group>
				</OtpInput.Root>,
			);
			const input = screen.getByRole("textbox", { name: "otp" });

			await user.click(input);
			await user.paste(" 9 ");

			expect(input).toHaveValue("123");
			expect(container.querySelectorAll('[data-slot="otp-input-slot"]')[2]).toHaveTextContent("3");
		});

		test.each([
			["the input is read-only", { readOnly: true }],
			[
				"the consumer's onPaste cancels the paste",
				{ onPaste: (event: ClipboardEvent<HTMLInputElement>) => event.preventDefault() },
			],
		])("a transformed paste changes nothing when %s", async (_case, props) => {
			const user = userEvent.setup();
			const handleChange = vi.fn<(value: string) => void>();
			render(
				<OtpInput.Root
					maxLength={3}
					aria-label="otp"
					onChange={handleChange}
					pasteTransformer={(pasted) => pasted.trim()}
					{...props}
				>
					<OtpInput.Group>
						<OtpInput.Slot index={0} />
						<OtpInput.Slot index={1} />
						<OtpInput.Slot index={2} />
					</OtpInput.Group>
				</OtpInput.Root>,
			);
			const input = screen.getByRole("textbox", { name: "otp" });

			await user.click(input);
			await user.paste("42");

			expect(input).toHaveValue("");
			expect(handleChange).toHaveBeenCalledTimes(0);
		});

		test("pasting characters that don't match `pattern` rejects the paste", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp({ pattern: REGEXP_ONLY_DIGITS });

			await user.click(input);
			await user.paste("abc");

			// A paste that does not satisfy the pattern is rejected, so the value
			// stays empty.
			expect(input).toHaveValue("");
		});

		test("pasting after typing inserts at the caret and truncates to maxLength", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp();

			await user.click(input);
			await user.keyboard("12");
			// Caret is at position 2; paste inserts there, then the whole value
			// is clipped to maxLength=6.
			await user.paste("999999");

			expect(input).toHaveValue("129999");
		});
	});

	// Why `commands.insertText`: a phone keyboard suggestion inserts the whole code as one
	// `insertText` input, and the browser cuts it to `maxLength` before `onChange` runs.
	describe("insertion of more than one character", () => {
		/** Renders an eight-slot code in two groups of four, as `BCDF-GHJK` shows it. */
		const renderCode = (props: RenderOtpProps = {}) => renderOtp({ maxLength: 8, ...props });

		/** Writes `value` as a script does, with no `beforeinput`, and fires `input`. */
		const writeValue = (input: HTMLInputElement, value: string) => {
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
			input.dispatchEvent(new Event("input", { bubbles: true }));
		};

		const highlighted = (slots: Element[]) =>
			slots.flatMap((slot, index) => (slot.hasAttribute("data-highlighted") ? [index] : []));

		test.each([
			["a hyphen", "BCDF-GHJK", undefined],
			["a space", "BCDF GHJK", undefined],
			["an en dash and spaces", " BCDF \u2013 GHJK ", undefined],
			["a no-break space", "BCDF\u00a0GHJK", undefined],
			["a dot that the pattern rejects", "BCDF.GHJK", REGEXP_ONLY_CHARS],
		])("a suggestion with %s fills every slot with the code", async (_case, text, pattern) => {
			const handleComplete = vi.fn<(value: string) => void>();
			const { input, slots } = renderCode({ pattern, onComplete: handleComplete });

			await browserUser.click(input);
			await commands.insertText(text);

			expect(input).toHaveValue("BCDFGHJK");
			expect(slots.map((slot) => slot.textContent).join("")).toBe("BCDFGHJK");
			expect(handleComplete).toHaveBeenCalledExactlyOnceWith("BCDFGHJK");
			await expect.poll(() => highlighted(slots)).toEqual([7]);
		});

		test("a part of the code fills the slots from the active slot, and the next slot takes the caret", async () => {
			const { input, slots } = renderCode({ defaultValue: "ZZZZZZZZ" });

			await browserUser.click(input);
			input.setSelectionRange(2, 3);
			await expect.poll(() => highlighted(slots)).toEqual([2]);
			await commands.insertText("BC-D");

			expect(input).toHaveValue("ZZBCDZZZ");
			await expect.poll(() => highlighted(slots)).toEqual([5]);
		});

		test("a short code in an empty input puts the caret after it", async () => {
			const { input, slots } = renderCode();

			await browserUser.click(input);
			await commands.insertText("BC D");

			expect(input).toHaveValue("BCD");
			await expect.poll(() => highlighted(slots)).toEqual([3]);
		});

		test("a typed separator changes nothing, and the next character goes into the same slot", async () => {
			const handleChange = vi.fn<(value: string) => void>();
			const { input, slots } = renderCode({ onChange: handleChange });

			await browserUser.click(input);
			await browserUser.keyboard("B- C");

			expect(input).toHaveValue("BC");
			expect(handleChange.mock.calls).toEqual([["B"], ["BC"]]);
			await expect.poll(() => highlighted(slots)).toEqual([2]);
		});

		test("a script that writes the code, as a password manager does, fills every slot with it", async () => {
			const { input } = renderCode();

			writeValue(input, "BCDF-GHJK");

			await expect.poll(() => input.value).toBe("BCDFGHJK");
		});

		test("a script edit over a selected slot replaces the slots after it and keeps the rest", async () => {
			const handleChange = vi.fn<(value: string) => void>();
			const { input } = renderCode({ defaultValue: "ABCDEFGH", onChange: handleChange });

			await browserUser.click(input);
			input.setSelectionRange(1, 2);
			writeValue(input, "AX-YCDEFGH");

			expect(input).toHaveValue("AXYDEFGH");
			expect(handleChange).toHaveBeenLastCalledWith("AXYDEFGH");
		});

		test("a code replaces a range of slots, and the next keystroke goes into the slot after it", async () => {
			const { input } = renderCode({ defaultValue: "ABCDEFGH" });

			await browserUser.click(input);
			input.setSelectionRange(1, 4);
			await commands.insertText("XY");
			await browserUser.keyboard("Q");

			expect(input).toHaveValue("AXYQFGH");
		});

		test("a code that replaces the whole value keeps a last digit that matches the old one", async () => {
			const handleComplete = vi.fn<(value: string) => void>();
			const { input } = renderOtp({ defaultValue: "12", onComplete: handleComplete });

			await browserUser.click(input);
			input.setSelectionRange(0, 2);
			await commands.insertText("345672");

			expect(input).toHaveValue("345672");
			expect(handleComplete).toHaveBeenCalledExactlyOnceWith("345672");
		});

		test("a script fill without focus replaces the whole value", async () => {
			const { input } = renderOtp({ defaultValue: "12" });

			writeValue(input, "345-672");

			await expect.poll(() => input.value).toBe("345672");
		});

		test("Backspace clears the last character of an input with a pattern", async () => {
			const handleChange = vi.fn<(value: string) => void>();
			const { input } = renderOtp({ pattern: REGEXP_ONLY_DIGITS, onChange: handleChange });

			await browserUser.click(input);
			await browserUser.keyboard("1{Backspace}");

			expect(input).toHaveValue("");
			expect(handleChange).toHaveBeenLastCalledWith("");
		});

		test("an insertion that the browser makes with no cancelable `beforeinput` replaces slots", async () => {
			const { input, slots } = renderOtp({ maxLength: 5, defaultValue: "1234" });

			await browserUser.click(input);
			input.setSelectionRange(1, 2);
			await expect.poll(() => highlighted(slots)).toEqual([1]);
			// Why `execCommand`: Chromium fires no `beforeinput` for it, as an old Android keyboard does not.
			// oxlint-disable-next-line typescript/no-deprecated -- Why: the test needs an edit with no `beforeinput`.
			document.execCommand("insertText", false, "56");

			await expect.poll(() => input.value).toBe("1564");
		});

		test("Backspace twice in the middle deletes backward", async () => {
			const { input, slots } = renderOtp({ defaultValue: "123456" });

			await browserUser.click(input);
			input.setSelectionRange(2, 3);
			await expect.poll(() => highlighted(slots)).toEqual([2]);
			await browserUser.keyboard("{Backspace}");
			await expect.poll(() => highlighted(slots)).toEqual([1]);
			await browserUser.keyboard("{Backspace}");

			expect(input).toHaveValue("1456");
		});

		test("a Unicode property in the pattern keeps the letters it allows", async () => {
			const { input } = renderOtp({ maxLength: 4, pattern: "[\\p{L}\\d]+" });

			await browserUser.click(input);
			await commands.insertText("AB12");

			expect(input).toHaveValue("AB12");
		});

		test("a pattern for the whole code accepts the code, and a pattern for its start accepts each keystroke", async () => {
			const whole = renderCode({ pattern: "^[A-Z]{4}[0-9]{4}$" });
			await browserUser.click(whole.input);
			await commands.insertText("ABCD-1234");
			expect(whole.input).toHaveValue("ABCD1234");
			whole.unmount();

			const start = renderCode({ pattern: "^A[0-9]*$" });
			await browserUser.click(start.input);
			await browserUser.keyboard("A123");
			expect(start.input).toHaveValue("A123");
		});

		test("a read-only input takes no suggestion", async () => {
			const handleChange = vi.fn<(value: string) => void>();
			const { input } = renderCode({ readOnly: true, onChange: handleChange });

			await browserUser.click(input);
			await commands.insertText("BCDF-GHJK");

			expect(input).toHaveValue("");
			expect(handleChange).not.toHaveBeenCalled();
		});

		test("a short code stays too short for `minLength`", async () => {
			const { input } = renderCode({ minLength: 8 });

			await browserUser.click(input);
			await commands.insertText("BCD");

			expect(input).toHaveValue("BCD");
			expect(input.validity.tooShort).toBe(true);
		});

		/** Shows `draft` in `input`, as an IME does while the user composes. */
		const composeDraft = (input: HTMLInputElement, draft: string) => {
			input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, draft);
			input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
		};

		/** Composes `draft`, as an IME shows it, then commits `data`. */
		const compose = ({
			input,
			draft,
			data,
		}: {
			input: HTMLInputElement;
			draft: string;
			data: string;
		}) => {
			composeDraft(input, draft);
			input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data }));
		};

		test("an IME commit fills every slot with the code and completes it once", async () => {
			const handleComplete = vi.fn<(value: string) => void>();
			const { input } = renderCode({ onComplete: handleComplete });

			await browserUser.click(input);
			compose({ input, draft: "BCDF-GHJ", data: "BCDF-GHJK" });

			await expect.poll(() => input.value).toBe("BCDFGHJK");
			expect(handleComplete).toHaveBeenCalledExactlyOnceWith("BCDFGHJK");
		});

		test("a composition that the browser drops with no commit lets the next code complete", async () => {
			const handleComplete = vi.fn<(value: string) => void>();
			const { input } = renderOtp({ maxLength: 4, onComplete: handleComplete });

			await browserUser.click(input);
			input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
			writeValue(input, "1234");

			await expect.poll(() => handleComplete.mock.calls).toEqual([["1234"]]);
		});

		test("an IME draft longer than the code stays whole until the commit", async () => {
			const handleChange = vi.fn<(value: string) => void>();
			const handleComplete = vi.fn<(value: string) => void>();
			const { input, slots } = renderOtp({
				maxLength: 4,
				onChange: handleChange,
				onComplete: handleComplete,
			});

			await browserUser.click(input);
			composeDraft(input, "12-34");
			await expect.poll(() => slots.map((slot) => slot.textContent).join("")).toBe("12-3");
			expect(input).toHaveValue("12-34");
			expect(handleChange).not.toHaveBeenCalled();

			input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "12-34" }));

			await expect.poll(() => input.value).toBe("1234");
			expect(handleChange.mock.calls).toEqual([["1234"]]);
			expect(handleComplete).toHaveBeenCalledExactlyOnceWith("1234");
		});

		test("an IME commit with no code keeps the selected slots", async () => {
			const { input } = renderOtp({ defaultValue: "12345" });

			await browserUser.click(input);
			input.setSelectionRange(1, 3, "backward");
			compose({ input, draft: "1-45", data: "-" });

			await expect.poll(() => input.value).toBe("12345");
			expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
		});

		test("an IME commit of only a separator restores the code", async () => {
			const { input } = renderCode({ defaultValue: "1234" });

			await browserUser.click(input);
			input.setSelectionRange(1, 2);
			compose({ input, draft: "1-34", data: "-" });

			await expect.poll(() => input.value).toBe("1234");
		});
	});

	test("the slot at the caret position has data-highlighted", async () => {
		const user = userEvent.setup();
		const { input, slots } = renderOtp();

		await user.click(input);
		// Caret starts at index 0 when the input is focused with no value.
		expect(slots[0]).toHaveAttribute("data-highlighted");

		await user.keyboard("12");
		// After typing 2 chars, the caret is now at index 2.
		expect(slots[2]).toHaveAttribute("data-highlighted");
		expect(slots[0]).not.toHaveAttribute("data-highlighted");
		expect(slots[1]).not.toHaveAttribute("data-highlighted");
	});

	describe("caret", () => {
		let style: HTMLStyleElement;
		beforeAll(async () => {
			style = document.createElement("style");
			style.textContent = await commands.tailwindCss("./otp-input.tsx", { mantleCss: true });
			document.head.append(style);
		});
		afterAll(async () => {
			style.remove();
			await commands.emulateMedia({ reducedMotion: "no-preference" });
		});

		/** Types one character, then returns the empty active slot and its caret parts. */
		async function focusSecondSlot() {
			const user = userEvent.setup();
			const { input, slots } = renderOtp();
			await user.click(input);
			await user.keyboard("1");
			await expect.poll(() => slots[1]?.hasAttribute("data-highlighted")).toBe(true);
			const slot = slots[1];
			const blink = slot?.querySelector("[aria-hidden]");
			const caret = blink?.firstElementChild;
			if (slot == null || !(blink instanceof HTMLElement) || !(caret instanceof HTMLElement)) {
				throw new Error("expected a caret in the active slot");
			}
			return { slots, slot, blink, caret };
		}

		test("a highlight move animates only paint properties, so no frame of it lays out", async () => {
			const { slot } = await focusSecondSlot();
			const animated = slot
				.getAnimations()
				.flatMap((animation) =>
					animation instanceof CSSTransition ? [animation.transitionProperty] : [],
				);
			expect(animated.length).toBeGreaterThan(0);
			expect(animated.filter((property) => !/color|shadow/.test(property))).toEqual([]);
		});

		test("the empty active slot draws a 1px caret in the slot's text color", async () => {
			await commands.emulateMedia({ reducedMotion: "no-preference" });
			const { slots, slot, caret } = await focusSecondSlot();

			const caretStyle = getComputedStyle(caret);
			expect(caretStyle.borderInlineStartWidth).toBe("1px");
			expect(caretStyle.borderInlineStartColor).toBe(getComputedStyle(slot).color);
			const { height } = caret.getBoundingClientRect();
			expect(height).toBeGreaterThan(0);
			expect(height).toBeLessThan(slot.getBoundingClientRect().height);
			// A filled slot shows its character, not a caret.
			expect(slots[0]?.querySelector("[aria-hidden]")).toBeNull();
		});

		test("the caret is on for 500ms, then off for 500ms, with no fade, in each cycle", async () => {
			await commands.emulateMedia({ reducedMotion: "no-preference" });
			const { blink } = await focusSecondSlot();

			const [animation] = blink.getAnimations();
			if (animation == null) {
				throw new Error("expected the caret to blink");
			}
			animation.pause();
			const opacityAt = (ms: number) => {
				animation.currentTime = ms;
				return getComputedStyle(blink).opacity;
			};
			expect([0, 250, 499, 500, 750, 999, 1000, 1499, 1500].map(opacityAt)).toEqual([
				"1",
				"1",
				"1",
				"0",
				"0",
				"0",
				"1",
				"1",
				"0",
			]);
		});

		test("with reduced motion, the caret stays on", async () => {
			await commands.emulateMedia({ reducedMotion: "reduce" });
			const { blink } = await focusSecondSlot();

			expect(blink.getAnimations()).toHaveLength(0);
			expect(getComputedStyle(blink).opacity).toBe("1");
		});
	});

	describe("selection", () => {
		// Why the vitest/browser keyboard: an arrow key must move the native selection.
		test("a caret on a filled slot selects that slot, so typing replaces its character", async () => {
			const { input, slots } = renderOtp({ defaultValue: "123456" });

			await browserUser.click(input);
			await expect.poll(() => slots[5]?.hasAttribute("data-highlighted")).toBe(true);
			await browserUser.keyboard("{ArrowLeft}");
			await expect.poll(() => slots[4]?.hasAttribute("data-highlighted")).toBe(true);
			expect(slots[5]).not.toHaveAttribute("data-highlighted");

			await browserUser.keyboard("9");
			expect(input).toHaveValue("123496");
			expect(slots[4]).toHaveTextContent("9");
		});

		// Why the vitest/browser click: `@testing-library/user-event` wraps the value setter of an
		// input it focuses, and the browser then fires no `selectionchange` for React's write.
		test("a controlled reset while focused moves the active slot to the first slot", async () => {
			const subject = (value: string) => (
				<OtpInput.Root maxLength={3} aria-label="otp" value={value} onChange={() => {}}>
					<OtpInput.Group>
						<OtpInput.Slot index={0} />
						<OtpInput.Slot index={1} />
						<OtpInput.Slot index={2} />
					</OtpInput.Group>
				</OtpInput.Root>
			);
			const { container, rerender } = render(subject("12"));
			const slots = [...container.querySelectorAll('[data-slot="otp-input-slot"]')];

			const input = screen.getByRole<HTMLInputElement>("textbox", { name: "otp" });
			await browserUser.click(input);
			input.setSelectionRange(2, 2);
			await expect.poll(() => slots[2]?.hasAttribute("data-highlighted")).toBe(true);

			rerender(subject(""));

			await expect.poll(() => slots[0]?.hasAttribute("data-highlighted")).toBe(true);
			expect(slots[2]).not.toHaveAttribute("data-highlighted");
		});
	});

	describe("password manager badge gutter", () => {
		let styleElement: HTMLStyleElement;

		beforeAll(async () => {
			styleElement = document.createElement("style");
			// Why the reset: mantle.css ships Tailwind's preflight, which the browser project does not load.
			styleElement.textContent = [
				"*, ::before, ::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; }",
				await commands.tailwindCss(["./otp-input.tsx", "./otp-input.browser.test.tsx"]),
			].join("\n");
			document.head.append(styleElement);
		});

		afterAll(() => {
			styleElement.remove();
		});

		test.each([
			["fits", 300, 40],
			["does not fit", 220, 0],
		])(
			"the input covers the slots, and focus widens it past the last slot when the gutter %s",
			async (_case, clipWidth, gutter) => {
				const user = userEvent.setup();
				render(
					<div style={{ width: clipWidth, overflow: "hidden" }}>
						<div style={{ width: 200 }}>
							<OtpInput.Root maxLength={3} aria-label="otp">
								<OtpInput.Group>
									<OtpInput.Slot index={0} />
									<OtpInput.Slot index={1} />
									<OtpInput.Slot index={2} />
								</OtpInput.Group>
							</OtpInput.Root>
						</div>
					</div>,
				);
				const input = screen.getByRole("textbox", { name: "otp" });
				const slots = input.closest("[data-input-otp-container]");
				if (slots == null) {
					throw new Error("OtpInput.Root rendered no container.");
				}

				await user.click(input);

				const inputBox = input.getBoundingClientRect();
				const slotsBox = slots.getBoundingClientRect();
				expect(slotsBox.height).toBe(40);
				expect(inputBox.top).toBe(slotsBox.top);
				expect(inputBox.height).toBe(slotsBox.height);
				expect(inputBox.left).toBe(slotsBox.left);
				expect(inputBox.width).toBe(slotsBox.width + gutter);
			},
		);

		test("a badge that a password manager puts after the input takes the pointer", () => {
			render(
				<OtpInput.Root maxLength={3} aria-label="otp">
					<OtpInput.Group>
						<OtpInput.Slot index={0} />
						<OtpInput.Slot index={1} />
						<OtpInput.Slot index={2} />
					</OtpInput.Group>
				</OtpInput.Root>,
			);
			const input = screen.getByRole("textbox", { name: "otp" });
			const badge = document.createElement("span");
			input.after(badge);

			expect(getComputedStyle(badge).pointerEvents).toBe("auto");
			expect(input.parentElement && getComputedStyle(input.parentElement).pointerEvents).toBe(
				"none",
			);
			badge.remove();
		});
	});

	// `data-otp-state` is what every conditional slot/group style keys off, and it
	// is derived from the count of active slots. Needs real selection APIs, so it
	// lives in browser mode.
	describe("data-otp-state", () => {
		test("goes idle → caret when the input is focused with a single caret slot", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp();

			expect(otpState()).toBe("idle");

			await user.click(input);
			expect(otpState()).toBe("caret");

			await user.keyboard("12");
			expect(otpState()).toBe("caret");
		});

		test("goes back to idle when the input is blurred", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp();

			await user.click(input);
			expect(otpState()).toBe("caret");

			input.blur();
			await expect.poll(otpState).toBe("idle");
		});

		test("reports `all` when every slot is selected and `range` for a partial selection", async () => {
			const user = userEvent.setup();
			const { input } = renderOtp();

			await user.click(input);
			await user.keyboard("123456");
			await user.keyboard("{Control>}a{/Control}");
			await expect.poll(otpState).toBe("all");

			// Every assertion below asserts a state *different* from the previous
			// one, so a stale read can't satisfy it. One slot short of the whole
			// input is still a range, never `all`.
			input.setSelectionRange(0, 5);
			await expect.poll(otpState).toBe("range");

			input.setSelectionRange(0, 6);
			await expect.poll(otpState).toBe("all");

			// A two-slot selection in the middle is a range, not a caret.
			input.setSelectionRange(2, 4);
			await expect.poll(otpState).toBe("range");
		});
	});

	describe("width", () => {
		// Why the compiled CSS: the test asserts layout, which only the slot's real classes give.
		const style = document.createElement("style");
		beforeAll(async () => {
			style.textContent = [
				"*, ::before, ::after { box-sizing: border-box; border: 0 solid; }",
				await commands.tailwindCss(["./otp-input.tsx", "./otp-input.browser.test.tsx"]),
			].join("\n");
			document.head.append(style);
		});
		afterAll(() => {
			style.remove();
		});

		/**
		 * Renders an eight-slot code in two groups of four, centered in a column
		 * `width` px wide. A centered column sizes the code to its content, which
		 * is the hardest parent to fit.
		 */
		const renderCodeIn = (
			width: number,
			{ display = "flex", slot }: { display?: "flex" | "grid"; slot?: string } = {},
		) => {
			const { container } = render(
				<div
					style={
						display === "grid"
							? { display, width }
							: { display, flexDirection: "column", alignItems: "center", width }
					}
				>
					<OtpInput.Root maxLength={8} aria-label="otp">
						<OtpInput.Group>
							<OtpInput.Slot className={slot} index={0} />
							<OtpInput.Slot className={slot} index={1} />
							<OtpInput.Slot className={slot} index={2} />
							<OtpInput.Slot className={slot} index={3} />
						</OtpInput.Group>
						<OtpInput.Separator />
						<OtpInput.Group>
							<OtpInput.Slot className={slot} index={4} />
							<OtpInput.Slot className={slot} index={5} />
							<OtpInput.Slot className={slot} index={6} />
							<OtpInput.Slot className={slot} index={7} />
						</OtpInput.Group>
					</OtpInput.Root>
				</div>,
			);
			const column = container.firstElementChild;
			if (column == null) {
				throw new Error("The column did not render.");
			}
			const slots = [...container.querySelectorAll('[data-slot="otp-input-slot"]')].map((slot) =>
				slot.getBoundingClientRect(),
			);
			return { parent: column.getBoundingClientRect(), slots };
		};

		test("each slot is 40px square when the code fits", () => {
			const { slots } = renderCodeIn(448);

			for (const slot of slots) {
				expect([slot.width, slot.height]).toEqual([40, 40]);
			}
		});

		// 238px is the body of a `Card` on a 320px screen with 16px of page padding.
		// Why a grid: its track takes the content's minimum width unless the box can shrink.
		test.each(["flex", "grid"] as const)(
			"the slots shrink so the code fits a card on a 320px screen, in a %s parent",
			(display) => {
				const { parent, slots } = renderCodeIn(238, { display });

				expect(slots.at(-1)?.right).toBeLessThanOrEqual(parent.right);
				for (const slot of slots) {
					expect(slot.width).toBeGreaterThanOrEqual(24);
					expect(slot.width).toBeLessThan(40);
					expect(slot.height).toBe(32);
				}
			},
		);

		test("a size class on the slots still sets their size", () => {
			const { slots } = renderCodeIn(640, { slot: "size-12" });

			for (const slot of slots) {
				expect([slot.width, slot.height]).toEqual([48, 48]);
			}
		});
	});

	describe("Field integration", () => {
		test("the typed code submits under the field's name", async () => {
			const user = userEvent.setup();
			render(
				<form aria-label="verify form">
					<Field.Item name="code">
						<Field.Label>Code</Field.Label>
						<Field.Control>
							<OtpInput.Root maxLength={3} data-testid="otp">
								<OtpInput.Group>
									<OtpInput.Slot index={0} />
									<OtpInput.Slot index={1} />
									<OtpInput.Slot index={2} />
								</OtpInput.Group>
							</OtpInput.Root>
						</Field.Control>
					</Field.Item>
				</form>,
			);

			// Clicking the field's label must focus the OTP input. That only works
			// if `htmlFor` and the input's `id` agree.
			await user.click(screen.getByText("Code"));
			await user.keyboard("428");

			expect(screen.getByTestId("otp")).toHaveFocus();
			expect(
				new FormData(screen.getByRole<HTMLFormElement>("form", { name: "verify form" })).get(
					"code",
				),
			).toBe("428");
		});
	});
});

/** The current `data-otp-state` published by the bridge, or `null` when unmounted. */
function otpState() {
	return document.querySelector("[data-otp-state]")?.getAttribute("data-otp-state") ?? null;
}
