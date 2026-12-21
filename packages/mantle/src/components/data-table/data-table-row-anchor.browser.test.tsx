import { cleanup, render, screen } from "@testing-library/react";
import { useState, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { userEvent } from "@testing-library/user-event";
import { commands, page, userEvent as pointer } from "vitest/browser";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { DropdownMenu } from "../dropdown-menu/index.js";
import * as DataTable from "./data-table-parts.js";
import { columnVisibilityFeature, createColumnHelper, tableFeatures, useTable } from "./index.js";

type Payment = { id: string; customer: string; opens: "link" | "button" };

const payments: Payment[] = [
	{ id: "pay_1", customer: "Acme", opens: "link" },
	{ id: "pay_2", customer: "Globex", opens: "button" },
];

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Payment>();

let styleElement: HTMLStyleElement;

beforeAll(async () => {
	styleElement = document.createElement("style");
	styleElement.textContent = [
		"*, ::before, ::after { box-sizing: border-box; border: 0 solid; }",
		":root { --ring-color-focus-accent: rgb(0, 0, 255); }",
		"table { width: 640px; border-collapse: collapse; } td { padding: 12px; }",
		await commands.tailwindCss([
			"./data-table.tsx",
			"./data-table-row-parts.tsx",
			"../overlay-link/overlay-link.tsx",
		]),
	].join("\n");
	document.head.appendChild(styleElement);
});

afterAll(() => {
	styleElement.remove();
});

/** Renders a link row and a button row, each with a checkbox cell, a text cell, and an action button. */
function renderPayments(onOpen: (payment: Payment) => void, onMenu: () => void) {
	const columns = columnHelper.columns([
		columnHelper.display({
			id: "select",
			header: () => <DataTable.Header />,
			cell: (props) => (
				<DataTable.ControlCell>
					<input type="checkbox" aria-label={`Select ${props.row.original.id}`} />
				</DataTable.ControlCell>
			),
		}),
		columnHelper.accessor("id", {
			header: () => <DataTable.Header>Payment</DataTable.Header>,
			// Why `width` on the button row only: a cell with a `width` renders its content with no
			// wrapper, so the two rows cover both paths from the row to its part.
			cell: (props) => (
				<DataTable.Cell width={props.row.original.opens === "button" ? "fit" : undefined}>
					{props.getValue()}
				</DataTable.Cell>
			),
		}),
		columnHelper.accessor("customer", {
			header: () => <DataTable.Header>Customer</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
		columnHelper.display({
			id: "actions",
			header: () => <DataTable.ActionHeader />,
			cell: () => (
				<DataTable.ActionCell>
					<button type="button" onClick={onMenu}>
						Menu
					</button>
				</DataTable.ActionCell>
			),
		}),
	]);
	function Payments() {
		const table = useTable({
			features,
			data: payments,
			columns,
			getRowId: (payment) => payment.id,
		});
		return (
			<DataTable.Root table={table}>
				<DataTable.Body>
					{table.getRowModel().rows.map((row) => (
						<DataTable.Row key={row.id} row={row}>
							{row.original.opens === "link" ? (
								<DataTable.RowAnchor href={`#${row.id}`} aria-label={`Payment ${row.id}`} />
							) : (
								<DataTable.RowButton
									aria-label={`Open payment ${row.id}`}
									onClick={() => onOpen(row.original)}
								/>
							)}
						</DataTable.Row>
					))}
				</DataTable.Body>
			</DataTable.Root>
		);
	}
	render(<Payments />);
}

/** The element a pointer reaches at the center of `element`, or `offsetX` pixels right of its left edge. */
function elementAt(element: Element, offsetX?: number) {
	const box = element.getBoundingClientRect();
	return document.elementFromPoint(
		offsetX == null ? box.left + box.width / 2 : box.left + offsetX,
		box.top + box.height / 2,
	);
}

test("a pointer anywhere on a link row is on the link, except on the row's controls", () => {
	renderPayments(vi.fn(), vi.fn());
	const link = screen.getByRole("link", { name: "Payment pay_1" });
	const row = link.closest("tr");
	if (row == null) {
		throw new Error("The link is not in a row.");
	}

	// The link covers the row, so the browser shows its URL and its menu everywhere on the row.
	expect(link.getBoundingClientRect().width).toBe(row.getBoundingClientRect().width);
	expect(elementAt(screen.getByText("Acme"))).toBe(link);
	expect(elementAt(screen.getByText("Acme"), 2)).toBe(link);

	const checkbox = screen.getByRole("checkbox", { name: "Select pay_1" });
	expect(elementAt(checkbox)).toBe(checkbox);
	// The padding of the control cell is above the link too, so it reaches the checkbox's cell.
	const controlCell = checkbox.closest("td");
	if (controlCell == null) {
		throw new Error("The checkbox is not in a cell.");
	}
	expect(elementAt(controlCell, 1)).not.toBe(link);
	const [menu] = screen.getAllByRole("button", { name: "Menu" });
	expect(elementAt(menu ?? document.body)).toBe(menu);
});

test("a click on a row's text presses its row button, and a click on its controls does not", async () => {
	const user = userEvent.setup();
	const onOpen = vi.fn<(payment: Payment) => void>();
	const onMenu = vi.fn<() => void>();
	renderPayments(onOpen, onMenu);

	// Why force: the button covers the text, so a real click on the text lands on the button, and
	// an actionability check would refuse a click on covered text.
	await pointer.click(page.getByText("Globex"), { force: true });
	expect(onOpen).toHaveBeenCalledTimes(1);
	expect(onOpen).toHaveBeenCalledWith(payments[1]);

	await user.click(screen.getByRole("checkbox", { name: "Select pay_2" }));
	const [, menu] = screen.getAllByRole("button", { name: "Menu" });
	await user.click(menu ?? document.body);
	expect(onOpen).toHaveBeenCalledTimes(1);
	expect(onMenu).toHaveBeenCalledTimes(1);
	expect(screen.getByRole("checkbox", { name: "Select pay_2" })).toBeChecked();
});

test("each row is one tab stop, and the row draws the focus ring on every cell", async () => {
	renderPayments(vi.fn(), vi.fn());
	const link = screen.getByRole("link", { name: "Payment pay_1" });
	const cells = Array.from(link.closest("tr")?.children ?? []);
	expect(cells.map((cell) => getComputedStyle(cell).boxShadow)).toEqual(cells.map(() => "none"));

	await pointer.tab();
	expect(screen.getByRole("checkbox", { name: "Select pay_1" })).toHaveFocus();
	await pointer.tab();
	expect(link).toHaveFocus();

	// Why the real Tab key: `:focus-visible` matches only focus from real keyboard input.
	// The ring is on each cell, so the sticky action cell cannot cover it.
	for (const cell of cells) {
		expect(getComputedStyle(cell).boxShadow).toContain("rgb(0, 0, 255)");
	}
	await pointer.tab();
	expect(screen.getAllByRole("button", { name: "Menu" })[0]).toHaveFocus();
	for (const cell of cells) {
		expect(getComputedStyle(cell).boxShadow).toBe("none");
	}

	await pointer.tab();
	await pointer.tab();
	const button = screen.getByRole("button", { name: "Open payment pay_2" });
	expect(button).toHaveFocus();
	for (const cell of button.closest("tr")?.children ?? []) {
		expect(getComputedStyle(cell).boxShadow).toContain("rgb(0, 0, 255)");
	}
});

/** Renders one link row whose action cell holds `actions`. */
function renderActionRow(actions: ReactNode) {
	const columns = columnHelper.columns([
		columnHelper.accessor("id", {
			header: () => <DataTable.Header>Payment</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
		columnHelper.display({
			id: "actions",
			header: () => <DataTable.ActionHeader />,
			cell: () => <DataTable.ActionCell>{actions}</DataTable.ActionCell>,
		}),
	]);
	function Payments() {
		const table = useTable({
			features,
			data: payments.slice(0, 1),
			columns,
			getRowId: (p) => p.id,
		});
		return (
			<DataTable.Root table={table}>
				<DataTable.Body>
					{table.getRowModel().rows.map((row) => (
						<DataTable.Row key={row.id} row={row}>
							<DataTable.RowAnchor href={`#${row.id}`} aria-label={`Payment ${row.id}`} />
						</DataTable.Row>
					))}
				</DataTable.Body>
			</DataTable.Root>
		);
	}
	render(<Payments />);
	const cell = document.querySelector<HTMLElement>("[data-slot~=data-table-action-cell]");
	if (cell == null) {
		throw new Error("No action cell.");
	}
	return cell;
}

test("a click on the action cell's padding opens its menu, and a second one closes it", async () => {
	const cell = renderActionRow(
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item>Refund</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>,
	);
	const trigger = screen.getByRole("button", { name: "Actions" });
	// The padding is the cell's own box, 2px inside its left edge.
	const padding = { position: { x: 2, y: cell.getBoundingClientRect().height / 2 } };
	expect(elementAt(cell, 2)).toBe(cell);

	await pointer.click(page.elementLocator(cell), padding);
	await expect.element(page.getByRole("menuitem", { name: "Refund" })).toBeVisible();
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(window.location.hash).not.toBe("#pay_1");

	await pointer.click(page.elementLocator(cell), padding);
	await expect.poll(() => trigger.getAttribute("aria-expanded")).toBe("false");
	// Why a DOM query: the closed menu stays mounted and hidden, so a role query skips it.
	await expect
		.poll(() => document.querySelector("[role=menuitem]")?.checkVisibility() ?? false)
		.toBe(false);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(window.location.hash).not.toBe("#pay_1");
});

test("a click on the padding of an action cell with two buttons presses neither", async () => {
	const onSecond = vi.fn<() => void>();
	const cell = renderActionRow(
		<>
			<button type="button">First</button>
			<button type="button" onClick={onSecond}>
				Second
			</button>
		</>,
	);
	await pointer.click(page.elementLocator(cell), {
		position: { x: 2, y: cell.getBoundingClientRect().height / 2 },
	});
	expect(onSecond).not.toHaveBeenCalled();
	expect(screen.getByRole("button", { name: "First" })).not.toHaveFocus();
	expect(window.location.hash).not.toBe("#pay_1");
});

test("a click on the padding of an action cell with a link and a button presses neither", async () => {
	const onButton = vi.fn<() => void>();
	const cell = renderActionRow(
		<>
			<a href="#docs">Docs</a>
			<button type="button" onClick={onButton}>
				Edit
			</button>
		</>,
	);
	await pointer.click(page.elementLocator(cell), {
		position: { x: 2, y: cell.getBoundingClientRect().height / 2 },
	});
	expect(onButton).not.toHaveBeenCalled();
	expect(window.location.hash).not.toBe("#docs");
	expect(window.location.hash).not.toBe("#pay_1");
});

/** A disclosure button that shows a panel in a portal. */
function Toggle() {
	const [open, setOpen] = useState(false);
	return (
		<>
			<button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
				Toggle
			</button>
			{open &&
				createPortal(
					<div>
						<button type="button">Inside</button>
					</div>,
					document.body,
				)}
		</>
	);
}

test("a click inside a portal the action cell's control opened does not press the control again", async () => {
	// Why no popup: the cell already skips a click made while a popup was open, so only a
	// disclosure shows whether the cell tells a portal click from a padding click.
	renderActionRow(<Toggle />);
	const trigger = screen.getByRole("button", { name: "Toggle" });
	await pointer.click(page.elementLocator(trigger));
	expect(trigger).toHaveAttribute("aria-expanded", "true");

	await pointer.click(page.getByRole("button", { name: "Inside" }));
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	expect(window.location.hash).not.toBe("#pay_1");
});

test("a click on the action cell's padding closes an open disclosure", async () => {
	const cell = renderActionRow(<Toggle />);
	const trigger = screen.getByRole("button", { name: "Toggle" });
	const padding = { position: { x: 2, y: cell.getBoundingClientRect().height / 2 } };

	await pointer.click(page.elementLocator(cell), padding);
	expect(trigger).toHaveAttribute("aria-expanded", "true");
	await pointer.click(page.elementLocator(cell), padding);
	expect(trigger).toHaveAttribute("aria-expanded", "false");
	expect(window.location.hash).not.toBe("#pay_1");
});

type Invoice = { id: string; customer: string };
const invoices: Invoice[] = [{ id: "inv_1", customer: "Acme" }];
const invoiceFeatures = tableFeatures({ columnVisibilityFeature });
const invoiceColumns = createColumnHelper<typeof invoiceFeatures, Invoice>();

/** Renders one invoice row with `part` as its child, and a labelled checkbox in its customer cell. */
function renderInvoice(part: ReactElement | null, hidden: Array<keyof Invoice> = []) {
	const columns = invoiceColumns.columns([
		invoiceColumns.accessor("id", {
			header: () => <DataTable.Header>Invoice</DataTable.Header>,
			cell: (props) => <DataTable.Cell>{props.getValue()}</DataTable.Cell>,
		}),
		invoiceColumns.accessor("customer", {
			header: () => <DataTable.Header>Customer</DataTable.Header>,
			cell: (props) => (
				<DataTable.Cell>
					<input id={`paid-${props.row.id}`} type="checkbox" />
					<label htmlFor={`paid-${props.row.id}`}>Mark paid</label> {props.getValue()}
				</DataTable.Cell>
			),
		}),
	]);
	function Invoices() {
		const table = useTable({
			features: invoiceFeatures,
			data: invoices,
			columns,
			initialState: { columnVisibility: Object.fromEntries(hidden.map((id) => [id, false])) },
		});
		return (
			<form onSubmit={(event) => event.preventDefault()}>
				<DataTable.Root table={table}>
					<DataTable.Body>
						{table.getRowModel().rows.map((row) => (
							<DataTable.Row key={row.id} row={row}>
								{part}
							</DataTable.Row>
						))}
					</DataTable.Body>
				</DataTable.Root>
			</form>
		);
	}
	return render(<Invoices />);
}

test("the row renders its part in its first data cell, and in the next one when that column is hidden", () => {
	const anchor = <DataTable.RowAnchor href="#inv_1" aria-label="Invoice inv_1" />;
	const { unmount } = renderInvoice(anchor);
	expect(screen.getByRole("link", { name: "Invoice inv_1" }).closest("td")).toHaveTextContent(
		"inv_1",
	);
	unmount();

	renderInvoice(anchor, ["id"]);
	const link = screen.getByRole("link", { name: "Invoice inv_1" });
	expect(link.closest("td")).toHaveTextContent("Acme");
	expect(link.getBoundingClientRect().width).toBe(
		link.closest("tr")?.getBoundingClientRect().width,
	);
});

test("a click on a control's label in a row toggles the control, not the row", async () => {
	renderInvoice(<DataTable.RowAnchor href="#inv_1" aria-label="Invoice inv_1" />);
	await pointer.click(page.getByText("Mark paid"));
	expect(screen.getByRole("checkbox")).toBeChecked();
	expect(window.location.hash).not.toBe("#inv_1");
});

test("a row with no part lifts nothing and draws no overlay", () => {
	renderInvoice(null);
	const row = screen.getByRole("checkbox").closest("tr");
	expect(getComputedStyle(row ?? document.body).position).toBe("static");
	expect(getComputedStyle(screen.getByRole("checkbox")).position).toBe("static");
});

test("a child's unset name keeps the part's name, and an unset type keeps the button from submitting", async () => {
	const onSubmit = vi.fn<() => void>();
	document.addEventListener("submit", onSubmit);
	renderInvoice(<DataTable.RowButton type={undefined} aria-label="Open invoice inv_1" />);
	// Why a script click: a real click at the button's center lands on the lifted label.
	screen.getByRole("button", { name: "Open invoice inv_1" }).click();
	expect(onSubmit).not.toHaveBeenCalled();
	document.removeEventListener("submit", onSubmit);
	cleanup();

	renderInvoice(
		<DataTable.RowAnchor asChild aria-label="Invoice inv_1">
			<a href="#inv_1" aria-label={undefined} />
		</DataTable.RowAnchor>,
	);
	expect(screen.getByRole("link", { name: "Invoice inv_1" })).toBeInTheDocument();
});

test("a slotted row button with no type does not submit its form", () => {
	const onSubmit = vi.fn<() => void>();
	document.addEventListener("submit", onSubmit);
	renderInvoice(
		<DataTable.RowButton asChild aria-label="Open invoice inv_1">
			{/* oxlint-disable-next-line react/button-has-type -- Why: the test checks the type the part sets. */}
			<button />
		</DataTable.RowButton>,
	);
	const button = screen.getByRole("button", { name: "Open invoice inv_1" });
	expect(button).toHaveAttribute("type", "button");
	button.click();
	expect(onSubmit).not.toHaveBeenCalled();
	document.removeEventListener("submit", onSubmit);
});
