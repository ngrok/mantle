import type { ReactNode } from "react";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Icon } from "./icon.js";

type ItemIconProps = {
	/**
	 * The part's `icon` prop. A falsy value renders nothing.
	 */
	icon: ReactNode;
	/**
	 * The `data-slot` of the box, such as `"combobox-item-icon"`.
	 */
	slot: string;
	/**
	 * Whether the part has no label beside the icon, such as an icon-only tab.
	 */
	alone?: boolean;
};

/**
 * The leading icon slot that each item part with an `icon` prop shares, so
 * the icon sits the same way in a menu, a list, a tab, and a sidebar row.
 *
 * Why a box one line tall (`min-h-lh`) at the top of the row: as in
 * `Choice.Indicator` and the accordion icon, the icon centers on the first
 * line of the label and stays there when the label wraps to more lines. A
 * one-line row is one line tall, so the icon is centered as before. Why
 * `min-` and not `h-lh`: an icon taller than the line, such as an avatar,
 * grows the box and is not clipped. Why centered when `alone`: with no label,
 * the icon has no first line to follow, so it centers in a part of fixed size.
 *
 * The icon is one element: an svg or an image-like element, such as an
 * `Avatar`. `Icon` gives it `size-5` and `shrink-0`, and `aria-hidden` unless
 * it has a name. A size class on the element wins.
 */
const ItemIcon = ({ icon, slot, alone = false }: ItemIconProps) =>
	icon ? (
		<span
			// Why `item-icon` too: `shownText` skips the box, so an svg `<title>` is not label text.
			data-slot={joinDataSlot(slot, "item-icon")}
			className={cx("flex min-h-lh shrink-0 items-center", alone ? "self-center" : "self-start")}
		>
			<Icon svg={icon} />
		</span>
	) : null;

export {
	//,
	ItemIcon,
};
