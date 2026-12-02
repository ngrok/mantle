import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { ScrollBody } from "../dialog/scroll-body.js";

/**
 * The top of the drawer: its title and description.
 *
 * @see https://mantle.ngrok.com/components/overlays/drawer#drawerheader
 *
 * @example
 * ```tsx
 * <Drawer.Header>
 *   <Drawer.Title>Filters</Drawer.Title>
 *   <Drawer.Description>Show the endpoints that match.</Drawer.Description>
 * </Drawer.Header>
 * ```
 */
const Header = ({
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		data-slot={joinDataSlot(dataSlot, "drawer-header")}
		className={cx("between:mbe-1 shrink-0 touch-none px-4 pt-1 pb-3", className)}
		{...props}
	/>
);

/**
 * The scrolling middle of the drawer. It scrolls with the finger on a touch
 * screen and does not chain its scroll to the page.
 *
 * @see https://mantle.ngrok.com/components/overlays/drawer#drawerbody
 *
 * @example
 * ```tsx
 * <Drawer.Body>
 *   <p>Long content.</p>
 * </Drawer.Body>
 * ```
 */
const Body = ({
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<ScrollBody
		data-slot={joinDataSlot(dataSlot, "drawer-body")}
		className={cx(
			"text-body min-h-0 flex-1 touch-pan-y touch-pinch-zoom overflow-y-auto overscroll-contain px-4 pb-4 focus-visible:focus-ring focus-visible:ring-inset",
			className,
		)}
		{...props}
	/>
);

/**
 * The actions at the bottom of the drawer, where a thumb reaches them.
 *
 * @see https://mantle.ngrok.com/components/overlays/drawer#drawerfooter
 *
 * @example
 * ```tsx
 * <Drawer.Footer>
 *   <Drawer.Close asChild>
 *     <Button type="button" appearance="outlined" intent="neutral">Cancel</Button>
 *   </Drawer.Close>
 * </Drawer.Footer>
 * ```
 */
const Footer = ({
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"div"> & WithDataSlot) => (
	<div
		data-slot={joinDataSlot(dataSlot, "drawer-footer")}
		className={cx("flex shrink-0 touch-none justify-end gap-2 px-4 pt-2 pb-4", className)}
		{...props}
	/>
);

export {
	//,
	Header,
	Body,
	Footer,
};
