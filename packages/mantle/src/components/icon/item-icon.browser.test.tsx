import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import preflightCss from "tailwindcss/preflight.css?raw";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import * as Combobox from "../combobox/combobox-parts.js";
import * as Command from "../command/command-parts.js";
import * as DropdownMenu from "../dropdown-menu/dropdown-menu-parts.js";
import * as MultiSelect from "../multi-select/multi-select-parts.js";
import * as Select from "../select/select-parts.js";
import * as Tabs from "../tabs/tabs-parts.js";

type Case = {
	part: string;
	render: (icon: ReactNode, label: ReactNode) => ReactNode;
};

/** Each part with an `icon` prop, open where it is a popup. Its item has the test id `item`. */
const cases: Case[] = [
	{
		part: "Combobox.Item",
		render: (icon, label) => (
			<Combobox.Root defaultOpen>
				<Combobox.Input aria-label="Rule" />
				<Combobox.Content>
					<Combobox.Item data-testid="item" value="a" icon={icon}>
						{label}
					</Combobox.Item>
				</Combobox.Content>
			</Combobox.Root>
		),
	},
	{
		part: "Command.Item",
		render: (icon, label) => (
			<Command.Root>
				<Command.List>
					<Command.Item data-testid="item" value="a" icon={icon}>
						{label}
					</Command.Item>
				</Command.List>
			</Command.Root>
		),
	},
	{
		part: "MultiSelect.Item",
		render: (icon, label) => (
			<MultiSelect.Root defaultOpen>
				<MultiSelect.Trigger>
					<MultiSelect.Input aria-label="Rules" />
				</MultiSelect.Trigger>
				<MultiSelect.Content>
					<MultiSelect.Item data-testid="item" value="a" icon={icon}>
						{label}
					</MultiSelect.Item>
				</MultiSelect.Content>
			</MultiSelect.Root>
		),
	},
	{
		part: "Select.Item",
		render: (icon, label) => (
			<Select.Root defaultOpen>
				<Select.Trigger aria-label="Rule">
					<Select.Value />
				</Select.Trigger>
				<Select.Content>
					<Select.Item data-testid="item" value="a" icon={icon}>
						{label}
					</Select.Item>
				</Select.Content>
			</Select.Root>
		),
	},
	{
		part: "DropdownMenu.Item",
		render: (icon, label) => (
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item data-testid="item" icon={icon}>
						{label}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		),
	},
	{
		part: "DropdownMenu.CheckboxItem",
		render: (icon, label) => (
			<DropdownMenu.Root open modal={false}>
				<DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.CheckboxItem data-testid="item" icon={icon}>
						{label}
					</DropdownMenu.CheckboxItem>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		),
	},
	{
		part: "Tabs.Trigger",
		render: (icon, label) => (
			<Tabs.Root defaultValue="a">
				<Tabs.List>
					<Tabs.Trigger data-testid="item" value="a" icon={icon}>
						{label}
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		),
	},
];

const twoLines = (
	<span data-testid="label" className="block w-40">
		<span className="block">Bot traffic</span>
		<span className="block">Requests from known crawlers</span>
	</span>
);

const rectOf = (testId: string) => screen.getByTestId(testId).getBoundingClientRect();
const centerY = (rect: DOMRect) => rect.top + rect.height / 2;

describe("the item icon slot", () => {
	const style = document.createElement("style");
	beforeAll(async () => {
		const css = await Promise.all(
			[
				"./item-icon.tsx",
				"./icon.tsx",
				"./item-icon.browser.test.tsx",
				"../combobox/combobox.tsx",
				"../command/command.tsx",
				"../multi-select/multi-select.tsx",
				"../select/select.tsx",
				"../dropdown-menu/dropdown-menu.tsx",
				"../tabs/tabs.tsx",
			].map((file) => commands.tailwindCss(file, { theme: true })),
		);
		// Why preflight: the docs site and apps load it, and it resets the native svg box.
		// Why no popup transition: the picker popups scale in, and a test that measures a row reads the final box.
		style.textContent = `${preflightCss}\n${css.join("\n")}\n[data-mantle-popup] { transition: none; }`;
		document.head.append(style);
	});
	afterAll(() => style.remove());

	test.each(cases)("$part centers a 16px icon on the first line of a two-line label", (each) => {
		render(each.render(<svg data-testid="icon" className="size-4" />, twoLines));
		const label = rectOf("label");
		const lineHeight = Number.parseFloat(getComputedStyle(screen.getByTestId("label")).lineHeight);

		expect(label.height).toBeGreaterThanOrEqual(lineHeight * 2);
		expect(rectOf("icon").height).toBe(16);
		expect(centerY(rectOf("icon"))).toBeCloseTo(label.top + lineHeight / 2, 0);
	});

	test.each(cases)("$part centers a 24px avatar on a one-line label", (each) => {
		// Why a span: the slot takes an image-like element, such as an `Avatar`, and not only an svg.
		render(
			each.render(
				<span data-testid="icon" className="block size-6 rounded-full bg-current" />,
				<span data-testid="label">Bot traffic</span>,
			),
		);

		expect(rectOf("icon").height).toBe(24);
		expect(centerY(rectOf("icon"))).toBeCloseTo(centerY(rectOf("label")), 0);
	});

	// Why `false`: a conditional label that renders nothing leaves the icon alone too.
	test.each([undefined, false])("an icon-only tab of fixed size centers its icon (%s)", (label) => {
		render(
			<Tabs.Root defaultValue="a">
				<Tabs.List>
					<Tabs.Trigger
						data-testid="item"
						value="a"
						aria-label="Anthropic"
						className="size-9 p-0"
						icon={<span data-testid="icon" className="block size-6" />}
					>
						{label}
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>,
		);
		const item = rectOf("item");
		const icon = rectOf("icon");

		expect(centerY(icon)).toBeCloseTo(centerY(item), 0);
		expect(icon.left + icon.width / 2).toBeCloseTo(item.left + item.width / 2, 0);
	});

	test("an icon that renders nothing takes no room", () => {
		const Nothing = () => null;
		render(
			<Command.Root>
				<Command.List>
					<Command.Item value="a" icon={<Nothing />}>
						<span data-testid="label">Bot traffic</span>
					</Command.Item>
				</Command.List>
			</Command.Root>,
		);
		const box = document.querySelector("[data-slot~=command-item-icon]");

		expect(box).not.toBeNull();
		expect(box?.getBoundingClientRect().width).toBe(0);
		expect(box == null ? "" : getComputedStyle(box).display).toBe("none");
	});

	test("an icon-only pill tab on a link keeps even padding", () => {
		render(
			<Tabs.Root defaultValue="a" appearance="pill">
				<Tabs.List>
					<Tabs.Trigger value="a" asChild icon={<svg data-testid="icon" />}>
						<a href="#a" data-testid="item" aria-label="Anthropic" />
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>,
		);
		const item = rectOf("item");
		const icon = rectOf("icon");

		expect(icon.left - item.left).toBe(item.right - icon.right);
	});

	test.each(cases.filter(({ part }) => part !== "Tabs.Trigger"))(
		"$part starts the icon 0.125rem before the text of a row with no icon",
		(each) => {
			render(each.render(<svg data-testid="icon" />, "Bot traffic"));
			const item = screen.getByTestId("item");

			expect(rectOf("icon").left - item.getBoundingClientRect().left).toBe(6);
		},
	);
});
