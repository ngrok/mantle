import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { Accordion } from "../accordion/index.js";
import { CodeBlock } from "../code-block/index.js";
import { Dialog } from "../dialog/index.js";
import { DisclosureNav } from "../disclosure-nav/index.js";
import { DropdownMenu } from "../dropdown-menu/index.js";
import { List } from "../list/index.js";
import { Popover } from "../popover/index.js";
import { Select } from "../select/index.js";
import { Switch } from "../switch/index.js";
import { HeadlessTabs, Tabs } from "../tabs/index.js";
import { Tooltip, TooltipProvider } from "../tooltip/index.js";

/**
 * Props that a caller forwards from its own props, where the caller set no `type`.
 * A spread of this after a part's own `type="button"` drops the attribute, and a
 * typeless button in a form submits the form.
 */
const forwarded = { type: undefined };

type Row = { part: string; role: string; name: string; ui: ReactNode };

const rows: Row[] = [
	{
		part: "Accordion.Trigger",
		role: "button",
		name: "Shipping",
		ui: (
			<Accordion.Root type="single">
				<Accordion.Item value="a">
					<Accordion.Trigger {...forwarded}>Shipping</Accordion.Trigger>
				</Accordion.Item>
			</Accordion.Root>
		),
	},
	{
		part: "CodeBlock.TabTrigger",
		role: "tab",
		name: "a.yml",
		ui: (
			<CodeBlock.Root defaultTab="a">
				<CodeBlock.Header>
					<CodeBlock.TabList>
						<CodeBlock.TabTrigger value="a" {...forwarded}>
							a.yml
						</CodeBlock.TabTrigger>
					</CodeBlock.TabList>
				</CodeBlock.Header>
			</CodeBlock.Root>
		),
	},
	{
		part: "Dialog.Trigger",
		role: "button",
		name: "Open dialog",
		ui: (
			<Dialog.Root>
				<Dialog.Trigger {...forwarded}>Open dialog</Dialog.Trigger>
			</Dialog.Root>
		),
	},
	{
		part: "Dialog.Close",
		role: "button",
		name: "Done",
		ui: (
			<Dialog.Root open>
				<Dialog.Content>
					<Dialog.Close {...forwarded}>Done</Dialog.Close>
				</Dialog.Content>
			</Dialog.Root>
		),
	},
	{
		part: "DisclosureNav.Trigger",
		role: "button",
		name: "Products",
		ui: (
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.List>
					<DisclosureNav.Item>
						<DisclosureNav.Trigger {...forwarded}>Products</DisclosureNav.Trigger>
						<DisclosureNav.Content />
					</DisclosureNav.Item>
				</DisclosureNav.List>
			</DisclosureNav.Root>
		),
	},
	{
		part: "DisclosureNav.ListTrigger",
		role: "button",
		name: "Site navigation",
		ui: (
			<DisclosureNav.Root aria-label="Main">
				<DisclosureNav.ListTrigger aria-label="Site navigation" {...forwarded} />
				<DisclosureNav.List />
			</DisclosureNav.Root>
		),
	},
	{
		part: "DropdownMenu.Trigger",
		role: "button",
		name: "Actions",
		ui: (
			<DropdownMenu.Root>
				<DropdownMenu.Trigger {...forwarded}>Actions</DropdownMenu.Trigger>
			</DropdownMenu.Root>
		),
	},
	{
		part: "HeadlessTabs.Trigger",
		role: "tab",
		name: "Overview",
		ui: (
			<HeadlessTabs.Root defaultValue="a">
				<HeadlessTabs.List>
					<HeadlessTabs.Trigger value="a" {...forwarded}>
						Overview
					</HeadlessTabs.Trigger>
				</HeadlessTabs.List>
			</HeadlessTabs.Root>
		),
	},
	{
		part: "List.Item",
		role: "button",
		name: "Account",
		ui: (
			<List.Root aria-label="Accounts">
				<List.Item {...forwarded}>Account</List.Item>
			</List.Root>
		),
	},
	{
		part: "Popover.Trigger",
		role: "button",
		name: "Details",
		ui: (
			<Popover.Root>
				<Popover.Trigger {...forwarded}>Details</Popover.Trigger>
			</Popover.Root>
		),
	},
	{
		part: "Popover.Close",
		role: "button",
		name: "Dismiss",
		ui: (
			<Popover.Root open>
				<Popover.Trigger>Details</Popover.Trigger>
				<Popover.Content>
					<Popover.Close {...forwarded}>Dismiss</Popover.Close>
				</Popover.Content>
			</Popover.Root>
		),
	},
	{
		part: "Select.Trigger",
		role: "combobox",
		name: "Region",
		ui: (
			<Select.Root>
				<Select.Trigger aria-label="Region" {...forwarded} />
			</Select.Root>
		),
	},
	{
		part: "Switch",
		role: "switch",
		name: "Airplane mode",
		ui: <Switch aria-label="Airplane mode" {...forwarded} />,
	},
	{
		part: "Tabs.Trigger",
		role: "tab",
		name: "Usage",
		ui: (
			<Tabs.Root defaultValue="a">
				<Tabs.List>
					<Tabs.Trigger value="a" {...forwarded}>
						Usage
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		),
	},
	{
		part: "Tooltip.Trigger",
		role: "button",
		name: "Copy",
		ui: (
			<TooltipProvider>
				<Tooltip.Root>
					<Tooltip.Trigger {...forwarded}>Copy</Tooltip.Trigger>
				</Tooltip.Root>
			</TooltipProvider>
		),
	},
];

describe("a forwarded `type: undefined` keeps the default button type", () => {
	test.each(rows)("$part", ({ role, name, ui }) => {
		render(<form aria-label="Settings">{ui}</form>);
		// Why the attribute: without it, the button submits its form on a click.
		expect(screen.getByRole(role, { name })).toHaveAttribute("type", "button");
	});
});
