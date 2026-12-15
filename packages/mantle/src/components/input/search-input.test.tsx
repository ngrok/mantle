import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import * as Field from "../field/field-parts.js";
import { SearchInput } from "./search-input.js";

describe("SearchInput", () => {
	test("renders a searchbox with a hidden icon inside the joined chrome slot", () => {
		const ref = createRef<HTMLInputElement>();
		render(<SearchInput aria-label="Search endpoints" className="max-w-md" ref={ref} />);

		const input = screen.getByRole("searchbox", { name: "Search endpoints" });
		expect(input).toHaveAttribute("type", "search");
		expect(ref.current).toBe(input);
		const chrome = input.closest('[data-slot="search-input input"]');
		expect(chrome).toHaveClass("max-w-md");
		expect(chrome?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	test("password managers and browser history skip the field unless the consumer opts in", () => {
		render(
			<>
				<SearchInput aria-label="Default" />
				<SearchInput aria-label="Opted in" autoComplete="on" />
			</>,
		);

		const input = screen.getByRole("searchbox", { name: "Default" });
		expect(input).toHaveAttribute("autocomplete", "off");
		expect(input).toHaveAttribute("data-1p-ignore");
		expect(input).toHaveAttribute("data-lpignore", "true");
		expect(screen.getByRole("searchbox", { name: "Opted in" })).toHaveAttribute(
			"autocomplete",
			"on",
		);
	});

	test("reports each edit through the native onChange", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn<(value: string) => void>();
		render(<SearchInput aria-label="Search" onChange={(event) => onChange(event.target.value)} />);

		await user.type(screen.getByRole("searchbox", { name: "Search" }), "api");
		expect(onChange).toHaveBeenLastCalledWith("api");
	});

	test("takes its name and validation from Field", () => {
		render(
			<Field.Item name="query">
				<Field.Label>Search tools</Field.Label>
				<Field.Control>
					<SearchInput validation="error" />
				</Field.Control>
			</Field.Item>,
		);

		const input = screen.getByRole("searchbox", { name: "Search tools" });
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(input.closest('[data-slot="search-input input"]')).toHaveAttribute(
			"data-validation",
			"error",
		);
	});

	test("renders on the server", () => {
		const html = renderToString(<SearchInput aria-label="Search" />);
		expect(html).toContain('type="search"');
		expect(html).toContain('data-slot="search-input input"');
	});
});
