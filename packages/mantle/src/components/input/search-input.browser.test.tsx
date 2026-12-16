import { render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { Input } from "./input.js";
import { SearchInput } from "./search-input.js";

let styleElement: HTMLStyleElement;

// Why the compiled CSS: the clear button shows and hides through `:placeholder-shown`, which only
// a real engine with the utilities applies.
beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = await commands.tailwindCss(["./search-input.tsx", "./input.tsx"], {
		mantleCss: true,
	});
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

function clearButton(): HTMLElement {
	const button = document.querySelector<HTMLElement>('[data-slot="search-input-clear"]');
	if (button == null) {
		throw new Error("expected the clear button");
	}
	return button;
}

function isShown(element: HTMLElement): boolean {
	return getComputedStyle(element).display !== "none";
}

function ControlledSearch({ onChange }: { onChange: (value: string) => void }) {
	const [value, setValue] = useState("");
	return (
		<SearchInput
			aria-label="Search"
			value={value}
			onChange={(event) => {
				setValue(event.target.value);
				onChange(event.target.value);
			}}
		/>
	);
}

describe("SearchInput clear button", () => {
	test.each([
		["without a placeholder", undefined],
		["with a placeholder", "Search endpoints"],
	])("shows only while the field has text, %s", async (_, placeholder) => {
		render(<SearchInput aria-label="Search" placeholder={placeholder} />);
		const input = screen.getByRole("searchbox", { name: "Search" });

		expect(isShown(clearButton())).toBe(false);
		await userEvent.type(input, "api");
		expect(isShown(clearButton())).toBe(true);
	});

	test("a click clears a controlled field, reports the empty value, and keeps focus", async () => {
		const onChange = vi.fn<(value: string) => void>();
		render(<ControlledSearch onChange={onChange} />);
		const input = screen.getByRole("searchbox", { name: "Search" });

		await userEvent.type(input, "api");
		await userEvent.click(clearButton());

		expect(input).toHaveValue("");
		expect(onChange).toHaveBeenLastCalledWith("");
		expect(input).toHaveFocus();
		expect(isShown(clearButton())).toBe(false);
	});

	test("Escape clears once in each engine and keeps focus", async () => {
		const onChange = vi.fn<(value: string) => void>();
		render(<ControlledSearch onChange={onChange} />);
		const input = screen.getByRole("searchbox", { name: "Search" });

		await userEvent.type(input, "api");
		onChange.mockClear();
		await userEvent.keyboard("{Escape}");

		expect(input).toHaveValue("");
		expect(onChange.mock.calls).toEqual([[""]]);
		expect(input).toHaveFocus();
	});

	test("Escape in an empty field leaves the event to the page, such as a dialog", async () => {
		render(<SearchInput aria-label="Search" />);
		const input = screen.getByRole("searchbox", { name: "Search" });
		const prevented = vi.fn<(prevented: boolean) => void>();
		const listener = (event: KeyboardEvent) => prevented(event.defaultPrevented);
		document.addEventListener("keydown", listener);

		await userEvent.click(input);
		await userEvent.keyboard("{Escape}");
		document.removeEventListener("keydown", listener);

		expect(prevented).toHaveBeenCalledWith(false);
	});

	test.each([
		["read-only", { readOnly: true }],
		["disabled", { disabled: true }],
		["aria-disabled", { "aria-disabled": true }],
	])("stays hidden on a %s field with text", (_, props) => {
		render(<SearchInput aria-label="Search" defaultValue="api" {...props} />);

		expect(isShown(clearButton())).toBe(false);
	});

	test("Escape keeps the text of a read-only field", async () => {
		render(<SearchInput aria-label="Search" defaultValue="api" readOnly />);
		const input = screen.getByRole("searchbox", { name: "Search" });

		input.focus();
		await userEvent.keyboard("{Escape}");

		expect(input).toHaveValue("api");
	});

	// Why: the chrome moves focus only on a pointer click, and a screen reader clicks with
	// `detail` 0. The button hides once the field is empty, so it must not keep focus.
	test("a click with no pointer moves focus to the field", () => {
		render(<SearchInput aria-label="Search" defaultValue="api" />);
		const button = clearButton();

		button.focus();
		button.click();

		expect(screen.getByRole("searchbox", { name: "Search" })).toHaveFocus();
	});

	test("reports each clear after a form reset restores the text", async () => {
		const onChange = vi.fn<(value: string) => void>();
		render(
			<form>
				<SearchInput
					aria-label="Search"
					defaultValue="api"
					onChange={(event) => onChange(event.target.value)}
				/>
			</form>,
		);
		const input = screen.getByRole("searchbox", { name: "Search" });

		await userEvent.click(clearButton());
		input.closest("form")?.reset();
		await userEvent.click(clearButton());

		expect(input).toHaveValue("");
		expect(onChange.mock.calls).toEqual([[""], [""]]);
	});

	test("an empty field has the end padding of an Input with nothing after it", () => {
		render(
			<>
				<SearchInput aria-label="Search" />
				<Input aria-label="Name" />
			</>,
		);
		const end = (input: HTMLElement) =>
			input.parentElement == null ? "" : getComputedStyle(input.parentElement).paddingInlineEnd;

		expect(end(screen.getByRole("searchbox", { name: "Search" }))).toBe(
			end(screen.getByRole("textbox", { name: "Name" })),
		);
	});

	// Why the compiled rules: `getComputedStyle` cannot read a vendor pseudo-element. Each rule
	// whose element part matches the input applies to its native clear button.
	test("hides the browser's own clear button", () => {
		render(<SearchInput aria-label="Search" />);
		const input = screen.getByRole("searchbox", { name: "Search" });
		const pseudo = "::-webkit-search-cancel-button";
		const styleRules = (rules: Iterable<CSSRule>): CSSStyleRule[] =>
			[...rules].flatMap((rule) => {
				if (rule instanceof CSSStyleRule) {
					return [rule];
				}
				return rule instanceof CSSGroupingRule ? styleRules(rule.cssRules) : [];
			});
		const applied = styleRules(styleElement.sheet?.cssRules ?? []).filter(
			(rule) =>
				rule.selectorText.endsWith(pseudo) &&
				input.matches(rule.selectorText.slice(0, -pseudo.length)),
		);

		expect(applied.map((rule) => rule.style.display)).toContain("none");
	});

	test("is a 20 px icon button out of the tab order, as the PasswordInput toggle is", () => {
		render(<SearchInput aria-label="Search" defaultValue="api" />);
		const button = screen.getByRole("button", { name: "Clear" });

		expect(button).toHaveAttribute("tabindex", "-1");
		expect(button.querySelector("svg")?.getBoundingClientRect().width).toBe(20);
	});
});
