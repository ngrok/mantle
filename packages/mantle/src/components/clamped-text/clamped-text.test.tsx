import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef, type MouseEvent, type SyntheticEvent } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as ClampedText from "./clamped-text-parts.js";

function renderClamped(trigger = <ClampedText.Trigger />) {
	render(
		<ClampedText.Root data-testid="root">
			<ClampedText.Text data-testid="text">A long rule expression</ClampedText.Text>
			{trigger}
		</ClampedText.Root>,
	);
	return { root: screen.getByTestId("root"), text: screen.getByTestId("text") };
}

test("each part carries its data-slot", () => {
	const { root, text } = renderClamped();

	expect(root).toHaveAttribute("data-slot", "clamped-text");
	expect(text).toHaveAttribute("data-slot", "clamped-text-text");
	expect(screen.getByRole("button")).toHaveAttribute("data-slot", "clamped-text-trigger");
});

test("`lines` sets `--clamped-text-lines`, and a consumer style keeps its own keys", () => {
	render(
		<ClampedText.Root data-testid="root" lines={5} style={{ color: "red" }}>
			<ClampedText.Text>Text</ClampedText.Text>
		</ClampedText.Root>,
	);
	const root = screen.getByTestId("root");

	expect(root.style.getPropertyValue("--clamped-text-lines")).toBe("5");
	expect(root.style.color).toBe("red");
});

test("`lines` takes a positive integer only", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});

	expect(() =>
		render(
			<ClampedText.Root lines={0}>
				<ClampedText.Text>Text</ClampedText.Text>
			</ClampedText.Root>,
		),
	).toThrow("`ClampedText.Root` takes a positive integer for `lines`, not 0.");
});

test("a part outside `ClampedText.Root` throws", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});

	expect(() => render(<ClampedText.Trigger />)).toThrow(
		"`ClampedText.Trigger` must be rendered within `ClampedText.Root`.",
	);
});

test("the trigger controls the text and swaps its default label", async () => {
	const user = userEvent.setup();
	const { root, text } = renderClamped();
	const trigger = screen.getByRole("button", { name: "Show all" });
	expect(trigger).toHaveAttribute("aria-controls", text.id);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(trigger).toHaveAttribute("type", "button");

	await user.click(trigger);

	expect(trigger).toHaveAccessibleName("Show less");
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(root).toHaveAttribute("data-open", "");
	expect(text).toHaveAttribute("data-open", "");

	await user.click(trigger);

	expect(trigger).toHaveAccessibleName("Show all");
	expect(root).not.toHaveAttribute("data-open");
	expect(text).not.toHaveAttribute("data-open");
});

test("a close marks the root `data-closing` until the close ends", async () => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
	try {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { root } = renderClamped();
		const trigger = screen.getByRole("button");

		await user.click(trigger);
		expect(root).not.toHaveAttribute("data-closing");

		await user.click(trigger);
		expect(root).toHaveAttribute("data-closing", "");

		await vi.advanceTimersByTimeAsync(250);
		expect(root).not.toHaveAttribute("data-closing");

		await user.click(trigger);
		await user.click(trigger);
		await user.click(trigger);
		expect(root).toHaveAttribute("data-open", "");
		expect(root).not.toHaveAttribute("data-closing");
	} finally {
		vi.useRealTimers();
	}
});

test("a trigger click that calls `preventDefault` keeps the text closed", async () => {
	const user = userEvent.setup();
	const onClick = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>((event) => {
		event.preventDefault();
	});
	renderClamped(<ClampedText.Trigger onClick={onClick} />);

	await user.click(screen.getByRole("button"));

	expect(onClick).toHaveBeenCalledTimes(1);
	expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
});

test("custom trigger children replace the default label", () => {
	renderClamped(<ClampedText.Trigger>Show the whole rule</ClampedText.Trigger>);

	expect(screen.getByRole("button")).toHaveAccessibleName("Show the whole rule");
});

