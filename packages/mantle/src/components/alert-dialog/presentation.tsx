import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Contains the main content of the alert dialog.
 *
 * @see https://mantle.ngrok.com/components/overlays/alert-dialog#alertdialogbody
 *
 * @example
 * ```tsx
 * <AlertDialog.Root intent="danger">
 *   <AlertDialog.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Show Danger Alert Dialog
 *     </Button>
 *   </AlertDialog.Trigger>
 *   <AlertDialog.Content>
 *     <AlertDialog.Icon />
 *     <AlertDialog.Body>
 *       <AlertDialog.Header>
 *         <AlertDialog.Title>
 *           Are you absolutely sure?
 *         </AlertDialog.Title>
 *         <AlertDialog.Description>
 *           Proident quis nisi tempor irure sunt ut minim occaecat mollit sunt.
 *         </AlertDialog.Description>
 *       </AlertDialog.Header>
 *       <AlertDialog.Footer>
 *         <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
 *         <AlertDialog.Action type="button">
 *           Continue
 *         </AlertDialog.Action>
 *       </AlertDialog.Footer>
 *     </AlertDialog.Body>
 *   </AlertDialog.Content>
 * </AlertDialog.Root>
 * ```
 */
const Body = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "alert-dialog-body")}
			className={cx("flex-1 between:mbe-4", className)}
			ref={ref}
			{...props}
		/>
	);
};

/**
 * Contains the header content of the dialog, including the title and description.
 *
 * @see https://mantle.ngrok.com/components/overlays/alert-dialog#alertdialogheader
 *
 * @example
 * ```tsx
 * <AlertDialog.Root intent="danger">
 *   <AlertDialog.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Show Danger Alert Dialog
 *     </Button>
 *   </AlertDialog.Trigger>
 *   <AlertDialog.Content>
 *     <AlertDialog.Icon />
 *     <AlertDialog.Body>
 *       <AlertDialog.Header>
 *         <AlertDialog.Title>
 *           Are you absolutely sure?
 *         </AlertDialog.Title>
 *         <AlertDialog.Description>
 *           Proident quis nisi tempor irure sunt ut minim occaecat mollit sunt.
 *         </AlertDialog.Description>
 *       </AlertDialog.Header>
 *       <AlertDialog.Footer>
 *         <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
 *         <AlertDialog.Action type="button">
 *           Continue
 *         </AlertDialog.Action>
 *       </AlertDialog.Footer>
 *     </AlertDialog.Body>
 *   </AlertDialog.Content>
 * </AlertDialog.Root>
 * ```
 */
const Header = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "alert-dialog-header")}
			className={cx("flex flex-col between:mbe-2 text-center sm:text-start", className)}
			ref={ref}
			{...props}
		/>
	);
};

/**
 * Contains the footer content of the dialog, including the action and cancel buttons.
 *
 * @see https://mantle.ngrok.com/components/overlays/alert-dialog#alertdialogfooter
 *
 * @example
 * ```tsx
 * <AlertDialog.Root intent="danger">
 *   <AlertDialog.Trigger asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">
 *       Show Danger Alert Dialog
 *     </Button>
 *   </AlertDialog.Trigger>
 *   <AlertDialog.Content>
 *     <AlertDialog.Icon />
 *     <AlertDialog.Body>
 *       <AlertDialog.Header>
 *         <AlertDialog.Title>
 *           Are you absolutely sure?
 *         </AlertDialog.Title>
 *         <AlertDialog.Description>
 *           Proident quis nisi tempor irure sunt ut minim occaecat mollit sunt.
 *         </AlertDialog.Description>
 *       </AlertDialog.Header>
 *       <AlertDialog.Footer>
 *         <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
 *         <AlertDialog.Action type="button">
 *           Continue
 *         </AlertDialog.Action>
 *       </AlertDialog.Footer>
 *     </AlertDialog.Body>
 *   </AlertDialog.Content>
 * </AlertDialog.Root>
 * ```
 */
const Footer = ({
	"data-slot": dataSlot,
	asChild = false,
	className,
	ref,
	...props
}: ComponentProps<"div"> & WithAsChild & WithDataSlot) => {
	const Component = asChild ? Slot : "div";

	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "alert-dialog-footer")}
			className={cx("flex flex-col-reverse sm:flex-row sm:justify-end sm:between:me-2", className)}
			ref={ref}
			{...props}
		/>
	);
};

export {
	//,
	Header,
	Body,
	Footer,
};
