import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { translateTextNodes } from "../../test-utils/translate-text-nodes.js";
import * as Choice from "../choice/choice-parts.js";
import * as SegmentedControl from "./segmented-control-parts.js";

describe("SegmentedControl.Root", () => {
	test("renders a named radio group and forwards className, data attributes, and ref", () => {
		const refSpy = vi.fn<(node: HTMLElement | null) => void>();
		render(
			<SegmentedControl.Root
				aria-label="View"
				className="w-fit"
				data-testid="view"
				defaultValue="list"
				ref={refSpy}
			>
				<SegmentedControl.Item value="list">List</SegmentedControl.Item>
				<SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		const control = screen.getByRole("radiogroup", { name: "View" });
		expect(control).toHaveAttribute("data-slot", "segmented-control");
		expect(control).toHaveAttribute("data-size", "md");
		expect(control).toHaveAttribute("data-testid", "view");
		expect(control).toHaveClass("w-fit");
		expect(refSpy).toHaveBeenLastCalledWith(control);
		const item = screen.getByRole("radio", { name: "List" }).parentElement;
		expect(item).toHaveAttribute("data-slot", "segmented-control-item");
		expect(screen.getByText("List")).toHaveAttribute("data-slot", "segmented-control-item-text");
	});

	test("arrow keys check the next enabled item and report its value", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn<(value: string) => void>();
		render(
			<SegmentedControl.Root aria-label="Environment" defaultValue="dev" onValueChange={onChange}>
				<SegmentedControl.Item value="dev">Dev</SegmentedControl.Item>
				<SegmentedControl.Item value="staging" disabled>
					Staging
				</SegmentedControl.Item>
				<SegmentedControl.Item value="prod">Prod</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		await user.click(screen.getByRole("radio", { name: "Dev" }));
		await user.keyboard("{ArrowRight}");

		expect(screen.getByRole("radio", { name: "Prod" })).toBeChecked();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenLastCalledWith("prod");
	});

	test("with a name, a form submits the checked value", async () => {
		const user = userEvent.setup();
		render(
			<form aria-label="Settings">
				<SegmentedControl.Root aria-label="View" name="view" defaultValue="list">
					<SegmentedControl.Item value="list">List</SegmentedControl.Item>
					<SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
				</SegmentedControl.Root>
			</form>,
		);

		await user.click(screen.getByRole("radio", { name: "Grid" }));

		const form = screen.getByRole("form", { name: "Settings" });
		if (!(form instanceof HTMLFormElement)) {
			throw new Error("Expected a form element.");
		}
		expect(new FormData(form).get("view")).toBe("grid");
	});
});

describe("SegmentedControl.Item", () => {
	test("throws when rendered outside SegmentedControl.Root", () => {
		// Why: silence React's error log for the expected throw.
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<SegmentedControl.Item value="list">List</SegmentedControl.Item>)).toThrow(
			"SegmentedControl.Item must be rendered inside SegmentedControl.Root.",
		);
	});
});

describe("SegmentedControl.Item icon", () => {
	test("an icon-only item takes its name from aria-label", () => {
		render(
			<SegmentedControl.Root aria-label="Layout" defaultValue="list">
				<SegmentedControl.Item value="list" aria-label="List" icon={<svg />} />
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "List" })).toBeChecked();
	});

	test("an icon's own name stays out of the radio's name", () => {
		render(
			<SegmentedControl.Root aria-label="Layout" defaultValue="grid">
				<SegmentedControl.Item
					value="grid"
					icon={
						<svg aria-hidden>
							<title>Bars</title>
						</svg>
					}
				>
					Grid
				</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "Grid" })).toBeChecked();
	});

	test("a label for the radio still names it when the item has an icon", () => {
		const { rerender } = render(
			<SegmentedControl.Root aria-label="Layout" defaultValue="grid">
				<SegmentedControl.Item id="grid" value="grid" icon={<svg />}>
					<label htmlFor="grid">Grid</label>
					<span>12</span>
				</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "Grid" })).toBeChecked();

		rerender(
			<SegmentedControl.Root aria-label="Layout" defaultValue="grid">
				<SegmentedControl.Item id="grid" value="grid" icon={<svg />}>
					Tiles
				</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "Tiles" })).toBeChecked();
	});

	test("a Choice.Title alone names an item with an icon", () => {
		render(
			<SegmentedControl.Root aria-label="Plan" defaultValue="pro">
				<SegmentedControl.Item value="pro" icon={<svg />}>
					<Choice.Root>
						<Choice.Title>Pro</Choice.Title>
						<Choice.Description>For teams</Choice.Description>
					</Choice.Root>
				</SegmentedControl.Item>
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "Pro" })).toHaveAccessibleDescription("For teams");
	});

	test("a Choice.Title names the radio again when the item's label goes away", () => {
		const item = (label: boolean) => (
			<SegmentedControl.Root aria-label="Plan" defaultValue="pro">
				<SegmentedControl.Item id="plan" value="pro" icon={<svg />}>
					{label && <label htmlFor="plan">Pro plan</label>}
					<Choice.Root>
						<Choice.Title>Pro</Choice.Title>
						<Choice.Description>For teams</Choice.Description>
					</Choice.Root>
				</SegmentedControl.Item>
			</SegmentedControl.Root>
		);
		const { rerender } = render(item(true));
		expect(screen.getByRole("radio", { name: "Pro plan" })).toBeChecked();

		rerender(item(false));

		expect(screen.getByRole("radio", { name: "Pro" })).toBeChecked();
	});

	test("an explicit aria-labelledby holds when the icon comes and goes", () => {
		const item = (icon: boolean) => (
			<SegmentedControl.Root aria-label="Plan" defaultValue="pro">
				<SegmentedControl.Item
					value="pro"
					icon={icon ? <svg /> : undefined}
					aria-labelledby={icon ? "plan-title" : undefined}
				>
					<Choice.Root>
						<Choice.Title id="plan-title">Pro</Choice.Title>
						<Choice.Description>For teams</Choice.Description>
					</Choice.Root>
				</SegmentedControl.Item>
			</SegmentedControl.Root>
		);
		const { rerender } = render(item(false));

		rerender(item(true));

		expect(screen.getByRole("radio", { name: "Pro" })).toHaveAttribute(
			"aria-labelledby",
			"plan-title",
		);
	});

	test("an icon-only item needs a name in its type", () => {
		render(
			<SegmentedControl.Root aria-label="Layout" defaultValue="list">
				{/* @ts-expect-error -- an icon with no children and no name leaves the radio unnamed. */}
				<SegmentedControl.Item value="list" icon={<svg />} />
				<SegmentedControl.Item value="grid" icon={<svg />} aria-labelledby="grid-name" />
				<span id="grid-name">Grid</span>
			</SegmentedControl.Root>,
		);

		expect(screen.getByRole("radio", { name: "Grid" })).toBeInTheDocument();
	});

	// Why: the icon mounts before the label, so the label needs its own element after a translation.
	test("an icon can come and go beside a translated label", () => {
		const Control = ({ withIcon }: { withIcon: boolean }) => (
			<SegmentedControl.Root aria-label="Layout" defaultValue="grid">
				<SegmentedControl.Item value="grid" icon={withIcon ? <svg /> : undefined}>
					Grid
				</SegmentedControl.Item>
			</SegmentedControl.Root>
		);
		const { rerender } = render(<Control withIcon={false} />);
		translateTextNodes(document.body);

		rerender(<Control withIcon />);
		rerender(<Control withIcon={false} />);

		expect(screen.getByRole("radio").parentElement).toHaveTextContent("Grid");
	});
});
