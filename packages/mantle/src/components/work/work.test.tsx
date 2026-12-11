import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, test, vi } from "vitest";
import * as Work from "./work-parts.js";

function Answer({ streaming, line }: { streaming?: boolean; line?: string }) {
	return (
		<Work.Root streaming={streaming}>
			<Work.Trigger>{line}</Work.Trigger>
			<Work.Content>
				<button type="button">list_endpoints</button>
			</Work.Content>
		</Work.Root>
	);
}

function expectWork(open: boolean) {
	expect(screen.getByRole("button", { name: open ? "Hide work" : "Show work" })).toHaveAttribute(
		"aria-expanded",
		String(open),
	);
}

describe("Work", () => {
	test("stays closed while the answer streams, and only the reader opens it", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Answer streaming />);
		expectWork(false);

		await user.click(screen.getByRole("button", { name: "Show work" }));
		rerender(<Answer />);

		expectWork(true);
	});

	test("defaultOpen opens it on the first render, and the reader still closes it", async () => {
		const user = userEvent.setup();
		render(
			<Work.Root defaultOpen streaming>
				<Work.Trigger />
				<Work.Content>steps</Work.Content>
			</Work.Root>,
		);
		expectWork(true);

		await user.click(screen.getByRole("button", { name: "Hide work" }));

		expectWork(false);
	});

	test("open controls it, and onOpenChange reports the reader's toggle", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn<(open: boolean) => void>();
		const { rerender } = render(
			<Work.Root open={false} onOpenChange={onOpenChange}>
				<Work.Trigger />
				<Work.Content>steps</Work.Content>
			</Work.Root>,
		);

		await user.click(screen.getByRole("button", { name: "Show work" }));
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expectWork(false);

		rerender(
			<Work.Root open onOpenChange={onOpenChange}>
				<Work.Trigger />
				<Work.Content>steps</Work.Content>
			</Work.Root>,
		);
		expectWork(true);
	});

	test("a trigger whose conditional children render nothing reads Show work", () => {
		render(
			<Work.Root>
				<Work.Trigger>
					{false}
					<>
						{false}
						{null}
					</>
				</Work.Trigger>
			</Work.Root>,
		);
		expect(screen.getByRole("button", { name: "Show work" })).toBeInTheDocument();
	});

	test("the trigger shows the caller's line in place of Show work", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<Answer streaming line="Running list_endpoints…" />);
		const trigger = screen.getByRole("button", { name: "Running list_endpoints…" });

		await user.click(trigger);
		rerender(<Answer line="Ran 1 tool" />);

		expect(screen.getByRole("button", { name: "Ran 1 tool" })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
	});

	test("a find-in-page match in a step opens the work", () => {
		// Why: happy-dom has no `beforematch`, and an own `onbeforematch` turns on the accordion's support for it.
		Object.defineProperty(document.body, "onbeforematch", { value: null, configurable: true });
		try {
			render(<Answer streaming />);

			act(() => {
				screen
					.getByText("list_endpoints")
					.dispatchEvent(new Event("beforematch", { bubbles: true }));
			});

			expectWork(true);
		} finally {
			Reflect.deleteProperty(document.body, "onbeforematch");
		}
	});

	test("the label follows the state after a translator replaces its text node", async () => {
		const user = userEvent.setup();
		render(<Answer />);
		const label = screen.getByRole("button", { name: "Show work" }).firstChild;
		// Why a span: a translator wraps text in `<font>`, which the DOM types mark as deprecated.
		const translated = document.createElement("span");
		translated.textContent = "Mostrar trabajo";
		label?.firstChild?.replaceWith(translated);

		await user.click(screen.getByRole("button", { name: "Mostrar trabajo" }));

		expectWork(true);
	});

	test("Root owns data-streaming, and parts join data-slot and pass props through", () => {
		const ref = createRef<HTMLDivElement>();
		const { container, rerender } = render(
			<Work.Root streaming className="mt-2" data-testid="work" ref={ref}>
				<Work.Trigger data-slot="answer-work-trigger" />
				<Work.Content className="gap-2">steps</Work.Content>
			</Work.Root>,
		);
		const root = screen.getByTestId("work");
		expect(root).toBe(ref.current);
		expect(root).toHaveAttribute("data-slot", "work accordion");
		expect(root).toHaveAttribute("data-streaming", "");
		expect(root).toHaveClass("mt-2");
		expect(screen.getByRole("button")).toHaveAttribute(
			"data-slot",
			"answer-work-trigger work-trigger accordion-trigger",
		);
		expect(container.querySelector('[data-slot~="work-content"]')).toHaveClass("gap-2");

		rerender(
			<Work.Root>
				<Work.Trigger />
				<Work.Content>steps</Work.Content>
			</Work.Root>,
		);
		expect(container.querySelector('[data-slot~="work"]')).not.toHaveAttribute("data-streaming");
	});

	test("parts throw outside Work.Root", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<Work.Trigger />)).toThrow(
			"Work.Trigger must be rendered inside Work.Root.",
		);
		expect(() => render(<Work.Content />)).toThrow(
			"Work.Content must be rendered inside Work.Root.",
		);
	});
});
