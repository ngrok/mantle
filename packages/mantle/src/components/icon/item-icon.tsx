import { Children } from "react";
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
	 * The label beside the icon. With no label, such as on an icon-only tab,
	 * the icon centers in the part.
	 */
	label: ReactNode;
	/**
	 * The default size of the icon, such as `"size-4"` in a short control.
	 * A size class on the icon element still wins. Default `size-5`.
	 */
	className?: string;
};

/**
 * Whether a label renders something: not `null`, `undefined`, a boolean, or an
 * empty array. A function, such as a router link's render children, counts.
 */
const hasLabel = (label: ReactNode): boolean =>
	typeof label === "function" || Children.toArray(label).length > 0;

/**
 * The leading icon slot that each item part with an `icon` prop shares, so
 * the icon sits the same way in a menu, a list, a tab, and a sidebar row.
 *
 * Why a box one line tall (`min-h-lh`) at the top of the row: as in
 * `Choice.Indicator` and the accordion icon, the icon centers on the first
 * line of the label and stays there when the label wraps to more lines. A
 * one-line row is one line tall, so the icon is centered as before. Why
 * `min-` and not `h-lh`: an icon taller than the line, such as an avatar,
 * grows the box and is not clipped. Why centered with no label: the icon has
 * no first line to follow, so it centers in a part of fixed size. Why
 * `empty:hidden`: an icon component that renders nothing leaves no gap.
 *
 * The icon is one element: an svg or an image-like element, such as an
 * `Avatar`. `Icon` gives it `size-5` and `shrink-0`, and `aria-hidden` unless
 * it has a name. A size class on the element wins.
 */
const ItemIcon = ({ icon, slot, label, className }: ItemIconProps) =>
	icon ? (
		<span
			// Why `item-icon` too: `shownText` skips the box, so an svg `<title>` is not label text.
			data-slot={joinDataSlot(slot, "item-icon")}
			className={cx(
				"flex min-h-lh shrink-0 items-center empty:hidden",
				hasLabel(label) ? "self-start" : "self-center",
			)}
		>
			<Icon svg={icon} className={className} />
		</span>
	) : null;

export {
	//,
	hasLabel,
	ItemIcon,
};
