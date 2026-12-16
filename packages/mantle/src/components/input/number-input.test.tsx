import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import type { ChangeEvent } from "react";
import { describe, expect, test, vi } from "vitest";
import { Input } from "./input.js";
import { NumberInput } from "./number-input.js";

describe("NumberInput", () => {
	test("renders a spinbutton inside the joined chrome slot", () => {
		render(<NumberInput aria-label="Replicas" className="w-28" data-testid="replicas" min={1} />);

		const input = screen.getByRole("spinbutton", { name: "Replicas" });
		expect(input).toHaveAttribute("type", "number");
		expect(input).toHaveAttribute("min", "1");
		expect(input).toHaveAttribute("data-slot", "input-capture");
		const chrome = input.closest('[data-slot="number-input input"]');
		expect(chrome).toHaveClass("w-28");
		expect(input).toHaveAttribute("data-testid", "replicas");
	});

	test("reports a typed number, and null for an empty or partial field", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn<(value: number | null) => void>();
		const onChange = vi.fn<(event: ChangeEvent<HTMLInputElement>) => void>();
		render(<NumberInput aria-label="Limit" onChange={onChange} onValueChange={onValueChange} />);
		const input = screen.getByRole("spinbutton", { name: "Limit" });

		await user.type(input, "2.5");
		expect(onValueChange).toHaveBeenLastCalledWith(2.5);
		// Why: the native `onChange` still fires, on each change that reaches `onValueChange`.
		expect(onChange).toHaveBeenCalledTimes(onValueChange.mock.calls.length);

		await user.clear(input);
		expect(onValueChange).toHaveBeenLastCalledWith(null);
	});

	test("an onChange that calls preventDefault() stops onValueChange", () => {
		const onValueChange = vi.fn<(value: number | null) => void>();
		render(
			<NumberInput
				aria-label="Limit"
				onChange={(event) => event.preventDefault()}
				onValueChange={onValueChange}
			/>,
		);

		fireEvent.change(screen.getByRole("spinbutton", { name: "Limit" }), {
			target: { value: "4" },
		});
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("a controlled null shows an empty field, and a number shows that number", async () => {
		const user = userEvent.setup();
		function Controlled() {
			const [value, setValue] = useState<number | null>(3);
			return (
				<>
					<NumberInput aria-label="Count" value={value} onValueChange={setValue} />
					<button type="button" onClick={() => setValue(null)}>
						Reset
					</button>
				</>
			);
		}
		render(<Controlled />);
		const input = screen.getByRole("spinbutton", { name: "Count" });
		expect(input).toHaveValue(3);

		await user.click(screen.getByRole("button", { name: "Reset" }));
		expect(input).toHaveValue(null);

		await user.type(input, "12");
		expect(input).toHaveValue(12);
	});

	test("an uncontrolled field starts from defaultValue", () => {
		render(<NumberInput aria-label="Port" defaultValue={8080} />);
		const input = screen.getByRole("spinbutton", { name: "Port" });
		expect(input).toHaveValue(8080);

		fireEvent.change(input, { target: { value: "443" } });
		expect(input).toHaveValue(443);
	});

	test("Input takes only text types", () => {
		// @ts-expect-error -- Why: `Input` takes `text`, `email`, `url`, and `tel`; `NumberInput` owns `number`.
		render(<Input aria-label="Count" type="number" />);
		// @ts-expect-error -- Why: `SearchInput` owns `search`.
		render(<Input aria-label="Search" type="search" />);
		render(<Input aria-label="Email" type="email" />);
		expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute("type", "email");
	});

	test("a spread type cannot replace number, and style reaches the input", () => {
		const shared: Record<string, unknown> = { type: "text" };
		render(<NumberInput aria-label="Amount" style={{ textAlign: "right" }} {...shared} />);

		const input = screen.getByRole("spinbutton", { name: "Amount" });
		expect(input).toHaveAttribute("type", "number");
		expect(input.style.textAlign).toBe("right");
	});

	test("a controlled field with no handler keeps React's missing-handler warning", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		render(<NumberInput aria-label="Fixed" value={4} />);

		expect(error.mock.calls.some((args) => String(args[0]).includes("onChange"))).toBe(true);
		error.mockRestore();
	});
});

/**
 * Type-level contracts, owned by `pnpm typecheck` and not by a `test()`. A
 * `@ts-expect-error` that compiles is the assertion.
 *
 * A field is controlled or uncontrolled, so `value` and `defaultValue` do not combine.
 */
export function valueTypeContracts() {
	return (
		<>
			<NumberInput aria-label="Controlled" value={null} />
			<NumberInput aria-label="Uncontrolled" defaultValue={3} />
			{/* @ts-expect-error -- a field is controlled or uncontrolled, not both */}
			<NumberInput aria-label="Both" value={null} defaultValue={3} />
		</>
	);
}
