import { cloneElement, isValidElement, type ComponentProps } from "react";
import type { SelfClosingWithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import {
	OverlayLinkLink,
	type OverlayLinkLinkProps,
	overlayControlsClassName,
	overlayTargetClassName,
} from "../overlay-link/overlay-link.js";
import { Slot } from "../slot/index.js";

/**
 * The classes of a row that holds a `DataTable.RowAnchor` or a `DataTable.RowButton`. Why
 * `relative`: the row is the box that the part covers. Why a ring on each cell: a sticky cell
 * paints above anything drawn on the `<tr>`, so a ring on the row would stop at the sticky cell.
 * Why `:has()` names each path from the row to the part, `td > part` for a column with a `width`
 * and `td > content > div > part` for one without: a `:has()` that searches every descendant makes
 * Chromium restyle the row's cells for each node inserted under the row. `DataTable.Cell` renders
 * the part on one of those paths.
 */
const rowOverlayClassName = cx(
	"relative",
	overlayControlsClassName,
	"[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*]:shadow-[inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"ltr:[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:first-child:not(:last-child)]:shadow-[inset_4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"ltr:[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:last-child:not(:first-child)]:shadow-[inset_-4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"rtl:[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:first-child:not(:last-child)]:shadow-[inset_-4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"rtl:[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:last-child:not(:first-child)]:shadow-[inset_4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
	"[&:has(>td>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible,>td>[data-slot=table-cell-content]>*>:is([data-slot~=data-table-row-anchor],[data-slot~=data-table-row-button]):focus-visible)>*:only-child]:shadow-[inset_4px_0_var(--ring-color-focus-accent),inset_-4px_0_var(--ring-color-focus-accent),inset_0_4px_var(--ring-color-focus-accent),inset_0_-4px_var(--ring-color-focus-accent)]",
);

type DataTableRowAnchorProps = OverlayLinkLinkProps;

/**
 * The link that a whole data table row opens. Render it as the only child of `DataTable.Row`; the
 * row puts it in its first `DataTable.Cell`. It renders an `<a>` with no visible content that
 * covers the row, so a click anywhere on the row opens it, the browser shows its URL, right-click
 * offers "Open link in new tab", and a middle-click or a modified click opens a new tab. It works
 * before hydration, and it is the row's one tab stop. Links, buttons, labels, and form controls in
 * the row sit above it.
 *
 * Pass `href` for a document navigation, as on `Anchor`. Pass `asChild` with your router's link for
 * a client navigation; mantle imports no router. `aria-label` is required and names the row's
 * record, such as `Payment pay_123`, so two rows never share a name.
 *
 * | Data Attribute | Value                                       | Description                                             |
 * | -------------- | ------------------------------------------- | ------------------------------------------------------- |
 * | `data-slot`    | `"data-table-row-anchor overlay-link-link"` | On the link, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerowanchor
 *
 * @example
 * ```tsx
 * <DataTable.Root table={table}>
 *   <DataTable.Head />
 *   <DataTable.Body>
 *     {rows.map((row) => (
 *       <DataTable.Row key={row.id} row={row}>
 *         <DataTable.RowAnchor asChild aria-label={`Payment ${row.original.id}`}>
 *           <Link to={href("/payments/:id", { id: row.original.id })} />
 *         </DataTable.RowAnchor>
 *       </DataTable.Row>
 *     ))}
 *   </DataTable.Body>
 * </DataTable.Root>
 * ```
 */
function RowAnchor({ "data-slot": dataSlot, ...props }: DataTableRowAnchorProps) {
	return <OverlayLinkLink data-slot={joinDataSlot(dataSlot, "data-table-row-anchor")} {...props} />;
}

type DataTableRowButtonProps = Omit<ComponentProps<"button">, "aria-label" | "children"> &
	SelfClosingWithAsChild &
	WithDataSlot & {
		/**
		 * The name of the button for screen readers and voice control. Required, because the button
		 * shows no text of its own. Name the action and the record, such as `Open replica rep_1`.
		 */
		"aria-label": string;
	};

/**
 * The button that a whole data table row presses, for a row that runs an action instead of
 * opening a page, such as opening a sheet. Render it as the only child of `DataTable.Row`; the row
 * puts it in its first `DataTable.Cell`. It renders a `<button type="button">` with no visible
 * content that covers the row, so a click anywhere on the row presses it, and Enter or Space
 * presses it from the keyboard. It is the row's one tab stop. Links, buttons, labels, and form
 * controls in the row sit above it. Use `DataTable.RowAnchor` when the row opens a page, so the
 * browser can open it in a new tab.
 *
 * | Data Attribute | Value                     | Description                                               |
 * | -------------- | ------------------------- | --------------------------------------------------------- |
 * | `data-slot`    | `"data-table-row-button"` | On the button, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/data-display/data-table#datatablerowbutton
 *
 * @example
 * ```tsx
 * <DataTable.Root table={table}>
 *   <DataTable.Head />
 *   <DataTable.Body>
 *     {rows.map((row) => (
 *       <DataTable.Row key={row.id} row={row}>
 *         <DataTable.RowButton
 *           aria-label={`Open replica ${row.original.name}`}
 *           onClick={() => openReplica(row.original)}
 *         />
 *       </DataTable.Row>
 *     ))}
 *   </DataTable.Body>
 * </DataTable.Root>
 * ```
 */
function RowButton({
	"aria-label": ariaLabel,
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	type,
	...props
}: DataTableRowButtonProps) {
	const shared = {
		"data-slot": joinDataSlot(dataSlot, "data-table-row-button"),
		className: cx(overlayTargetClassName, "cursor-pointer", className),
		...props,
	};
	if (asChild) {
		// Why clone the name in: a child's own `aria-label`, even `undefined`, wins over `Slot`'s,
		// and the button shows no text to fall back on.
		const child =
			isValidElement<{ "aria-label"?: string }>(children) && children.props["aria-label"] == null
				? cloneElement(children, { "aria-label": ariaLabel })
				: children;
		// Why `type` under `asChild` too: a slotted `<button>` with no type submits its form.
		return (
			<Slot aria-label={ariaLabel} {...{ type: type ?? "button" }} {...shared}>
				{child}
			</Slot>
		);
	}
	// Why `??`: an explicit `type: undefined` must not turn the button into a submit button.
	// oxlint-disable-next-line react/button-has-type -- the `??` fallback makes it "button".
	return <button aria-label={ariaLabel} type={type ?? "button"} {...shared} />;
}

export {
	//,
	RowAnchor,
	RowButton,
	rowOverlayClassName,
};

export type {
	//,
	DataTableRowAnchorProps,
	DataTableRowButtonProps,
};