test("an `asChild` trigger merges its props, data-slot, and ref onto the child", async () => {
	const user = userEvent.setup();
	const ref = createRef<HTMLButtonElement>();
	const { text } = renderClamped(
		<ClampedText.Trigger asChild className="custom" data-testid="trigger">
			<button ref={ref} type="button" data-slot="button">
				Read the rule
			</button>
		</ClampedText.Trigger>,
	);
	const trigger = screen.getByRole("button", { name: "Read the rule" });

	expect(ref.current).toBe(trigger);
	expect(trigger).toHaveClass("clamped-text-trigger", "custom");
	expect(trigger).toHaveAttribute("data-testid", "trigger");
	expect(trigger).toHaveAttribute("data-slot", "clamped-text-trigger button");
	expect(trigger).toHaveAttribute("aria-controls", text.id);

	await user.click(trigger);

	expect(trigger).toHaveAttribute("aria-expanded", "true");
});

test("an `asChild` text renders the child with the id, data-slot, and ref", () => {
	const ref = createRef<HTMLElement>();
	render(
		<ClampedText.Root>
			<ClampedText.Text asChild className="custom">
				<code ref={ref} translate="no">
					{'req.url.path.startsWith("/api")'}
				</code>
			</ClampedText.Text>
			<ClampedText.Trigger />
		</ClampedText.Root>,
	);
	const code = screen.getByText('req.url.path.startsWith("/api")');

	expect(code.tagName).toBe("CODE");
	expect(ref.current).toBe(code);
	expect(code).toHaveClass("clamped-text-text", "custom");
	expect(code).toHaveAttribute("data-slot", "clamped-text-text");
	expect(screen.getByRole("button")).toHaveAttribute("aria-controls", code.id);
});

test("the root merges `asChild`, and `className` and arbitrary props reach it", () => {
	const ref = createRef<HTMLElement>();
	render(
		<ClampedText.Root asChild className="custom" data-testid="root">
			<section ref={ref}>
				<ClampedText.Text>Text</ClampedText.Text>
			</section>
		</ClampedText.Root>,
	);
	const root = screen.getByTestId("root");

	expect(root.tagName).toBe("SECTION");
	expect(ref.current).toBe(root);
	expect(root).toHaveClass("clamped-text", "custom");
	expect(root).toHaveAttribute("data-slot", "clamped-text");
});

test("the server HTML wires the trigger to the text", () => {
	const container = document.createElement("div");
	container.innerHTML = renderToString(
		<ClampedText.Root>
			<ClampedText.Text>Text</ClampedText.Text>
			<ClampedText.Trigger />
		</ClampedText.Root>,
	);
	const trigger = container.querySelector("button");
	const text = container.querySelector("[data-slot='clamped-text-text']");

	expect(trigger?.getAttribute("aria-controls")).toBe(text?.id);
	expect(trigger?.querySelector("span > span:not([aria-hidden])")?.textContent).toBe("Show all");
});

test("a translated default label survives the swap", async () => {
	const user = userEvent.setup();
	renderClamped();
	translateTextNodes(document.body);

	await user.click(screen.getByRole("button"));

	expect(screen.getByRole("button")).toHaveTextContent("Show less");
});

test("an `asChild` text child with its own `id` throws", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});

	expect(() =>
		render(
			<ClampedText.Root>
				<ClampedText.Text asChild>
					<code id="expression">Text</code>
				</ClampedText.Text>
			</ClampedText.Root>,
		),
	).toThrow("`ClampedText.Text` sets the `id` that `ClampedText.Trigger` names.");
});

test("an `asChild` trigger in a form toggles without a submit", async () => {
	const user = userEvent.setup();
	const onSubmit = vi.fn<(event: SyntheticEvent<HTMLFormElement>) => void>((event) => {
		event.preventDefault();
	});
	render(
		<form onSubmit={onSubmit}>
			<ClampedText.Root>
				<ClampedText.Text>Text</ClampedText.Text>
				<ClampedText.Trigger asChild>
					{/* oxlint-disable-next-line react/button-has-type -- the test pins the default type that the trigger sets. */}
					<button>Read the rule</button>
				</ClampedText.Trigger>
			</ClampedText.Root>
		</form>,
	);

	await user.click(screen.getByRole("button", { name: "Read the rule" }));

	expect(onSubmit).toHaveBeenCalledTimes(0);
	expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
});
